import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { MatName } from './materials'
import { arcBandShape, D2R, extrudeUp, hashRand, lathe, merge, roundedCylProfile, wallGeometry } from './geometry'

// Kodla üretilen mobilya modelleri. Yerel eksen: zemin merkezi orijin, ön yüz +z.
// Her model "parça" listesi döner; aynı türdeki eşyalar InstancedMesh ile çizilir.

export interface Part { geo: THREE.BufferGeometry; mat: MatName; shadow?: boolean }

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(...s),
  )
  return g.clone().applyMatrix4(m)
}

/** Tekli bukle koltuk (videodaki tekne koltuklar). */
export function tubChair(): Part[] {
  // Videodaki kova koltuk: alçak gövde, sarmalayan sırt, oturma minderi ve sırt yastığı
  const base = lathe(roundedCylProfile(0.37, 0, 0.38, 0.06), 40)
  const back = extrudeUp(arcBandShape(0, 0, 0.25, 0.39, 270 - 112, 270 + 112, 40), 0.34, 0.42, 0.05)
  const seat = at(lathe(roundedCylProfile(0.3, 0, 0.13, 0.055), 36), 0, 0.37, 0.03)
  const pillow = new RoundedBoxGeometry(0.42, 0.3, 0.12, 4, 0.05)
  const pil = at(pillow, 0, 0.66, -0.17, 0, -0.22)
  return [{ geo: merge([base, back, seat]), mat: 'bukle_krem', shadow: true }, { geo: pil, mat: 'bukle_krem', shadow: true }]
}

/** Orta sehpa: koyu taş tabla, genişleyen ayak. */
export function coffeeTable(): Part[] {
  const top = lathe(roundedCylProfile(0.45, 0.37, 0.42, 0.015), 48)
  const ped = lathe([[0, 0], [0.3, 0], [0.3, 0.015], [0.2, 0.06], [0.12, 0.16], [0.09, 0.3], [0.1, 0.37], [0, 0.37]], 40)
  return [{ geo: merge([top, ped]), mat: 'koyu_tas', shadow: true }]
}

/** Heykelsi beyaz masa (trompet ayaklı, oval tabla). */
export function trumpetTable(): Part[] {
  const g = lathe([[0, 0], [0.34, 0], [0.33, 0.02], [0.2, 0.11], [0.12, 0.28], [0.075, 0.5], [0.08, 0.64], [0.16, 0.71],
    [0.42, 0.735], [0.5, 0.74], [0.505, 0.755], [0.48, 0.765], [0, 0.765]], 56)
  g.scale(1.4, 1, 0.9)
  return [{ geo: g, mat: 'beyaz_kompozit', shadow: true }]
}

/** Kademeli şampanya metal çalışma masası (sunum s.10). */
export function steppedDesk(): Part[] {
  const steps: [number, number, number][] = [[0.32, 0, 0.26], [0.42, 0.26, 0.42], [0.54, 0.42, 0.57], [0.66, 0.57, 0.71], [0.78, 0.71, 0.84], [0.88, 0.84, 0.97]]
  const body = merge(steps.map(([r, a, b]) => lathe(roundedCylProfile(r, a, b, 0.012, 2), 64)))
  const top = lathe(roundedCylProfile(0.95, 0.97, 1.01, 0.012, 3), 72)
  return [{ geo: body, mat: 'sampanya_metal', shadow: true }, { geo: top, mat: 'sampanya_ust', shadow: true }]
}

/** Yüksek tabure: yeşil kadife kabuk, siyah metal ayaklar. */
export function barStool(): Part[] {
  const seat = lathe([[0, 0.72], [0.18, 0.72], [0.215, 0.74], [0.225, 0.77], [0.21, 0.79], [0, 0.785]], 40)
  const back = extrudeUp(arcBandShape(0, 0, 0.17, 0.215, 270 - 70, 270 + 70, 24), 0.76, 0.24, 0.015)
  const legs: THREE.BufferGeometry[] = []
  for (let k = 0; k < 4; k++) {
    const a = (45 + k * 90) * D2R
    const top = new THREE.Vector3(Math.cos(a) * 0.15, 0.72, Math.sin(a) * 0.15)
    const bot = new THREE.Vector3(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24)
    const len = top.distanceTo(bot)
    const c = new THREE.CylinderGeometry(0.011, 0.011, len, 8)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize())
    c.applyMatrix4(new THREE.Matrix4().compose(top.clone().add(bot).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
    legs.push(c)
  }
  const ring = new THREE.TorusGeometry(0.205, 0.009, 8, 40)
  ring.rotateX(Math.PI / 2); ring.translate(0, 0.3, 0)
  legs.push(ring)
  return [{ geo: merge([seat, back]), mat: 'kadife_yesil', shadow: true }, { geo: merge(legs), mat: 'siyah_metal', shadow: true }]
}

/** Pirinç masa lambası. */
export function tableLamp(): Part[] {
  const base = lathe(roundedCylProfile(0.07, 0, 0.02, 0.006, 2), 32)
  const stem = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 10); stem.translate(0, 0.17, 0)
  const shade = lathe([[0.05, 0.42], [0.052, 0.42], [0.125, 0.28], [0.12, 0.28], [0.048, 0.415]], 40)
  const bulb = new THREE.SphereGeometry(0.03, 16, 12); bulb.translate(0, 0.31, 0)
  return [{ geo: merge([base, stem, shade]), mat: 'pirinc', shadow: true }, { geo: bulb, mat: 'lamba_isik' }]
}

function leafCluster(seedKey: string, n: number, w: number, h: number, place: (r: () => number) => { p: THREE.Vector3; dir: THREE.Vector3 }) {
  const r = hashRand(seedKey)
  const leaves: THREE.BufferGeometry[] = []
  for (let i = 0; i < n; i++) {
    const { p, dir } = place(r)
    const g = new THREE.PlaneGeometry(w * (0.7 + r() * 0.6), h * (0.7 + r() * 0.6), 1, 2)
    g.translate(0, (h * 0.5), 0)
    // hafif kıvrım
    const pos = g.attributes.position
    for (let k = 0; k < pos.count; k++) pos.setZ(k, pos.getZ(k) + Math.pow(pos.getY(k) / h, 2) * 0.12 * h)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    const spin = new THREE.Quaternion().setFromAxisAngle(dir, r() * Math.PI * 2)
    g.applyMatrix4(new THREE.Matrix4().compose(p, spin.multiply(q), new THREE.Vector3(1, 1, 1)))
    leaves.push(g)
  }
  return merge(leaves)
}

