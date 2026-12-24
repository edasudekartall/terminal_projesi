// Taşıt gövdeleri kodla kurulur: uzun şasi sedan, arazi tipi ve yüksek tavanlı transfer aracı. Marka, logo ve plaka yazısı yok.
// Gövde üç yüzeydir: plan çizgisini dolaşan yan duvar (burun ve arka dahil), kaput/bagaj yüzeyi ve cam kabin.
// Farlar, kapı araları, çıtalar aynı yüzeyden örneklenen ince yamalardır. Ön yüz +z.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Part { geo: THREE.BufferGeometry; mat: string; shadow?: boolean; /** Bagaj arabasının üstündeki bavullar. */ yuk?: boolean }
export type Tasit = 'sedan' | 'arazi' | 'transfer'

type P2 = [number, number]
interface Olcu {
  boy: number; en: number; dingil: P2; teker: number; esik: number
  /** Kaput ve bagaj yüksekliği: [z, y] noktaları, arkadan öne. */
  ust: P2[]
  /** Kabin tabanı ve tavanı: arka z, ön z, yarım en, köşe yarıçapı; tavan yüksekliği arkada, ortada, önde. */
  taban: [number, number, number, number]; tavan: [number, number, number, number]; tavanY: [number, number, number]
  /** Kapı araları ve koyu cam direkleri. */
  kapi: number[]; direk: P2[]
  izgara: [number, number, number]; far: P2; stop: P2; stopSerit: boolean; siyahEtek: boolean
}
const OLCU: Record<Tasit, Olcu> = {
  sedan: {
    boy: 5.44, en: 1.92, dingil: [-1.62, 1.72], teker: 0.37, esik: 0.2, ust: [[-2.72, 0.93], [-2.6, 1.0], [-2.0, 1.03], [-1.2, 1.0], [0.9, 0.98], [1.3, 0.99], [2.0, 0.9], [2.5, 0.8], [2.72, 0.71]],
    taban: [-2.08, 1.42, 0.83, 0.3], tavan: [-1.02, 0.42, 0.61, 0.2], tavanY: [1.42, 1.485, 1.43], kapi: [1.12, 0.0, -1.18], direk: [[-0.05, 0.05], [-1.3, -1.24]],
    izgara: [0.34, 0.36, 0.7], far: [0.63, 0.72], stop: [0.8, 0.87], stopSerit: true, siyahEtek: false,
  },
  arazi: {
    boy: 4.95, en: 1.98, dingil: [-1.45, 1.5], teker: 0.41, esik: 0.27, ust: [[-2.47, 1.0], [-2.4, 1.08], [-1.2, 1.1], [0.8, 1.08], [1.2, 1.1], [1.9, 1.04], [2.3, 0.95], [2.47, 0.84]],
    taban: [-2.4, 1.3, 0.87, 0.26], tavan: [-2.0, 0.42, 0.68, 0.22], tavanY: [1.72, 1.79, 1.73], kapi: [0.95, -0.08, -1.05], direk: [[-0.13, -0.03], [-1.18, -1.1]],
    izgara: [0.4, 0.46, 0.84], far: [0.76, 0.86], stop: [0.86, 0.96], stopSerit: true, siyahEtek: true,
  },
  transfer: {
    boy: 5.25, en: 1.96, dingil: [-1.62, 1.6], teker: 0.36, esik: 0.22, ust: [[-2.62, 1.0], [-2.56, 1.05], [-1.5, 1.05], [1.2, 1.04], [1.6, 1.06], [2.1, 0.98], [2.45, 0.86], [2.62, 0.74]],
    taban: [-2.58, 1.86, 0.92, 0.2], tavan: [-2.36, 0.92, 0.76, 0.2], tavanY: [1.86, 1.92, 1.84], kapi: [1.3, 0.28, -1.0], direk: [[0.22, 0.34], [-1.08, -0.98]],
    izgara: [0.4, 0.4, 0.7], far: [0.68, 0.79], stop: [0.8, 1.02], stopSerit: false, siyahEtek: false,
  },
}

