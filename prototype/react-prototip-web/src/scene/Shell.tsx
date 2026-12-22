// Binanın kabuğu: üç bakır kabuk çatı, yere inen huni kolonlar, kavisli cam cephe,
// zemin ve asma kat döşemeleri. Biçim data/roof.ts'teki tek yükseklik fonksiyonundan üretilir.

import { useMemo } from 'react'
import * as THREE from 'three'
import { LOBES, MEZZANINE_SLABS, MEZZANINE_Y, SUITE_WALLS, type Lobe } from '../data/building'
import {
  FUNNELS, FUNNEL_R0, SHELL_THICKNESS, baseHeight, glassRadius, insideBuilding, insideOtherGlass, owner, rimRadius, shellHeight,
} from '../data/roof'
import { materials } from './materials'

const PANEL = 1.7 // bakır panel boyu (m), fotoğraftaki derz aralığından tahmin

function roofGeometries(lobe: Lobe, index: number) {
  const seg = 360
  const rings = 72
  const top: number[] = [], bot: number[] = [], uv: number[] = []
  const own: number[] = []
  for (let i = 0; i <= rings; i++) {
    // Saçağa yakın halkalar daha sık
    const t = i / rings
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2
      const R = rimRadius(lobe, th)
      const r = R * (1 - Math.pow(1 - t, 1.6))
      const x = lobe.x + Math.cos(th) * r
      const z = lobe.z + Math.sin(th) * r
      const h = Math.max(0.05, shellHeight(x, z))
      top.push(x, h, z)
      bot.push(x, Math.max(0.02, h - SHELL_THICKNESS), z)
      uv.push((th * R) / PANEL, r / PANEL)
      own.push(owner(x, z))
    }
  }
  const W = seg + 1
  const idxTop: number[] = []
  const idxWood: number[] = []
  const idxSoffit: number[] = []
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * W + j, b = a + W
      const quad = [a, a + 1, b, b + 1]
      if (quad.every((q) => own[q] !== index)) continue
      idxTop.push(a, a + 1, b, b, a + 1, b + 1)
      const cx = (top[a * 3] + top[(b + 1) * 3]) / 2
      const cz = (top[a * 3 + 2] + top[(b + 1) * 3 + 2]) / 2
      const list = insideBuilding(cx, cz) ? idxWood : idxSoffit
      list.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(top, 3))
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  topGeo.setIndex(idxTop)
  topGeo.computeVertexNormals()

  const botGeo = new THREE.BufferGeometry()
  botGeo.setAttribute('position', new THREE.Float32BufferAttribute(bot, 3))
  botGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  botGeo.setIndex([...idxWood, ...idxSoffit])
  botGeo.addGroup(0, idxWood.length, 0)
  botGeo.addGroup(idxWood.length, idxSoffit.length, 1)
  botGeo.computeVertexNormals()

  // Saçak bandı: dış halkada üst ve alt yüzeyi birleştiren şerit
  const rim: number[] = []
  const rimIdx: number[] = []
  let v = 0
  const base = rings * W
  for (let j = 0; j < seg; j++) {
    const a = base + j, b = a + 1
    if (own[a] !== index && own[b] !== index) continue
    rim.push(
      top[a * 3], top[a * 3 + 1], top[a * 3 + 2],
      top[b * 3], top[b * 3 + 1], top[b * 3 + 2],
      bot[b * 3], bot[b * 3 + 1], bot[b * 3 + 2],
      bot[a * 3], bot[a * 3 + 1], bot[a * 3 + 2],
    )
    rimIdx.push(v, v + 2, v + 1, v, v + 3, v + 2)
    v += 4
  }
  const rimGeo = new THREE.BufferGeometry()
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3))
  rimGeo.setIndex(rimIdx)
  rimGeo.computeVertexNormals()
  return { topGeo, botGeo, rimGeo }
}

function Roof({ lobe, index }: { lobe: Lobe; index: number }) {
  const m = materials()
  const g = useMemo(() => roofGeometries(lobe, index), [lobe, index])
  return (
    <group>
      <mesh geometry={g.topGeo} material={m.copper} castShadow receiveShadow />
      <mesh geometry={g.botGeo} material={[m.woodCeiling, m.copperSoffit]} receiveShadow />
      <mesh geometry={g.rimGeo} material={m.copperEdge} castShadow />
    </group>
  )
}