/** Kare beyaz saksı ve geniş yapraklı bitki. */
export function planter(): Part[] {
  const pot = new RoundedBoxGeometry(0.58, 0.56, 0.58, 4, 0.04); pot.translate(0, 0.28, 0)
  const soil = new THREE.PlaneGeometry(0.5, 0.5); soil.rotateX(-Math.PI / 2); soil.translate(0, 0.54, 0)
  const leaves = leafCluster('planter', 46, 0.17, 0.42, (r) => {
    const a = r() * Math.PI * 2, up = 0.35 + r() * 0.6
    const p = new THREE.Vector3(Math.cos(a) * 0.06, 0.55 + r() * 0.35, Math.sin(a) * 0.06)
    return { p, dir: new THREE.Vector3(Math.cos(a) * (1 - up), up, Math.sin(a) * (1 - up)) }
  })
  return [{ geo: pot, mat: 'ahsap_saksi', shadow: true }, { geo: soil, mat: 'toprak' }, { geo: leaves, mat: 'yaprak', shadow: true }]
}

/** Saksıda zeytin ağacı. */
export function oliveTree(): Part[] {
  const pot = new RoundedBoxGeometry(1.1, 0.7, 1.1, 4, 0.05); pot.translate(0, 0.35, 0)
  const soil = new THREE.PlaneGeometry(1.0, 1.0); soil.rotateX(-Math.PI / 2); soil.translate(0, 0.68, 0)
  const r = hashRand('olive')
  const branches: THREE.BufferGeometry[] = []
  const tips: THREE.Vector3[] = []
  const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0.06, 1.2, 0.03), new THREE.Vector3(-0.04, 1.8, -0.02), new THREE.Vector3(0.02, 2.2, 0)])
  branches.push(new THREE.TubeGeometry(trunk, 16, 0.075, 8, false))
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.5
    const s = new THREE.Vector3(0.02, 1.9 + r() * 0.3, 0)
    const e = new THREE.Vector3(Math.cos(a) * (0.5 + r() * 0.35), 2.6 + r() * 0.7, Math.sin(a) * (0.5 + r() * 0.35))
    const m = s.clone().lerp(e, 0.5).add(new THREE.Vector3(0, 0.1, 0))
    branches.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([s, m, e]), 8, 0.03, 6, false))
    tips.push(e)
  }
  const leaves = leafCluster('olive-leaves', 900, 0.05, 0.13, (rr) => {
    const t = tips[Math.floor(rr() * tips.length)]
    const d = new THREE.Vector3(rr() - 0.5, rr() - 0.4, rr() - 0.5).normalize()
    const p = t.clone().add(d.clone().multiplyScalar(0.12 + rr() * 0.42))
    return { p, dir: d.add(new THREE.Vector3(0, 0.4, 0)) }
  })
  return [
    { geo: pot, mat: 'ahsap_saksi', shadow: true }, { geo: soil, mat: 'toprak' },
    { geo: merge(branches), mat: 'govde', shadow: true }, { geo: leaves, mat: 'yaprak_zeytin', shadow: true },
  ]
}

/** Çerçeveli tablo (duvara asılı; yerel merkez tablo ortası). */
export function painting(): Part[] {
  const canvasG = new THREE.PlaneGeometry(1.5, 1.5); canvasG.translate(0, 0, 0.03)
  const fr = [new THREE.BoxGeometry(1.6, 0.05, 0.05), new THREE.BoxGeometry(1.6, 0.05, 0.05), new THREE.BoxGeometry(0.05, 1.6, 0.05), new THREE.BoxGeometry(0.05, 1.6, 0.05)]
  fr[0].translate(0, 0.775, 0.025); fr[1].translate(0, -0.775, 0.025); fr[2].translate(0.775, 0, 0.025); fr[3].translate(-0.775, 0, 0.025)
  return [{ geo: canvasG, mat: 'tablo' }, { geo: merge(fr), mat: 'cerceve' }]
}

export function paintingBlue(): Part[] {
  const p = painting()
  return [{ geo: p[0].geo, mat: 'tablo_mavi' }, p[1]]
}

export function screen(): Part[] {
  const frame = new RoundedBoxGeometry(2.2, 1.25, 0.05, 2, 0.01); frame.translate(0, 0, 0.025)
  const img = new THREE.PlaneGeometry(2.14, 1.19); img.translate(0, 0, 0.052)
  return [{ geo: frame, mat: 'ekran_cerceve' }, { geo: img, mat: 'ekran' }]
}

/** Koyu camlı sessiz oda: yuvarlak köşeli kutu, bronz çerçeve, içinde masa ve koltuklar. */
export function glassRoom(): Part[] {
  const W = 5.0, D = 3.8, H = 3.0, rr = 0.6
  const rect = (w: number, d: number, r: number) => {
    const s = new THREE.Shape()
    s.moveTo(-w / 2 + r, -d / 2)
    s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r)
    s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2)
    s.lineTo(-w / 2 + r, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r)
    s.lineTo(-w / 2, -d / 2 + r); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2)
    return s
  }
  const ring = (w: number, d: number, t: number) => { const s = rect(w, d, rr); s.holes.push(rect(w - 2 * t, d - 2 * t, rr - t) as unknown as THREE.Path); return s }
  const glass = extrudeUp(ring(W, D, 0.03), 0.1, H - 0.2)
  const frameBot = extrudeUp(ring(W + 0.02, D + 0.02, 0.07), 0, 0.1)
  const frameTop = extrudeUp(ring(W + 0.02, D + 0.02, 0.07), H - 0.1, 0.1)
  const table = lathe(roundedCylProfile(0.55, 0.72, 0.75, 0.01), 40)
  const tleg = lathe([[0, 0], [0.25, 0], [0.25, 0.02], [0.05, 0.05], [0.05, 0.72], [0, 0.72]], 24)
  const chairs: THREE.BufferGeometry[] = []
  const tub = tubChair()[0].geo
  for (const a of [0, 90, 180, 270]) {
    const ar = a * D2R
    chairs.push(at(tub, Math.cos(ar) * 0.95, 0, Math.sin(ar) * 0.95, Math.atan2(-Math.cos(ar), -Math.sin(ar)), 0, 0, [0.9, 0.9, 0.9]))
  }
  return [
    { geo: glass, mat: 'koyu_cam' }, { geo: merge([frameBot, frameTop]), mat: 'bronz', shadow: true },
    { geo: merge([table, tleg]), mat: 'koyu_tas', shadow: true }, { geo: merge(chairs), mat: 'bukle_krem', shadow: true },
  ]
}

