// Çevre: güneyden gelen yaklaşım yolu, bina önündeki halka yol ve çiçekli ada, korten babalar,
// terminal tabelası, giriş portalı, peyzaj, otopark, apron ve arka plandaki tepeler.
// Pist ve taksi yolları HavaSahasi.tsx, uçaklar Ucaklar.tsx içindedir.
// Yerleşim, binanın yoldan çekilmiş fotoğrafından ve sunum s.12, s.17'den görsel yorumdur.

import { useMemo } from 'react'
import * as THREE from 'three'
import { tepe } from '../shell/arazi'
import { insideBuilding } from '../shell/roof'
import { HavaSahasi } from './HavaSahasi'
import { Ucaklar } from './Ucaklar'
import { materials } from './materials'
import { aracMalzemeleri } from '../sim/araclar'
import { tasitParcalari, type Tasit } from '../sim/tasit'
import { otopark } from '../yuru/tasitlar'

// ---------- yardımcılar ----------

let seed = 1234567
function rnd() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

/** Köşeleri yuvarlatılmış dikdörtgen (stadyum) şekli, XZ düzleminde (y = -z). */
function stadium(cx: number, cz: number, hw: number, hd: number, r: number) {
  const s = new THREE.Shape()
  const x0 = cx - hw, x1 = cx + hw, y0 = -(cz + hd), y1 = -(cz - hd)
  s.moveTo(x0 + r, y0)
  s.lineTo(x1 - r, y0)
  s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x1, y1 - r)
  s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false)
  s.lineTo(x0 + r, y1)
  s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x0, y0 + r)
  s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

function ringShape(cx: number, cz: number, hw: number, hd: number, r: number, w: number) {
  const outer = stadium(cx, cz, hw + w / 2, hd + w / 2, r + w / 2)
  const inner = stadium(cx, cz, hw - w / 2, hd - w / 2, Math.max(0.01, r - w / 2))
  outer.holes.push(new THREE.Path(inner.getPoints(96).reverse()))
  return outer
}

function Flat({ shape, y, mat, receive = true }: { shape: THREE.Shape; y: number; mat: THREE.Material; receive?: boolean }) {
  const geo = useMemo(() => {
    const g = new THREE.ShapeGeometry(shape, 48)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6)
    return g
  }, [shape])
  return <mesh geometry={geo} position={[0, y, 0]} material={mat} receiveShadow={receive} />
}

function Raised({ shape, h, mat }: { shape: THREE.Shape; h: number; mat: THREE.Material }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 48 })
    g.rotateX(-Math.PI / 2)
    return g
  }, [shape, h])
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />
}

function Instanced({ geo, mat, items, shadow = true }: {
  geo: THREE.BufferGeometry; mat: THREE.Material
  items: { p: [number, number, number]; s?: [number, number, number]; r?: number; c?: THREE.Color }[]; shadow?: boolean
}) {
  const mesh = useMemo(() => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length))
    const o = new THREE.Object3D()
    items.forEach((it, i) => {
      o.position.set(...it.p)
      o.rotation.set(0, it.r ?? 0, 0)
      o.scale.set(...(it.s ?? [1, 1, 1]))
      o.updateMatrix()
      im.setMatrixAt(i, o.matrix)
      if (it.c) im.setColorAt(i, it.c)
    })
    im.count = items.length
    im.castShadow = shadow
    im.receiveShadow = true
    return im
  }, [geo, mat, items, shadow])
  return <primitive object={mesh} />
}

// ---------- yerleşim sabitleri ----------

const ISLAND = { cx: 0, cz: 37, hw: 30, hd: 4, r: 4 }
const ROAD_W = 6.6
const APPROACH = { z0: 50, z1: 230, hw: 3.6 }

// ---------- yol ve ada ----------