/** Huni kolon: kabuğun yere indiği hiperbolik gövde. */
function Funnel({ x, z }: { x: number; z: number }) {
  const m = materials()
  const geo = useMemo(() => {
    const B = baseHeight(x, z)
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(FUNNEL_R0 + 0.12, 0)]
    for (let i = 0; i <= 40; i++) {
      const y = (i / 40) * 0.62 * B
      const d = FUNNEL_R0 / Math.pow(1 - y / B, 1 / 1.25)
      pts.push(new THREE.Vector2(d, Math.max(y, 0.04)))
    }
    const geo = new THREE.LatheGeometry(pts, 72)
    // Panel derzleri için UV: çevre yönünde ve yükseklik yönünde metre cinsinden
    const p = geo.attributes.position, uvA = geo.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i)
      uvA.setXY(i, (Math.atan2(pz, px) * 3) / PANEL, py / PANEL + Math.hypot(px, pz) / PANEL)
    }
    return geo
  }, [x, z])
  return <mesh geometry={geo} position={[x, 0, z]} material={m.copper} castShadow receiveShadow />
}

interface GlassData {
  geo: THREE.BufferGeometry
  mullions: THREE.Matrix4[]
  transoms: THREE.Matrix4[]
}

function glassData(lobe: Lobe): GlassData {
  const seg = 300
  const pos: number[] = []
  const idx: number[] = []
  const mullions: THREE.Matrix4[] = []
  const transoms: THREE.Matrix4[] = []
  const tmp = new THREE.Object3D()
  let v = 0
  let arcSinceMullion = 99
  const pt = (t: number) => {
    const r = glassRadius(lobe, t)
    const x = lobe.x + Math.cos(t) * r, z = lobe.z + Math.sin(t) * r
    return { x, z, h: Math.max(0, shellHeight(x, z) - SHELL_THICKNESS - 0.05) }
  }
  for (let j = 0; j < seg; j++) {
    const t0 = (j / seg) * Math.PI * 2
    const t1 = ((j + 1) / seg) * Math.PI * 2
    const a = pt(t0), b = pt(t1), c = pt((t0 + t1) / 2)
    if (insideOtherGlass(lobe, c.x, c.z, 0.05)) { arcSinceMullion = 99; continue }
    pos.push(a.x, 0, a.z, b.x, 0, b.z, b.x, b.h, b.z, a.x, a.h, a.z)
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3)
    v += 4
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    const ang = Math.atan2(b.z - a.z, b.x - a.x)
    arcSinceMullion += len
    if (arcSinceMullion >= 1.55 && a.h > 0.3) {
      arcSinceMullion = 0
      tmp.position.set(a.x, a.h / 2, a.z)
      tmp.rotation.set(0, -ang, 0)
      tmp.scale.set(1, a.h, 1)
      tmp.updateMatrix()
      mullions.push(tmp.matrix.clone())
    }
    for (const y of [0.12, 3.1, 6.3, 9.5, 12.7]) {
      if (Math.min(a.h, b.h) <= y + 0.2) continue
      tmp.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2)
      tmp.rotation.set(0, -ang, 0)
      tmp.scale.set(len + 0.02, y < 1 ? 3 : 1, 1)
      tmp.updateMatrix()
      transoms.push(tmp.matrix.clone())
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return { geo, mullions, transoms }
}

function Instances({ geo, mat, matrices }: { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: THREE.Matrix4[] }) {
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, matrices.length))
    matrices.forEach((mm, i) => im.setMatrixAt(i, mm))
    im.count = matrices.length
    im.castShadow = true
    im.instanceMatrix.needsUpdate = true
    return im
  }, [geo, mat, matrices])
  return <primitive object={mesh} />
}

const mullionGeo = new THREE.BoxGeometry(0.09, 1, 0.16)
const transomGeo = new THREE.BoxGeometry(1, 0.07, 0.12)

function Glass({ lobe }: { lobe: Lobe }) {
  const m = materials()
  const d = useMemo(() => glassData(lobe), [lobe])
  return (
    <group>
      <mesh geometry={d.geo} material={m.glass} />
      <Instances geo={mullionGeo} mat={m.mullion} matrices={d.mullions} />
      <Instances geo={transomGeo} mat={m.mullion} matrices={d.transoms} />
    </group>
  )
}

