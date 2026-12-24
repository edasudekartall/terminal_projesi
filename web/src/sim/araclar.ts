// Simülasyondaki araçlar: uzun şasi siyah sedan, apronda transfer aracı (ikisi de logosuz) ve bagaj arabası.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useApp } from '../store'
import type { AgentView } from './simStore'
import { tasit, tasitParcalari, type Part, type Tasit } from './tasit'

export type { Part }

const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g }))!

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(...s),
  )
  return g.clone().applyMatrix4(m)
}

export function bellCart(): Part[] {
  const brass: THREE.BufferGeometry[] = [], deck: THREE.BufferGeometry[] = [], cases: THREE.BufferGeometry[] = [], tan: THREE.BufferGeometry[] = [], serit: THREE.BufferGeometry[] = [], wheels: THREE.BufferGeometry[] = []
  deck.push(at(new RoundedBoxGeometry(1.08, 0.06, 0.62, 3, 0.02), 0, 0.2, 0))
  brass.push(at(new RoundedBoxGeometry(1.12, 0.05, 0.66, 3, 0.02), 0, 0.15, 0))
  for (const x of [-0.5, 0.5]) for (const z of [-0.26, 0.26]) {
    const up = new THREE.CylinderGeometry(0.016, 0.016, 1.62, 12); brass.push(at(up, x, 1.0, z))
    const w = new THREE.CylinderGeometry(0.05, 0.05, 0.035, 18); w.rotateX(Math.PI / 2); wheels.push(at(w, x, 0.06, z))
  }
  for (const x of [-0.5, 0.5]) {
    const arc = new THREE.TorusGeometry(0.26, 0.016, 10, 32, Math.PI); arc.rotateY(Math.PI / 2); brass.push(at(arc, x, 1.81, 0))
    const bar = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 10); bar.rotateX(Math.PI / 2); brass.push(at(bar, x, 0.75, 0))
  }
  const top = new THREE.CylinderGeometry(0.016, 0.016, 1.0, 12); top.rotateZ(Math.PI / 2); brass.push(at(top, 0, 2.07, 0))
  // tekerlekli bavullar: oluklu gövde, orta fermuar, çekme kolu
  const bavul = (x: number, z: number, w: number, h: number, d: number) => {
    const y = 0.23 + h / 2 + 0.03
    cases.push(at(new RoundedBoxGeometry(w, h, d, 4, 0.045), x, y, z))
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) cases.push(at(new RoundedBoxGeometry(0.018, h - 0.1, 0.012, 2, 0.005), x - w / 2 + 0.07 + (i * (w - 0.14)) / 6, y, z + s * (d / 2 + 0.002)))
    serit.push(at(new RoundedBoxGeometry(w + 0.004, h + 0.004, 0.012, 2, 0.005), x, y, z), at(new RoundedBoxGeometry(0.14, 0.022, 0.03, 2, 0.01), x, y + h / 2 + 0.03, z))
    for (const s of [-1, 1]) serit.push(at(new THREE.BoxGeometry(0.012, 0.03, 0.02), x + s * 0.062, y + h / 2 + 0.012, z), at(new THREE.SphereGeometry(0.022, 10, 8), x + s * (w / 2 - 0.05), 0.25, z + d / 2 - 0.05))
  }
  bavul(-0.23, 0.02, 0.44, 0.64, 0.27); bavul(0.25, -0.04, 0.38, 0.62, 0.24)
  tan.push(at(new RoundedBoxGeometry(0.5, 0.22, 0.3, 4, 0.06), 0.1, 1.02, 0.0, 0.3))
  const handle = new THREE.TorusGeometry(0.08, 0.012, 8, 20, Math.PI); tan.push(at(handle, 0.1, 1.13, 0, 0.3))
  return [
    { geo: merge(brass), mat: 'pirinc', shadow: true }, { geo: merge(deck), mat: 'kadife_yesil', shadow: true },
    { geo: merge(cases), mat: 'aluminyum', shadow: true, yuk: true }, { geo: merge(tan), mat: 'deri_taba', shadow: true, yuk: true },
    { geo: merge(serit), mat: 'lastik', yuk: true }, { geo: merge(wheels), mat: 'lastik' },
  ]
}

