import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { lobes, nearestLobe, spaceById, terminal } from '../data/terminal'
import { useApp } from '../store'
import type { P2, Wall } from '../data/types'
import { arcBandShape, extrudeUp, floorGeometry, hashRand, wallGeometry } from './geometry'
import { cutPlane, SHELL_THICKNESS, shellHeight } from './ShellRoof'
import { mats } from './materials'

// Kameranın önünü kapatan duvarlar alçalır. Duvar başına 0..1 arası kesit oranı tutulur;
// duvara asılı eşyalar (tablo, ekran) bu oranı okur.
export const wallCut = new Map<string, number>()

const LOW = 1.05 // alçaltılmış duvar yüksekliği (m)

function wallFacesCamera(mid: P2, cam: THREE.Vector3) {
  if (useApp.getState().mode === 'dis') return false
  const l = nearestLobe(mid[0], mid[1])
  const nx = mid[0] - l.center[0], nz = mid[1] - l.center[1], nl = Math.hypot(nx, nz) || 1
  const vx = cam.x - mid[0], vz = cam.z - mid[1], vl = Math.hypot(vx, vz) || 1
  const facing = (nx / nl) * (vx / vl) + (nz / nl) * (vz / vl)
  // kamera duvarın dış tarafında ve yeterince yatay bakıyorsa duvar alçalır
  return facing > 0.12 && cam.y < 95
}

function mid(path: P2[]): P2 {
  return path[Math.floor(path.length / 2)]
}

function Slab() {
  const m = mats()
  const geo = useMemo(() => {
    const parts = lobes.map((l) => {
      const shape = new THREE.Shape()
      const N = 180
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2
        // cam hattının en dış noktasına kadar (huni şişkinliği dahil)
        let r = l.radius + 0.35
        for (const w of terminal.walls) if (w.kind === 'cam_cephe' && nearestLobe(w.path[0][0], w.path[0][1]).id === l.id) {
          for (const p of w.path) {
            const pa = Math.atan2(p[1] - l.center[1], p[0] - l.center[0])
            if (Math.abs(Math.atan2(Math.sin(pa - a), Math.cos(pa - a))) < 0.02) r = Math.max(r, Math.hypot(p[0] - l.center[0], p[1] - l.center[1]) + 0.35)
          }
        }
        const x = l.center[0] + r * Math.cos(a), z = l.center[1] + r * Math.sin(a)
        i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)
      }
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false })
      g.rotateX(-Math.PI / 2); g.translate(0, -0.35, 0)
      return g
    })
    return parts
  }, [])
  return <>{geo.map((g, i) => <mesh key={i} geometry={g} material={m.doseme_kenar} receiveShadow />)}</>
}

function Floors() {
  const m = mats()
  const selectSpace = useApp((st) => st.selectSpace)
  const floors = useMemo(() => terminal.spaces.map((s) => {
    const y = (s.floorId === 'asma' ? 5.5 : 0) + (s.id === 'lounge' ? 0.022 : s.type === 'terrace' && s.floorId === 'giris' ? -0.05 : 0.02)
    return { s, g: floorGeometry(s.polygon, y) }
  }), [])
  const finish = (f?: string) => (f && f in m ? (m as unknown as Record<string, THREE.Material>)[f] : m.mermer_krem)
  useLayoutEffect(() => {
    // doku tekrarı: mermer 1 tekrar = 4 m
    m.mermer_krem.map!.repeat.set(0.25, 0.25)
    m.mermer_krem.roughnessMap!.repeat.set(0.25, 0.25)
  }, [m])
  return (
    <>
      {floors.map(({ s, g }) => (
        <mesh key={s.id} geometry={g} material={finish(s.finish)} receiveShadow
          onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); selectSpace(s.id) }} />
      ))}
      <FloorInlays />
    </>
  )
}

