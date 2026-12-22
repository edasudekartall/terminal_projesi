// İç mekân: her bölge için mobilya ve ekipman. Konumlar planlardan (s.15–16),
// biçim ve malzeme renderlardan (s.4–11) alındı. Mobilya ölçüleri varsayımdır.

import { useMemo } from 'react'
import * as THREE from 'three'
import { LOBES, MEZZANINE_Y, ZONES, type Zone } from '../data/building'
import { SHELL_THICKNESS, shellHeight } from '../data/roof'
import { materials } from './materials'

const M = () => materials()

function Box({ p, s, mat, r = 0 }: { p: [number, number, number]; s: [number, number, number]; mat: THREE.Material; r?: number }) {
  return (
    <mesh position={p} rotation={[0, r, 0]} material={mat} castShadow receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  )
}

function Cyl({ p, r, h, mat, seg = 24 }: { p: [number, number, number]; r: number; h: number; mat: THREE.Material; seg?: number }) {
  return (
    <mesh position={p} material={mat} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, h, seg]} />
    </mesh>
  )
}

function Armchair({ p, r = 0, mat }: { p: [number, number, number]; r?: number; mat?: THREE.Material }) {
  const m = M()
  return (
    <group position={p} rotation={[0, r, 0]}>
      <Box p={[0, 0.22, 0]} s={[0.85, 0.44, 0.85]} mat={mat ?? m.fabric} />
      <Box p={[0, 0.6, -0.36]} s={[0.85, 0.5, 0.14]} mat={mat ?? m.fabric} />
    </group>
  )
}

function Sofa({ p, r = 0 }: { p: [number, number, number]; r?: number }) {
  const m = M()
  return (
    <group position={p} rotation={[0, r, 0]}>
      <Box p={[0, 0.22, 0]} s={[2.2, 0.44, 0.9]} mat={m.fabric} />
      <Box p={[0, 0.6, -0.38]} s={[2.2, 0.5, 0.14]} mat={m.fabric} />
    </group>
  )
}

function Table({ p, r = 0.45, h = 0.72 }: { p: [number, number, number]; r?: number; h?: number }) {
  const m = M()
  return (
    <group position={p}>
      <Cyl p={[0, h, 0]} r={r} h={0.05} mat={m.walnut} />
      <Cyl p={[0, h / 2, 0]} r={0.06} h={h} mat={m.gold} seg={8} />
    </group>
  )
}

function Tree({ p, s = 1 }: { p: [number, number, number]; s?: number }) {
  const m = M()
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.25, 0]} r={0.9} h={0.5} mat={m.stone} />
      <Cyl p={[0, 1.6, 0]} r={0.09} h={2.4} mat={m.trunk} seg={6} />
      <mesh position={[0, 3.2, 0]} material={m.leaf} castShadow>
        <icosahedronGeometry args={[1.3, 1]} />
      </mesh>
    </group>
  )
}

/** Odalar için kapalı hacim (WC, mescit, crew vb.): koyu ceviz duvarlı küçük blok. */
function Room({ p, s, mat }: { p: [number, number, number]; s: [number, number, number]; mat?: THREE.Material }) {
  const m = M()
  return <Box p={[p[0], p[1] + s[1] / 2, p[2]]} s={s} mat={mat ?? m.darkWall} />
}

/**
 * Batı lobundaki dairesel merdiven. Sunum s.8 renderında ahşap şerit; tamamlanmış
 * binanın fotoğraflarında ise çelik bir direğe bağlı beyaz taş konsol basamaklar
 * görülüyor. Fotoğraf esas alındı.
 */
function SpiralStair({ x, z }: { x: number; z: number }) {
  const m = M()
  const steps = 32
  return (
    <group position={[x, 0, z]}>
      <Cyl p={[0, (MEZZANINE_Y + 1.2) / 2, 0]} r={0.16} h={MEZZANINE_Y + 1.2} mat={m.steel} seg={12} />
      {Array.from({ length: steps }).map((_, i) => {
        const a = (i / steps) * Math.PI * 1.8
        const y = ((i + 1) / steps) * MEZZANINE_Y
        return (
          <mesh key={i} position={[Math.cos(a) * 1.1, y - 0.06, Math.sin(a) * 1.1]} rotation={[0, -a, 0]} material={m.stoneStep} castShadow>
            <boxGeometry args={[2.0, 0.1, 0.6]} />
          </mesh>
        )
      })}
    </group>
  )
}

/** Organik dış hat: lounge masaları ve avizeler için dalgalı kapalı eğri. */
function blobShape(r: number, seed: number) {
  const s = new THREE.Shape()
  const n = 48
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const rr = r * (1 + 0.22 * Math.sin(2 * a + seed) + 0.12 * Math.sin(3 * a + seed * 2))
    const px = Math.cos(a) * rr * 1.5
    const py = Math.sin(a) * rr
    if (i === 0) s.moveTo(px, py)
    else s.lineTo(px, py)
  }
  return s
}