// --- parametreli tekil modeller -------------------------------------------

/** Kavisli alçak banko; merkez lob merkezi, yay a0..a1. */
export function curvedCounter(cx: number, cz: number, radius: number, depth: number, a0: number, a1: number, finish: MatName = 'ahsap_cita', topMat?: MatName): Part[] {
  const r0 = radius - depth / 2, r1 = radius + depth / 2
  const path: [number, number][] = []
  for (let i = 0; i <= 64; i++) { const a = (a0 + ((a1 - a0) * i) / 64) * D2R; path.push([cx + radius * Math.cos(a), cz + radius * Math.sin(a)]) }
  const body = wallGeometry(path, 0.1, 0.9, depth - 0.04, 1 / 2.4)
  const top = extrudeUp(arcBandShape(cx, cz, r0 - 0.03, r1 + 0.03, a0 - 0.3, a1 + 0.3, 96), 1.0, 0.05, 0.012)
  const kick = extrudeUp(arcBandShape(cx, cz, r0 + 0.07, r1 - 0.07, a0 + 0.3, a1 - 0.3, 96), 0, 0.1)
  return [{ geo: body, mat: finish, shadow: true }, { geo: top, mat: topMat ?? (finish === 'kok_ceviz' ? 'koyu_tas' : 'krem_tas'), shadow: true }, { geo: kick, mat: 'altin' }]
}

/** Kavisli kanepe; yay merkezi önde (+z) R mesafede. */
export function curvedSofa(R: number, length: number): Part[] {
  const span = (length / R) / D2R
  // yerel: yay merkezi (0, R) noktasında; kanepe ortası orijinde. Arka taraf −z (merkezden uzak).
  const a0 = 270 - span / 2, a1 = 270 + span / 2
  const seat = extrudeUp(arcBandShape(0, R, R - 0.42, R + 0.42, a0, a1, 48), 0, 0.44, 0.05)
  const cushion = extrudeUp(arcBandShape(0, R, R - 0.4, R + 0.22, a0 + 1, a1 - 1, 48), 0.44, 0.12, 0.04)
  const back = extrudeUp(arcBandShape(0, R, R + 0.22, R + 0.44, a0, a1, 48), 0.44, 0.38, 0.06)
  return [{ geo: merge([seat, cushion, back]), mat: 'bukle_krem', shadow: true }]
}

/** Dalga halka avize: üst üste organik altın bantlar ve LED şerit. */
export function waveChandelier(seed: string): Part[] {
  const r = hashRand(seed)
  const ph1 = r() * Math.PI * 2, ph2 = r() * Math.PI * 2
  const ribbons: THREE.BufferGeometry[] = [], leds: THREE.BufferGeometry[] = [], wires: THREE.BufferGeometry[] = []
  const levels = 8, seg = 160
  for (let i = 0; i < levels; i++) {
    const s = 1 - i * 0.085, y = -i * 0.15, hgt = 0.075
    const outline = (t: number, inset = 0) => {
      const k = 1 + 0.1 * Math.sin(3 * t + ph1) + 0.05 * Math.sin(5 * t + ph2)
      return [(1.75 * k * s - inset) * Math.cos(t), (1.25 * k * s - inset) * Math.sin(t)]
    }
    const pos: number[] = [], idx: number[] = [], lpos: number[] = [], lidx: number[] = []
    for (let j = 0; j <= seg; j++) {
      const t = (j / seg) * Math.PI * 2
      const [x, z] = outline(t)
      pos.push(x, y, z, x, y + hgt, z)
      const [lx, lz] = outline(t, 0.012)
      lpos.push(lx, y + 0.02, lz, lx, y + 0.035, lz)
      if (j > 0) {
        const a = (j - 1) * 2
        idx.push(a, a + 2, a + 3, a, a + 3, a + 1)
        lidx.push(a, a + 2, a + 3, a, a + 3, a + 1)
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(lpos, 3)); l.setIndex(lidx); l.computeVertexNormals()
    ribbons.push(g); leds.push(l)
  }
  for (let k = 0; k < 7; k++) {
    const t = (k / 7) * Math.PI * 2
    const kk = 1 + 0.1 * Math.sin(3 * t + ph1) + 0.05 * Math.sin(5 * t + ph2)
    const x = 1.75 * kk * Math.cos(t) * 0.97, z = 1.25 * kk * Math.sin(t) * 0.97
    const w = new THREE.CylinderGeometry(0.003, 0.003, 2.4, 4); w.translate(x, 1.27, z)
    wires.push(w)
  }
  return [{ geo: merge(ribbons), mat: 'altin', shadow: true }, { geo: merge(leds), mat: 'led' }, { geo: merge(wires), mat: 'tel' }]
}

/** Organik halı (çatlak desenli). Doku tekrarı: 1 = 3 m. */
export function organicRug(seed: string, w: number, d: number): Part[] {
  const r = hashRand(seed)
  const pts: THREE.Vector2[] = []
  const n = 14
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const k = 0.86 + r() * 0.18 + 0.06 * Math.sin(2 * t)
    pts.push(new THREE.Vector2((w / 2) * k * Math.cos(t), (d / 2) * k * Math.sin(t)))
  }
  const curve = new THREE.SplineCurve([...pts, pts[0]])
  const shape = new THREE.Shape(curve.getPoints(120))
  const g = new THREE.ShapeGeometry(shape, 1)
  g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getZ(i) / 3)
  g.translate(0, 0.03, 0)
  return [{ geo: g, mat: 'hali_desen' }]
}

