import type { ThreeEvent } from '@react-three/fiber'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { catalogById } from '../data/terminal'
import { itemOf, useEdit } from '../edit/editStore'
import type { Item } from '../data/types'
import { useApp } from '../store'
import { wallCut } from './Architecture'
import { D2R } from './geometry'
import { mats } from './materials'
import type { Part } from './models'
import { curvedCounter, curvedSofa, INSTANCED_MODELS, organicRug, waveChandelier } from './models'

const WALL_MOUNTED = new Set(['tablo-deniz', 'ekran', 'tablo-mavi'])
const MOUNT_WALL = 'duvar-servis'

function itemMatrix(it: Item, scaleY = 1) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...it.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rotation * D2R, 0)),
    new THREE.Vector3(1, scaleY, 1),
  )
}

/** Aynı katalog türündeki tüm eşyalar: parça başına bir InstancedMesh. */
function InstancedType({ catalogId, items }: { catalogId: string; items: Item[] }) {
  const entry = catalogById.get(catalogId)!
  const parts = useMemo(() => INSTANCED_MODELS[entry.model](), [entry.model])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const mounted = WALL_MOUNTED.has(catalogId)
  const write = (vis: number) => {
    parts.forEach((_p, pi) => {
      const mesh = refs.current[pi]
      if (!mesh) return
      items.forEach((it, i) => {
        const m = itemMatrix(it)
        if (mounted) m.multiply(new THREE.Matrix4().makeScale(vis, vis, vis))
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }
  useLayoutEffect(() => write(1))
  const last = useRef(1)
  useFrame(() => {
    if (!mounted) return
    const cut = wallCut.get(catalogId === 'tablo-mavi' ? 'duvar-dutyfree' : MOUNT_WALL) ?? 1
    const vis = cut > 0.8 ? 1 : 0.0001
    if (vis !== last.current) { last.current = vis; write(vis) }
  })
  const m = mats()
  return (
    <>
      {parts.map((p: Part, pi) => (
        <instancedMesh key={pi} ref={(r) => { refs.current[pi] = r }} args={[p.geo, m[p.mat], items.length]}
          castShadow={!!p.shadow} receiveShadow frustumCulled={false} />
      ))}
    </>
  )
}

/** Parametreli tekil eşyalar (banko, kanepe, avize, halı). */
function SingleItem({ it }: { it: Item }) {
  const entry = catalogById.get(it.catalogId)!
  const parts = useMemo<Part[]>(() => {
    const p = it.params ?? {}
    switch (entry.model) {
      case 'proc:curved_counter': return curvedCounter(0, 0, p.radius, p.depth, p.start, p.end, p.finish, p.top)
      case 'proc:curved_sofa': return curvedSofa(p.radius ?? 2.4, entry.dims.w)
      case 'proc:wave_chandelier': return waveChandelier(it.id)
      case 'proc:organic_rug': return organicRug(it.id, entry.dims.w, entry.dims.d)
      default: return []
    }
  }, [it.params, it.id, entry])
  const m = mats()
  // banko lob merkezine göre çizilir; diğerleri kendi konum ve dönüşüyle
  const isCounter = entry.model === 'proc:curved_counter'
  return (
    <group position={it.position} rotation={[0, isCounter ? 0 : it.rotation * D2R, 0]}>
      {parts.map((p, i) => <mesh key={i} geometry={p.geo} material={m[p.mat]} castShadow={!!p.shadow} receiveShadow />)}
    </group>
  )
}

/** Tıklama için görünmez seçim kutuları (eşya başına bir örnek). */
function PickProxies({ items }: { items: Item[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const editing = useEdit((s) => s.editing)
  const list = useMemo(() => items.filter((i) => editing || catalogById.get(i.catalogId)!.category !== 'zemin'), [items, editing])
  const select = useApp((s) => s.select)
  const hover = useApp((s) => s.hover)
  useLayoutEffect(() => {
    list.forEach((it, i) => {
      const c = catalogById.get(it.catalogId)!
      let { w, d, h } = c.dims
      let pos = new THREE.Vector3(...it.position)
      let rot = it.rotation
      if (c.model === 'proc:curved_counter') {
        const p = it.params!, midA = ((p.start + p.end) / 2) * D2R
        pos = new THREE.Vector3(it.position[0] + Math.cos(midA) * p.radius, 0, it.position[2] + Math.sin(midA) * p.radius)
        w = 2 * p.radius * Math.sin(((p.end - p.start) / 2) * D2R); d = 1.2
        rot = (Math.atan2(Math.cos(midA), Math.sin(midA)) / D2R)
      }
      const baseY = c.model === 'proc:wave_chandelier' ? pos.y - h : c.category === 'dekor' ? pos.y - h / 2 : pos.y
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(pos.x, baseY + h / 2, pos.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot * D2R, 0)),
        new THREE.Vector3(w, h, Math.max(d, 0.15)),
      )
      ref.current!.setMatrixAt(i, m)
    })
    ref.current!.instanceMatrix.needsUpdate = true
    ref.current!.computeBoundingSphere()
  }, [list])
  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }), [])
  const idOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId != null ? list[e.instanceId].id : null)
  return (
    <instancedMesh ref={ref} args={[geo, mat, list.length]}
      onClick={(e) => { e.stopPropagation(); select(idOf(e)) }}
      onPointerDown={(e) => {
        if (!useEdit.getState().editing) return
        const id = idOf(e)
        if (!id) return
        e.stopPropagation(); select(id)
        window.dispatchEvent(new CustomEvent('duzen-surukle', { detail: { id, x: e.point.x, z: e.point.z } }))
      }}
      onPointerMove={(e) => { e.stopPropagation(); const id = idOf(e); if (useApp.getState().hovered !== id) { hover(id); document.body.style.cursor = 'pointer' } }}
      onPointerOut={() => { hover(null); document.body.style.cursor = '' }}
    />
  )
}