/** Lounge'daki katmanlı pirinç masalar (fotoğraflar: kademeli, organik biçimli tezgâhlar). */
function SteppedTable({ p, seed, r = 1.1, rot = 0 }: { p: [number, number, number]; seed: number; r?: number; rot?: number }) {
  const m = M()
  const layers = useMemo(
    () => Array.from({ length: 6 }).map((_, i) => {
      const geo = new THREE.ExtrudeGeometry(blobShape(r * (0.55 + i * 0.09), seed), { depth: 0.15, bevelEnabled: false })
      geo.rotateX(-Math.PI / 2)
      return geo
    }),
    [r, seed],
  )
  const top = useMemo(() => {
    const geo = new THREE.ExtrudeGeometry(blobShape(r * 1.08, seed), { depth: 0.05, bevelEnabled: false })
    geo.rotateX(-Math.PI / 2)
    return geo
  }, [r, seed])
  return (
    <group position={p} rotation={[0, rot, 0]}>
      {layers.map((g, i) => (
        <mesh key={i} geometry={g} position={[0, i * 0.16, 0]} material={m.brass} castShadow />
      ))}
      <mesh geometry={top} position={[0, 1.0, 0]} material={m.stone} castShadow />
    </group>
  )
}

/** Lounge'daki dalgalı, katmanlı pirinç şerit avizeler (fotoğraflar). */
function WaveChandelier({ p, seed, r = 2.4 }: { p: [number, number, number]; seed: number; r?: number }) {
  const m = M()
  const rings = useMemo(
    () => Array.from({ length: 7 }).map((_, i) => {
      const pts = blobShape(r * (1 - i * 0.1), seed).getPoints(64).map((v) => new THREE.Vector3(v.x, 0, v.y))
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.05, 4, true)
    }),
    [r, seed],
  )
  return (
    <group position={p}>
      {rings.map((g, i) => (
        <mesh key={i} geometry={g} position={[0, -i * 0.32, 0]} material={i % 2 ? m.warmLight : m.brass} />
      ))}
    </group>
  )
}

/** Bar üstündeki kafes sarkıt kümeleri (s.4). */
function CagePendants({ p, n = 9 }: { p: [number, number, number]; n?: number }) {
  const m = M()
  const items = useMemo(
    () => Array.from({ length: n }).map((_, i) => ({ x: Math.cos(i * 2.4) * (0.6 + (i % 3)), z: Math.sin(i * 2.4) * (0.6 + (i % 3)), l: 0.6 + (i % 4) * 0.35 })),
    [n],
  )
  return (
    <group position={p}>
      {items.map((it, i) => (
        <mesh key={i} position={[it.x, -it.l / 2, it.z]} material={m.warmLight}>
          <cylinderGeometry args={[0.18, 0.18, it.l, 10, 1, true]} />
        </mesh>
      ))}
    </group>
  )
}