function flowerHeads(key: string, centers: THREE.Vector3[], size: number) {
  const r = hashRand(key)
  return merge(centers.map((p) => {
    const g = new THREE.PlaneGeometry(size * (0.85 + r() * 0.3), size * (0.85 + r() * 0.3))
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + (r() - 0.5) * 1.6, r() * Math.PI * 2, (r() - 0.5) * 0.8))
    g.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)))
    return g
  }))
}

/** Saksıda beyaz orkide (sehpa ve masa üstleri). */
export function orchid(): Part[] {
  const pot = lathe([[0, 0], [0.065, 0], [0.075, 0.02], [0.08, 0.12], [0.072, 0.13], [0, 0.125]], 28)
  const r = hashRand('orchid')
  const stems: THREE.BufferGeometry[] = [], heads: THREE.Vector3[] = []
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI + r() * 0.6
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(Math.cos(a) * 0.02, 0.32, Math.sin(a) * 0.02),
      new THREE.Vector3(Math.cos(a) * 0.09, 0.47, Math.sin(a) * 0.09), new THREE.Vector3(Math.cos(a) * 0.17, 0.44, Math.sin(a) * 0.17),
    ])
    stems.push(new THREE.TubeGeometry(c, 16, 0.0035, 5, false))
    for (let j = 0; j < 6; j++) { const p = c.getPoint(0.55 + j * 0.08); heads.push(p.add(new THREE.Vector3(0, -0.012, 0))) }
  }
  const leaves = leafCluster('orchid-leaf', 5, 0.09, 0.2, (rr) => {
    const a = rr() * Math.PI * 2
    return { p: new THREE.Vector3(0, 0.12, 0), dir: new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)) }
  })
  return [
    { geo: pot, mat: 'beyaz_kompozit', shadow: true }, { geo: merge(stems), mat: 'govde' },
    { geo: flowerHeads('orchid-h', heads, 0.065), mat: 'cicek_beyaz' }, { geo: leaves, mat: 'yaprak' },
  ]
}

/** Pirinç kasede beyaz ve pembe çiçek aranjmanı (banko üstü). */
export function flowerBowl(): Part[] {
  const bowl = lathe([[0, 0], [0.08, 0], [0.16, 0.06], [0.2, 0.13], [0.19, 0.135], [0, 0.12]], 36)
  const r = hashRand('bowl')
  const white: THREE.Vector3[] = [], pink: THREE.Vector3[] = []
  for (let k = 0; k < 46; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.2
    const p = new THREE.Vector3(Math.cos(a) * d, 0.16 + (0.2 - d) * 0.6 + r() * 0.04, Math.sin(a) * d)
    ;(r() > 0.35 ? white : pink).push(p)
  }
  const leaves = leafCluster('bowl-leaf', 18, 0.06, 0.16, (rr) => {
    const a = rr() * Math.PI * 2
    return { p: new THREE.Vector3(Math.cos(a) * 0.12, 0.12, Math.sin(a) * 0.12), dir: new THREE.Vector3(Math.cos(a), 0.5, Math.sin(a)) }
  })
  return [
    { geo: bowl, mat: 'pirinc', shadow: true }, { geo: leaves, mat: 'yaprak' },
    { geo: flowerHeads('bw', white, 0.07), mat: 'cicek_beyaz' }, { geo: flowerHeads('bp', pink, 0.07), mat: 'cicek_pembe' },
  ]
}


// --- 4. aşama: gerçek fotoğraflardan modeller --------------------------------

/** Koyu kumaş berjer (karşılama fotoğrafı): yuvarlatılmış gövde, kollar, ceviz ayaklar. */
export function armchair(): Part[] {
  const rb = (w: number, h: number, d: number, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, r)
  const seat = at(rb(0.78, 0.2, 0.72), 0, 0.3, 0.02)
  const cushion = at(rb(0.58, 0.12, 0.6, 0.05), 0, 0.45, 0.06)
  const back = at(rb(0.78, 0.5, 0.16, 0.07), 0, 0.6, -0.31, 0, -0.12)
  const armL = at(rb(0.12, 0.3, 0.72, 0.05), -0.34, 0.5, 0.02)
  const armR = at(rb(0.12, 0.3, 0.72, 0.05), 0.34, 0.5, 0.02)
  const legs = merge([[-0.32, -0.28], [0.32, -0.28], [-0.32, 0.3], [0.32, 0.3]].map(([x, z]) => at(new THREE.CylinderGeometry(0.022, 0.016, 0.2, 10), x, 0.1, z)))
  return [{ geo: merge([seat, cushion, back, armL, armR]), mat: 'kumas_koyu', shadow: true }, { geo: legs, mat: 'ceviz', shadow: true }]
}

/** Yuvarlak yeşil halı. */
export function roundRug(): Part[] {
  const g = new THREE.CircleGeometry(1.7, 96)
  g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 3.4 + 0.5, pos.getZ(i) / 3.4 + 0.5)
  g.translate(0, 0.032, 0)
  return [{ geo: g, mat: 'hali_yesil', shadow: false }]
}

/** Koyu taş yan sehpa üstünde pirinç ayaklı mantar lamba. */
export function sideTableLamp(): Part[] {
  const table = lathe(roundedCylProfile(0.27, 0, 0.55, 0.02, 2), 40)
  const stem = at(new THREE.CylinderGeometry(0.012, 0.018, 0.3, 12), 0, 0.7, 0)
  const shade = lathe([[0, 0.98], [0.06, 0.975], [0.15, 0.93], [0.17, 0.86], [0.16, 0.85], [0.05, 0.9], [0, 0.9]], 40)
  return [{ geo: table, mat: 'koyu_tas', shadow: true }, { geo: stem, mat: 'pirinc', shadow: true }, { geo: shade, mat: 'lamba_isik', shadow: true }]
}

