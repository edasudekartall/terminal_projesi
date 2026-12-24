import { terminal } from '../data/terminal'
import { insideBuilding } from '../shell/roof'
import type { DenemeAlani } from './gunHesap'

/** Misafirin vakit geçirdiği ağırlama alanları. */
const SECILI = ['bekleme', 'lounge', 'alacarte-bar']
export const ALANLAR: DenemeAlani[] = SECILI.flatMap((id) => {
  const s = terminal.spaces.find((q) => q.id === id)
  return s ? [{ id, ad: s.name, kapasite: s.capacity, polygon: s.polygon }] : []
})
export const binada = (x: number, z: number) => insideBuilding(x, z)
