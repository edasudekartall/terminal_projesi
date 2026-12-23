import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
// Çevre: güneyden gelen yaklaşım yolu, bina önündeki halka yol ve çiçekli ada, korten babalar,
// terminal tabelası, giriş portalı, peyzaj, otopark, apron, jetler ve arka plandaki tepeler.
// Yerleşim, binanın yoldan çekilmiş fotoğrafından ve sunum s.12, s.17'den görsel yorumdur.

import { useMemo } from 'react'
import * as THREE from 'three'
import { insideBuilding } from '../shell/roof'
import { materials } from './materials'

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

// ---------- giriş portalı ----------

/** Orta lobun önündeki bakır çerçeveli giriş: oval kesitli kalın bir bakır halka ve döner kapı. */
function EntrancePortal() {
  const m = materials()
  const geo = useMemo(() => {
    const W = 6.2, H = 6.4, R = 3.0, T = 0.9
    const outer = new THREE.Shape()
    outer.moveTo(-W, 0)
    outer.lineTo(-W, H - R)
    outer.quadraticCurveTo(-W, H, -W + R, H)
    outer.lineTo(W - R, H)
    outer.quadraticCurveTo(W, H, W, H - R)
    outer.lineTo(W, 0)
    outer.lineTo(W - T, 0)
    outer.lineTo(W - T, H - R)
    outer.quadraticCurveTo(W - T, H - T, W - R, H - T)
    outer.lineTo(-W + R, H - T)
    outer.quadraticCurveTo(-W + T, H - T, -W + T, H - R)
    outer.lineTo(-W + T, 0)
    outer.lineTo(-W, 0)
    const g = new THREE.ExtrudeGeometry(outer, { depth: 4.2, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 6, curveSegments: 32 })
    const p = g.attributes.position, uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / 1.7, p.getY(i) / 1.7)
    return g
  }, [])
  const doorGlass = useMemo(() => new THREE.CylinderGeometry(1.6, 1.6, 2.7, 40, 1, true), [])
  return (
    <group position={[0, 0, 18.6]}>
      <mesh geometry={geo} material={m.copper} castShadow receiveShadow />
      {/* portal içindeki cam cephe ve döner kapı */}
      <mesh position={[0, 2.8, 0.6]} material={m.glass}>
        <boxGeometry args={[10.4, 5.4, 0.05]} />
      </mesh>
      <group position={[0, 0, 2.2]}>
        <mesh position={[0, 1.35, 0]} geometry={doorGlass} material={m.glass} />
        <mesh position={[0, 2.85, 0]} material={m.copperEdge} castShadow>
          <cylinderGeometry args={[1.75, 1.75, 0.35, 40]} />
        </mesh>
        {[0, Math.PI / 2].map((r) => (
          <mesh key={r} position={[0, 1.35, 0]} rotation={[0, r, 0]} material={m.glass}>
            <boxGeometry args={[3.1, 2.6, 0.04]} />
          </mesh>
        ))}
      </group>
      {/* zeminde koyu paspas */}
      <mesh position={[0, 0.04, 3.6]} rotation={[-Math.PI / 2, 0, 0]} material={m.darkWall} receiveShadow>
        <planeGeometry args={[6, 2.4]} />
      </mesh>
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
      <group position={[9, 0, 22.5]}>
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
      {[[5.8, 22.0], [13.2, 22.2], [16.5, 21.6]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.1, 0]} material={m.steel}>
            <cylinderGeometry args={[0.07, 0.22, 2.2, 12]} />
          </mesh>
          <mesh position={[0, 2.35, 0]} material={m.steel} castShadow>
            <coneGeometry args={[0.55, 0.3, 16]} />
          </mesh>
        </group>
      ))}
      {[[-7.5, 22.6], [7.2, 22.6], [-11, 22.2]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.45, z]} material={m.corten} castShadow>
          <cylinderGeometry args={[0.42, 0.34, 0.9, 20]} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- araçlar ----------