/** Pirinç bagaj arabası (Bell Attendant fotoğrafı): halı kaplı tabla, kemerli tutamak, bavullar. */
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

/** Yuvarlak cam butik: cam silindir, üstte krem bant (yazısız), pirinç taban, içte raflar. */
export function boutique(): Part[] {
  const R = 4.5, H = 3.4
  const glass = new THREE.CylinderGeometry(R, R, H - 0.75, 72, 1, true); glass.translate(0, 0.15 + (H - 0.75) / 2, 0)
  const band = lathe([[R - 0.15, H - 0.6], [R + 0.08, H - 0.6], [R + 0.1, H], [R - 0.15, H]], 96)
  const base = lathe([[R - 0.1, 0], [R + 0.06, 0], [R + 0.06, 0.15], [R - 0.1, 0.15]], 96)
  const roof = new THREE.CircleGeometry(R - 0.1, 72); roof.rotateX(Math.PI / 2); roof.translate(0, H - 0.02, 0)
  const shelves: THREE.BufferGeometry[] = [], goods: THREE.BufferGeometry[] = []
  const r = hashRand('butik')
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    const x = Math.cos(a) * (R - 0.7), z = Math.sin(a) * (R - 0.7)
    shelves.push(at(new THREE.BoxGeometry(1.6, 2.1, 0.4), x, 1.05, z, -a + Math.PI / 2))
    for (let j = 0; j < 4; j++) goods.push(at(new THREE.BoxGeometry(0.18 + r() * 0.2, 0.22 + r() * 0.2, 0.15), x + Math.cos(a) * -0.25 + (r() - 0.5) * 1.0, 0.5 + j * 0.45, z + Math.sin(a) * -0.25, -a))
  }
  const island = lathe(roundedCylProfile(1.3, 0, 0.95, 0.03, 2), 48)
  return [
    { geo: glass, mat: 'cam_ic' }, { geo: merge([band, roof]), mat: 'krem_tas', shadow: true }, { geo: base, mat: 'pirinc' },
    { geo: merge([...shelves, island]), mat: 'ahsap_cita', shadow: true }, { geo: merge(goods), mat: 'sampanya_ust' },
  ]
}

/** Beyaz örtülü yuvarlak yemek masası. */
export function clothTable(): Part[] {
  const cloth = lathe([[0, 0.76], [0.55, 0.76], [0.57, 0.74], [0.6, 0.45], [0.59, 0.44], [0, 0.44]], 48)
  const ped = lathe([[0, 0], [0.26, 0], [0.26, 0.02], [0.06, 0.06], [0.05, 0.44], [0, 0.44]], 24)
  return [{ geo: cloth, mat: 'beyaz_kumas', shadow: true }, { geo: ped, mat: 'pirinc', shadow: true }]
}

/** Taba deri koltuk (kova form, ince). */
export function camelChair(): Part[] {
  const base = lathe(roundedCylProfile(0.29, 0.04, 0.44, 0.05), 36)
  const back = extrudeUp(arcBandShape(0, 0, 0.21, 0.3, 270 - 105, 270 + 105, 32), 0.42, 0.36, 0.04)
  const legs = merge([0, 1, 2, 3].map((k) => { const a = (45 + k * 90) * D2R; return at(new THREE.CylinderGeometry(0.014, 0.012, 0.06, 8), Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.2) }))
  return [{ geo: merge([base, back]), mat: 'deri_taba', shadow: true }, { geo: legs, mat: 'pirinc' }]
}

/** Bordo kadife bar taburesi, pirinç ayaklı. */
export function barStoolBordo(): Part[] {
  return barStool().map((p) => ({ ...p, mat: p.mat === 'kadife_yesil' ? 'kadife_bordo' : 'pirinc' }))
}

/** Giriş çiçek kaideleri: ayna panelli açık ahşap kutular, koyu seramik vazolar, sarı krizantem, sarkan sarmaşık, dal. */
export function flowerPedestal(): Part[] {
  const r = hashRand('kaide')
  const boxes: THREE.BufferGeometry[] = [], mirrors: THREE.BufferGeometry[] = [], vases: THREE.BufferGeometry[] = [], heads: THREE.Vector3[] = [], stems: THREE.BufferGeometry[] = []
  const spec: [number, number, number, number][] = [[-0.62, 0.1, 0.42, 0.45], [-0.15, -0.12, 1.1, 0.4], [0.32, 0.12, 0.7, 0.42], [0.72, -0.08, 0.36, 0.4]]
  const ivy: THREE.BufferGeometry[] = []
  for (const [x, z, h, w] of spec) {
    boxes.push(at(new THREE.BoxGeometry(w, h, w), x, h / 2, z))
    for (const s of [-1, 1]) mirrors.push(at(new THREE.BoxGeometry(w * 0.72, h * 0.8, 0.01), x, h / 2, z + s * (w / 2 + 0.004)))
    const vs = 0.7 + r() * 0.5
    const v = lathe([[0, 0], [0.09, 0], [0.16, 0.08], [0.17, 0.2], [0.1, 0.32], [0.09, 0.36], [0, 0.35]], 24)
    v.scale(vs, vs, vs); vases.push(at(v, x, h, z))
    const top = h + 0.36 * vs
    for (let k = 0; k < 30; k++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.3; heads.push(new THREE.Vector3(x + Math.cos(a) * d, top + 0.1 + (0.28 - d) * 0.5 + r() * 0.08, z + Math.sin(a) * d)) }
    ivy.push(leafCluster('ivy' + x, 26, 0.06, 0.08, (rr) => {
      const a = rr() * Math.PI * 2
      return { p: new THREE.Vector3(x + Math.cos(a) * 0.15, top - rr() * (h + 0.3), z + Math.sin(a) * 0.2), dir: new THREE.Vector3(Math.cos(a), -0.3, Math.sin(a)) }
    }))
    if (h > 0.6) for (let k = 0; k < 9; k++) {
      const a = r() * Math.PI * 2, lean = 0.15 + r() * 0.3
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, top, z), new THREE.Vector3(x + Math.cos(a) * lean * 0.5, top + 0.6, z + Math.sin(a) * lean * 0.5), new THREE.Vector3(x + Math.cos(a) * lean, top + 1.1 + r() * 0.3, z + Math.sin(a) * lean)])
      stems.push(new THREE.TubeGeometry(c, 8, 0.006, 4, false))
      for (let j = 0; j < 5; j++) heads.push(c.getPoint(0.5 + j * 0.1))
    }
  }
  return [
    { geo: merge(boxes), mat: 'ahsap_saksi', shadow: true }, { geo: merge(mirrors), mat: 'ayna' }, { geo: merge(vases), mat: 'koyu_seramik', shadow: true },
    { geo: flowerHeads('kaide-h', heads, 0.14), mat: 'cicek_sari' }, { geo: merge(ivy), mat: 'yaprak' }, { geo: merge(stems), mat: 'govde' },
  ]
}

