// Kodla kurulan donanım: ıslak hacim, mutfak, ofis ve ekip eşyaları. Yüzü +z, arkası −z, taban y = 0; ölçüler data/terminal.json kataloğuyla aynı.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { malzeme, TABLO, type Parca } from './bina'

const duz = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)

class Kurucu {
  m = new Map<string, THREE.BufferGeometry[]>()
  ekle(mat: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) { g.translate(x, y, z); const l = this.m.get(mat) ?? []; l.push(duz(g)); this.m.set(mat, l); return this }
  /** Kutu; y tabanıdır. */
  kutu(mat: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, r = 0.008) {
    const k = Math.min(r, w / 2.1, h / 2.1, d / 2.1)
    return this.ekle(mat, k > 0.003 ? new RoundedBoxGeometry(w, h, d, 2, k) : new THREE.BoxGeometry(w, h, d), x, y + h / 2, z)
  }
  silindir(mat: string, r: number, h: number, x = 0, y = 0, z = 0, r2 = r, n = 20) { return this.ekle(mat, new THREE.CylinderGeometry(r2, r, h, n), x, y + h / 2, z) }
  boru(mat: string, p: [number, number, number][], r = 0.012) { return this.ekle(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 14, r, 8)) }
  /** Yarım küre çanak: ağzı yukarı. */
  canak(mat: string, rx: number, ry: number, rz: number, x: number, y: number, z: number) { const g = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); g.scale(rx, ry, rz); return this.ekle(mat, g, x, y, z) }
  bitir(): Parca[] { return [...this.m].map(([ad, gs]) => ({ geo: mergeGeometries(gs, false)!, mat: malzeme(ad), yerel: new THREE.Matrix4(), golge: !TABLO[ad]?.alpha && !TABLO[ad]?.emit })) }
}

/** Tezgâh üstü lavabo ve bataryası. */
function evye(k: Kurucu, x: number, y: number, z: number, rx = 0.2, rz = 0.14) {
  const h = new THREE.TorusGeometry(1, 0.05, 8, 32); h.rotateX(Math.PI / 2); h.scale(rx, 0.3, rz)
  k.canak('beyaz_lake', rx, 0.1, rz, x, y + 0.1, z).ekle('beyaz_lake', h, x, y + 0.1, z).silindir('koyu_metal', 0.018, 0.006, x, y + 0.012, z)
  const a = z - rz - 0.035
  k.silindir('altin', 0.018, 0.03, x, y, a).boru('altin', [[x, y, a], [x, y + 0.2, a], [x, y + 0.25, a + 0.06], [x, y + 0.21, a + 0.12]])
}
function lavabo(w: number, d: number, goz: number) {
  const k = new Kurucu(), a = -d / 2
  k.kutu('ceviz', w - 0.04, 0.46, d - 0.04, 0, 0.32, 0).kutu('beyaz_mermer', w, 0.04, d, 0, 0.78, 0).kutu('beyaz_mermer', w, 0.1, 0.02, 0, 0.82, a + 0.01)
  const n = goz * 2
  for (let i = 0; i < n; i++) { const g = (w - 0.06) / n; k.kutu('altin', 0.012, 0.16, 0.014, -w / 2 + 0.03 + g * (i + (i % 2 ? 0.12 : 0.88)), 0.5, d / 2 - 0.015).kutu('koyu_bant', 0.004, 0.44, 0.004, -w / 2 + 0.03 + g * i, 0.33, d / 2 - 0.019, 0) }
  k.kutu('ayna', w - 0.12, 0.86, 0.012, 0, 1.08, a + 0.03, 0).kutu('koyu_metal', w - 0.08, 0.9, 0.02, 0, 1.06, a + 0.012, 0).kutu('led', w - 0.2, 0.018, 0.03, 0, 1.965, a + 0.04, 0)
  for (let i = 0; i < goz; i++) { const x = goz === 1 ? 0 : (i - 0.5) * w * 0.5; evye(k, x, 0.82, 0.035, Math.min(0.2, w * 0.25)) }
  const s = w / 2 - 0.08; k.silindir('beyaz_kompozit', 0.028, 0.12, s, 0.82, a + 0.1).silindir('altin', 0.008, 0.04, s, 0.94, a + 0.1)
  return k
}
function klozetKur(k: Kurucu, d: number, x = 0) {
  const a = -d / 2
  k.kutu('krem_tas', 0.4, 1.08, 0.12, x, 0, a + 0.06).kutu('celik', 0.2, 0.13, 0.008, x, 0.88, a + 0.125, 0)
  const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); g.scale(0.17, 0.27, 0.235)
  const kapak = new THREE.CylinderGeometry(1, 1, 0.035, 32); kapak.scale(0.185, 1, 0.245)
  k.ekle('beyaz_lake', g, x, 0.4, a + 0.36).kutu('beyaz_lake', 0.3, 0.22, 0.2, x, 0.18, a + 0.2, 0.04).ekle('beyaz_lake', kapak, x, 0.418, a + 0.365)
  k.boru('altin', [[x + 0.19, 0.7, a + 0.13], [x + 0.19, 0.7, a + 0.2], [x + 0.13, 0.7, a + 0.2]], 0.006)
  const r = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 18); r.rotateZ(Math.PI / 2); k.ekle('beyaz_kumas', r, x + 0.14, 0.7, a + 0.2)
}
const kulp = (k: Kurucu, x: number, y: number, z: number, h = 0.3, mat = 'altin') => k.kutu(mat, 0.014, h, 0.02, x, y, z)