function ZoneFurniture({ zone }: { zone: Zone }) {
  const m = M()
  const y = zone.floor === 'mezzanine' ? MEZZANINE_Y : 0
  const { x, z } = zone
  switch (zone.kind) {
    case 'reception':
      return (
        <group position={[x, y, z]}>
          <mesh position={[0, 0.55, 0]} rotation={[0, 0.6, 0]} material={m.walnut} castShadow>
            <cylinderGeometry args={[2.4, 2.4, 1.1, 32, 1, false, 0, Math.PI]} />
          </mesh>
          <Box p={[0, 1.12, 0]} s={[0.4, 0.04, 0.3]} mat={m.screen} />
        </group>
      )
    case 'checkin':
      return (
        <group position={[x, y, z]}>
          {[-2.4, 0, 2.4].map((dx) => (
            <group key={dx}>
              <Box p={[dx, 0.55, 0]} s={[1.8, 1.1, 0.8]} mat={m.oak} />
              <Box p={[dx, 1.15, 0]} s={[0.5, 0.05, 0.35]} mat={m.screen} />
            </group>
          ))}
        </group>
      )
    case 'security':
      return (
        <group position={[x, y, z]}>
          {[-1.5, 1.5].map((dx) => (
            <group key={dx} position={[dx, 0, 0]}>
              <Box p={[-0.45, 1.1, 0]} s={[0.12, 2.2, 0.5]} mat={m.steel} />
              <Box p={[0.45, 1.1, 0]} s={[0.12, 2.2, 0.5]} mat={m.steel} />
              <Box p={[0, 2.2, 0]} s={[1.0, 0.12, 0.5]} mat={m.steel} />
            </group>
          ))}
          <Box p={[0, 0.6, 2]} s={[3.5, 1.2, 1.0]} mat={m.steel} />
        </group>
      )
    case 'passport':
    case 'customs':
      return (
        <group position={[x, y, z]}>
          {(zone.kind === 'customs' ? [0] : [-1.4, 1.4]).map((dx) => (
            <group key={dx}>
              <Box p={[dx, 0.6, 0]} s={[1.6, 1.2, 1.1]} mat={m.walnut} />
              <Box p={[dx, 1.6, 0.4]} s={[1.6, 0.9, 0.04]} mat={m.glass} />
            </group>
          ))}
        </group>
      )
    case 'dutyfree':
      return (
        <group position={[x, y, z]}>
          <mesh position={[0, 1.4, 0]} material={m.oak} castShadow>
            <cylinderGeometry args={[2.2, 2.2, 2.8, 24, 1, true]} />
          </mesh>
          <Cyl p={[0, 2.9, 0]} r={2.4} h={0.2} mat={m.oak} />
          <Table p={[3.5, 0, 1.5]} r={0.6} h={0.9} />
          <Table p={[-3.4, 0, -1.2]} r={0.6} h={0.9} />
        </group>
      )
    case 'cigar':
      return (
        <group position={[x, y, z]}>
          <Room p={[0, 0, -2.4]} s={[5, 3, 0.2]} />
          <Box p={[0, 1.2, -2.2]} s={[4, 2, 0.2]} mat={m.warmLight} />
          <Armchair p={[-1, 0, 0]} r={0.3} mat={m.red} />
          <Armchair p={[1.2, 0, 0.3]} r={-0.4} mat={m.red} />
          <Table p={[0.1, 0, 0.6]} r={0.35} h={0.5} />
        </group>
      )
    case 'bar':
    case 'restaurant': {
      const tables = zone.kind === 'restaurant' ? 6 : 4
      return (
        <group position={[x, y, z]}>
          {zone.kind === 'bar' && (
            <mesh position={[0, 0.55, 0]} material={m.walnut} castShadow>
              <torusGeometry args={[2.6, 0.45, 8, 40, Math.PI * 1.3]} />
            </mesh>
          )}
          {Array.from({ length: tables }).map((_, i) => {
            const a = (i / tables) * Math.PI * 2
            const rr = zone.kind === 'bar' ? 5 : 3.2
            return (
              <group key={i} position={[Math.cos(a) * rr, 0, Math.sin(a) * rr]}>
                <Table p={[0, 0, 0]} />
                <Armchair p={[0.9, 0, 0]} r={-Math.PI / 2} mat={m.leather} />
                <Armchair p={[-0.9, 0, 0]} r={Math.PI / 2} mat={m.leather} />
              </group>
            )
          })}
          {zone.kind === 'bar' && zone.floor === 'ground' && <CagePendants p={[0, 6.4, 0]} n={12} />}
        </group>
      )
    }
    case 'stair':
      return zone.id === 'stair-west' ? <SpiralStair x={x} z={z} /> : (
        <group position={[x, 0, z]}>
          <Room p={[0, 0, 0]} s={[2.6, MEZZANINE_Y + 3, 2.6]} mat={m.stone} />
        </group>
      )
    case 'waiting':
      return (
        <group position={[x, y, z]}>
          <Sofa p={[0, 0, 0]} r={0.4} />
          <Sofa p={[2.8, 0, 1.5]} r={-0.6} />
          <Room p={[-3.5, 0, 2.5]} s={[3, 3, 2.5]} />
        </group>
      )
    case 'wc':
    case 'prayer':
    case 'crew':
      return (
        <group position={[x, y, z]}>
          <Room p={[0, 0, 0]} s={[3.6, 3, 3]} />
        </group>
      )
    case 'baggage':
      return (
        <group position={[x, y, z]}>
          <Box p={[0, 0.9, 0]} s={[2.2, 1.8, 1.4]} mat={m.steel} />
          <Box p={[-2.6, 0.45, 0]} s={[3, 0.15, 0.9]} mat={m.screen} />
          <Box p={[2.6, 0.45, 0]} s={[3, 0.15, 0.9]} mat={m.screen} />
          <Room p={[0, 0, 3]} s={[6, 3, 0.2]} mat={m.stone} />
        </group>
      )
    case 'lounge':
      return (
        <group position={[x, y, z]}>
          <SteppedTable p={[-2.6, 0, -1.6]} seed={0.4} rot={0.3} />
          <SteppedTable p={[2.2, 0, -2.4]} seed={1.7} rot={-0.4} />
          <SteppedTable p={[2.6, 0, 2.2]} seed={2.9} rot={0.9} />
          <SteppedTable p={[-2.2, 0, 2.6]} seed={4.1} rot={-0.2} r={0.9} />
          {[[-4.2, -1.6], [-1.0, -1.4], [0.6, -3.6], [3.9, -2.4], [4.2, 2.0], [1.0, 2.4], [-3.8, 2.8], [-0.6, 3.6]].map(([dx, dz], i) => (
            <group key={i} position={[dx, 0, dz]}>
              <Cyl p={[0, 0.38, 0]} r={0.05} h={0.76} mat={m.steel} seg={6} />
              <Box p={[0, 0.8, 0]} s={[0.45, 0.08, 0.45]} mat={m.green} />
            </group>
          ))}
          <WaveChandelier p={[-2.4, 5.4, -1.4]} seed={0.8} />
          <WaveChandelier p={[2.6, 5.9, 0.6]} seed={2.2} r={3} />
          <WaveChandelier p={[-0.4, 5.0, 3.0]} seed={3.6} r={1.6} />
        </group>
      )
    case 'suite':
      return (
        <group position={[x, y, z]}>
          <Sofa p={[0, 0, 0]} />
          <Armchair p={[1.4, 0, 1.4]} r={-2.4} mat={m.woven} />
          <Table p={[0, 0, 1.2]} r={0.5} h={0.4} />
          <mesh position={[0, 2.6, 0.5]} rotation={[Math.PI / 2, 0, 0]} material={m.warmLight}>
            <torusGeometry args={[0.7, 0.03, 6, 32]} />
          </mesh>
        </group>
      )
    case 'meeting':
      return (
        <group position={[x, y, z]}>
          <Box p={[0, 0.74, 0]} s={[4.2, 0.06, 1.3]} mat={m.walnut} />
          {[-1.5, -0.5, 0.5, 1.5].flatMap((dx) => [
            <Armchair key={`a${dx}`} p={[dx, 0, 1.1]} r={Math.PI} />,
            <Armchair key={`b${dx}`} p={[dx, 0, -1.1]} />,
          ])}
        </group>
      )
    case 'spa':
      return (
        <group position={[x, y, z]}>
          {[-1.6, 0, 1.6].map((dx) => (
            <Box key={dx} p={[dx, 0.35, 0]} s={[0.8, 0.5, 2]} mat={m.fabric} />
          ))}
          <Room p={[0, 0, -2]} s={[5, 3, 0.2]} mat={m.oak} />
        </group>
      )
    case 'terrace':
      return (
        <group position={[x, y, z]}>
          <Armchair p={[0, 0, 0]} />
          <Armchair p={[1.4, 0, 0.4]} r={-0.5} />
          <Table p={[0.7, 0, 1.0]} r={0.35} h={0.45} />
        </group>
      )
    case 'gate':
      return (
        <group position={[x, y, z]}>
          <Box p={[0, 1.4, 0]} s={[4, 2.8, 0.1]} mat={m.glass} />
          <Box p={[0, 2.85, 0]} s={[4.2, 0.12, 0.2]} mat={m.gold} />
        </group>
      )
    default:
      return null
  }
}

