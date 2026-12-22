// Binanın gerçek kabuğu (doğu lobu): ahşap tavanlı bakır çatı ve yere inen huni kolonlar.
// Biçim prototipteki tek yükseklik fonksiyonundan gelir (shell/roof.ts, görsel yorum).
// Maket görünümünde çatı, kameraya yakın yarısı kesilerek gösterilir.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { LOBES, type Lobe } from '../shell/building'
import { FUNNELS, FUNNEL_R0, SHELL_THICKNESS, baseHeight, insideBuilding, owner, rimRadius, shellHeight } from '../shell/roof'
import { woodCeilingTexture, woodSlatTexture } from './textures'
import { materials as extMats } from '../exterior/materials'
import { useApp } from '../store'

const PANEL = 1.7
export const cutPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0)

const roofMats = (() => {
  let m: ReturnType<typeof make> | null = null
  function make() {
    const wood = woodCeilingTexture().clone()
    wood.rotation = Math.PI / 2
    wood.repeat.set(1.7 / 3, 1.7 / 3)
    wood.needsUpdate = true
    const clip = [cutPlane]
    return {
      copper: (() => { const k = extMats().copper.clone(); k.clippingPlanes = clip; k.clipShadows = true; return k })(),
      wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62, clippingPlanes: clip, side: THREE.DoubleSide }),
      soffit: (() => { const k = extMats().copperSoffit.clone(); k.clippingPlanes = clip; k.side = THREE.DoubleSide; return k })(),
      edge: (() => { const k = extMats().copperEdge.clone(); k.clippingPlanes = clip; return k })(),
      funnelCopper: (() => { const k = extMats().copper.clone(); k.clippingPlanes = clip; k.side = THREE.FrontSide; return k })(),
      funnelWood: (() => { const t = woodSlatTexture().clone(); t.repeat.set(0.7, 0.35); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, side: THREE.BackSide }) })(),
    }
  }
  return () => (m ??= make())
})()

/** Gece ve gün batımında çatı altının sıcak parıltısı (0 = kapalı). */
export function setRoofGlow(k: number) {
  const m = roofMats()
  m.soffit.emissive.set('#ff8a34'); m.soffit.emissiveIntensity = 0.55 * k
  m.edge.emissive.set('#ff9a48'); m.edge.emissiveIntensity = 0.5 * k
  m.copper.emissive.set('#5a2408'); m.copper.emissiveIntensity = 0.25 * k
  m.funnelCopper.emissive.set('#ff8a34'); m.funnelCopper.emissiveIntensity = 0.35 * k
  m.wood.emissive.set('#ffb070'); m.wood.emissiveIntensity = 0.12 * k
  m.funnelWood.emissive.set('#ffb070'); m.funnelWood.emissiveIntensity = 0.15 * k
}

function roofGeometries(lobe: Lobe, index: number) {
  const seg = 240, rings = 60
  const top: number[] = [], bot: number[] = [], uv: number[] = [], own: number[] = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2
      const R = rimRadius(lobe, th)
      const r = R * (1 - Math.pow(1 - t, 1.6))
      const x = lobe.x + Math.cos(th) * r, z = lobe.z + Math.sin(th) * r
      const h = Math.max(0.05, shellHeight(x, z))
      top.push(x, h, z); bot.push(x, Math.max(0.02, h - SHELL_THICKNESS), z)
      uv.push((th * R) / PANEL, r / PANEL)
      own.push(owner(x, z))
    }
  }
  const W = seg + 1
  const idxTop: number[] = [], idxWood: number[] = [], idxSoffit: number[] = []
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * W + j, b = a + W
    if ([a, a + 1, b, b + 1].every((q) => own[q] !== index)) continue
    idxTop.push(a, a + 1, b, b, a + 1, b + 1)
    const cx = (top[a * 3] + top[(b + 1) * 3]) / 2, cz = (top[a * 3 + 2] + top[(b + 1) * 3 + 2]) / 2
    ;(insideBuilding(cx, cz) ? idxWood : idxSoffit).push(a, b, a + 1, b, b + 1, a + 1)
  }
  const topGeo = new THREE.BufferGeometry()
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(top, 3))
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  topGeo.setIndex(idxTop); topGeo.computeVertexNormals()
  const botGeo = new THREE.BufferGeometry()
  botGeo.setAttribute('position', new THREE.Float32BufferAttribute(bot, 3))
  botGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  botGeo.setIndex([...idxWood, ...idxSoffit])
  botGeo.addGroup(0, idxWood.length, 0); botGeo.addGroup(idxWood.length, idxSoffit.length, 1)
  botGeo.computeVertexNormals()
  const rim: number[] = [], rimIdx: number[] = []
  let v = 0
  const base = rings * W
  for (let j = 0; j < seg; j++) {
    const a = base + j, b = a + 1
    if (own[a] !== index && own[b] !== index) continue
    rim.push(top[a * 3], top[a * 3 + 1], top[a * 3 + 2], top[b * 3], top[b * 3 + 1], top[b * 3 + 2],
      bot[b * 3], bot[b * 3 + 1], bot[b * 3 + 2], bot[a * 3], bot[a * 3 + 1], bot[a * 3 + 2])
    rimIdx.push(v, v + 2, v + 1, v, v + 3, v + 2); v += 4
  }
  const rimGeo = new THREE.BufferGeometry()
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3))
  rimGeo.setIndex(rimIdx); rimGeo.computeVertexNormals()
  return { topGeo, botGeo, rimGeo }
}