/** Uzun şasi siyah sedan; logosuz. Ön yüz +z. */
export const sedan = (): Part[] => tasitParcalari('sedan')

// ---------- hareketli araç ----------

interface Surus { turler: { tur: Tasit; grup: THREE.Group; teker: { yon: THREE.Group; don: THREE.Group; on: boolean; yan: number }[]; r: number; arka: number; dingil: number }[]; arka: THREE.Vector2; onceki: THREE.Vector2; sim: THREE.Vector2; aci: number; ilk: boolean }
const surusler = new WeakMap<THREE.Object3D, Surus>()
/** Bu çizginin kuzeyi apron: misafiri orada transfer aracı taşır. */
const APRON_Z = -14

/** Parçalar bir araca mı ait (bagaj arabasının boyalı gövdesi yok). */
export const aracMi = (parts: Part[]) => parts.some((p) => p.mat === 'boya')

/** Aynı noktada bekleyen araçlardan yalnız biri çizilir. */
export function ustUste(a: AgentView, hepsi: AgentView[]) {
  return a.kind === 3 && !a.moving && hepsi.some((b) => b.kind === 3 && b.id < a.id && !b.moving && Math.hypot(a.x - b.x, a.z - b.z) < 0.6)
}

/** Tekerleği dönen araç; `aracSur` ile sürülür. */
export function aracGrubu(secilen: readonly Tasit[] = ['sedan', 'transfer'], renk: string | null = null) {
  const kok = new THREE.Group(), m = renk ? { ...aracMalzemeleri(), boya: renkliBoya(renk) } : aracMalzemeleri()
  const agYap = (p: Part, ust: THREE.Object3D, grup: THREE.Object3D) => {
    const ag = new THREE.Mesh(p.geo, m[p.mat]); ag.castShadow = !!p.shadow; ag.receiveShadow = true
    ag.raycast = (r, i) => { if (kok.visible && grup.visible) THREE.Mesh.prototype.raycast.call(ag, r, i) } // görünmeyen araç tıklanmasın
    ust.add(ag)
  }
  const turler = secilen.map((tur) => {
    const t = tasit(tur), grup = new THREE.Group(); kok.add(grup)
    for (const p of t.govde) agYap(p, grup, grup)
    const teker = t.olcu.dingil.flatMap((z, i) => [-1, 1].map((yan) => {
      const yon = new THREE.Group(), don = new THREE.Group(); yon.position.set(yan * t.olcu.iz, t.olcu.teker, z); don.rotation.y = yan < 0 ? Math.PI : 0; yon.add(don); grup.add(yon)
      const doner = new THREE.Group(); don.add(doner); for (const p of t.teker) agYap(p, doner, grup)
      return { yon, don: doner, on: i === 1, yan }
    }))
    return { tur, grup, teker, r: t.olcu.teker, arka: -t.olcu.dingil[0], dingil: t.olcu.dingil[1] - t.olcu.dingil[0] }
  })
  surusler.set(kok, { turler, arka: new THREE.Vector2(), onceki: new THREE.Vector2(), sim: new THREE.Vector2(), aci: 0, ilk: true })
  return kok
}

const boyalar = new Map<string, THREE.Material>()
function renkliBoya(renk: string) {
  let b = boyalar.get(renk) as THREE.MeshPhysicalMaterial | undefined
  if (!b) { b = aracMalzemeleri().boya.clone() as THREE.MeshPhysicalMaterial; b.color.set(renk); b.metalness = 0.35; b.roughness = 0.3; boyalar.set(renk, b) }
  return b
}
/** Oyuncunun arabası: tek gövde, kendi rengi. */
export function aracKur(tur: Tasit, renk: string | null) { const kok = aracGrubu([tur], renk); kok.rotation.order = 'YXZ'; return kok }
/** Oyuncunun arabasını sürüş durumuna göre yerleştirir. */
export function aracCiz(kok: THREE.Group, t: { x: number; y: number; z: number; yon: number; yunus: number; yat: number; kir: number; yol: number }) {
  kok.position.set(t.x, t.y + 0.02, t.z); kok.rotation.set(-t.yunus, t.yon, t.yat)
  const g = surusler.get(kok)!.turler[0]
  for (const k of g.teker) { k.don.rotation.x += (k.yan < 0 ? -1 : 1) * (t.yol / g.r); if (k.on) k.yon.rotation.y = t.kir }
}