/** Videoda görülen, mermerde serpiştirilmiş küçük koyu daire kakmalar. */
function FloorInlays() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const pts = useMemo(() => {
    const r = hashRand('inlay')
    const polys = ['lounge', 'karsilama', 'check-in', 'bekleme-orta', 'bekleme-bati'].map((id) => spaceById.get(id)?.polygon).filter(Boolean) as [number, number][][]
    const inside = (poly: [number, number][], x: number, z: number) => {
      let c = false
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i], [xj, zj] = poly[j]
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
      }
      return c
    }
    const out: [number, number][] = []
    for (const poly of polys) {
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1])
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
      const area = Math.abs(poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
      const want = Math.round(area / 3.2)
      let got = 0, guard = 0
      while (got < want && guard++ < 20000) {
        const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0)
        if (!inside(poly, x, z)) continue
        if (out.some(([a, b]) => Math.hypot(a - x, b - z) < 1.35)) continue
        out.push([x, z]); got++
      }
    }
    return out
  }, [])
  const geo = useMemo(() => { const g = new THREE.CircleGeometry(0.085, 24); g.rotateX(-Math.PI / 2); return g }, [])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#8c6d4f', roughness: 0.25, clearcoat: 0.6 }), [])
  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    pts.forEach(([x, z], i) => { o.position.set(x, 0.026, z); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix) })
    ref.current!.instanceMatrix.needsUpdate = true
  }, [pts])
  return <instancedMesh ref={ref} args={[geo, mat, pts.length]} receiveShadow />
}

/** Opak iç duvar (beyaz taş), üst bandı ve kapıları ile. Kamera önündeyse alçalır. */
function SolidWall({ wall }: { wall: Wall }) {
  const m = mats()
  const group = useRef<THREE.Group>(null)
  const geo = useMemo(() => {
    if (wall.upper) {
      const f = wall.upper.from
      return {
        body: wallGeometry(wall.path, 0, f - 0.15, wall.thickness, 1 / 2.4),
        band: wallGeometry(wall.path, f - 0.15, 0.15, wall.thickness + 0.06, 1),
        upper: wallGeometry(wall.path, f, wall.height - f, wall.thickness, 1 / 3),
      }
    }
    const top = wall.topBand ? 0.55 : 0
    return {
      body: wallGeometry(wall.path, wall.baseY ?? 0, wall.height - top, wall.thickness, 1 / 2.4),
      band: top ? wallGeometry(wall.path, (wall.baseY ?? 0) + wall.height - top, top, wall.thickness + 0.02, 1) : null,
      upper: null,
    }
  }, [wall])
  const doors = useMemo(() => terminal.openings.filter((o) => o.wallId === wall.id), [wall.id])
  const mp = mid(wall.path)
  useFrame(({ camera }, dt) => {
    const target = wallFacesCamera(mp, camera.position) ? LOW / wall.height : 1
    const g = group.current!
    g.scale.y = THREE.MathUtils.damp(g.scale.y, target, 6, dt)
    g.position.y = (wall.baseY ?? 0) * (1 - g.scale.y)
    wallCut.set(wall.id, g.scale.y)
  })
  return (
    <group ref={group}>
      <mesh geometry={geo.body} material={(wall.material && wall.material in m ? (m as unknown as Record<string, THREE.Material>)[wall.material] : m.beyaz_tas)} castShadow receiveShadow />
      {geo.band && <mesh geometry={geo.band} material={wall.upper ? m.bronz : m.koyu_bant} castShadow />}
      {geo.upper && <mesh geometry={geo.upper} material={m.koyu_yildiz} castShadow receiveShadow />}
      {doors.map((o) => <Door key={o.id} wall={wall} at={o.at} width={o.width} height={o.height} kind={o.kind} />)}
    </group>
  )
}

