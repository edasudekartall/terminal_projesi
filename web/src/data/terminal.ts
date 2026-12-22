import raw from '../../../data/jetex-iga.terminal.json'
import type { CatalogEntry, Item, Terminal } from './types'

export const terminal = raw as unknown as Terminal

export const catalogById = new Map<string, CatalogEntry>(terminal.catalog.map((c) => [c.id, c]))
export const itemById = new Map<string, Item>(terminal.items.map((i) => [i.id, i]))

export function itemsOf(catalogId: string): Item[] {
  return terminal.items.filter((i) => i.catalogId === catalogId)
}

export const lounge = terminal.spaces.find((s) => s.id === 'lounge')!
export const eastLobe = terminal.envelope!.lobes.find((l) => l.id === 'dogu')!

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