/** Seçili eşyanın zeminde ince bakır çizgili ayak izi. */
function SelectionRing() {
  const selected = useApp((s) => s.selected)
  useEdit((s) => s.items)
  const it = itemOf(selected)
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    const r = 0.5, w = 1, d = 1
    s.absarc(0, 0, r, 0, Math.PI * 2, false)
    const hole = new THREE.Path(); hole.absarc(0, 0, r - 0.025, 0, Math.PI * 2, true)
    s.holes.push(hole)
    const g = new THREE.ShapeGeometry(s, 64); g.rotateX(-Math.PI / 2); g.scale(w, 1, d)
    return g
  }, [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d98a4e', transparent: true, opacity: 0.95, depthWrite: false }), [])
  useFrame(({ clock }) => { if (ref.current) mat.opacity = 0.65 + 0.3 * Math.sin(clock.elapsedTime * 3) })
  if (!it) return null
  const c = catalogById.get(it.catalogId)!
  let size = Math.max(c.dims.w, c.dims.d) + 0.5
  let p = it.position
  if (c.model === 'proc:curved_counter') {
    const pp = it.params!, a = ((pp.start + pp.end) / 2) * D2R
    p = [it.position[0] + Math.cos(a) * pp.radius, 0, it.position[2] + Math.sin(a) * pp.radius]
    size = 4
  }
  return <mesh ref={ref} geometry={geo} material={mat} position={[p[0], p[1] + 0.03, p[2]]} scale={[size, 1, size]} renderOrder={3} />
}

export function Furniture() {
  const items = useEdit((s) => s.items)
  const editing = useEdit((s) => s.editing)
  const groups = useMemo(() => {
    const byType = new Map<string, Item[]>()
    const singles: Item[] = []
    for (const it of items) {
      const model = catalogById.get(it.catalogId)!.model
      if (INSTANCED_MODELS[model]) { if (!byType.has(it.catalogId)) byType.set(it.catalogId, []); byType.get(it.catalogId)!.push(it) }
      else singles.push(it)
    }
    return { byType: [...byType.entries()], singles }
  }, [items])
  return (
    <group>
      {groups.byType.map(([cid, its]) => <InstancedType key={cid + ':' + its.length} catalogId={cid} items={its} />)}
      {groups.singles.map((it) => <SingleItem key={it.id} it={it} />)}
      <PickProxies key={'p' + items.length + String(editing)} items={items} />
      <SelectionRing />
    </group>
  )
}
