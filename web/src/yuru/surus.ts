// Araba ve jet sürüşü: saf hesap (React ve çizim yok), test aracı da kullanır.
// Yön (yon) simülasyondakiyle aynı: atan2(dx, dz); artınca sola döner.
import type { Item } from '../data/types'
import { arazi } from '../shell/arazi'
import { insideBuilding, shellHeight } from '../shell/roof'
import type { Tasit } from '../sim/tasit'
import { engel } from './engel'

export interface Komut { gaz: number; don: number; cik: number; fren: boolean }
export interface Tasitim {
  id: number; tur: 'araba' | 'jet'; model: Tasit; tip: number; renk: string | null
  x: number; y: number; z: number; yon: number; hiz: number
  /** Direksiyon açısı, son adımda gidilen yol (tekerlek dönüşü). */
  kir: number; yol: number
  /** Burun yukarı artı, sağa yatış artı (radyan); motor gücü 0..1. */
  yunus: number; yat: number; guc: number; dikey: number
}
export const yeniTasit = (id: number, tur: 'araba' | 'jet', x: number, z: number, yon: number, ek: Partial<Tasitim> = {}): Tasitim =>
  ({ id, tur, model: 'sedan', tip: 0, renk: null, x, y: arazi(x, z), z, yon, hiz: 0, kir: 0, yol: 0, yunus: 0, yat: 0, guc: 0, dikey: 0, ...ek })

/** Apronda bekleyen jet: uçakların ve servis araçlarının yolundan uzakta. */
export const HAZIR_JET = { x: -16, z: -57, yon: -Math.PI / 2 }
/** Sürüş alanının yarıçapı ve jetin tavanı (m). */
export const SINIR = { araba: 740, jet: 1300, tavan: 420 }
export const KALKIS = 45
const yaklas = (a: number, b: number, k: number) => a + Math.max(-k, Math.min(k, b - a))
const kis = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** Dışarıdaki sabit kütleler: merkez, yarım ölçü, yükseklik (Site.tsx). */
const KUTLE = [[-94, -10, 20, 5, 4.8], [210, -150, 45, 55, 24], [0, 39.9, 1.8, 0.35, 2.2]]
/** Yere paralel duran başka bir araç ya da kişi: yarım boy ve yarım en. */
export interface Dolu { x: number; z: number; yon: number; boy: number; en: number }

const ARABA_BOY = 2.7, ARABA_EN = 0.98
/** Taşıta göre (öne, sola) kaymış nokta. */
export const kose = (t: { x: number; z: number; yon: number }, on: number, yan: number): [number, number] => {
  const s = Math.sin(t.yon), c = Math.cos(t.yon); return [t.x + s * on + c * yan, t.z + c * on - s * yan]
}
const icinde = (x: number, z: number, d: Dolu, pay: number) => {
  const dx = x - d.x, dz = z - d.z, s = Math.sin(d.yon), c = Math.cos(d.yon)
  return Math.abs(dx * s + dz * c) < d.boy + pay && Math.abs(dx * c - dz * s) < d.en + pay
}
const CEVRE: [number, number][] = [[1, 0], [1, 1], [1, -1], [0.33, 1], [0.33, -1], [-0.33, 1], [-0.33, -1], [-1, 1], [-1, -1], [-1, 0]]
type Durus = { x: number; z: number; yon: number }
/** Arabanın bir araca ya da kişiye değen köşe sayısı (iki yönlü). */
const degen = (t: Durus, d: Dolu) => Math.hypot(d.x - t.x, d.z - t.z) > 14 ? 0
  : CEVRE.filter(([a, b]) => icinde(...kose(t, a * ARABA_BOY, b * ARABA_EN), d, 0)).length + CEVRE.filter(([a, b]) => icinde(...kose(d, a * d.boy, b * d.en), { ...t, boy: ARABA_BOY, en: ARABA_EN }, 0)).length
/** Arabanın değdiği nokta sayısı; 0 ise yer boş. */
export function arabaCarpar(t: Durus, items: Item[], dolu: Dolu[]) {
  let n = 0
  for (const [a, b] of CEVRE) {
    const [x, z] = kose(t, a * ARABA_BOY, b * ARABA_EN)
    if (Math.hypot(x, z) < 70 && engel(x, z, 0, items)) n++
    if (KUTLE.some(([kx, kz, w, d]) => Math.abs(x - kx) < w && Math.abs(z - kz) < d)) n++
  }
  for (const d of dolu) n += degen(t, d)
  return n
}