function Door({ wall, at, width, height, kind }: { wall: Wall; at: P2; width: number; height: number; kind: string }) {
  const m = mats()
  // duvarın o noktadaki yönünü bul
  const { pos, rot } = useMemo(() => {
    let best = 0, bd = 1e9
    wall.path.forEach((p, i) => { const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d < bd) { bd = d; best = i } })
    const a = wall.path[Math.max(best - 1, 0)], b = wall.path[Math.min(best + 1, wall.path.length - 1)]
    const rot = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2
    return { pos: at, rot }
  }, [wall, at])
  const shop = kind === 'magaza_cephesi'
  const depth = wall.thickness + 0.04
  return (
    <group position={[pos[0], wall.baseY ?? 0, pos[1]]} rotation={[0, rot, 0]}>
      <mesh position={[0, height / 2, 0]} material={shop ? m.koyu_cam : m.kapi}>
        <boxGeometry args={[width, height, depth]} />
      </mesh>
      <mesh position={[0, height + 0.03, 0]} material={m.bronz}>
        <boxGeometry args={[width + 0.1, 0.06, depth + 0.01]} />
      </mesh>
    </group>
  )
}

/** Cam cephe: panel başına alçalan cam, düşey kayıtlar ve yatay kuşaklar (InstancedMesh). */
function Facade({ wall }: { wall: Wall }) {
  const m = mats()
  const glass = useRef<THREE.InstancedMesh>(null)
  const mull = useRef<THREE.InstancedMesh>(null)
  const tr = useRef<THREE.InstancedMesh>(null)
  const segs = useMemo(() => {
    const out: { cx: number; cz: number; len: number; rot: number; mid: P2; ax: number; az: number; h: number }[] = []
    for (let i = 1; i < wall.path.length; i++) {
      const a = wall.path[i - 1], b = wall.path[i]
      out.push({ cx: (a[0] + b[0]) / 2, cz: (a[1] + b[1]) / 2, len: Math.hypot(b[0] - a[0], b[1] - a[1]), rot: Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ax: a[0], az: a[1],
        h: Math.max(2.5, Math.min(shellHeight(a[0], a[1]), shellHeight(b[0], b[1])) - SHELL_THICKNESS + 0.05) })
    }
    return out
  }, [wall])
  const scales = useRef(segs.map(() => 1))
  const TRANSOMS = [0.06, 3.35, 6.6, 9.8]
  const unitBox = useMemo(() => new THREE.BoxGeometry(1, 1, 1), [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const write = () => {
    segs.forEach((s, i) => {
      const k = scales.current[i], h = s.h * k
      o.position.set(s.cx, h / 2, s.cz); o.rotation.set(0, s.rot, 0); o.scale.set(s.len, h, 0.02); o.updateMatrix()
      glass.current!.setMatrixAt(i, o.matrix)
      o.position.set(s.ax, h / 2, s.az); o.scale.set(0.07, h, 0.16); o.updateMatrix()
      mull.current!.setMatrixAt(i, o.matrix)
      TRANSOMS.forEach((ty, j) => {
        const y = ty < h - 0.1 ? ty : h - 0.04
        o.position.set(s.cx, y, s.cz); o.scale.set(s.len, 0.08, 0.14); o.updateMatrix()
        tr.current!.setMatrixAt(i * TRANSOMS.length + j, o.matrix)
      })
    })
    glass.current!.instanceMatrix.needsUpdate = true
    mull.current!.instanceMatrix.needsUpdate = true
    tr.current!.instanceMatrix.needsUpdate = true
  }
  useLayoutEffect(write)
  useFrame(({ camera }, dt) => {
    let changed = false
    segs.forEach((s, i) => {
      const t = wallFacesCamera(s.mid, camera.position) ? 1.25 / s.h : 1
      const v = THREE.MathUtils.damp(scales.current[i], t, 6, dt)
      if (Math.abs(v - scales.current[i]) > 1e-4) { scales.current[i] = v; changed = true }
    })
    if (changed) write()
  })
  return (
    <>
      <instancedMesh ref={glass} args={[unitBox, m.cam_cephe, segs.length]} renderOrder={2} />
      <instancedMesh ref={mull} args={[unitBox, m.kayit, segs.length]} castShadow />
      <instancedMesh ref={tr} args={[unitBox, m.kayit, segs.length * TRANSOMS.length]} castShadow />
    </>
  )
}

/** Arkadan aydınlatmalı panel bandı (camın önünde). */
function LitPanel({ wall }: { wall: Wall }) {
  const m = mats()
  const group = useRef<THREE.Group>(null)
  const geo = useMemo(() => wallGeometry(wall.path, 0.12, wall.height - 0.12, wall.thickness, 1 / 3.3), [wall])
  const base = useMemo(() => wallGeometry(wall.path, 0, 0.12, wall.thickness + 0.04, 1), [wall])
  const mp = mid(wall.path)
  useFrame(({ camera }, dt) => {
    const t = wallFacesCamera(mp, camera.position) ? LOW / wall.height : 1
    group.current!.scale.y = THREE.MathUtils.damp(group.current!.scale.y, t, 6, dt)
  })
  return (
    <group ref={group}>
      <mesh geometry={geo} material={(m as Record<string, THREE.Material>)[wall.material === 'cam_yesil_isikli' ? 'cam_yesil_isikli' : 'oniks_isikli']} />
      <mesh geometry={base} material={m.altin} />
    </group>
  )
}

/** Asma kat döşemesi: alt yüzü ahşap, kenarı krem, iç kenarında cam korkuluk ve pirinç küpeşte. */
function Mezzanine({ slab }: { slab: NonNullable<typeof terminal.slabs>[number] }) {
  const m = mats()
  const g = useMemo(() => {
    if (!slab) return null
    const [cx, cz] = slab.center
    const y0 = slab.elevation - slab.thickness
    const body = extrudeUp(arcBandShape(cx, cz, slab.inner, slab.outer, slab.start, slab.end, 96), y0, slab.thickness)
    const under = new THREE.ShapeGeometry(arcBandShape(cx, cz, slab.inner, slab.outer, slab.start, slab.end, 96), 64)
    under.rotateX(-Math.PI / 2); under.translate(0, y0 - 0.005, 0)
    const pos = under.attributes.position, uv = under.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getZ(i) / 3)
    const path: P2[] = []
    for (let i = 0; i <= 80; i++) { const a = (slab.start + ((slab.end - slab.start) * i) / 80) * Math.PI / 180; path.push([cx + (slab.inner + 0.08) * Math.cos(a), cz + (slab.inner + 0.08) * Math.sin(a)]) }
    const glass = wallGeometry(path, slab.elevation, 1.05, 0.02, 1)
    const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, slab.elevation + 1.08, z)))
    const rail = new THREE.TubeGeometry(curve, 160, 0.03, 8, false)
    const fascia = wallGeometry(path.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz); return [cx + dx * (l - 0.1) / l, cz + dz * (l - 0.1) / l] as P2 }), y0 - 0.25, slab.thickness + 0.25, 0.05, 1)
    return { body, under, glass, rail, fascia }
  }, [slab])
  const local = useMemo(() => {
    const clip = [cutPlane]
    const c = (mat: THREE.Material) => { const k = mat.clone(); k.clippingPlanes = clip; return k }
    return { body: c(m.doseme_kenar), under: c(m.ahsap_tavan), glass: c(m.cam_cephe), rail: c(m.pirinc), fascia: c(m.beyaz_kompozit) }
  }, [m])
  if (!g) return null
  return (
    <group>
      <mesh geometry={g.body} material={local.body} castShadow receiveShadow />
      <mesh geometry={g.under} material={local.under} />
      <mesh geometry={g.fascia} material={local.fascia} castShadow />
      <mesh geometry={g.glass} material={local.glass} renderOrder={2} />
      <mesh geometry={g.rail} material={local.rail} />
    </group>
  )
}

export function Architecture() {
  return (
    <group>
      <Slab />
      <Floors />
      {(terminal.slabs ?? []).map((sl) => <Mezzanine key={sl.id} slab={sl} />)}
      {terminal.walls.map((w) =>
        w.kind === 'cam_cephe' ? <Facade key={w.id} wall={w} /> :
        w.kind === 'isikli_panel' ? <LitPanel key={w.id} wall={w} /> :
        <SolidWall key={w.id} wall={w} />,
      )}
    </group>
  )
}