function Car({ p, r = 0, color = '#111315', suv = false }: { p: [number, number, number]; r?: number; color?: string; suv?: boolean }) {
  const m = materials()
  const paint = useMemo(() => new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }), [color])
  const L = suv ? 5.0 : 4.7, W = 1.95, H = suv ? 0.95 : 0.75
  return (
    <group position={p} rotation={[0, r, 0]}>
      <mesh position={[0, 0.35 + H / 2, 0]} material={paint} castShadow>
        <boxGeometry args={[W, H, L]} />
      </mesh>
      <mesh position={[0, 0.35 + H + 0.33, -0.25]} material={m.carGlass} castShadow>
        <boxGeometry args={[W - 0.12, 0.66, L * 0.55]} />
      </mesh>
      <mesh position={[0, 0.35 + H + 0.68, -0.25]} material={paint}>
        <boxGeometry args={[W - 0.16, 0.05, L * 0.5]} />
      </mesh>
      {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz], i) => (
        <mesh key={i} position={[sx * (W / 2 - 0.08), 0.37, sz * (L / 2 - 0.85)]} rotation={[0, 0, Math.PI / 2]} material={m.tyre}>
          <cylinderGeometry args={[0.37, 0.37, 0.28, 18]} />
        </mesh>
      ))}
    </group>
  )
}

function ParkedCars() {
  const m = materials()
  const colors = ['#141618', '#e7e7e5', '#5c6066', '#1f2a36', '#2b2b2b', '#8a8d90']
  const cars: { x: number; z: number; c: string }[] = []
  seed = 42
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 13; i++) if (rnd() > 0.25) cars.push({ x: -114 + i * 3.1, z: 6 + row * 9 + (row % 2 ? 0 : 0.5), c: colors[Math.floor(rnd() * colors.length)] })
  return (
    <group>
      <mesh position={[-95, 0.03, 19]} rotation={[-Math.PI / 2, 0, 0]} material={m.asphalt} receiveShadow>
        <planeGeometry args={[50, 42]} />
      </mesh>
      {cars.map((c, i) => (
        <Car key={i} p={[c.x, 0.03, c.z]} r={Math.PI / 2 * 0 + (i % 2 ? Math.PI : 0)} color={c.c} />
      ))}
    </group>
  )
}

// ---------- uçaklar ----------

