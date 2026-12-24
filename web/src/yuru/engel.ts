// Yürüyüş zemini ve engeller: duvarlar, kapılar, cephe, huniler, merdivenler ve (düzenlenmiş) eşyalar.
// Saf hesap; React sahnesi ve test aracı aynı kodu kullanır.
import { catalogById, terminal } from '../data/terminal'
import type { Item, P2 } from '../data/types'
import { arazi } from '../shell/arazi'
import { insideBuilding, shellHeight, SHELL_THICKNESS } from '../shell/roof'

export const GOZ = 1.65
/** Yürünebilen alanın yarıçapı (m). */
const SINIR_YURU = 740
const YARICAP = 0.24, BOY = 1.75, BASAMAK = 0.42
export const GIRIS: [number, number] = [-2.4, 27.6]
/** Asansör ve çevresindeki dairesel merdiven (tools/blender/mobilya.py ile aynı ölçüler). */
export const ASANSOR = { x: -33.8, z: -2.0, r: 1.62, kapi: 180, ust: 5.5 }
const SPIRAL = { r0: 2.2, r1: 3.55, a0: -150, a1: 150, sahan: 4.05 }
/** Doğu merdiveni (tools/blender/mimari.py east_stair). */
const DOGU = { x: 29.26, z: 0.47, r0: 14.2, r1: 15.4, a0: -51.4, a1: -20.8, ust: -19.6, h: 3.5 }
const KAPI_X = -2.4, R2D = 180 / Math.PI

export function icinde(p: P2[], x: number, z: number) {
  let c = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c
  }
  return c
}
const kutu = (p: P2[]) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] as const }
const DOSEME = (terminal.slabs ?? []).map((s) => ({ y: s.elevation, p: s.polygon, d: s.holes ?? [], b: kutu(s.polygon) }))
const KAPILAR = new Map<string, { x: number; z: number; w: number }[]>()
for (const o of terminal.openings) { const l = KAPILAR.get(o.wallId) ?? []; l.push({ x: o.at[0], z: o.at[1], w: o.width }); KAPILAR.set(o.wallId, l) }
const DUVAR = terminal.walls.map((w) => ({ id: w.id, y0: w.baseY ?? 0, y1: (w.baseY ?? 0) + (w.kind === 'cam_cephe' ? 30 : w.height), t: Math.max(w.thickness / 2, 0.04), p: w.path, b: kutu(w.path), k: KAPILAR.get(w.id) ?? [], cephe: w.kind === 'cam_cephe' }))

/** Merdivenlerin (x, z) noktasındaki yüksekliği; merdiven yoksa null. */
export function merdiven(x: number, z: number): number | null {
  let dx = x - ASANSOR.x, dz = z - ASANSOR.z, r = Math.hypot(dx, dz)
  if (r > ASANSOR.r && r < SPIRAL.sahan) {
    let a = Math.atan2(dx, dz) * R2D
    if (Math.abs(a) >= SPIRAL.a1) return ASANSOR.ust
    if (r > SPIRAL.r0 && r < SPIRAL.r1 && a > SPIRAL.a0 && a < SPIRAL.a1) return ((a - SPIRAL.a0) / (SPIRAL.a1 - SPIRAL.a0)) * ASANSOR.ust
    return null
  }
  dx = x - DOGU.x; dz = z - DOGU.z; r = Math.hypot(dx, dz)
  if (r > DOGU.r0 && r < DOGU.r1) { const a = Math.atan2(dz, dx) * R2D; if (a > DOGU.a0 && a < DOGU.ust) return Math.min(1, (a - DOGU.a0) / (DOGU.a1 - DOGU.a0)) * DOGU.h }
  return null
}
/** Bulunulan yükseklikten basılabilecek en yüksek zemin (en çok bir basamak yukarı). */
export function zemin(x: number, z: number, y: number): number {
  let en = arazi(x, z)
  const m = merdiven(x, z)
  if (m !== null && m <= y + BASAMAK) en = Math.max(en, m)
  for (const s of DOSEME) if (s.y <= y + BASAMAK && x > s.b[0] && z > s.b[1] && x < s.b[2] && z < s.b[3] && icinde(s.p, x, z) && !s.d.some((q) => icinde(q, x, z))) en = Math.max(en, s.y)
  return en
}