const { lerp, clamp, smoothstep } = THREE.MathUtils
/** Noktalardan geçen yumuşak eğri. */
const egri = (p: P2[]) => (x: number) => {
  if (x <= p[0][0]) return p[0][1]
  const i = Math.min(p.length - 2, p.findIndex((_, k) => k < p.length - 1 && x <= p[k + 1][0])), a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1] ?? b, d = p[i + 2] ?? c
  if (i < 0) return p[p.length - 1][1]
  const h = c[0] - b[0], t = clamp((x - b[0]) / h, 0, 1), m0 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1
}

/** Yuvarlak köşeli dikdörtgen plan; u: 0..1 ön yüz (sağdan sola), 1..2 köşe, 2..3 sol yan (önden arkaya), 3..4 köşe, 4..5 arka, 5..6 köşe, 6..7 sağ yan, 7..8 köşe. */
function plan(z0: number, z1: number, hx: number, r: number, onYay: number, arkaYay: number, fici: number) {
  const zc = (z0 + z1) / 2, hz = (z1 - z0) / 2
  return (u: number, v = new THREE.Vector3()) => {
    u = ((u % 8) + 8) % 8
    const k = Math.floor(u), t = u - k, w = hx - r, l = hz - r, a = (t * Math.PI) / 2
    let x: number, z: number
    if (k === 0) { x = lerp(w, -w, t); z = hz } else if (k === 1) { x = -w - r * Math.sin(a); z = l + r * Math.cos(a) } else if (k === 2) { x = -hx; z = lerp(l, -l, t) } else if (k === 3) { x = -w - r * Math.cos(a); z = -l - r * Math.sin(a) }
    else if (k === 4) { x = lerp(-w, w, t); z = -hz } else if (k === 5) { x = w + r * Math.sin(a); z = -l - r * Math.cos(a) } else if (k === 6) { x = hx; z = lerp(-l, l, t) } else { x = w + r * Math.cos(a); z = l + r * Math.sin(a) }
    const f = z / hz
    z += (z > 0 ? onYay : -arkaYay) * (1 - (x / hx) ** 2) * smoothstep(Math.abs(f), 0.5, 1)
    x *= 1 - fici * f ** 4
    return v.set(x, 0, zc + z)
  }
}

/** Izgara ağı; `at` null dönerse nokta yok sayılır, `sec` hücrenin malzemesini verir (null: boş). */
function orgu(us: number[], vs: number[], at: (u: number, v: number) => THREE.Vector3, sec: (u: number, v: number, p: THREE.Vector3) => string | null) {
  const pos: number[] = [], w = vs.length, ix = new Map<string, number[]>(), P: THREE.Vector3[] = []
  for (const u of us) for (const v of vs) { const p = at(u, v); P.push(p.clone()); pos.push(p.x, p.y, p.z) }
  const orta = new THREE.Vector3()
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < w - 1; j++) {
    const a = i * w + j, b = a + w, c = b + 1, d = a + 1
    orta.copy(P[a]).add(P[b]).add(P[c]).add(P[d]).multiplyScalar(0.25)
    const m = sec((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2, orta)
    if (m) { if (!ix.has(m)) ix.set(m, []); ix.get(m)!.push(a, d, b, b, d, c) }
  }
  // normaller bütün yüzeyden hesaplanır, malzeme sınırında kırılma olmaz
  const tam = new THREE.BufferGeometry(); tam.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tam.setIndex([...ix.values()].flat()); tam.computeVertexNormals()
  const n = tam.attributes.normal, kap = us.length - 1, v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
  if (P[0].distanceTo(P[kap * w]) < 1e-5) for (let j = 0; j < w; j++) { v1.fromBufferAttribute(n, j).add(v2.fromBufferAttribute(n, kap * w + j)).normalize(); n.setXYZ(j, v1.x, v1.y, v1.z); n.setXYZ(kap * w + j, v1.x, v1.y, v1.z) } // kapanış dikişi
  return [...ix].map(([mat, dizin]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', tam.attributes.position); g.setAttribute('normal', n); g.setIndex(dizin); return { mat, geo: g.toNonIndexed() } })
}
const sade = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); return q }
/** Üçgenleri ters çevirir (içeriden görünen yüzey). */
const icDis = (g: THREE.BufferGeometry) => {
  for (const a of [g.attributes.position, g.attributes.normal]) for (let i = 0; i < a.count; i += 3) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z) }
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
  return g
}
/** Yalnız y'nin üstünde kalan üçgenler. */
const ustu = (g: THREE.BufferGeometry, y: number) => {
  const p = g.attributes.position, n = g.attributes.normal, P: number[] = [], N: number[] = []
  for (let i = 0; i < p.count; i += 3) if ((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 > y) for (let k = i; k < i + 3; k++) { P.push(p.getX(k), Math.max(y, p.getY(k)), p.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)) }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return q
}
const aralik = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)