function Funnel({ x, z }: { x: number; z: number }) {
  const m = roofMats()
  const geo = useMemo(() => {
    const B = baseHeight(x, z)
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(FUNNEL_R0 + 0.12, 0)]
    for (let i = 0; i <= 40; i++) {
      const y = (i / 40) * 0.62 * B
      pts.push(new THREE.Vector2(FUNNEL_R0 / Math.pow(1 - y / B, 1 / 1.25), Math.max(y, 0.04)))
    }
    const g = new THREE.LatheGeometry(pts, 72)
    const p = g.attributes.position, uvA = g.attributes.uv
    for (let i = 0; i < p.count; i++) uvA.setXY(i, (Math.atan2(p.getZ(i), p.getX(i)) * 3) / PANEL, p.getY(i) / PANEL)
    return g
  }, [x, z])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={geo} material={m.funnelCopper} castShadow receiveShadow />
      <mesh geometry={geo} material={m.funnelWood} receiveShadow />
    </group>
  )
}

/** Kesit düzlemi: kameraya bakan yarıyı gizler, uzak yarı (ahşap tavan) arka plan olur. */
function CutUpdater() {
  const { gl, controls } = useThree()
  useEffect(() => { gl.localClippingEnabled = true }, [gl])
  useFrame(({ camera }) => {
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target
    const cx = t ? t.x : 0, cz = t ? t.z : 0
    if (useApp.getState().roof === 'tam') { cutPlane.set(new THREE.Vector3(0, 1, 0), 1000); return }
    const dx = cx - camera.position.x, dz = cz - camera.position.z
    const l = Math.hypot(dx, dz) || 1
    const n = new THREE.Vector3(dx / l, 0, dz / l)
    // merkezin 3 m gerisinden kes: uzak yarı ve tepe görünür kalır
    cutPlane.set(n, -(n.x * cx + n.z * cz) - 2)
  })
  return null
}

function LobeRoof({ lobe, index }: { lobe: Lobe; index: number }) {
  const g = useMemo(() => roofGeometries(lobe, index), [lobe, index])
  const m = roofMats()
  return (
    <group>
      <mesh geometry={g.topGeo} material={m.copper} castShadow />
      <mesh geometry={g.botGeo} material={[m.wood, m.soffit]} receiveShadow />
      <mesh geometry={g.rimGeo} material={m.edge} />
    </group>
  )
}

export function ShellRoof() {
  const roof = useApp((s) => s.roof)
  if (roof === 'gizli') return <CutUpdater />
  return (
    <group>
      <CutUpdater />
      {LOBES.map((l, i) => <LobeRoof key={l.id} lobe={l} index={i} />)}
      {FUNNELS.map(([x, z], i) => <Funnel key={i} x={x} z={z} />)}
    </group>
  )
}

export { shellHeight, SHELL_THICKNESS }