// --- v7: süit, mescit, spa ---------------------------------------------------

/** Çift kişilik yatak: kapitone yüksek başlık (−z), beyaz nevresim, yastıklar. */
export function bed(): Part[] {
  const rb = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 4, r)
  const base = at(rb(1.9, 0.32, 2.05, 0.04), 0, 0.2, 0.05)
  const matt = at(rb(1.84, 0.26, 2.0, 0.08), 0, 0.48, 0.06)
  const head: THREE.BufferGeometry[] = [at(rb(2.1, 1.25, 0.14, 0.05), 0, 0.62, -1.02)]
  for (let i = -3; i <= 3; i++) for (let j = 0; j < 3; j++) head.push(at(rb(0.27, 0.3, 0.06, 0.04), i * 0.29, 0.5 + j * 0.32, -0.93))
  const pillows = [-0.45, 0.45].map((x) => at(rb(0.68, 0.18, 0.42, 0.08), x, 0.68, -0.68, 0, -0.35))
  const throwB = at(rb(1.9, 0.04, 0.55, 0.02), 0, 0.62, 0.62)
  return [
    { geo: merge([matt, ...pillows]), mat: 'beyaz_kumas', shadow: true }, { geo: merge([base, ...head]), mat: 'bukle_krem', shadow: true },
    { geo: throwB, mat: 'perde_gri', shadow: true },
  ]
}

/** Yumurta koltuk: kabuk biçimli oturak, ince metal ayak. Ön yüz +z. */
export function eggChair(): Part[] {
  const shell = new THREE.SphereGeometry(0.46, 40, 24, Math.PI * 0.12, Math.PI * 1.76, 0, Math.PI * 0.62)
  shell.scale(1, 1.25, 1); shell.rotateY(Math.PI / 2 + Math.PI); shell.translate(0, 0.42, -0.05)
  const seat = at(new RoundedBoxGeometry(0.62, 0.12, 0.55, 3, 0.05), 0, 0.42, 0.06)
  const ped = lathe([[0, 0], [0.32, 0], [0.32, 0.015], [0.03, 0.03], [0.025, 0.38], [0, 0.38]], 24)
  return [{ geo: merge([shell, seat]), mat: 'kadife_adacayi', shadow: true }, { geo: ped, mat: 'siyah_metal', shadow: true }]
}

/** Heykelsi halka avize (asılı, origin = tavan bağlantısı). */
export function ringChandelier(): Part[] {
  const rings: THREE.BufferGeometry[] = [], leds: THREE.BufferGeometry[] = []
  const specs: [number, number, number, number][] = [[0.55, -0.55, 0.3, 0.2], [0.42, -0.7, -0.4, 0.5], [0.3, -0.82, 0.6, -0.3]]
  for (const [R, y, rx, rz] of specs) {
    const t = new THREE.TorusGeometry(R, 0.022, 10, 64); t.rotateX(Math.PI / 2 + rx); t.rotateZ(rz); t.translate(0, y, 0); rings.push(t)
    const l = new THREE.TorusGeometry(R - 0.02, 0.008, 6, 64); l.rotateX(Math.PI / 2 + rx); l.rotateZ(rz); l.translate(0, y - 0.015, 0); leds.push(l)
  }
  const rod = new THREE.CylinderGeometry(0.006, 0.006, 0.5, 6); rod.translate(0, -0.25, 0)
  return [{ geo: merge([...rings, rod]), mat: 'pirinc', shadow: true }, { geo: merge(leds), mat: 'led' }]
}

/** Boy perde: dalgalı kumaş paneli (genişlik 1,2 m, yükseklik 2,9 m). */
export function drape(): Part[] {
  const g = new THREE.PlaneGeometry(1.2, 2.9, 40, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 18) * 0.05)
  g.computeVertexNormals(); g.translate(0, 1.47, 0)
  return [{ geo: g, mat: 'perde_gri', shadow: true }]
}

/** Mermer konsol ve duvarda televizyon. */
export function consoleTv(): Part[] {
  const top = at(new RoundedBoxGeometry(1.8, 0.06, 0.45, 2, 0.015), 0, 0.78, 0)
  const legs = [-0.82, 0.82].map((x) => at(new THREE.BoxGeometry(0.06, 0.75, 0.4), x, 0.375, 0))
  const tvf = at(new RoundedBoxGeometry(1.4, 0.82, 0.04, 2, 0.01), 0, 1.55, -0.2)
  const tvs = at(new THREE.PlaneGeometry(1.36, 0.78), 0, 1.55, -0.178)
  return [{ geo: merge([top, ...legs]), mat: 'mermer_beyaz', shadow: true }, { geo: tvf, mat: 'ekran_cerceve' }, { geo: tvs, mat: 'koyu_cam' }]
}

/** Beyaz yuvarlak alçak sehpa. */
export function whiteTable(): Part[] {
  return [{ geo: lathe(roundedCylProfile(0.4, 0, 0.4, 0.04, 3), 48), mat: 'beyaz_kompozit', shadow: true }]
}

/** Süit halısı. */
export function suiteRug(): Part[] {
  const g = new THREE.PlaneGeometry(3.2, 2.4); g.rotateX(-Math.PI / 2); g.translate(0, 0.012, 0)
  return [{ geo: g, mat: 'hali_suit' }]
}