const KUR: Record<string, () => Kurucu> = {
  lavabo: () => lavabo(0.8, 0.45, 1),
  lavabo_cift: () => lavabo(1.7, 0.5, 2),
  klozet: () => { const k = new Kurucu(); klozetKur(k, 0.62); return k },
  dusakabin: () => {
    const k = new Kurucu(), w = 0.8, d = 0.9, a = -d / 2
    k.kutu('beyaz_kompozit', w, 0.05, d).kutu('koyu_metal', 0.5, 0.006, 0.05, 0, 0.05, a + 0.12, 0).kutu('bej_mermer', w, 2.05, 0.02, 0, 0.05, a + 0.01, 0)
    for (const s of [-1, 1]) k.kutu('ince_cam', 0.01, 2.0, d - 0.03, s * (w / 2 - 0.006), 0.05, 0.015, 0).kutu('altin', 0.018, 2.05, 0.018, s * (w / 2 - 0.009), 0.05, d / 2 - 0.009)
    k.kutu('ince_cam', w * 0.48, 2.0, 0.01, -w * 0.25, 0.05, d / 2 - 0.01, 0).kutu('altin', w, 0.018, 0.018, 0, 2.08, d / 2 - 0.009)
    k.boru('altin', [[0, 1.0, a + 0.05], [0, 2.0, a + 0.05], [0, 2.06, a + 0.16], [0, 2.05, a + 0.34]]).silindir('altin', 0.12, 0.012, 0, 2.02, a + 0.36, 0.12, 28).kutu('altin', 0.18, 0.04, 0.05, 0, 1.05, a + 0.05)
    k.kutu('altin', 0.24, 0.012, 0.1, 0.22, 1.25, a + 0.07); for (const x of [0.15, 0.22, 0.29]) k.silindir('beyaz_kompozit', 0.022, 0.13, x, 1.262, a + 0.07)
    return k
  },
  wc_kabini: () => {
    const k = new Kurucu(), w = 0.95, d = 1.5
    for (const s of [-1, 1]) k.kutu('ceviz', 0.025, 1.95, d, s * (w / 2 - 0.0125), 0.12, 0, 0.004)
    for (const s of [-1, 1]) k.kutu('ceviz', 0.14, 1.95, 0.03, s * (w / 2 - 0.07), 0.12, d / 2 - 0.015, 0.004).silindir('celik', 0.018, 0.12, s * (w / 2 - 0.07), 0, d / 2 - 0.02)
    k.kutu('ceviz', w - 0.3, 1.9, 0.03, 0, 0.15, d / 2 - 0.015, 0.004).kutu('celik', w, 0.03, 0.035, 0, 2.07, d / 2 - 0.018).silindir('celik', 0.02, 0.05, w / 2 - 0.21, 1.0, d / 2 + 0.0)
    const i = new Kurucu(); klozetKur(i, 0.62); for (const [m, gs] of i.m) for (const g of gs) k.ekle(m, g, 0, 0, -d / 2 + 0.31)
    return k
  },
  gardirop: () => {
    const k = new Kurucu(), w = 1.2, d = 0.6
    k.kutu('ceviz', w, 2.2, d - 0.03, 0, 0, -0.015).kutu('koyu_bant', w - 0.04, 0.07, 0.01, 0, 0, d / 2 - 0.03, 0)
    for (const s of [-1, 1]) { k.kutu('ceviz', w / 2 - 0.012, 2.08, 0.026, (s * w) / 4, 0.09, d / 2 - 0.016); kulp(k, s * 0.05, 0.9, d / 2 - 0.004, 0.36) }
    return k.kutu('ayna', w / 2 - 0.14, 1.5, 0.004, -w / 4 - 0.02, 0.4, d / 2 - 0.001, 0)
  },
  mutfak_tezgahi: () => {
    const k = new Kurucu(), w = 1.8, d = 0.65
    k.kutu('celik', w - 0.02, 0.76, d - 0.06, 0, 0.1, -0.02).kutu('celik', w, 0.04, d, 0, 0.86, 0).kutu('koyu_plastik', w - 0.06, 0.1, d - 0.12, 0, 0, -0.03)
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.59; k.kutu('koyu_bant', 0.004, 0.72, 0.004, x - 0.295, 0.12, d / 2 - 0.05, 0).kutu('koyu_metal', 0.34, 0.016, 0.022, x, 0.76, d / 2 - 0.04) }
    k.kutu('koyu_metal', 0.5, 0.008, 0.38, -0.45, 0.898, 0.03).boru('celik', [[-0.45, 0.9, -0.22], [-0.45, 1.2, -0.22], [-0.45, 1.26, -0.12], [-0.45, 1.18, -0.04]], 0.014)
    k.kutu('mese', 0.42, 0.025, 0.28, 0.35, 0.9, 0.04); for (let i = 0; i < 4; i++) k.silindir('beyaz_lake', 0.12, 0.012, 0.72, 0.9 + i * 0.014, 0.0, 0.13, 28)
    return k
  },
  mutfak_ocagi: () => {
    const k = new Kurucu(), w = 1.2, d = 0.7, a = -d / 2
    k.kutu('celik', w, 0.86, d - 0.03, 0, 0.04, -0.015).kutu('koyu_metal', w - 0.04, 0.03, d - 0.06, 0, 0.9, -0.01).kutu('ekran_siyah', 0.52, 0.42, 0.012, -0.28, 0.26, d / 2 - 0.028).kutu('ekran_siyah', 0.52, 0.42, 0.012, 0.28, 0.26, d / 2 - 0.028)
    for (const x of [-0.28, 0.28]) k.kutu('celik', 0.44, 0.02, 0.03, x, 0.72, d / 2 - 0.016)
    for (const x of [-0.38, 0, 0.38]) for (const z of [-0.17, 0.14]) { const t = new THREE.TorusGeometry(0.1, 0.012, 8, 24); t.rotateX(Math.PI / 2); k.ekle('koyu_plastik', t, x, 0.945, z) }
    for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.022, 0.026, 0.03, 16); g.rotateX(Math.PI / 2); k.ekle('koyu_plastik', g, -0.45 + i * 0.18, 0.84, d / 2 - 0.018) }
    k.silindir('celik', 0.13, 0.2, 0, 0.955, -0.17, 0.13, 28).silindir('bakir_parlak', 0.11, 0.1, 0.38, 0.955, 0.14, 0.12, 28).kutu('celik', w, 0.6, 0.02, 0, 0.93, a + 0.01, 0)
    const h = new THREE.CylinderGeometry(0.2, 0.6, 0.34, 4, 1); h.rotateY(Math.PI / 4); h.scale(1.4, 1, 0.8); return k.ekle('celik', h, 0, 1.8, 0).kutu('celik', 0.36, 0.13, 0.26, 0, 1.97, 0).kutu('led', 0.7, 0.012, 0.05, 0, 1.62, 0.02, 0)
  },
  mutfak_dolabi: () => {
    const k = new Kurucu(), w = 1.2, d = 0.7
    k.kutu('celik', w, 1.9, d - 0.05, 0, 0.1, -0.025); for (const x of [-0.5, 0.5]) for (const z of [-0.25, 0.22]) k.silindir('koyu_plastik', 0.03, 0.1, x, 0, z)
    for (const s of [-1, 1]) { k.kutu('celik', w / 2 - 0.02, 1.66, 0.045, (s * w) / 4, 0.12, d / 2 - 0.024, 0.012); kulp(k, s * 0.06, 0.8, d / 2 + 0.0, 0.42, 'koyu_metal') }
    return k.kutu('ekran_siyah', 0.2, 0.06, 0.006, 0, 1.87, d / 2 - 0.048, 0)
  },
  mutfak_adasi: () => {
    const k = new Kurucu(), w = 1.8, d = 0.8
    k.kutu('celik', w, 0.04, d, 0, 0.86, 0).kutu('celik', w - 0.1, 0.025, d - 0.1, 0, 0.25, 0)
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.kutu('celik', 0.045, 0.86, 0.045, x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05))
    for (let i = 0; i < 6; i++) k.silindir('beyaz_lake', 0.13, 0.012, -0.6, 0.9 + i * 0.014, 0.1, 0.14, 28)
    k.kutu('mese', 0.5, 0.03, 0.32, 0, 0.9, 0.08).silindir('celik', 0.14, 0.2, 0.6, 0.9, -0.1, 0.14, 28).canak('bakir_parlak', 0.15, 0.1, 0.15, 0.55, 1.0, 0.22).silindir('celik', 0.17, 0.26, -0.5, 0.275, 0, 0.17, 28).kutu('beyaz_kompozit', 0.6, 0.18, 0.4, 0.3, 0.275, 0)
    for (const z of [-0.09, 0, 0.09]) k.ekle('cicek_limon', new THREE.SphereGeometry(0.036, 14, 10), 0.12 - Math.abs(z), 0.965, 0.08 + z)
    return k
  },
  calisma_masasi: () => { // masa duvara dayalı, koltuk önünde
    const k = new Kurucu(), a = -0.625
    k.kutu('ceviz', 1.4, 0.035, 0.68, 0, 0.71, a + 0.34); for (const s of [-1, 1]) k.kutu('koyu_metal', 0.04, 0.71, 0.6, s * 0.66, 0, a + 0.34)
    k.kutu('ceviz', 0.38, 0.5, 0.5, 0.42, 0.12, a + 0.34); for (let i = 0; i < 3; i++) k.kutu('altin', 0.14, 0.012, 0.014, 0.42, 0.22 + i * 0.16, a + 0.6)
    k.kutu('koyu_plastik', 0.6, 0.36, 0.025, -0.1, 0.84, a + 0.16).kutu('ekran_siyah', 0.57, 0.33, 0.004, -0.1, 0.855, a + 0.175, 0).kutu('koyu_metal', 0.05, 0.14, 0.03, -0.1, 0.745, a + 0.14).kutu('koyu_metal', 0.24, 0.012, 0.16, -0.1, 0.745, a + 0.16)
    k.kutu('koyu_plastik', 0.42, 0.018, 0.13, -0.1, 0.745, a + 0.42).kutu('beyaz_kumas', 0.21, 0.02, 0.29, 0.4, 0.745, a + 0.36, 0.002).silindir('beyaz_lake', 0.035, 0.09, 0.58, 0.745, a + 0.2, 0.04)
    const z = 0.3; k.kutu('deri_krem', 0.5, 0.09, 0.48, -0.1, 0.43, z, 0.04).kutu('deri_krem', 0.46, 0.58, 0.08, -0.1, 0.56, z + 0.25, 0.04).silindir('celik', 0.03, 0.33, -0.1, 0.1, z)
    for (let i = 0; i < 5; i++) { const g = new THREE.BoxGeometry(0.26, 0.03, 0.045); g.translate(0.13, 0, 0); g.rotateY((i * Math.PI * 2) / 5); k.ekle('celik', g, -0.1, 0.09, z).silindir('koyu_plastik', 0.028, 0.055, -0.1 + 0.25 * Math.cos((i * Math.PI * 2) / 5), 0, z - 0.25 * Math.sin((i * Math.PI * 2) / 5)) }
    return k
  },
  dosya_dolabi: () => {
    const k = new Kurucu(), w = 1, d = 0.42, renk = ['deri_bordo', 'deri_taba', 'koyu_plastik', 'gri_plastik', 'kadife_yesil']
    k.kutu('ceviz', w, 0.8, d).kutu('ceviz', w, 1.9, 0.02, 0, 0, -d / 2 + 0.01); for (const s of [-1, 1]) { k.kutu('ceviz', 0.025, 1.9, d, s * (w / 2 - 0.0125)); kulp(k, s * 0.05, 0.34, d / 2 + 0.0, 0.16) }
    k.kutu('koyu_bant', 0.004, 0.74, 0.004, 0, 0.03, d / 2, 0)
    for (const y of [1.15, 1.52, 1.875]) k.kutu('ceviz', w, 0.025, d, 0, y, 0, 0.003)
    for (const [r, y] of [0.8, 1.175, 1.545].entries()) for (let i = 0; i < 11; i++) if ((i * 7 + r * 3) % 9) k.kutu(renk[(i * 3 + r) % 5], 0.062, 0.27 + ((i * 5 + r) % 3) * 0.015, 0.26, -0.42 + i * 0.076, y, 0, 0.004)
    return k
  },
  ekip_dolabi: () => {
    const k = new Kurucu(), w = 1.2, d = 0.48
    k.kutu('koyu_metal', w, 0.08, d - 0.04).kutu('gri_plastik', w, 1.82, d - 0.02, 0, 0.08, -0.01)
    for (let i = 0; i < 4; i++) { const x = -0.45 + i * 0.3; k.kutu('ceviz', 0.285, 1.78, 0.02, x, 0.1, d / 2 - 0.011).kutu('koyu_metal', 0.03, 0.09, 0.012, x + 0.1, 1.0, d / 2 - 0.002); for (let j = 0; j < 4; j++) k.kutu('koyu_bant', 0.12, 0.006, 0.003, x, 1.66 + j * 0.03, d / 2, 0) }
    return k
  },
  bavul_rafi: () => {
    const k = new Kurucu(), w = 1.6, d = 0.6, renk = ['koyu_plastik', 'deri_taba', 'celik', 'deri_bordo', 'gri_plastik', 'deri_siyah', 'bakir']
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.kutu('koyu_metal', 0.04, 1.9, 0.04, x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02))
    const kat = [0.1, 0.85, 1.5]; for (const y of kat) k.kutu('mese', w - 0.02, 0.03, d - 0.02, 0, y, 0)
    kat.slice(0, 2).forEach((y, r) => { for (let i = 0; i < 4; i++) { const h = [0.6, 0.52, 0.56, 0.48][(i + r) % 4], x = -0.57 + i * 0.38, m = renk[(i * 2 + r * 3) % 7]; k.kutu(m, 0.28, h, 0.42, x, y + 0.04, 0.02, 0.04).kutu('koyu_plastik', 0.13, 0.02, 0.03, x, y + 0.05 + h, 0.02).kutu('koyu_bant', 0.284, h - 0.06, 0.008, x, y + 0.07, 0.02, 0) } })
    return k.kutu('deri_taba', 0.55, 0.28, 0.32, -0.35, 1.53, 0, 0.08).kutu('kahve_kumas', 0.5, 0.26, 0.3, 0.35, 1.53, 0, 0.08)
  },
  havlu_rafi: () => {
    const k = new Kurucu(), w = 1.2, d = 0.45
    for (const s of [-1, 1]) k.kutu('ceviz', 0.03, 1.9, d, s * (w / 2 - 0.015)); k.kutu('ceviz', w, 1.9, 0.015, 0, 0, -d / 2 + 0.008)
    for (const [r, y] of [0.08, 0.53, 0.98, 1.43].entries()) { k.kutu('ceviz', w - 0.04, 0.025, d - 0.02, 0, y, 0, 0.003); for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - ((i + r) % 2); j++) k.kutu((i + r) % 3 ? 'beyaz_kumas' : 'bej_kumas', 0.32, 0.07, 0.34, -0.37 + i * 0.37, y + 0.028 + j * 0.073, 0.02, 0.03) }
    return k.kutu('ceviz', w, 0.03, d, 0, 1.87, 0)
  },
}

/** Katalogdaki `proc:` donanımını model haritasına ekler. */
export function donanimEkle(katalog: Map<string, Parca[]>) {
  for (const [ad, kur] of Object.entries(KUR)) if (!katalog.has(`proc:${ad}`)) katalog.set(`proc:${ad}`, kur().bitir())
}