/** Aracı simülasyonun verdiği yere götürür: arka dingil önü izler, ön tekerlek kırılır, tekerlekler gidilen yol kadar döner. */
export function aracSur(kok: THREE.Group, a: { x: number; z: number; heading: number }) {
  const s = surusler.get(kok)
  if (!s) { kok.position.set(a.x, 0, a.z); kok.rotation.y = a.heading; return }
  const tur = a.z < APRON_Z ? 'transfer' : 'sedan', t = s.turler.find((x) => x.tur === tur)!
  for (const x of s.turler) x.grup.visible = x === t
  const yol = Math.hypot(a.x - s.sim.x, a.z - s.sim.y)
  if (s.ilk || yol > 25) { s.arka.set(a.x - Math.sin(a.heading) * t.arka, a.z - Math.cos(a.heading) * t.arka); s.ilk = false }
  else if (yol < 1e-4) return
  s.sim.set(a.x, a.z)
  const once = kok.rotation.y, dx = a.x - s.arka.x, dz = a.z - s.arka.y, d = Math.hypot(dx, dz)
  const yon = d > 0.01 ? Math.atan2(dx, dz) : a.heading
  s.arka.set(a.x - Math.sin(yon) * t.arka, a.z - Math.cos(yon) * t.arka)
  kok.position.set(a.x, 0, a.z); kok.rotation.y = yon
  if (yol > 25) return
  const fark = Math.atan2(Math.sin(yon - once), Math.cos(yon - once)), kir = THREE.MathUtils.clamp(Math.atan2(fark * t.dingil, Math.max(0.02, yol)), -0.6, 0.6)
  s.aci += (kir - s.aci) * Math.min(1, yol * 0.8)
  for (const k of t.teker) { k.don.rotation.x += (k.yan < 0 ? -1 : 1) * (yol / t.r); if (k.on) k.yon.rotation.y = s.aci }
}

let cache: Record<string, THREE.Material> | null = null
export function aracMalzemeleri() {
  if (cache) return cache
  cache = {
    boya: new THREE.MeshPhysicalMaterial({ color: '#08090b', roughness: 0.18, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }),
    krom: new THREE.MeshStandardMaterial({ color: '#e8eaec', roughness: 0.08, metalness: 1, envMapIntensity: 2 }),
    cam: new THREE.MeshPhysicalMaterial({ color: '#0d1114', roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 }),
    lastik: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }),
    jant: new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.25, metalness: 0.95 }),
    jant_ic: new THREE.MeshStandardMaterial({ color: '#4a4d50', roughness: 0.45, metalness: 0.8 }),
    siyah: new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.5 }),
    plaka: new THREE.MeshStandardMaterial({ color: '#e9e9e6', roughness: 0.5 }),
    far_cam: new THREE.MeshPhysicalMaterial({ color: '#15181b', roughness: 0.08, metalness: 0.4, clearcoat: 1, envMapIntensity: 1.3 }),
    far: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.15, emissive: '#fff4dd', emissiveIntensity: 0.6 }),
    stop: new THREE.MeshStandardMaterial({ color: '#7a1414', roughness: 0.3, emissive: '#c01818', emissiveIntensity: 0.4 }),
    pirinc: new THREE.MeshStandardMaterial({ color: '#c39a5f', roughness: 0.25, metalness: 1 }),
    kadife_yesil: new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.9 }),
    aluminyum: new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.3, metalness: 0.9 }),
    deri_taba: new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.5 }),
  }
  // hava kararınca farlar ve stoplar yanar
  const far = cache.far as THREE.MeshStandardMaterial, stop = cache.stop as THREE.MeshStandardMaterial
  const yak = (isik: string) => { const g = isik === 'gece' ? 1 : isik === 'gunbatimi' ? 0.5 : 0; far.emissiveIntensity = 0.7 + 3.3 * g; stop.emissiveIntensity = 0.35 + 1.4 * g }
  yak(useApp.getState().light); useApp.subscribe((s) => yak(s.light))
  return cache
}