/** Mescit halısı: 5 × 4 m, seccade bölmeleri (1 × 1,25 m). */
export function prayerCarpet(): Part[] {
  const g = new THREE.PlaneGeometry(5, 4); g.rotateX(-Math.PI / 2)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 3.2)
  g.translate(0, 0.03, 0)
  return [{ geo: g, mat: 'hali_mescit' }]
}

/** Abdest ünitesi: krem taş duvar, üç bronz musluk, alçak taş oturaklar, bronz tutunma barı. Ön yüz +z. */
export function ablution(): Part[] {
  const wall = at(new THREE.BoxGeometry(2.4, 2.4, 0.2), 0, 1.2, -0.3)
  const seats: THREE.BufferGeometry[] = [], bronze: THREE.BufferGeometry[] = []
  for (const x of [-0.75, 0, 0.75]) {
    seats.push(at(new RoundedBoxGeometry(0.42, 0.38, 0.38, 2, 0.03), x, 0.19, 0.25))
    const tap = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10); tap.rotateX(Math.PI / 2); bronze.push(at(tap, x, 0.92, -0.1))
    bronze.push(at(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), x, 0.92, -0.19, 0, Math.PI / 2))
    const bar = new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8); bar.rotateZ(Math.PI / 2); bronze.push(at(bar, x, 0.32, -0.12))
  }
  const trough = at(new THREE.BoxGeometry(2.3, 0.06, 0.32), 0, 0.03, -0.04)
  return [
    { geo: wall, mat: 'krem_tas', shadow: true }, { geo: merge([...seats, trough]), mat: 'beyaz_tas', shadow: true },
    { geo: merge(bronze), mat: 'bronz', shadow: true },
  ]
}

/** Meşe makyaj masası ve ampullü ayna. Ön yüz +z. */
export function vanity(): Part[] {
  const body = at(new RoundedBoxGeometry(0.9, 0.82, 0.5, 3, 0.06), 0, 0.41, 0)
  const top = at(new RoundedBoxGeometry(0.94, 0.04, 0.54, 2, 0.015), 0, 0.84, 0)
  const mirror = at(new THREE.PlaneGeometry(0.62, 0.86), 0, 1.5, -0.24)
  const bulbs: THREE.BufferGeometry[] = []
  for (const x of [-0.36, 0.36]) for (let j = 0; j < 4; j++) bulbs.push(at(new THREE.SphereGeometry(0.035, 12, 8), x, 1.15 + j * 0.24, -0.22))
  return [
    { geo: body, mat: 'ahsap_cita', shadow: true }, { geo: top, mat: 'krem_tas', shadow: true },
    { geo: mirror, mat: 'ayna' }, { geo: merge(bulbs), mat: 'lamba_isik' },
  ]
}

/** Yuvarlak panoramik cam asansör: pirinç halkalar, cam silindir, kabin. */
export function glassElevator(): Part[] {
  const R = 1.05, H = 9.4
  const glass = new THREE.CylinderGeometry(R, R, H, 48, 1, true); glass.translate(0, H / 2, 0)
  const rings: THREE.BufferGeometry[] = []
  for (const y of [0.05, 2.6, 5.4, 5.75, 8.2, H]) { const t = new THREE.TorusGeometry(R, 0.035, 8, 48); t.rotateX(Math.PI / 2); t.translate(0, y, 0); rings.push(t) }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; rings.push(at(new THREE.CylinderGeometry(0.025, 0.025, H, 8), Math.cos(a) * R, H / 2, Math.sin(a) * R)) }
  const cab = lathe(roundedCylProfile(0.9, 0.0, 0.08, 0.02, 2), 40)
  return [{ geo: glass, mat: 'cam_ic' }, { geo: merge(rings), mat: 'pirinc', shadow: true }, { geo: cab, mat: 'koyu_tas' }]
}

/** Asansörü saran dairesel merdiven: ahşap basamaklar, cam korkuluk, pirinç küpeşte (0 → 5,5 m). */
export function spiralStair(): Part[] {
  const rIn = 1.5, rOut = 3.3, H = 5.5, steps = 32, turn = Math.PI * 1.7
  const treads: THREE.BufferGeometry[] = []
  for (let i = 0; i < steps; i++) {
    const a0 = (i / steps) * turn, a1 = ((i + 1) / steps) * turn
    const sh = new THREE.Shape()
    sh.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn); sh.lineTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut)
    sh.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut); sh.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn)
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }); g.rotateX(-Math.PI / 2)
    g.translate(0, ((i + 1) / steps) * H - 0.06, 0)
    treads.push(g)
  }
  // dış cam korkuluk: sarmal bant
  const band = (r: number, h0: number, h1: number) => {
    const pos: number[] = [], idx: number[] = []
    const n = 120
    for (let j = 0; j <= n; j++) {
      const t = j / n, a = t * turn, y = t * H
      pos.push(Math.cos(a) * r, y + h0, Math.sin(a) * r, Math.cos(a) * r, y + h1, Math.sin(a) * r)
      if (j > 0) { const b = (j - 1) * 2; idx.push(b, b + 2, b + 3, b, b + 3, b + 1) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  const glass = band(rOut - 0.04, 0.05, 1.05)
  const rail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, j) => { const t = j / 59, a = t * turn; return new THREE.Vector3(Math.cos(a) * (rOut - 0.04), t * H + 1.08, Math.sin(a) * (rOut - 0.04)) })), 120, 0.03, 8, false)
  const stringer = band(rIn, -0.25, 0.02)
  return [
    { geo: merge(treads), mat: 'ahsap_zemin', shadow: true }, { geo: glass, mat: 'cam_ic' },
    { geo: rail, mat: 'pirinc', shadow: true }, { geo: stringer, mat: 'beyaz_kompozit', shadow: true },
  ]
}

/** Mavi cam mozaik pano (duvar üstü, merkezli). */
export function mosaicPanel(): Part[] {
  const panel = new THREE.PlaneGeometry(2.0, 2.4); panel.translate(0, 0, 0.03)
  const frame = at(new THREE.BoxGeometry(2.1, 2.5, 0.03), 0, 0, 0.012)
  return [{ geo: panel, mat: 'mozaik_mavi' }, { geo: frame, mat: 'pirinc' }]
}