class Toplayici {
  l = new Map<string, THREE.BufferGeometry[]>()
  ekle(mat: string, ...g: THREE.BufferGeometry[]) { if (!this.l.has(mat)) this.l.set(mat, []); this.l.get(mat)!.push(...g.map(sade)) }
  bitir(golgesiz: string[] = []): Part[] { return [...this.l].map(([mat, g]) => ({ mat, geo: mergeGeometries(g)!, shadow: !golgesiz.includes(mat) })) }
}
const yer = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))

/** Tekerlek: ekseni x, dış yüz +x. */
function teker(r: number, sik: number): Part[] {
  const t = new Toplayici(), g = 0.12, j = r * 0.74, dilim = sik > 1 ? 40 : 18
  const lt = new THREE.LatheGeometry([[j, -g], [r - 0.03, -g], [r - 0.008, -g + 0.02], [r, -g + 0.05], [r, g - 0.05], [r - 0.008, g - 0.02], [r - 0.03, g], [j, g]].map(([a, b]) => new THREE.Vector2(a, b)), dilim); lt.rotateZ(-Math.PI / 2); t.ekle('lastik', lt)
  const kasnak = new THREE.LatheGeometry([[j + 0.004, g + 0.002], [j - 0.012, g + 0.004], [j - 0.03, g - 0.03], [j - 0.035, -g]].map(([a, b]) => new THREE.Vector2(a, b)), dilim); kasnak.rotateZ(-Math.PI / 2); t.ekle('jant', kasnak)
  const disk = new THREE.CylinderGeometry(j * 0.7, j * 0.7, 0.02, dilim); disk.rotateZ(Math.PI / 2); disk.translate(0.01, 0, 0); t.ekle('jant_ic', disk)
  const arka = new THREE.CylinderGeometry(j, j, 0.01, dilim); arka.rotateZ(Math.PI / 2); arka.translate(-0.05, 0, 0); t.ekle('siyah', arka)
  const n = sik > 1 ? 10 : 5
  for (let i = 0; i < n; i++) for (const e of sik > 1 ? [-0.09, 0.09] : [0]) { const k = new THREE.BoxGeometry(0.022, j - 0.06, sik > 1 ? 0.017 : 0.05); k.translate(g - 0.025, (j - 0.02) / 2 + 0.025, 0); k.rotateX((i / n) * Math.PI * 2 + e); t.ekle('jant', k) }
  const gobek = new THREE.CylinderGeometry(0.038, 0.05, 0.03, 16); gobek.rotateZ(-Math.PI / 2); gobek.translate(g - 0.012, 0, 0); t.ekle('jant', gobek)
  return t.bitir(['jant', 'jant_ic', 'siyah'])
}

export interface TasitModeli { govde: Part[]; teker: Part[]; olcu: { dingil: P2; iz: number; teker: number } }
const depo = new Map<string, TasitModeli>()