/** Renderlarda görülen fırçalanmış altın kolonlar (s.4, s.9). Konumlar varsayım. */
function Columns() {
  const m = M()
  const center = LOBES.find((l) => l.id === 'center')!
  const pts: [number, number][] = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3
    pts.push([center.x + Math.cos(a) * 11, center.z + Math.sin(a) * 11])
  }
  pts.push([-27, -2], [-24, 2], [28, -3], [34, -5])
  return (
    <group>
      {pts.map(([x, z], i) => {
        const h = Math.max(1, shellHeight(x, z) - SHELL_THICKNESS)
        return (
          <mesh key={i} position={[x, h / 2, z]} material={m.gold} castShadow>
            <cylinderGeometry args={[0.45, 0.45, h, 24]} />
          </mesh>
        )
      })}
    </group>
  )
}

/** İç bahçeler: orta hacimde ağaçlar (s.5, s.12). Konumlar kuşbakışından yorum. */
function InteriorGarden() {
  const pts: [number, number, number][] = [
    [-6, 0, -9], [-3, 0, 1], [5, 0, -6], [9, 0, 2], [-9, 0, 9], [12, 0, -9], [-14, 0, -4], [7, 0, 10],
  ]
  return (
    <group>
      {pts.map((p, i) => (
        <Tree key={i} p={p} s={0.9 + (i % 3) * 0.15} />
      ))}
    </group>
  )
}

export function Interior({ floor }: { floor: string }) {
  const zones = ZONES.filter((z) => z.floor === 'ground' || (z.floor === 'mezzanine' && floor !== 'ground' && floor !== 'basement'))
  return (
    <group>
      {zones.map((z) => (
        <ZoneFurniture key={z.id} zone={z} />
      ))}
      <Columns />
      <InteriorGarden />
    </group>
  )
}