function Roads() {
  const m = materials()
  const shapes = useMemo(() => {
    const loop = ringShape(ISLAND.cx, ISLAND.cz, ISLAND.hw + ROAD_W / 2, ISLAND.hd + ROAD_W / 2, ISLAND.r + ROAD_W / 2, ROAD_W)
    const approach = new THREE.Shape()
    approach.moveTo(-APPROACH.hw, -APPROACH.z0)
    approach.lineTo(APPROACH.hw, -APPROACH.z0)
    approach.lineTo(APPROACH.hw, -APPROACH.z1)
    approach.lineTo(-APPROACH.hw, -APPROACH.z1)
    // ayrılma ağzı
    const mouth = new THREE.Shape()
    mouth.moveTo(-12, -47)
    mouth.quadraticCurveTo(-APPROACH.hw, -50, -APPROACH.hw, -58)
    mouth.lineTo(APPROACH.hw, -58)
    mouth.quadraticCurveTo(APPROACH.hw, -50, 12, -47)
    const mainRoad = new THREE.Shape()
    mainRoad.moveTo(-260, -226); mainRoad.lineTo(260, -226); mainRoad.lineTo(260, -238); mainRoad.lineTo(-260, -238)
    // kenar çizgileri
    const edgeOuter = ringShape(ISLAND.cx, ISLAND.cz, ISLAND.hw + ROAD_W - 0.45, ISLAND.hd + ROAD_W - 0.45, ISLAND.r + ROAD_W - 0.45, 0.14)
    const edgeInner = ringShape(ISLAND.cx, ISLAND.cz, ISLAND.hw + 0.45, ISLAND.hd + 0.45, ISLAND.r + 0.45, 0.14)
    const curbIsland = ringShape(ISLAND.cx, ISLAND.cz, ISLAND.hw, ISLAND.hd, ISLAND.r, 0.25)
    const island = stadium(ISLAND.cx, ISLAND.cz, ISLAND.hw - 0.12, ISLAND.hd - 0.12, ISLAND.r - 0.12)
    return { loop, approach, mouth, mainRoad, edgeOuter, edgeInner, curbIsland, island }
  }, [])
  const lines = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number] }[] = []
    // yaklaşım yolunda sürekli orta çizgi ve kenar çizgileri (fotoğraf)
    const len = APPROACH.z1 - 54
    out.push({ p: [0, 0.035, 54 + len / 2], s: [0.16, 1, len] })
    for (const x of [-APPROACH.hw + 0.4, APPROACH.hw - 0.4]) out.push({ p: [x, 0.035, 58 + (APPROACH.z1 - 58) / 2], s: [0.14, 1, APPROACH.z1 - 58] })
    return out
  }, [])
  const box = useMemo(() => new THREE.BoxGeometry(1, 0.01, 1), [])
  return (
    <group>
      <Flat shape={shapes.loop} y={0.02} mat={m.asphalt} />
      <Flat shape={shapes.approach} y={0.02} mat={m.asphalt} />
      <Flat shape={shapes.mouth} y={0.021} mat={m.asphalt} />
      <Flat shape={shapes.mainRoad} y={0.02} mat={m.asphalt} />
      <Flat shape={shapes.edgeOuter} y={0.03} mat={m.roadLine} />
      <Flat shape={shapes.edgeInner} y={0.03} mat={m.roadLine} />
      <Instanced geo={box} mat={m.roadLine} items={lines} shadow={false} />
      <Raised shape={shapes.curbIsland} h={0.16} mat={m.curb} />
      <Flat shape={shapes.island} y={0.12} mat={m.grass} />
    </group>
  )
}

// ---------- korten babalar ----------

function bollardGeometry() {
  const g = new THREE.CylinderGeometry(0.15, 0.19, 1.15, 20, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.5) p.setY(i, p.getY(i) + p.getX(i) * 0.55) // eğik kesilmiş üst
  }
  g.computeVertexNormals()
  g.translate(0, 0.575, 0)
  return g
}

function Bollards() {
  const m = materials()
  const geo = useMemo(bollardGeometry, [])
  const items = useMemo(() => {
    const out: { p: [number, number, number]; r: number }[] = []
    for (let z = 60; z < 200; z += 6.5) {
      out.push({ p: [-APPROACH.hw - 0.7, 0, z], r: Math.PI / 2 }, { p: [APPROACH.hw + 0.7, 0, z], r: -Math.PI / 2 })
    }
    // halka yolun dış kenarı boyunca (ön yarı)
    const hw = ISLAND.hw + ROAD_W + 0.7, hd = ISLAND.hd + ROAD_W + 0.7, r = ISLAND.r + ROAD_W + 0.7
    const pts = stadium(ISLAND.cx, ISLAND.cz, hw, hd, r).getSpacedPoints(70)
    for (const pt of pts) {
      const x = pt.x, z = -pt.y
      if (z < ISLAND.cz + 2) continue
      if (Math.abs(x) < APPROACH.hw + 3 && z > ISLAND.cz + 8) continue
      out.push({ p: [x, 0, z], r: Math.atan2(x, z - ISLAND.cz) + Math.PI })
    }
    return out
  }, [])
  return <Instanced geo={geo} mat={m.corten} items={items} />
}