function jetGeometries() {
  // gövde: x ekseni boyunca döner profil (burun +x)
  const prof: [number, number][] = [[0.0, -9.6], [0.22, -9.5], [0.55, -8.4], [0.9, -6.6], [1.12, -4.2], [1.2, -2.0], [1.22, 2.5], [1.18, 4.8], [1.05, 6.4], [0.82, 7.7], [0.52, 8.7], [0.22, 9.35], [0.0, 9.6]]
  const body = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), 48)
  body.rotateZ(-Math.PI / 2); body.translate(0, 2.05, 0)
  // kanatlar: ok açılı, uçlarda winglet
  const wingShape = (sgn: number) => {
    const sh = new THREE.Shape()
    sh.moveTo(1.9, 0.8 * sgn); sh.lineTo(-1.9, 0.8 * sgn); sh.lineTo(-3.4, 10.2 * sgn); sh.lineTo(-2.1, 10.2 * sgn); sh.lineTo(1.9, 0.8 * sgn)
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 })
    g.rotateX(Math.PI / 2); g.rotateX(0.07 * sgn); g.translate(0, 1.45, 0)
    return g
  }
  // T kuyruk
  const fin = new THREE.Shape(); fin.moveTo(-6.2, 0); fin.lineTo(-9.4, 0); fin.lineTo(-10.0, 3.6); fin.lineTo(-8.7, 3.6); fin.lineTo(-6.2, 0)
  const finG = new THREE.ExtrudeGeometry(fin, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }); finG.translate(0, 2.7, -0.09)
  const stab = new THREE.Shape(); stab.moveTo(-8.6, 0); stab.lineTo(-10.0, 0); stab.lineTo(-10.6, 3.4); stab.lineTo(-9.8, 3.4); stab.lineTo(-8.6, 0)
  const stabs = [-1, 1].map((sgn) => { const g = new THREE.ExtrudeGeometry(stab, { depth: 0.12, bevelEnabled: false }); g.rotateX(Math.PI / 2 * sgn); g.translate(0, 6.25, 0); return g })
  // arka motorlar ve pilonlar
  const nac = new THREE.LatheGeometry([[0.0, -1.5], [0.42, -1.5], [0.6, -0.9], [0.66, 0.6], [0.6, 1.5], [0.5, 1.5], [0.5, 1.4], [0.0, 1.4]].map(([r, x]) => new THREE.Vector2(r, x)), 32)
  nac.rotateZ(-Math.PI / 2)
  const engines = [-1, 1].map((sgn) => { const g = nac.clone(); g.translate(-5.9, 2.75, 1.95 * sgn); return g })
  const pylons = [-1, 1].map((sgn) => { const g = new THREE.BoxGeometry(1.6, 0.18, 0.9); g.translate(-5.9, 2.7, 1.2 * sgn); return g })
  // pencereler ve kokpit camı
  const wins: THREE.BufferGeometry[] = []
  for (let k = 0; k < 9; k++) for (const sgn of [-1, 1]) {
    const g = new RoundedBoxGeometry(0.42, 0.34, 0.06, 2, 0.1); g.translate(-3.0 + k * 0.85, 2.3, 1.19 * sgn); wins.push(g)
  }
  const ws = new THREE.SphereGeometry(1, 24, 12, -0.9, 1.8, 1.0, 0.55); ws.scale(1.0, 0.9, 1.0); ws.rotateZ(-Math.PI / 2); ws.rotateY(Math.PI / 2); ws.translate(7.3, 2.05, 0)
  // iniş takımı
  const gear: THREE.BufferGeometry[] = [], tyres: THREE.BufferGeometry[] = []
  for (const [x, z] of [[6.6, 0], [-1.0, 1.7], [-1.0, -1.7]]) {
    const st = new THREE.CylinderGeometry(0.07, 0.07, 1.3, 8); st.translate(x, 1.0, z); gear.push(st)
    for (const dz of [-0.2, 0.2]) { const t = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 18); t.rotateX(Math.PI / 2); t.translate(x, 0.36, z + dz); tyres.push(t) }
  }
  // açık kapı ve merdiven (sol ön)
  const stairs: THREE.BufferGeometry[] = []
  for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(0.85, 0.06, 0.32); g.translate(6.0, 1.55 - i * 0.27, 1.5 + i * 0.3); stairs.push(g) }
  for (const dx of [-0.42, 0.42]) { const rail = new THREE.CylinderGeometry(0.025, 0.025, 2.2, 6); rail.rotateX(0.85); rail.translate(6.0 + dx, 1.6, 2.3); stairs.push(rail) }
  const mg = (arr: THREE.BufferGeometry[]) => mergeGeometries(arr.map((g) => (g.index ? g.toNonIndexed() : g)), false)!
  return {
    paint: mg([body, wingShape(-1), wingShape(1), finG, ...stabs, ...engines, ...pylons, ...stairs]),
    glass: mg([...wins, ws]), metal: mg(gear), tyre: mg(tyres),
  }
}

/** İş jeti (logosuz, beyaz). Burun +x yönünde. */
function Jet({ p, r = 0, s = 1 }: { p: [number, number, number]; r?: number; s?: number }) {
  const m = materials()
  const g = useMemo(jetGeometries, [])
  return (
    <group position={p} rotation={[0, r, 0]} scale={s}>
      <mesh geometry={g.paint} material={m.jet} castShadow receiveShadow />
      <mesh geometry={g.glass} material={m.carGlass} />
      <mesh geometry={g.metal} material={m.steel} castShadow />
      <mesh geometry={g.tyre} material={m.tyre} castShadow />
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
      const x = p.getX(i), z = p.getZ(i)
      const d = Math.hypot(x / 1.2, (z + 40) / 1.0)
      const fade = THREE.MathUtils.smoothstep(d, 260, 520)
      const n = Math.sin(x * 0.011) * Math.cos(z * 0.013) + 0.6 * Math.sin(x * 0.027 + z * 0.019) + 0.3 * Math.sin(x * 0.051 - z * 0.04)
      p.setY(i, -0.3 + fade * (18 + n * 16))
    }
    g.computeVertexNormals()
    return g
  }, [])
  return <mesh geometry={geo} material={m.grassFar} receiveShadow />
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
      for (const l of [{ x: -34.7, z: -1, r: 25 }, { x: 0, z: 0, r: 27 }, { x: 34.7, z: 1.5, r: 25 }]) {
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
      <EntrancePortal />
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
      <Jet p={[-20, 0, -78]} r={0.3} />
      <Jet p={[25, 0, -96]} r={-0.4} />
      <Jet p={[62, 0, -72]} r={Math.PI + 0.2} s={0.9} />
    </group>
  )
}
