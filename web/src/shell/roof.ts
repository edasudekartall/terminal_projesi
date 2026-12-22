// Kabuk geometrisinin tek kaynağı: çatı yüksekliği, saçak çizgisi, huni kolonlar ve cam cephe hattı.
//
// Biçim, binanın güneyden (yol tarafı) çekilmiş fotoğrafından okunmuştur (görsel yorum, ölçü değil):
// - Her lobun çatısı ince bir kabuk; saçağı dış uçlarda yükselip kıvrılıyor.
// - İki lobun saçağı birleştikleri noktada aşağı inip yere oturan bakır bir huniye dönüşüyor.
// - Cam cephe kabuğun altına kadar çıkıyor ve hunilere doğru alçalarak onlarla buluşuyor.

import { LOBES, ROOF_OVERHANG, type Lobe } from './building'

export const FUNNEL_R0 = 1.4

interface ShellParams { mid: number; amp: number; phase: number; crown: number }

/** Fotoğrafa göre ayarlanmış kabuk parametreleri (görsel yorum). */
export const SHELL: Record<Lobe['id'], ShellParams> = {
  west: { mid: 12.4, amp: 3.6, phase: 2.55, crown: 12.4 },
  center: { mid: 14.0, amp: 3.0, phase: Math.PI / 2 + 0.22, crown: 14.2 },
  east: { mid: 12.2, amp: 3.6, phase: 0.6, crown: 12.4 },
}

export const ro = (l: Lobe) => l.r * ROOF_OVERHANG

/** Saçak yarıçapı açıya göre: yüksek uçlarda saçak daha dışarı taşar (fotoğraftaki kıvrık uçlar). */
export function rimRadius(l: Lobe, th: number) {
  const c = Math.max(0, Math.cos(2 * (th - SHELL[l.id].phase)))
  return ro(l) * (1 + 0.1 * c * c)
}

/** İki saçak çemberinin kesişimleri: hunilerin oturduğu çentikler. */
function circleIntersections(a: Lobe, b: Lobe): [number, number][] {
  const ra = ro(a), rb = ro(b)
  const dx = b.x - a.x, dz = b.z - a.z
  const d = Math.hypot(dx, dz)
  const k = (d * d + ra * ra - rb * rb) / (2 * d)
  const h = Math.sqrt(Math.max(0, ra * ra - k * k))
  const mx = a.x + (dx * k) / d, mz = a.z + (dz * k) / d
  return [
    [mx - (dz * h) / d, mz + (dx * h) / d],
    [mx + (dz * h) / d, mz - (dx * h) / d],
  ]
}

export const FUNNELS: [number, number][] = [
  ...circleIntersections(LOBES[0], LOBES[1]),
  ...circleIntersections(LOBES[1], LOBES[2]),
]

function lobeHeight(l: Lobe, x: number, z: number) {
  const p = SHELL[l.id]
  const s = Math.hypot(x - l.x, z - l.z) / ro(l)
  const th = Math.atan2(z - l.z, x - l.x)
  const rim = p.mid + p.amp * Math.cos(2 * (th - p.phase))
  return p.crown + (rim - p.crown) * Math.pow(Math.min(s, 1.15), 2.6)
}

/** Huni etkisi olmadan kabuk yüksekliği. */
export function baseHeight(x: number, z: number) {
  let sw = 0, sh = 0
  for (const l of LOBES) {
    const s = Math.hypot(x - l.x, z - l.z) / ro(l)
    const w = Math.exp(-9 * s)
    sw += w
    sh += w * lobeHeight(l, x, z)
  }
  let h = sh / sw
  // Loblar arasındaki oluk
  for (let i = 0; i < LOBES.length - 1; i++) {
    const a = LOBES[i], b = LOBES[i + 1]
    const d = Math.hypot(b.x - a.x, b.z - a.z)
    const f = ((x - a.x) ** 2 + (z - a.z) ** 2 - ro(a) ** 2 - ((x - b.x) ** 2 + (z - b.z) ** 2 - ro(b) ** 2)) / (2 * d)
    h -= 2.2 * Math.exp(-((f / 4.5) ** 2))
  }
  return h
}

/** Her lobun çatısındaki çanak çukurluk (havadan çekilmiş video karelerinde görülen çukurlar, görsel yorum). */
export const DIMPLES: { x: number; z: number; depth: number; r: number }[] = [
  { x: -35.5, z: -2.5, depth: 0.46, r: 7.5 },
  { x: 5.5, z: -4.0, depth: 0.55, r: 9.0 },
  { x: 33.5, z: -1.5, depth: 0.55, r: 7.5 },
]

export function dimpleFactor(x: number, z: number) {
  let k = 1
  for (const d of DIMPLES) {
    const q = Math.hypot(x - d.x, z - d.z) / d.r
    k *= 1 - d.depth * Math.exp(-Math.pow(q, 1.6))
  }
  return k
}

export function funnelFactor(x: number, z: number) {
  let k = 1
  for (const [fx, fz] of FUNNELS) {
    const d = Math.max(Math.hypot(x - fx, z - fz), FUNNEL_R0)
    k *= 1 - Math.pow(FUNNEL_R0 / d, 1.25)
  }
  return k
}

/** Kabuğun üst yüzeyinin yüksekliği (m). */
export function shellHeight(x: number, z: number) {
  return baseHeight(x, z) * funnelFactor(x, z) * dimpleFactor(x, z)
}

/** Kabuk kalınlığı: saçakta ince bant, içeride biraz daha kalın. */
export const SHELL_THICKNESS = 0.42

/** Bir noktanın hangi loba ait olduğu (güç uzaklığına göre). */
export function owner(x: number, z: number) {
  let best = 0, bv = Infinity
  LOBES.forEach((l, i) => {
    const v = (x - l.x) ** 2 + (z - l.z) ** 2 - ro(l) ** 2
    if (v < bv) { bv = v; best = i }
  })
  return best
}

/** Cam cephe yarıçapı: lob çemberi, hunilere doğru şişerek onlara ulaşır. */
export function glassRadius(l: Lobe, th: number) {
  let r = l.r
  for (const [fx, fz] of FUNNELS) {
    const ft = Math.atan2(fz - l.z, fx - l.x)
    const fd = Math.hypot(fx - l.x, fz - l.z)
    if (fd > ro(l) + 1) continue
    let dt = th - ft
    dt = Math.atan2(Math.sin(dt), Math.cos(dt))
    r += Math.max(0, fd - l.r - FUNNEL_R0 * 0.9) * Math.exp(-((dt / 0.2) ** 2))
  }
  return r
}

/** Nokta başka bir lobun cam hattının içinde mi? */
export function insideOtherGlass(self: Lobe, x: number, z: number, pad = 0) {
  return LOBES.some((o) => {
    if (o.id === self.id) return false
    const th = Math.atan2(z - o.z, x - o.x)
    return Math.hypot(x - o.x, z - o.z) < glassRadius(o, th) - pad
  })
}

/** Bina içinde mi (herhangi bir lobun cam hattının içinde)? */
export function insideBuilding(x: number, z: number) {
  return LOBES.some((o) => Math.hypot(x - o.x, z - o.z) < glassRadius(o, Math.atan2(z - o.z, x - o.x)))
}