// ---------- peyzaj: çiçek tarhları, otlar, çalılar ----------

const FLOWER_COLORS = {
  yellow: ['#e8c91f', '#f0d63a', '#d9b414'],
  red: ['#7d2620', '#93322a', '#6a1f1c'],
  orange: ['#b8492a', '#c65a2e'],
  shrub: ['#4f6b33', '#5e7a3a', '#3f5a2c'],
}

type Bed = { pts: [number, number][]; w: number; kind: keyof typeof FLOWER_COLORS; y?: number }

function bedItems(beds: Bed[]) {
  const out: { p: [number, number, number]; s: [number, number, number]; c: THREE.Color }[] = []
  for (const b of beds) {
    const curve = new THREE.CatmullRomCurve3(b.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const L = curve.getLength()
    const n = Math.floor(L / 0.3)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const p = curve.getPointAt(t)
      const tan = curve.getTangentAt(t)
      const nx = -tan.z, nz = tan.x
      const rows = Math.max(1, Math.round(b.w / 0.3))
      for (let k = 0; k < rows; k++) {
        const off = (k / Math.max(1, rows - 1) - 0.5) * b.w + (rnd() - 0.5) * 0.3
        const x = p.x + nx * off + (rnd() - 0.5) * 0.25, z = p.z + nz * off + (rnd() - 0.5) * 0.25
        if (insideBuilding(x, z)) continue
        const cs = FLOWER_COLORS[b.kind]
        const s = b.kind === 'shrub' ? 0.32 + rnd() * 0.18 : 0.19 + rnd() * 0.1
        out.push({ p: [x, (b.y ?? 0) + s * 0.3, z], s: [s, s * (b.kind === 'shrub' ? 1.0 : 0.55), s], c: new THREE.Color(cs[Math.floor(rnd() * cs.length)]) })
      }
    }
  }
  return out
}

function Planting() {
  const m = materials()
  const sphere = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  const flowers = useMemo(() => {
    seed = 99
    const beds: Bed[] = [
      // ada: arka sırada sarı, önde bordo bantlar (fotoğraf)
      { pts: [[-19, 35], [-8, 34.2], [8, 34.2], [19, 35]], w: 2.4, kind: 'yellow', y: 0.12 },
      { pts: [[-20, 38.2], [-6, 37.6], [6, 37.6], [20, 38.2]], w: 1.4, kind: 'red', y: 0.12 },
      { pts: [[-18, 41], [-4, 40.5]], w: 1.4, kind: 'yellow', y: 0.12 },
      { pts: [[4, 40.5], [18, 41]], w: 1.4, kind: 'yellow', y: 0.12 },
      // sol çim alan
      { pts: [[-60, 64], [-44, 60], [-30, 62], [-16, 68]], w: 3.2, kind: 'red' },
      { pts: [[-62, 70], [-46, 67], [-32, 69], [-20, 74]], w: 3.6, kind: 'yellow' },
      { pts: [[-58, 78], [-40, 76], [-24, 80]], w: 2.4, kind: 'shrub' },
      { pts: [[-12, 70], [-7, 84], [-6, 110]], w: 0.8, kind: 'orange' },
      { pts: [[-70, 54], [-40, 52], [-28, 55]], w: 2, kind: 'yellow' },
      // sağ çim alan
      { pts: [[16, 66], [30, 61], [46, 60], [64, 62]], w: 2.8, kind: 'red' },
      { pts: [[40, 70], [56, 69], [70, 72]], w: 2.6, kind: 'yellow' },
      { pts: [[12, 70], [7, 84], [6, 110]], w: 0.8, kind: 'orange' },
      // bina önü şerit tarhlar (cephe boyunca)
      { pts: [[-52, 22], [-35, 23.5], [-22, 24.2]], w: 2.2, kind: 'shrub' },
      { pts: [[22, 24.2], [35, 23.5], [52, 22]], w: 2.2, kind: 'shrub' },
      { pts: [[-14, 23.6], [-7, 23.8]], w: 1.2, kind: 'yellow' },
      { pts: [[7, 23.8], [14, 23.6]], w: 1.2, kind: 'yellow' },
    ]
    return bedItems(beds)
  }, [])
  return (
    <group>
      <Instanced geo={sphere} mat={m.flower} items={flowers} />
    </group>
  )
}

