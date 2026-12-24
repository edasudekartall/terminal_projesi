// Simülasyondaki araçlar: uzun şasi siyah sedan (logosuz) ve bagaj arabası.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Part { geo: THREE.BufferGeometry; mat: string; shadow?: boolean }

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
  const brass: THREE.BufferGeometry[] = [], deck: THREE.BufferGeometry[] = [], cases: THREE.BufferGeometry[] = [], tan: THREE.BufferGeometry[] = [], wheels: THREE.BufferGeometry[] = []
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
  cases.push(at(new RoundedBoxGeometry(0.46, 0.68, 0.26, 4, 0.04), -0.22, 0.57, 0.04))
  cases.push(at(new RoundedBoxGeometry(0.4, 0.56, 0.24, 4, 0.04), 0.24, 0.51, -0.06))
  tan.push(at(new RoundedBoxGeometry(0.5, 0.22, 0.3, 4, 0.06), 0.1, 0.34 + 0.6, 0.0, 0.3))
  const handle = new THREE.TorusGeometry(0.08, 0.012, 8, 20, Math.PI); tan.push(at(handle, 0.1, 1.05, 0, 0.3))
  return [
    { geo: merge(brass), mat: 'pirinc', shadow: true }, { geo: merge(deck), mat: 'kadife_yesil', shadow: true },
    { geo: merge(cases), mat: 'aluminyum', shadow: true }, { geo: merge(tan), mat: 'deri_taba', shadow: true },
    { geo: merge(wheels), mat: 'lastik' },
  ]
}

const sideProfile = (pts: [number, number][], depth: number, bevel: number) => {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24 })
  g.translate(0, 0, -depth / 2)
  g.rotateY(-Math.PI / 2) // uzunluk +z, genişlik x
  return g
}

/** Uzun şasi siyah lüks sedan; logosuz, krom dikey ızgara. Ön yüz +z. */
export function sedan(): Part[] {
  const curve = (p: [number, number][], n = 8): [number, number][] => {
    const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x, y, 0)))
    return c.getPoints(p.length * n).map((v) => [v.x, v.y])
  }
  const body = sideProfile(curve([
    [-2.66, 0.34], [-2.72, 0.62], [-2.62, 0.92], [-2.2, 1.0], [-1.85, 1.02], [1.3, 1.0], [2.2, 0.93], [2.66, 0.82], [2.72, 0.6], [2.66, 0.34],
    [2.2, 0.24], [-2.2, 0.24],
  ]), 1.82, 0.07)
  const cabin = sideProfile(curve([[-1.92, 0.98], [-1.55, 1.3], [-1.05, 1.47], [0.45, 1.49], [0.95, 1.32], [1.4, 0.98]]), 1.66, 0.04)
  const roof = sideProfile(curve([[-1.0, 1.44], [0.42, 1.46], [0.44, 1.52], [-1.02, 1.51]], 4), 1.5, 0.03)
  const pillar = sideProfile([[-0.32, 1.0], [-0.24, 1.0], [-0.24, 1.47], [-0.32, 1.47]], 1.7, 0.01)
  const chrome: THREE.BufferGeometry[] = []
  // ızgara: çerçeve ve dikey çubuklar
  chrome.push(at(new RoundedBoxGeometry(0.62, 0.36, 0.05, 3, 0.02), 0, 0.64, 2.75))
  const bars: THREE.BufferGeometry[] = []
  for (let k = -6; k <= 6; k++) bars.push(at(new THREE.BoxGeometry(0.016, 0.3, 0.03), k * 0.042, 0.64, 2.78))
  // yan krom pencere çizgisi ve eşik
  for (const s of [-1, 1]) {
    chrome.push(at(new THREE.BoxGeometry(0.02, 0.02, 3.3), s * 0.84, 1.0, -0.25))
    chrome.push(at(new THREE.BoxGeometry(0.02, 0.05, 3.6), s * 0.96, 0.33, -0.05))
  }
  chrome.push(at(new THREE.BoxGeometry(1.5, 0.05, 0.04), 0, 0.42, -2.76))
  const lights = [at(new RoundedBoxGeometry(0.42, 0.1, 0.06, 2, 0.02), -0.62, 0.8, 2.72), at(new RoundedBoxGeometry(0.42, 0.1, 0.06, 2, 0.02), 0.62, 0.8, 2.72)]
  const tails = [at(new RoundedBoxGeometry(0.4, 0.09, 0.05, 2, 0.02), -0.6, 0.86, -2.74), at(new RoundedBoxGeometry(0.4, 0.09, 0.05, 2, 0.02), 0.6, 0.86, -2.74)]
  const tyres: THREE.BufferGeometry[] = [], rims: THREE.BufferGeometry[] = []
  for (const z of [-1.62, 1.72]) for (const s of [-1, 1]) {
    const t = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 32); t.rotateZ(Math.PI / 2); tyres.push(at(t, s * 0.84, 0.37, z))
    const r = new THREE.CylinderGeometry(0.25, 0.25, 0.02, 32); r.rotateZ(Math.PI / 2); rims.push(at(r, s * 0.975, 0.37, z))
  }
  return [
    { geo: merge([body, roof, pillar]), mat: 'arac_siyah', shadow: true }, { geo: cabin, mat: 'arac_cam', shadow: true },
    { geo: merge([...chrome, ...bars]), mat: 'krom', shadow: true }, { geo: merge(lights), mat: 'far' }, { geo: merge(tails), mat: 'stop' },
    { geo: merge(tyres), mat: 'lastik', shadow: true }, { geo: merge(rims), mat: 'jant' },
  ]
}


let cache: Record<string, THREE.Material> | null = null
export function aracMalzemeleri() {
  return (cache ??= {
    arac_siyah: new THREE.MeshPhysicalMaterial({ color: '#08090b', roughness: 0.18, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }),
    krom: new THREE.MeshStandardMaterial({ color: '#e8eaec', roughness: 0.08, metalness: 1, envMapIntensity: 2 }),
    arac_cam: new THREE.MeshPhysicalMaterial({ color: '#0d1114', roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 }),
    lastik: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 }),
    jant: new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.25, metalness: 0.95 }),
    far: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.15, emissive: '#fff4dd', emissiveIntensity: 0.6 }),
    stop: new THREE.MeshStandardMaterial({ color: '#7a1414', roughness: 0.3, emissive: '#c01818', emissiveIntensity: 0.4 }),
    pirinc: new THREE.MeshStandardMaterial({ color: '#c39a5f', roughness: 0.25, metalness: 1 }),
    kadife_yesil: new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.9 }),
    aluminyum: new THREE.MeshStandardMaterial({ color: '#b9bcbf', roughness: 0.3, metalness: 0.9 }),
    deri_taba: new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.5 }),
  })
}
