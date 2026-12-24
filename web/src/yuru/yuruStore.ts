import { create } from 'zustand'
import { useEdit } from '../edit/editStore'
import { useSim } from '../sim/simStore'
import { PLACES, useApp } from '../store'
import { alanAdi, bosYer, GIRIS, GOZ, type Konum } from './engel'

/** Her karede değişen yürüyüş durumu (React dışında tutulur). */
export const adim = {
  k: { x: GIRIS[0], y: 0, z: GIRIS[1] } as Konum, goz: GOZ, yaw: 0, egim: 0,
  /** Ekrandaki yön düğmeleri. */
  dokun: { ileri: 0, yan: 0, don: 0 },
  binis: null as null | { t: number; y0: number; y1: number; bas: Konum },
}
/** Bakış yönü: yaw 0 kuzeye (-z) bakar, artınca sola döner. */
export function bak(p: Konum, t: { x: number; y: number; z: number }) {
  const dx = t.x - p.x, dz = t.z - p.z
  adim.yaw = Math.atan2(-dx, -dz)
  adim.egim = Math.max(-0.5, Math.min(0.5, Math.atan2(t.y - p.y - GOZ, Math.hypot(dx, dz))))
}

interface YuruState { acik: boolean; alan: string; asansor: 'cik' | 'in' | null; karart: boolean; tut: boolean; basla: () => void; bitir: (tut?: boolean) => void; asansoreBin: () => void }
export const useYuru = create<YuruState>((set, get) => ({
  acik: false, alan: '', asansor: null, karart: false, tut: true,
  basla: () => {
    if (get().acik) return
    const app = useApp.getState(), pl = PLACES.find((p) => p.id === app.place)
    if (useEdit.getState().editing) useEdit.getState().setEditing(false)
    useSim.getState().setFollow(null)
    if (pl && app.inside && (pl.group === 'İçerisi' || pl.group === 'Asma kat')) yerineGit(pl.p, pl.t)
    else { adim.k = { x: GIRIS[0], y: 0, z: GIRIS[1] }; adim.yaw = 0; adim.egim = 0.03 }
    adim.goz = adim.k.y + GOZ; adim.binis = null
    useApp.setState({ mode: 'dis', roof: 'tam', view: '3b', selected: null, selectedSpace: null, camGoal: null })
    set({ acik: true, alan: alanAdi(adim.k), asansor: null })
  },
  bitir: (tut = true) => { if (get().acik) { adim.binis = null; set({ acik: false, asansor: null, karart: false, tut }) } },
  asansoreBin: () => {
    const a = get().asansor
    if (!a || adim.binis) return
    adim.binis = { t: 0, y0: adim.k.y, y1: a === 'cik' ? 5.5 : 0, bas: { ...adim.k } }
  },
}))
/** Soldaki listeden bir yer seçilince yürüyen kişi oraya geçer. */
export function yerineGit(p: readonly number[], t: readonly number[]) {
  const y = p[1] > 6 ? 5.5 : p[1] > 4 ? 3.5 : 0
  adim.k = bosYer(p[0], p[2], y, useEdit.getState().items); adim.goz = adim.k.y + GOZ; adim.binis = null
  bak(adim.k, { x: t[0], y: t[1], z: t[2] })
}