export function arabaSur(t: Tasitim, k: Komut, dt: number, items: Item[], dolu: Dolu[]) {
  dolu = dolu.filter((d) => !degen(t, d)) // üstüne gelmiş bir araç ya da kişi arabayı kilitlemez
  // gaz, fren, geri vites
  const ileri = t.hiz >= -0.1
  let a = k.gaz > 0 ? (ileri ? 7.5 * (1 - (t.hiz / 42) ** 2) : 14) * k.gaz : k.gaz < 0 ? (t.hiz > 0.3 ? -15 : -5 * (1 + t.hiz / 9)) * -k.gaz : 0
  if (!k.gaz) a = -Math.sign(t.hiz) * Math.min(Math.abs(t.hiz) / dt, 1.6)
  t.hiz += a * dt
  if (k.fren) t.hiz = yaklas(t.hiz, 0, 17 * dt)
  // hızlandıkça direksiyon yumuşar
  t.kir = yaklas(t.kir, k.don * (0.58 / (1 + Math.abs(t.hiz) / 9)), (k.don ? 1.6 : 2.6) * dt)
  const once = arabaCarpar(t, items, dolu), adim = Math.max(1, Math.ceil((Math.abs(t.hiz) * dt) / 0.25)); t.yol = 0
  for (let i = 0; i < adim; i++) {
    const d = (t.hiz * dt) / adim, y = { x: t.x, z: t.z, yon: t.yon + (d / 3.3) * Math.tan(t.kir) * (k.fren ? 1.5 : 1) }
    y.x += Math.sin(y.yon) * d; y.z += Math.cos(y.yon) * d
    // çarpınca durur; engele değerken temas artmıyorsa kayıp çıkar
    const n = arabaCarpar(y, items, dolu)
    if (n > once || Math.hypot(y.x, y.z) > SINIR.araba) { t.hiz *= -0.18; break }
    t.x = y.x; t.z = y.z; t.yon = y.yon; t.yol += d
  }
  // araziye oturur
  const [ox, oz] = kose(t, 1.7, 0), [ax, az] = kose(t, -1.6, 0), [lx, lz] = kose(t, 0, 0.85), [rx, rz] = kose(t, 0, -0.85), o = arazi(ox, oz), r = arazi(ax, az), e = 1 - Math.exp(-dt * 12)
  t.y = (o + r) / 2; t.yunus += (Math.atan2(o - r, 3.3) - t.yunus) * e; t.yat += (Math.atan2(arazi(lx, lz) - arazi(rx, rz), 1.7) - t.yat) * e
}

/** Jetin (x, y, z) noktası bir yapıya giriyor mu? */
function yapida(x: number, y: number, z: number) {
  if (insideBuilding(x, z, 0.5) && y < shellHeight(x, z) + 0.3) return true
  return KUTLE.some(([kx, kz, w, d, h]) => y < h && Math.abs(x - kx) < w && Math.abs(z - kz) < d)
}
const GOVDE: [number, number, number][] = [[9.6, 0, 1.6], [4, 0, 1.2], [-3, 9.6, 1.6], [-3, -9.6, 1.6], [-10, 0, 3]]
export const jetCarpar = (t: { x: number; y: number; z: number; yon: number }) => GOVDE.filter(([a, b, h]) => { const [x, z] = kose(t, a, b); return yapida(x, t.y + h, z) }).length

export const yerde = (t: Tasitim) => t.y < arazi(t.x, t.z) + 0.05

export function jetSur(t: Tasitim, k: Komut, dt: number) {
  const yer0 = arazi(t.x, t.z), yerdeydi = t.y < yer0 + 0.05
  t.guc = kis(t.guc + k.gaz * dt * 0.55, 0, 1)
  const fren = yerdeydi && (k.gaz < 0 || k.fren && t.hiz < 20) ? 9 : 0
  t.hiz += (t.guc * 9.5 - 0.00085 * t.hiz * t.hiz - (yerdeydi ? (t.guc < 0.02 ? 0.8 : 0.1) : 3.2 * Math.sin(t.yunus)) - (k.gaz < 0 && !yerdeydi ? 4 : 0)) * dt
  t.hiz = Math.max(0, t.hiz - fren * dt)
  if (!yerdeydi) t.hiz = Math.max(t.hiz, 24)
  // burun: komut yoksa düzelir; yerde ancak kalkış hızında kalkar
  const yunusH = yerdeydi ? (t.hiz > KALKIS * 0.8 ? Math.max(0, k.cik) * 0.2 : 0) : k.cik > 0 ? 0.5 * k.cik : 0.42 * k.cik
  t.yunus = yaklas(t.yunus, yunusH, (k.cik ? 0.42 : 0.3) * dt)
  t.yat = yaklas(t.yat, yerdeydi ? 0 : -k.don * 0.75, 1.3 * dt)
  t.kir = yaklas(t.kir, k.don, 3 * dt)
  t.yon += (yerdeydi ? t.kir * Math.min(0.55, t.hiz * 0.075) * (t.hiz > 25 ? 0.4 : 1) : -t.yat * 0.72) * dt
  // hız kanadı taşımaya yetmezse çöker; hiçbir zaman düşüp kırılmaz
  const tasima = kis((t.hiz - KALKIS * 0.7) / (KALKIS * 0.3), 0, 1), dikey = t.hiz * Math.sin(t.yunus) * tasima - (1 - tasima) * 7
  t.dikey = yerdeydi && (dikey <= 0 || t.hiz < KALKIS) ? 0 : t.dikey + (dikey - t.dikey) * (1 - Math.exp(-dt * 3))
  const yatay = t.hiz * Math.cos(t.yunus) * dt, y = { x: t.x + Math.sin(t.yon) * yatay, y: Math.min(SINIR.tavan, t.y + t.dikey * dt), z: t.z + Math.cos(t.yon) * yatay, yon: t.yon }
  const r = Math.hypot(y.x, y.z)
  if (r > SINIR.jet) { y.x *= SINIR.jet / r; y.z *= SINIR.jet / r }
  const yer = arazi(y.x, y.z)
  if (jetCarpar(y) > jetCarpar(t)) { // yapıya değdi: durur, havadaysa üstünden yükselir
    t.hiz *= yerdeydi ? -0 : 0.96; if (!yerdeydi) { t.y += 14 * dt; t.dikey = 6; t.yunus = Math.max(t.yunus, 0.1) } return
  }
  t.yol = yatay; t.x = y.x; t.z = y.z
  if (y.y <= yer || (yerdeydi && t.dikey <= 0)) { t.y = yer; t.dikey = 0; if (!yerdeydi) t.yunus = Math.min(t.yunus, 0.08) } else t.y = y.y
}