/** sik: 2 yakın, 1 uzak (otopark). */
export function tasit(tur: Tasit, sik = 2): TasitModeli {
  const anahtar = tur + sik
  if (depo.has(anahtar)) return depo.get(anahtar)!
  const o = OLCU[tur], t = new Toplayici(), hz = o.boy / 2, hx = o.en / 2, ust = egri(o.ust), onYay = 0.13, arkaYay = 0.06
  const dis = plan(-hz + arkaYay, hz - onYay, hx, 0.34, onYay, arkaYay, 0.055), g = new THREE.Vector3()
  /** Kaput/bagaj yüzeyi: ortası hafif bombeli, kenara doğru iner. */
  const ustY = (x: number, z: number) => ust(z) - 0.075 * Math.abs(x / hx) ** 3 + 0.012 * smoothstep(Math.abs(x), 0.42, 0.5) * (1 - smoothstep(Math.abs(x), 0.5, 0.66)) * smoothstep(z, 1.1, 1.5)
  const omuz = (p: THREE.Vector3) => ustY(p.x, p.z)
  /** Yan duvarda nokta: h 0 eşik, 1 omuz. */
  const duvar = (u: number, h: number, ek = 0) => {
    dis(u, g); const y1 = omuz(g), y = lerp(o.esik, y1, h), yan = Math.abs(g.x) / hx
    // etekte içeri, omuzda yuvarlak, kapı ortasında hafif çukur, üstte keskin karakter çizgisi
    const ic = 0.075 * (1 - h) ** 3 + 0.07 * h ** 9 + yan * (0.014 * Math.exp(-(((h - 0.42) / 0.2) ** 2)) + 0.012 * smoothstep(h, 0.76, 0.8)) - ek
    const n = new THREE.Vector3(); { const a = dis(u - 0.02, new THREE.Vector3()), b = dis(u + 0.02, new THREE.Vector3()); n.set(-(b.z - a.z), 0, b.x - a.x).normalize(); if (n.x * g.x + n.z * g.z < 0) n.negate() }
    return new THREE.Vector3(g.x - n.x * ic, y, g.z - n.z * ic)
  }
  const R = o.teker + 0.055, merkez = o.dingil.map((z) => [z, o.teker] as P2)
  const davlumbaz = (p: THREE.Vector3) => { for (const [z, y] of merkez) if (Math.abs(p.x) > hx * 0.7 && Math.hypot(p.z - z, p.y - y) < R) return [z, y] as P2; return null }
  const s = sik > 1 ? 1 : 0.5, us = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => { const n = Math.round((k % 4 === 0 ? 10 : k % 2 ? 8 : 72) * s); return aralik(k, k + 1, n).slice(0, -1) }).concat(8), hs = aralik(0, 0.86, Math.round(16 * s)).concat(aralik(0.86, 1, Math.round(6 * s)).slice(1))
  // gövde yan duvarı; tekerlek yuvası kesilir, kenar noktaları daireye oturtulur
  const kesik = (u: number, h: number) => { const p = duvar(u, h), c = davlumbaz(p); if (c) { const a = Math.atan2(p.y - c[1], p.z - c[0]); p.z = c[0] + Math.cos(a) * R; p.y = c[1] + Math.sin(a) * R; p.y = Math.max(o.esik, p.y) } return p }
  for (const { mat, geo } of orgu(us, hs, kesik, (_u, h, p) => (davlumbaz(p) && Math.min(...merkez.map(([z, y]) => Math.hypot(p.z - z, p.y - y))) < R - 0.004 ? null : h < (o.siyahEtek ? 0.17 : 0.045) ? 'siyah' : 'boya'))) t.ekle(mat, geo)
  // kaput, ön göğüs ve bagaj: duvarın üst kenarından ortadaki omurgaya
  const tepe = (u: number, k: number) => { const a = duvar(u, 1), zO = clamp(a.z, -hz + 0.75, hz - 0.75), x = lerp(a.x, 0, k), z = lerp(a.z, zO, k); return new THREE.Vector3(x, k === 0 ? a.y : ustY(x, z), z) }
  for (const { mat, geo } of orgu(us, aralik(0, 1, Math.round(10 * s)), tepe, () => 'boya')) t.ekle(mat, geo)
  const taban = new THREE.BoxGeometry(o.en * 0.8, 0.05, o.boy * 0.88); taban.translate(0, o.esik + 0.03, 0); t.ekle('siyah', taban)
  for (const [z, y] of merkez) for (const yan of [-1, 1]) { // tekerlek yuvasının içi; yalnız eşiğin üstü
    const k = new THREE.CylinderGeometry(R, R, 0.42, 24, 1, true); k.rotateZ(Math.PI / 2); k.translate(yan * (hx - 0.225), y, z)
    const d = new THREE.CircleGeometry(R, 24); d.rotateY((yan * Math.PI) / 2); d.translate(yan * (hx - 0.43), y, z)
    t.ekle('siyah', ustu(icDis(sade(k)), o.esik), ustu(sade(d), o.esik))
  }

  // kabin: taban çizgisinden tavan çizgisine cam ve direkler, üstünde tavan
  const [a0, a1, ax, ar] = o.taban, [b0, b1, bx, br] = o.tavan, alt = plan(a0, a1, ax, ar, 0.12, 0.08, 0.04), ust2 = plan(b0, b1, bx, br, 0.08, 0.05, 0.03), tY = egri([[b0 - 0.05, o.tavanY[0]], [(b0 + b1) / 2 - 0.1, o.tavanY[1]], [b1 + 0.08, o.tavanY[2]]])
  const tavanY = (x: number, z: number) => tY(z) - 0.05 * Math.abs(x / bx) ** 2.6
  const kabin = (u: number, h: number, ek = 0) => {
    const p = alt(u, new THREE.Vector3()), q = ust2(u, new THREE.Vector3()), yan = Math.abs(p.x) / ax, y0 = ustY(p.x, p.z) - 0.03, y1 = tavanY(q.x, q.z), e = h + 0.045 * Math.sin(Math.PI * h) // dışa bombe
    const c = p.clone().lerp(q, h); c.y = lerp(y0, y1, e)
    const n = p.clone().setY(0).normalize(); c.addScaledVector(n, 0.03 * Math.sin(Math.PI * h) * yan + ek); return c
  }
  const cam = (u: number, h: number) => {
    const k = Math.floor(((u % 8) + 8) % 8), f = u - Math.floor(u)
    if (h < 0.075 || h > 0.925) return 'boya'
    if (k === 0 || k === 4) return 'cam'
    if (k % 2) return (k === 1 ? f < 0.42 : k === 7 ? f > 0.58 : k === 3 ? f > 0.62 : f < 0.38) ? 'cam' : 'boya'
    return k === 2 ? (f > 0.985 ? 'boya' : 'cam') : f < 0.015 ? 'boya' : 'cam'
  }
  for (const { mat, geo } of orgu(us, [0, 0.03, 0.075].concat(aralik(0.075, 0.925, Math.round(8 * s)).slice(1), [0.96, 1]), kabin, cam)) t.ekle(mat, geo)
  const tavan = (u: number, k: number) => { const q = kabin(u, 1), zO = clamp(q.z, b0 + 0.3, b1 - 0.3), x = lerp(q.x, 0, k), z = lerp(q.z, zO, k); return new THREE.Vector3(x, k === 0 ? q.y : tavanY(x, z) + 0.004 * Math.min(1, k * 4), z) }
  for (const { mat, geo } of orgu(us, aralik(0, 1, Math.round(6 * s)), tavan, () => 'boya')) t.ekle(mat, geo)

  // yüzeye yapışan yamalar
  const yama = (mat: string, f: (u: number, h: number, ek?: number) => THREE.Vector3, u0: number, u1: number, h0: number, h1: number, ek: number, n = 10, m = 2) => { for (const q of orgu(aralik(u0, u1, n), aralik(h0, h1, m), (u, h) => f(u, h, ek), () => mat)) t.ekle(mat, q.geo) }
  /** Yan duvarda z'ye karşılık gelen u (sol 2..3, sağ 6..7) ve yükseklikten h. */
  const uBul = (yan: number, z: number) => { let a = yan < 0 ? 2 : 6, b = a + 1; for (let i = 0; i < 26; i++) { const c = (a + b) / 2, once = dis(c, g).z > z === yan < 0; if (once) a = c; else b = c } return (a + b) / 2 }
  const hBul = (u: number, y: number) => { dis(u, g); return clamp((y - o.esik) / (omuz(g) - o.esik), 0, 1) }
  const on = (x: number) => 0.5 - x / (2 * (hx - 0.34)), arka = (x: number) => 4.5 + x / (2 * (hx - 0.34))
  const [iw, iy0, iy1] = o.izgara
    // farlar burnun köşesinden yana incelerek döner: koyu cam yuva, üstte ışık çizgisi, içinde iki mercek; stoplar arkada
  const serit = (mat: string, u0: number, u1: number, y: (t: number) => P2, ek: number, n = 14, m = 2) => yama(mat, (u, h, e) => { const [a, b] = y((u - u0) / (u1 - u0)); return duvar(u, hBul(u, lerp(a, b, h)), e) }, u0, u1, 0, 1, ek, n, m)
  const [f0, f1] = o.far, fh = f1 - f0
  for (const ters of [false, true]) { // sol ve sağ
    const U = (u: number) => (ters ? 8 - (u - 1) : u), cift = (mat: string, a: number, b: number, y: (t: number) => P2, ek: number, n?: number) => (ters ? serit(mat, U(b), U(a), (k) => y(1 - k), ek, n) : serit(mat, a, b, y, ek, n))
    const ic = on(-iw - 0.07), dista = 1.86
    cift('far_cam', ic, dista, (k) => [f0 + fh * 0.5 * k, f1 + 0.01], 0.005)
    cift('far', ic + 0.02, dista - 0.04, (k) => [f1 - 0.018 - 0.004 * k, f1 - 0.002], 0.009)
    for (const m of [0.3, 0.62]) cift('far', lerp(ic, 1.35, m) - 0.045, lerp(ic, 1.35, m) + 0.045, () => [f0 + fh * 0.3, f0 + fh * 0.62], 0.009, 3)
    const V = (u: number) => (ters ? 9 - u : u), [s0, s1] = o.stop
    const arkaSerit = (mat: string, a: number, b: number, y: (t: number) => P2, ek: number) => (ters ? serit(mat, V(b), V(a), (k) => y(1 - k), ek) : serit(mat, a, b, y, ek))
    arkaSerit('stop', o.stopSerit ? 3.2 : 3.45, arka(o.stopSerit ? -0.4 : -0.62), (k) => [lerp((s0 + s1) / 2, s0, Math.min(1, k * 1.6)), s1], 0.006)
  }
  if (o.stopSerit) serit('stop', arka(-0.41), arka(0.41), () => [o.stop[1] - 0.022, o.stop[1]], 0.006)
  serit('siyah', on(iw), on(-iw), () => [iy0, iy1], 0.004, 8, 6)
  if (sik > 1) {
    // ızgara çıtaları ve çerçevesi
    const cubuk = (x: number, y0: number, y1: number, r: number) => { t.ekle('krom', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aralik(y0, y1, 5).map((y) => duvar(on(x), hBul(on(x), y), 0.012))), 6, r, 5)) }
    const cizgi = (f: (u: number, h: number, ek?: number) => THREE.Vector3, nok: [number, number][], ek: number, r: number, mat = 'krom', kapali = false) => t.ekle(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(nok.map(([u, h]) => f(u, h, ek)), kapali, 'centripetal'), Math.max(8, nok.length * 3), r, 6, kapali))
    for (let i = -8; i <= 8; i++) cubuk((i / 8.6) * iw, iy0 + 0.02, iy1 - 0.02, 0.0055)
    const ce = (x: number, y: number): [number, number] => [on(x), hBul(on(x), y)]
    cizgi(duvar, [ce(iw, iy0), ce(iw / 2, iy0), ce(0, iy0), ce(-iw / 2, iy0), ce(-iw, iy0), ce(-iw - 0.015, (iy0 + iy1) / 2), ce(-iw, iy1), ce(-iw / 2, iy1), ce(0, iy1), ce(iw / 2, iy1), ce(iw, iy1), ce(iw + 0.015, (iy0 + iy1) / 2)], 0.01, 0.011, 'krom', true)
    // alt hava girişi, arka alt parça, boş plakalıklar
    serit('siyah', on(0.58), on(-0.58), () => [o.esik + 0.02, iy0 - 0.05], 0.003); serit('siyah', arka(-0.6), arka(0.6), () => [o.esik, o.esik + 0.15], 0.004)
    serit('plaka', arka(-0.26), arka(0.26), () => [0.56, 0.67], 0.008, 4, 1); serit('plaka', on(0.26), on(-0.26), () => [iy0 - 0.13, iy0 - 0.02], 0.022, 4, 1)
    for (const yan of [-1, 1]) {
      const u = (z: number) => uBul(yan, z), yanDuvar = (z: number, y: number): [number, number] => [u(z), hBul(u(z), y)]
      // kapı araları, kollar, eşik çıtası
      for (const z of o.kapi) { const n = aralik(o.esik + 0.09, 0.93, 9).filter((y) => merkez.every(([m, k]) => Math.hypot(z - m, y - k) > R + 0.02)); cizgi(duvar, n.map((y) => yanDuvar(z, y)), -0.001, 0.0042, 'siyah') }
      cizgi(duvar, aralik(o.kapi[2], o.kapi[0], 14).map((z) => yanDuvar(z, o.esik + 0.09)), -0.001, 0.0042, 'siyah')
      for (const z of [o.kapi[1] + 0.13, o.kapi[2] + 0.13]) { const p = duvar(...yanDuvar(z, 0.83), 0.012); t.ekle('krom', yer(new RoundedBoxGeometry(0.02, 0.026, 0.19, 2, 0.009), p.x, p.y, p.z)) }
      cizgi(duvar, aralik(o.dingil[0] + R + 0.08, o.dingil[1] - R - 0.08, 10).map((z) => yanDuvar(z, o.esik + 0.055)), 0.004, 0.009)
      // yan cam çerçevesi ve direkler
      const k0 = yan < 0 ? 2.02 : 6.98, k1 = yan < 0 ? 2.98 : 6.02
      cizgi(kabin, [...aralik(k0, k1, 16).map((q): [number, number] => [q, 0.075]), [k1, 0.5], ...aralik(k1, k0, 16).map((q): [number, number] => [q, 0.925]), [k0, 0.5]], 0.003, 0.0065, 'krom', true)
      for (const [m, n] of o.direk) {
        const uz = (z: number, h: number) => { let a = yan < 0 ? 2 : 6, b = a + 1; for (let i = 0; i < 22; i++) { const c = (a + b) / 2; if (kabin(c, h).z > z === yan < 0) a = c; else b = c } return (a + b) / 2 }
        yama('siyah', (k, h, e) => kabin(uz(yan < 0 ? lerp(n, m, k) : lerp(m, n, k), h), h, e), 0, 1, 0.09, 0.91, 0.003, 2, 8)
      }
      // davlumbaz kenarı
      const yay: THREE.Vector3[] = []
      for (const [m, y] of merkez) { yay.length = 0; for (const a of aralik(-0.12, Math.PI + 0.12, 22)) { const z = m + Math.cos(a) * (R + 0.004), yy = Math.max(o.esik + 0.01, y + Math.sin(a) * (R + 0.004)); yay.push(duvar(...yanDuvar(z, yy), 0.001)) } t.ekle(o.siyahEtek ? 'siyah' : 'boya', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(yay), 40, o.siyahEtek ? 0.022 : 0.011, 6)) }
      // ayna
      const zA = o.taban[1] - 0.5, xA = yan * (ax + 0.14), yA = ust(zA) + 0.13
      t.ekle('boya', yer(new RoundedBoxGeometry(0.21, 0.135, 0.11, 4, 0.045), xA, yA, zA, 0, -yan * 0.16)); t.ekle('krom', yer(new THREE.PlaneGeometry(0.155, 0.085), xA, yA, zA - 0.0565, 0, Math.PI - yan * 0.16))
      t.ekle('siyah', yer(new RoundedBoxGeometry(0.14, 0.05, 0.05, 2, 0.015), yan * (ax + 0.02), yA - 0.075, zA + 0.01, 0, 0, yan * 0.35))
    }
    // kaput ve bagaj çizgisi
    for (const yan of [-1, 1]) { const x = yan * hx * 0.8, n = aralik(o.taban[1] + 0.12, hz - 0.36, 10).map((z) => new THREE.Vector3(x * (1 - 0.06 * ((z - 1.4) / 1.2)), 0, z)); n.forEach((p) => { p.y = ustY(p.x, p.z) - 0.001 }); t.ekle('siyah', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(n), 20, 0.0038, 5)) }
  }
  const m = { govde: t.bitir(['far', 'stop', 'plaka', 'krom']), teker: teker(o.teker, sik), olcu: { dingil: o.dingil, iz: hx - 0.135, teker: o.teker } }
  depo.set(anahtar, m)
  return m
}

/** Tekerlekleri yerine konmuş tek parça liste (duran araçlar için). */
export function tasitParcalari(tur: Tasit, sik = 2): Part[] {
  const m = tasit(tur, sik), t = new Toplayici(), golge = new Set(m.govde.filter((p) => p.shadow).map((p) => p.mat))
  for (const p of m.govde) t.ekle(p.mat, p.geo)
  for (const z of m.olcu.dingil) for (const yan of [-1, 1]) for (const p of m.teker) t.ekle(p.mat, yer(p.geo.clone(), yan * m.olcu.iz, m.olcu.teker, z, 0, yan < 0 ? Math.PI : 0))
  return t.bitir().map((p) => ({ ...p, shadow: golge.has(p.mat) || p.mat === 'lastik' }))
}
