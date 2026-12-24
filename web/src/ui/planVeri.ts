// 2B plan ve yürüyüş mini haritasının ortak, saf çizim yardımcıları (React'siz; node ile sınanır).
import type { P2 } from '../data/types'
import type { FloorId } from '../store'
import type { AgentView } from '../sim/simStore'

export const FILL: Record<string, string> = {
  lounge: '#e9d6b4', reception: '#f0d9a8', passport: '#c9d6e3', security: '#c9d6e3', customs: '#c9d6e3', checkin: '#f0d9a8',
  dutyfree: '#dccbe6', waiting: '#e8dcc6', gate: '#c9d6e3', cigar: '#e3c1a8', bar: '#e3c1a8', restaurant: '#e3c1a8',
  transfer: '#c9d6e3', wc: '#d9d5cf', stair: '#d0ccc4', terrace: '#cddbbd', prayer: '#d9d5cf', spa: '#c6e0d6', crew: '#d9d5cf',
  suite: '#efdcb8', meeting: '#efdcb8', circulation: '#ece4d6', baggage: '#d9d5cf', service: '#d9d5cf',
}

export const line = (p: P2[]) => p.map(([x, z], i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${z.toFixed(2)}`).join('')
export const path = (p: P2[]) => line(p) + 'Z'

export type NoktaTuru = 'misafir' | 'personel' | 'arac'
export interface Nokta { id: number; tur: NoktaTuru; x: number; z: number }
export const NOKTA_RENK: Record<NoktaTuru, string> = { misafir: '#b4451f', personel: '#1f6f78', arac: '#3a2f25' }
export const NOKTA_AD: Record<NoktaTuru, string> = { misafir: 'Misafir', personel: 'Personel', arac: 'Araç' }

/** Planda gösterilecek kişi ve araçlar. Simülasyon yalnızca giriş katında yürür; araçtaki misafir araç olarak görünür. */
export function noktalar(agents: readonly AgentView[], kat: FloorId): Nokta[] {
  if (kat !== 'giris') return []
  const out: Nokta[] = []
  for (const a of agents) {
    if (a.inCar && a.party !== a.id) continue // araçtaki parti tek nokta
    out.push({ id: a.id, tur: a.kind === 3 || a.inCar ? 'arac' : a.kind === 0 ? 'misafir' : 'personel', x: a.x, z: a.z })
  }
  return out
}

/** Yürüyenin katı: asma kat döşemeleri +3,50 ve +5,50 m. */
export const katOf = (y: number): FloorId => (y > 2 ? 'asma' : 'giris')

/** Mini harita dönüşümü: kişi ortada, baktığı yön hep yukarıda (yaw 0 = kuzey, artınca sola). */
export const miniDonusum = (x: number, z: number, yaw: number) =>
  `rotate(${((yaw * 180) / Math.PI).toFixed(2)}) translate(${(-x).toFixed(3)} ${(-z).toFixed(3)})`