// --- v8: restoran, bar, lobi ---------------------------------------------------

/** Büyük duvar ekranı (merkezli, ön yüz +z). */
export function artScreen(): Part[] {
  const scr = new THREE.PlaneGeometry(5.0, 2.4); scr.translate(0, 0, 0.05)
  const fr = new RoundedBoxGeometry(5.12, 2.52, 0.08, 2, 0.02); fr.translate(0, 0, 0.0)
  return [{ geo: scr, mat: 'ekran_sanat' }, { geo: fr, mat: 'ekran_cerceve' }]
}

/** Cam tüp sarkıt avize: farklı boylarda ince cam silindirler, uçlarında ışık (origin = tavan). */
export function tubePendant(): Part[] {
  const r = hashRand('tup')
  const tubes: THREE.BufferGeometry[] = [], tips: THREE.BufferGeometry[] = [], wires: THREE.BufferGeometry[] = []
  for (let k = 0; k < 18; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.5, len = 0.35 + r() * 0.5, drop = 0.5 + r() * 0.7
    const x = Math.cos(a) * d, z = Math.sin(a) * d
    tubes.push(at(new THREE.CylinderGeometry(0.035, 0.035, len, 12, 1, true), x, -drop - len / 2, z))
    tips.push(at(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), x, -drop - len + 0.03, z))
    wires.push(at(new THREE.CylinderGeometry(0.002, 0.002, drop, 4), x, -drop / 2, z))
  }
  const canopy = lathe([[0, 0], [0.55, 0], [0.55, -0.03], [0, -0.03]], 32)
  return [{ geo: merge(tubes), mat: 'cam_ic' }, { geo: merge(tips), mat: 'led' }, { geo: merge([...wires, canopy]), mat: 'pirinc' }]
}

/** Beyaz kuyruklu piyano ve tabure. Klavye +z yönünde. */
export function grandPiano(): Part[] {
  const sh = new THREE.Shape()
  sh.moveTo(-0.74, 0.0); sh.lineTo(0.74, 0.0); sh.lineTo(0.74, -0.9)
  sh.bezierCurveTo(0.74, -1.5, 0.3, -1.55, 0.15, -1.75)
  sh.bezierCurveTo(0.0, -1.95, -0.25, -2.05, -0.45, -2.0)
  sh.bezierCurveTo(-0.7, -1.95, -0.74, -1.6, -0.74, -1.3); sh.lineTo(-0.74, 0)
  const body = new THREE.ExtrudeGeometry(sh, { depth: 0.32, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 24 })
  body.rotateX(Math.PI / 2); body.translate(0, 1.0, 0.05)
  const lid = new THREE.ShapeGeometry(sh, 24); lid.rotateX(Math.PI / 2)
  const lidM = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0).normalize(), 0)
  lid.applyMatrix4(lidM); lid.translate(0, 1.0, 0.05)
  // kapak: sağ kenardan menteşeli, 40° açık
  lid.translate(-0.74, -1.0, 0); lid.applyMatrix4(new THREE.Matrix4().makeRotationZ(-0.7)); lid.translate(0.74, 1.02, 0)
  const keybed = at(new THREE.BoxGeometry(1.48, 0.1, 0.3), 0, 0.72, 0.18)
  const keys = at(new THREE.BoxGeometry(1.36, 0.02, 0.16), 0, 0.78, 0.22)
  const legs = [[-0.62, 0.0], [0.62, 0.0], [-0.2, -1.75]].map(([x, z]) => at(new THREE.CylinderGeometry(0.05, 0.04, 0.68, 12), x, 0.34, z))
  const bench = at(new RoundedBoxGeometry(0.75, 0.08, 0.36, 2, 0.02), 0, 0.5, 0.75)
  const benchLegs = [[-0.32, 0.6], [0.32, 0.6], [-0.32, 0.9], [0.32, 0.9]].map(([x, z]) => at(new THREE.BoxGeometry(0.04, 0.46, 0.04), x, 0.23, z))
  return [
    { geo: merge([body, keybed, ...legs, bench, ...benchLegs]), mat: 'piyano_beyaz', shadow: true },
    { geo: lid, mat: 'piyano_beyaz', shadow: true }, { geo: keys, mat: 'beyaz_kompozit' },
  ]
}

export const INSTANCED_MODELS: Record<string, () => Part[]> = {
  'proc:tub_chair': tubChair,
  'proc:coffee_table': coffeeTable,
  'proc:trumpet_table': trumpetTable,
  'proc:stepped_desk': steppedDesk,
  'proc:bar_stool': barStool,
  'proc:table_lamp': tableLamp,
  'proc:planter': planter,
  'proc:olive_tree': oliveTree,
  'proc:painting': painting,
  'proc:screen': screen,
  'proc:painting_blue': paintingBlue,
  'proc:glass_room': glassRoom,
  'proc:orchid': orchid,
  'proc:flower_bowl': flowerBowl,
  'proc:armchair': armchair,
  'proc:round_rug': roundRug,
  'proc:side_table_lamp': sideTableLamp,
  'proc:bell_cart': bellCart,
  'proc:sedan': sedan,
  'proc:boutique': boutique,
  'proc:art_screen': artScreen,
  'proc:tube_pendant': tubePendant,
  'proc:grand_piano': grandPiano,
  'proc:bed': bed,
  'proc:egg_chair': eggChair,
  'proc:ring_chandelier': ringChandelier,
  'proc:drape': drape,
  'proc:console_tv': consoleTv,
  'proc:white_table': whiteTable,
  'proc:suite_rug': suiteRug,
  'proc:prayer_carpet': prayerCarpet,
  'proc:ablution': ablution,
  'proc:vanity': vanity,
  'proc:glass_elevator': glassElevator,
  'proc:spiral_stair': spiralStair,
  'proc:mosaic_panel': mosaicPanel,
  'proc:flower_pedestal': flowerPedestal,
  'proc:cloth_table': clothTable,
  'proc:camel_chair': camelChair,
  'proc:bar_stool_bordo': barStoolBordo,
}