interface Engel { x: number; z: number; w: number; d: number; c: number; s: number; r: number; y0: number; y1: number; b: number; yumusak: boolean }
/** Eşya sayılmayanlar: içinden geçilen ya da ayrı hesaplananlar. */
const GECILIR = new Set(['metal-dedektor', 'cam-asansor', 'dairesel-merdiven', 'perde', 'perde-kisa', 'ucus-ekrani'])
let esyaKey: Item[] | null = null, esya: Engel[] = []
function engeller(items: Item[]) {
  if (items === esyaKey) return esya
  esyaKey = items; esya = []
  for (const it of items) {
    const c = catalogById.get(it.catalogId)
    if (!c || c.category === 'zemin' || (c.category === 'aydinlatma' && c.id !== 'ayakli-lamba') || GECILIR.has(c.id)) continue
    const a = (it.rotation * Math.PI) / 180, yuv = Math.abs(c.dims.w - c.dims.d) < 0.05
    esya.push({ x: it.position[0], z: it.position[2], w: c.dims.w / 2, d: c.dims.d / 2, c: Math.cos(a), s: Math.sin(a), r: yuv ? (c.dims.w / 2) * 0.92 : 0, y0: it.position[1], y1: it.position[1] + c.dims.h, b: Math.hypot(c.dims.w, c.dims.d) / 2, yumusak: TIRMANILMAZ.has(c.category) })
  }
  return esya
}

/** Girişteki ahşap kemerin kesiti (tools/blender/mimari.py portal). */
function kemer(z: number, dx: number, pay: number) {
  let a: number, b: number, p: number
  if (z <= 18.5) { const q = Math.pow((18.5 - z) / 2.7, 1.8); a = 2.55 + 0.55 * q; b = 3.5 + q; p = 2.35 }
  else { const q = (z - 18.5) / 6.6; a = 2.55 + 4.6 * Math.pow(q, 1.5); b = 3.5 + 1.35 * Math.pow(q, 1.2); p = 2.35 + 0.25 * q }
  const r = Math.abs(dx) / (a + pay)
  return r >= 1 ? 0 : (b + pay) * Math.pow(1 - Math.pow(r, p), 1 / p)
}

/** (x, z) noktasında y yüksekliğinde ayakta durulamıyorsa nedenini döndürür. */
export function engel(x: number, z: number, y: number, items: Item[]): string | null {
  const R = YARICAP, alt = y + 0.3, ust = y + BOY
  if (Math.hypot(x, z) > SINIR_YURU) return 'sınır'
  if (Math.hypot(x, z) > 75) return null // terminalden uzakta duvar ve eşya yok
  const ic = insideBuilding(x, z)
  if (ic && shellHeight(x, z) - SHELL_THICKNESS < ust + 0.1) return 'tavan'
  // merdivenin altı ve korkuluğu
  const m = merdiven(x, z)
  if (m !== null && m > y + BASAMAK && m - 0.35 < ust) return 'merdiven'
  const er = Math.hypot(x - ASANSOR.x, z - ASANSOR.z)
  if (er < ASANSOR.r + R + 0.05) return 'asansör'
  for (const w of DUVAR) {
    if (w.y0 > ust || w.y1 < alt) continue
    const g = w.t + R
    if (x < w.b[0] - g || z < w.b[1] - g || x > w.b[2] + g || z > w.b[3] + g) continue
    for (let i = 1; i < w.p.length; i++) {
      const [ax, az] = w.p[i - 1], [bx, bz] = w.p[i], vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1e-9
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2)), qx = ax + vx * t, qz = az + vz * t
      if ((x - qx) ** 2 + (z - qz) ** 2 >= g * g) continue
      if (w.k.some((o) => { const u = ((x - o.x) * vx + (z - o.z) * vz) / Math.sqrt(l2); return Math.abs(u) < o.w / 2 - R * 0.6 && Math.hypot(x - o.x, z - o.z) < o.w / 2 + g })) continue
      if (w.cephe && y < 1 && Math.abs(x - KAPI_X) < 2.6 && z > 0) continue
      return w.id
    }
  }
  if (z > 15.4 && z < 25.4 && y < 1 && Math.abs(x - KAPI_X) < 8) {
    const dx = x - KAPI_X, adx = Math.abs(dx)
    if (z > 15.8 && z < 25.1 && adx > 1 && kemer(z, adx - R, 0.22 + Math.max(0, z - 19) * 0.08) > 0.1 && kemer(z, adx + R, 0) < BOY) return 'kemer'
    if (Math.abs(z - 18.5) < R + 0.06 && adx > 1.25 - R) return 'iç kapı'
    if (adx < 5 && Math.abs(z - 23.2) < R + 0.06 && adx > 1.75) return 'rüzgârlık camı'
    const r = Math.hypot(dx, z - 23.2)
    if (Math.abs(r - 1.75) < R * 0.6 + 0.04 && adx > 0.78) return 'döner kapı'
  }
  for (const e of engeller(items)) {
    if (e.y0 > ust || e.y1 < alt) continue
    const dx = x - e.x, dz = z - e.z
    if (Math.abs(dx) > e.b + R || Math.abs(dz) > e.b + R) continue
    if (e.r) { if (Math.hypot(dx, dz) < e.r + R * 0.8) return 'eşya'; continue }
    const u = Math.max(0, Math.abs(dx * e.c - dz * e.s) - e.w), v = Math.max(0, Math.abs(dx * e.s + dz * e.c) - e.d)
    if (u * u + v * v < (R * 0.8) ** 2) return 'eşya'
  }
  return null
}