/** Adanın önündeki korten terminal tabelası (fotoğraf). */
function SignMonolith() {
  const m = materials()
  return (
    <group position={[0, 0.12, ISLAND.cz + ISLAND.hd - 1.1]}>
      <mesh position={[0, 1.0, 0]} material={m.corten} castShadow>
        <boxGeometry args={[3.6, 2.0, 0.7]} />
      </mesh>
      <mesh position={[0, 1.15, 0.36]} material={m.signFace}>
        <planeGeometry args={[2.4, 0.9]} />
      </mesh>
    </group>
  )
}

/** Giriş yanındaki şemsiye, ısıtıcılar ve saksılar (fotoğraf). */
function EntranceFurniture() {
  const m = materials()
  return (
    <group>
      <group position={[10.4, 0, 23.0]}>
        <mesh position={[0, 1.4, 0]} material={m.steel}>
          <cylinderGeometry args={[0.05, 0.05, 2.8, 8]} />
        </mesh>
        <mesh position={[0, 2.75, 0]} rotation={[0, Math.PI / 4, 0]} material={m.parasol} castShadow>
          <coneGeometry args={[2.6, 0.7, 4, 1]} />
        </mesh>
        {[[-0.9, 0.6], [0.9, 0.6], [0, -0.9]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.45, z]} material={m.darkWall} castShadow>
            <boxGeometry args={[0.5, 0.9, 0.5]} />
          </mesh>
        ))}
        <mesh position={[0, 0.38, 0]} material={m.darkWall}>
          <cylinderGeometry args={[0.45, 0.45, 0.05, 20]} />
        </mesh>
      </group>
      {[[7.4, 23.4], [13.2, 22.8], [16.5, 21.9]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.1, 0]} material={m.steel}>
            <cylinderGeometry args={[0.07, 0.22, 2.2, 12]} />
          </mesh>
          <mesh position={[0, 2.35, 0]} material={m.steel} castShadow>
            <coneGeometry args={[0.55, 0.3, 16]} />
          </mesh>
        </group>
      ))}
      {[[-11.5, 22.4], [-14.0, 20.6], [6.6, 24.6]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.45, z]} material={m.corten} castShadow>
          <cylinderGeometry args={[0.42, 0.34, 0.9, 20]} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- araçlar ----------

/** Otoparktaki araçlar: üç gövde tipi, tipe göre tek seferde çizilir. */
function ParkedCars() {
  const m = materials()
  const gruplar = useMemo(() => {
    const colors = ['#141618', '#e7e7e5', '#5c6066', '#1f2a36', '#2b2b2b', '#8a8d90'], yerler: Record<Tasit, { m: THREE.Matrix4; c: THREE.Color }[]> = { sedan: [], arazi: [], transfer: [] }
    seed = 42
    let n = 0
    for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) if (rnd() > 0.25) {
      const c = new THREE.Color(colors[Math.floor(rnd() * colors.length)]), k = n++, tur: Tasit = k % 7 === 3 ? 'transfer' : k % 3 === 1 ? 'arazi' : 'sedan'
      yerler[tur].push({ m: new THREE.Matrix4().makeRotationY((k % 2 ? Math.PI : 0) + Math.sin(k * 7.3) * 0.025).setPosition(-114 + i * 3.1 + Math.sin(k * 3.1) * 0.12, 0.03, 6 + row * 9 + (row % 2 ? 0 : 0.5) + Math.sin(k * 5.7) * 0.2), c })
    }
    const kume = new Map<Tasit, THREE.InstancedMesh[]>()
    const mat = aracMalzemeleri(), boya = mat.boya.clone() as THREE.MeshPhysicalMaterial
    boya.color.set('#ffffff'); boya.metalness = 0.35; boya.roughness = 0.3
    const far = new THREE.MeshStandardMaterial({ color: '#cfd3d6', roughness: 0.2 }), stop = new THREE.MeshStandardMaterial({ color: '#6d1414', roughness: 0.3 }) // park hâlinde ışıklar kapalı
    const hepsi = (Object.keys(yerler) as Tasit[]).flatMap((tur) => tasitParcalari(tur, 1).map((p) => {
      const im = new THREE.InstancedMesh(p.geo, p.mat === 'boya' ? boya : p.mat === 'far' ? far : p.mat === 'stop' ? stop : mat[p.mat], yerler[tur].length)
      yerler[tur].forEach((y, i) => { im.setMatrixAt(i, y.m); if (p.mat === 'boya') im.setColorAt(i, y.c) })
      im.castShadow = !!p.shadow; im.receiveShadow = true; im.computeBoundingSphere()
      kume.set(tur, [...(kume.get(tur) ?? []), im])
      return im
    }))
    // oyuncu binince otoparktaki örneği gizlenir
    const e = new THREE.Euler(), sifir = new THREE.Matrix4().makeScale(0, 0, 0)
    otopark.length = 0
    for (const tur of Object.keys(yerler) as Tasit[]) yerler[tur].forEach((y, i) => {
      const p = new THREE.Vector3().setFromMatrixPosition(y.m); e.setFromRotationMatrix(y.m, 'YXZ')
      otopark.push({ x: p.x, z: p.z, yon: e.y, tur, renk: `#${y.c.getHexString()}`, alindi: false, gizle: (g) => { for (const im of kume.get(tur)!) { im.setMatrixAt(i, g ? sifir : y.m); im.instanceMatrix.needsUpdate = true } } })
    })
    return hepsi
  }, [])
  return (
    <group>
      <mesh position={[-95, 0.03, 19]} rotation={[-Math.PI / 2, 0, 0]} material={m.asphalt} receiveShadow>
        <planeGeometry args={[50, 42]} />
      </mesh>
      {gruplar.map((g, i) => <primitive key={i} object={g} />)}
    </group>
  )
}

