import type { ThreeEvent } from '@react-three/fiber'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { catalogById } from '../data/terminal'
import { itemOf, useEdit } from '../edit/editStore'
import type { Item } from '../data/types'
import { useApp } from '../store'
import { kalanEsya, useFilo } from '../yuru/tasitlar'
import { useBina } from './Architecture'
import type { Parca } from './bina'
import { donanimEkle } from './donanim'
import { aracMalzemeleri, sedan } from '../sim/araclar'

const D2R = Math.PI / 180
/** Tavandan sarkan modeller: konumları üst noktalarıdır. */
const ASILI = new Set(['dalga-avize', 'tup-avize', 'kure-avize'])

function itemMatrix(it: Item) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...it.position), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rotation * D2R, 0)), new THREE.Vector3(1, 1, 1))
}

/** Aynı katalog türündeki tüm eşyalar: parça başına bir InstancedMesh. */
function InstancedType({ parts, items }: { parts: Parca[]; items: Item[] }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    const ms = items.map(itemMatrix), t = new THREE.Matrix4()
    parts.forEach((p, pi) => {
      const mesh = refs.current[pi]
      if (!mesh) return
      ms.forEach((m, i) => mesh.setMatrixAt(i, t.multiplyMatrices(m, p.yerel)))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
    gl.shadowMap.needsUpdate = true
  })
  return (
    <>
      {parts.map((p, pi) => (
        <instancedMesh key={pi} ref={(r) => { refs.current[pi] = r }} args={[p.geo, p.mat, items.length]} castShadow={p.golge} receiveShadow={!p.mat.transparent} renderOrder={p.mat.transparent ? 3 : 0} raycast={() => null} />
      ))}
    </>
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
      const { w, d, h } = catalogById.get(it.catalogId)!.dims
      const y = it.position[1] + (ASILI.has(it.catalogId) ? -h / 2 : h / 2)
      ref.current!.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(it.position[0], y, it.position[2]),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rotation * D2R, 0)), new THREE.Vector3(w, Math.max(h, 0.05), Math.max(d, 0.15))))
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
  const geo = useMemo(() => { const g = new THREE.RingGeometry(0.475, 0.5, 64); g.rotateX(-Math.PI / 2); return g }, [])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d98a4e', transparent: true, opacity: 0.95, depthWrite: false }), [])
  useFrame(({ clock }) => { mat.opacity = 0.65 + 0.3 * Math.sin(clock.elapsedTime * 3) })
  if (!it) return null
  const c = catalogById.get(it.catalogId)!, size = Math.max(c.dims.w, c.dims.d) + 0.5, p = it.position
  return <mesh geometry={geo} material={mat} position={[p[0], p[1] + 0.03, p[2]]} scale={[size, 1, size]} renderOrder={4} />
}

export function Furniture() {
  const { katalog } = useBina()
  if (!katalog.has('proc:sedan')) katalog.set('proc:sedan', sedan().map((p) => ({ geo: p.geo, mat: aracMalzemeleri()[p.mat], yerel: new THREE.Matrix4(), golge: !!p.shadow })))
  donanimEkle(katalog)
  const tum = useEdit((s) => s.items), alinmis = useFilo((s) => s.esya)
  const items = useMemo(() => (alinmis.size ? kalanEsya(tum) : tum), [tum, alinmis])
  const editing = useEdit((s) => s.editing)
  const groups = useMemo(() => {
    const m = new Map<string, Item[]>()
    for (const it of items) {
      const model = catalogById.get(it.catalogId)!.model.replace('glb:', '')
      if (!katalog.has(model)) continue
      if (!m.has(model)) m.set(model, [])
      m.get(model)!.push(it)
    }
    return [...m.entries()]
  }, [items, katalog])
  return (
    <group>
      {groups.map(([model, its]) => <InstancedType key={model + ':' + its.length} parts={katalog.get(model)!} items={its} />)}
      <PickProxies key={'p' + items.length + String(editing)} items={items} />
      <SelectionRing />
    </group>
  )
}