export interface Konum { x: number; y: number; z: number }
/** Tek adım: hedefe gidilebiliyorsa yeni konum; gidilemiyorsa null. */
function dene(k: Konum, x: number, z: number, items: Item[]): Konum | null {
  const y = zemin(x, z, k.y)
  if (y < k.y - 0.55) return null
  return engel(x, z, y, items) ? null : { x, y, z }
}
/** Engellere çarpınca yanından kayarak ilerler. */
export function yuru(k: Konum, dx: number, dz: number, items: Item[]): Konum {
  const l = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(l / 0.08)); let p = k
  for (let i = 0; i < n; i++) {
    const sx = dx / n, sz = dz / n; let q = dene(p, p.x + sx, p.z + sz, items)
    for (const a of [25, -25, 50, -50, 72, -72]) {
      if (q) break
      const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r)
      q = dene(p, p.x + (sx * c - sz * s) * c, p.z + (sx * s + sz * c) * c, items)
    }
    if (!q) return p
    p = q
  }
  return p
}
/** Ayağın altındaki en yüksek yüzey: zemin ya da üstüne çıkılabilen eşya (en çok `BASIS` kadar yukarıda). */
const BASIS = 0.3, TIRMANILMAZ = new Set(['bitki', 'aydinlatma', 'dekor'])
export function destek(x: number, z: number, y: number, items: Item[]) {
  let en = zemin(x, z, y)
  if (Math.hypot(x, z) > 75) return en
  for (const e of engeller(items)) {
    if (e.yumusak || e.y1 <= en || e.y1 > y + BASIS) continue
    const dx = x - e.x, dz = z - e.z
    if (Math.abs(dx) > e.b || Math.abs(dz) > e.b) continue
    if (e.r ? Math.hypot(dx, dz) < e.r : Math.abs(dx * e.c - dz * e.s) < e.w && Math.abs(dx * e.s + dz * e.c) < e.d) en = e.y1
  }
  return en
}
export const ZIPLAMA = 4.9, YERCEKIMI = 12.5
/** Havadaki adım: yatayda engele çarpınca durur, dikeyde yerçekimiyle iner; konunca `vy` 0 döner. */
export function havada(k: Konum, dx: number, dz: number, vy: number, dt: number, items: Item[]): { k: Konum; vy: number; kondu: boolean } {
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(dx, dz), Math.abs(vy) * dt) / 0.08)); let { x, y, z } = k
  for (let i = 0; i < n; i++) {
    for (const [ax, az] of [[dx / n, dz / n], [dx / n, 0], [0, dz / n]]) if ((ax || az) && !engel(x + ax, z + az, y, items)) { x += ax; z += az; break }
    vy -= (YERCEKIMI * dt) / n
    const ny = y + (vy * dt) / n
    if (vy > 0) { if (engel(x, z, ny, items) === 'tavan') vy = 0; else y = ny; continue }
    const yer = destek(x, z, y, items)
    if (ny <= yer) return { k: { x, y: yer, z }, vy: 0, kondu: true }
    y = ny
  }
  return { k: { x, y, z }, vy, kondu: false }
}
/** İstenen noktaya en yakın, ayakta durulabilen yer. */
export function bosYer(x: number, z: number, y: number, items: Item[]): Konum {
  for (let r = 0; r < 6; r += 0.2) for (let i = 0; i < (r ? 24 : 1); i++) {
    const a = (i / 24) * Math.PI * 2, px = x + r * Math.cos(a), pz = z + r * Math.sin(a), py = zemin(px, pz, y)
    if (Math.abs(py - y) < 0.6 && !engel(px, pz, py, items)) return { x: px, y: py, z: pz }
  }
  return { x: GIRIS[0], y: 0, z: GIRIS[1] }
}
/** Asansör kapısının önünde mi? */
export function asansorde(k: Konum): 'cik' | 'in' | null {
  const dx = k.x - ASANSOR.x, dz = k.z - ASANSOR.z, r = Math.hypot(dx, dz), a = Math.abs(Math.atan2(dx, dz) * R2D)
  if (r > 3.6 || a < 146) return null
  return k.y < 0.5 ? 'cik' : Math.abs(k.y - ASANSOR.ust) < 0.5 ? 'in' : null
}
const ALANLAR = terminal.spaces.map((s) => ({ ad: s.name, kat: s.floorId, p: s.polygon, b: kutu(s.polygon) }))
export function alanAdi(k: Konum): string {
  const kat = k.y > 2 ? 'asma' : 'giris'
  const s = ALANLAR.find((q) => q.kat === kat && k.x > q.b[0] && k.z > q.b[1] && k.x < q.b[2] && k.z < q.b[3] && icinde(q.p, k.x, k.z))
  return s ? s.ad : insideBuilding(k.x, k.z) ? (kat === 'asma' ? 'Asma kat' : 'Terminal') : 'Dışarısı'
}
