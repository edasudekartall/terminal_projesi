// Çatı yüksekliği ve cam hattı: tools/kabuk.py ile aynı formüller (görsel yorum, ölçü değil).
import { LOBES, type Lobe } from './building'

export const FUNNELS: { x: number; z: number; r: number; lob: Lobe['id'] }[] = [
  { x: -49.8, z: -3.6, r: 1.45, lob: 'bati' }, { x: -26.2, z: -19.4, r: 1.35, lob: 'bati' }, { x: -19.6, z: -1.2, r: 1.35, lob: 'orta' },
  { x: -27.6, z: 16.3, r: 1.35, lob: 'bati' }, { x: 0, z: -0.9, r: 1.3, lob: 'orta' }, { x: 6.6, z: 13.9, r: 1.45, lob: 'orta' },
  { x: 13.2, z: -16.3, r: 1.35, lob: 'orta' }, { x: 18.6, z: -13.4, r: 1.35, lob: 'dogu' }, { x: 38.0, z: -5.1, r: 1.45, lob: 'dogu' }, { x: 23.6, z: 17.45, r: 1.35, lob: 'dogu' },
]
export const SHELL_THICKNESS = 0.42

export function rimRadius(l: Lobe, th: number) {
  const c = Math.max(0, Math.cos(2 * (th - l.phase)))
  return l.sr * (1 + 0.07 * c * c)
}
export function lobeHeight(l: Lobe, x: number, z: number) {
  const dx = x - l.sx, dz = z - l.sz, s = Math.hypot(dx, dz) / l.sr, th = Math.atan2(dz, dx)
  const edge = l.mid + l.amp * Math.cos(2 * (th - l.phase))
  let h = l.crown + (edge - l.crown) * Math.pow(Math.min(s, 1.12), 2.4)
  for (const f of FUNNELS) if (f.lob === l.id) {
    const d = Math.max(Math.hypot(x - f.x, z - f.z), f.r)
    h *= 1 - Math.pow(f.r / d, 0.7) * Math.exp(-(((d - f.r) / 9) ** 2))
  }
  return h
}
/** İçeriden görülen kabuğun üst yüzü. */
export function shellHeight(x: number, z: number) {
  const [w, c, e] = LOBES
  const hc = lobeHeight(c, x, z), side = lobeHeight(x < 0 ? w : e, x, z)
  return Math.hypot(x - c.x, z - c.z) < c.r || side > hc ? hc : side
}
export const insideBuilding = (x: number, z: number, pad = 0) => LOBES.some((l) => Math.hypot(x - l.x, z - l.z) < l.r + pad)