function GroundSlab() {
  const m = materials()
  const geos = useMemo(
    () =>
      LOBES.map((l, li) => {
        const seg = 200
        const pos: number[] = [l.x, 0.03 + li * 0.002, l.z]
        const uv: number[] = [l.x / 4, l.z / 4]
        const idx: number[] = []
        for (let j = 0; j <= seg; j++) {
          const t = (j / seg) * Math.PI * 2
          const r = glassRadius(l, t)
          const x = l.x + Math.cos(t) * r, z = l.z + Math.sin(t) * r
          pos.push(x, 0.03 + li * 0.002, z)
          uv.push(x / 4, z / 4)
          if (j > 0) idx.push(0, j + 1, j)
        }
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
        g.setIndex(idx)
        g.computeVertexNormals()
        return g
      }),
    [],
  )
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={m.terrazzo} receiveShadow />
      ))}
    </group>
  )
}

function MezzanineSlabs() {
  const m = materials()
  return (
    <group>
      {MEZZANINE_SLABS.map((s) => {
        const lobe = LOBES.find((l) => l.id === s.lobe)!
        return (
          <group key={s.lobe} position={[lobe.x, MEZZANINE_Y, lobe.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.slab} receiveShadow castShadow>
              <ringGeometry args={[s.inner, s.outer - 0.15, 96, 1, -s.start - s.length, s.length]} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} material={m.slabEdge}>
              <ringGeometry args={[s.inner, s.outer - 0.15, 96, 1, s.start, s.length]} />
            </mesh>
            {/* Döşeme kenarı: meşe kaplama ve koyu bant (fotoğraf) */}
            <mesh position={[0, -0.18, 0]} material={m.oak}>
              <cylinderGeometry args={[s.inner, s.inner, 0.36, 96, 1, true, Math.PI / 2 - s.start - s.length, s.length]} />
            </mesh>
            <mesh position={[0, 0.55, 0]} material={m.railGlass}>
              <cylinderGeometry args={[s.inner, s.inner, 1.1, 96, 1, true, Math.PI / 2 - s.start - s.length, s.length]} />
            </mesh>
            <mesh position={[0, 1.12, 0]} material={m.brass}>
              <cylinderGeometry args={[s.inner + 0.02, s.inner + 0.02, 0.05, 96, 1, true, Math.PI / 2 - s.start - s.length, s.length]} />
            </mesh>
          </group>
        )
      })}
      <SuiteWalls />
    </group>
  )
}

/** Asma kat suit bölme duvarları (s.16'daki radyal duvarlar). */
function SuiteWalls() {
  const m = materials()
  const walls: { x: number; z: number; len: number; th: number }[] = []
  for (const id of ['west', 'east'] as const) {
    const lobe = LOBES.find((l) => l.id === id)!
    const inner = id === 'west' ? 9.5 : 8.5
    for (const th of SUITE_WALLS[id]) {
      const rm = (inner + lobe.r) / 2
      walls.push({ x: lobe.x + Math.cos(th) * rm, z: lobe.z + Math.sin(th) * rm, len: lobe.r - inner - 0.3, th })
    }
  }
  return (
    <group>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.x, MEZZANINE_Y + 1.5, w.z]} rotation={[0, -w.th, 0]} material={m.walnut} castShadow>
          <boxGeometry args={[w.len, 3, 0.18]} />
        </mesh>
      ))}
      {(['west', 'east'] as const).map((id) => {
        const lobe = LOBES.find((l) => l.id === id)!
        const inner = id === 'west' ? 9.5 : 8.5
        const a = SUITE_WALLS[id]
        const start = Math.min(...a)
        const len = Math.max(...a) - start
        return (
          <mesh key={id} position={[lobe.x, MEZZANINE_Y + 1.5, lobe.z]} material={m.walnut}>
            <cylinderGeometry args={[inner, inner, 3, 48, 1, true, Math.PI / 2 - start - len, len]} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Shell({ showRoof, showMezzanine }: { showRoof: boolean; showMezzanine: boolean }) {
  return (
    <group>
      <GroundSlab />
      {LOBES.map((l) => (
        <Glass key={l.id} lobe={l} />
      ))}
      {showRoof && LOBES.map((l, i) => <Roof key={l.id} lobe={l} index={i} />)}
      {showRoof && FUNNELS.map(([x, z], i) => <Funnel key={i} x={x} z={z} />)}
      {showMezzanine && <MezzanineSlabs />}
    </group>
  )
}