// ---------- arazi ----------

/** Arkadaki yumuşak tepeler (fotoğrafta binanın arkasında yeşil yamaçlar). */
function Hills() {
  const m = materials()
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1600, 1600, 160, 160)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      p.setY(i, tepe(p.getX(i), p.getZ(i)))
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <>
      <mesh geometry={geo} material={m.grassFar} receiveShadow />
      {/* uçarken görünen uzak ova */}
      <mesh position={[0, -1.6, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.grassFar}><planeGeometry args={[7000, 7000]} /></mesh>
    </>
  )
}

export function Site() {
  const m = materials()
  const plaza = useMemo(() => {
    // binayı saran açık gri taş döşeme: cam hattından ~8 m dışarı, yol kenarına kadar (havadan video karesi)
    const s = new THREE.Shape()
    const pts: THREE.Vector2[] = []
    for (let i = 0; i <= 360; i++) {
      const a = (i / 360) * Math.PI * 2
      // her açı için lob çemberlerinin birleşiminin dış sınırı (merkezden ışın)
      let best = 0
      for (const l of [{ x: -33.8, z: -2, r: 25 }, { x: 0, z: 0, r: 27 }, { x: 29.3, z: 0.5, r: 25 }]) {
        const dx = Math.cos(a), dz = Math.sin(a)
        const b = dx * (0 - l.x) + dz * (0 - l.z)
        const c = l.x * l.x + l.z * l.z - l.r * l.r
        const disc = b * b - c
        if (disc > 0) best = Math.max(best, -b + Math.sqrt(disc))
      }
      // elips biçimli sıkıştırma: binanın önü yol kenarında biter
      let x = Math.cos(a) * best, z = Math.sin(a) * best
      z = Math.min(z, 28.5)
      pts.push(new THREE.Vector2(x, -z))
    }
    s.setFromPoints(pts)
    return s
  }, [])

  return (
    <group>
      <Hills />
      {/* yakın çim */}
      <mesh position={[0, -0.01, 60]} rotation={[-Math.PI / 2, 0, 0]} material={m.grass} receiveShadow>
        <planeGeometry args={[480, 240]} />
      </mesh>
      {/* apron (kuzey) */}
      <mesh position={[0, 0.0, -115]} rotation={[-Math.PI / 2, 0, 0]} material={m.apron} receiveShadow>
        <planeGeometry args={[480, 180]} />
      </mesh>
      <Flat shape={plaza} y={0.002} mat={m.paving} />
      <Roads />
      <Bollards />
      <Planting />
      <SignMonolith />
      <EntranceFurniture />
      <ParkedCars />
      {/* otoparkın kuzeyindeki gölgelikli yapı */}
      <mesh position={[-94, 2.4, -10]} material={m.darkWall} castShadow>
        <boxGeometry args={[40, 4.8, 10]} />
      </mesh>
      <mesh position={[-94, 5.0, -10]} material={m.corten} castShadow>
        <boxGeometry args={[46, 0.35, 15]} />
      </mesh>
      {/* hangar (doğu), 40.000 m² hangar alanının temsili bir parçası */}
      <mesh position={[210, 12, -150]} material={m.hangar} castShadow receiveShadow>
        <boxGeometry args={[90, 24, 110]} />
      </mesh>
      <HavaSahasi />
      <Ucaklar />
    </group>
  )
}
