import raw from '../../../data/terminal.json'
import type { CatalogEntry, Item, Terminal } from './types'

export const terminal = raw as unknown as Terminal

export const catalogById = new Map<string, CatalogEntry>(terminal.catalog.map((c) => [c.id, c]))
export const itemById = new Map<string, Item>(terminal.items.map((i) => [i.id, i]))

export function itemsOf(catalogId: string): Item[] {
  return terminal.items.filter((i) => i.catalogId === catalogId)
}

export const lounge = terminal.spaces.find((s) => s.id === 'lounge')!
export const eastLobe = terminal.envelope!.lobes.find((l) => l.id === 'dogu')!
export const lobes = terminal.envelope!.lobes
export const spaceById = new Map(terminal.spaces.map((s) => [s.id, s]))

/** Noktaya en yakın lob merkezi (duvar normali için). */
export function nearestLobe(x: number, z: number) {
  let best = lobes[0], bd = Infinity
  for (const l of lobes) { const d = Math.hypot(x - l.center[0], z - l.center[1]) - l.radius; if (d < bd) { bd = d; best = l } }
  return best
}

export function polygonArea(p: [number, number][]) {
  let s = 0
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1] }
  return Math.abs(s) / 2
}

export const SPACE_TYPE_TR: Record<string, string> = {
  lounge: 'Lounge', reception: 'Karşılama', passport: 'Pasaport kontrol', security: 'Güvenlik', customs: 'Gümrük',
  checkin: 'Check-in', dutyfree: 'Duty Free', waiting: 'Bekleme', gate: 'Gidiş çıkışı', cigar: 'Puro ve şarap', bar: 'Bar',
  transfer: 'Transfer', wc: 'WC', stair: 'Merdiven', terrace: 'Teras', restaurant: 'Restoran', prayer: 'Mescit', spa: 'SPA',
  crew: 'Ekip', suite: 'Suit', meeting: 'Toplantı', circulation: 'Dolaşım', baggage: 'Bagaj',
}

/** Varsayım ve görsel yorum sayısı (alt bilgi çubuğu için). */
export function evidenceCounts() {
  const all = [...terminal.spaces, ...terminal.walls, ...terminal.items, ...terminal.floors]
  const c = { dogrulanmis: 0, gorsel_yorum: 0, varsayim: 0 }
  for (const x of all) if (x.evidence) c[x.evidence]++
  return c
}

export const DEG = Math.PI / 180

export function fmtDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export function fmtNum(n: number, digits = 2) {
  return n.toFixed(digits).replace('.', ',')
}
