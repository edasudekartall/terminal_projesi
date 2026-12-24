import { create } from 'zustand'
import { useEdit } from '../edit/editStore'
import { useSim } from '../sim/simStore'
import { arazi } from '../shell/arazi'
import { useUcak } from '../sim/ucakStore'
import { PLACES, useApp } from '../store'
import { kose, yerde, type Tasitim } from './surus'
import { filoyuSifirla, kalanEsya, yakinTasit } from './tasitlar'
import { alanAdi, bosYer, GIRIS, GOZ, zemin, ZIPLAMA, type Konum } from './engel'

/** Her karede değişen yürüyüş durumu (React dışında tutulur). */
export const adim = {
  k: { x: GIRIS[0], y: 0, z: GIRIS[1] } as Konum, goz: GOZ, yaw: 0, egim: 0,
  /** Ekrandaki yön düğmeleri. */
  dokun: { ileri: 0, yan: 0, don: 0, cik: 0 },
  /** Dikey hız (m/sn): yerde null. */
  vy: null as number | null,
  /** Sürülen taşıt ve onu izleyen kamera (fareyle çevrilebilir). */
  arac: null as Tasitim | null, kam: { yon: 0, don: 0, egim: 0, bos: 9 },
  binis: null as null | { t: number; y0: number; y1: number; bas: Konum },
}
/** Bakış yönü: yaw 0 kuzeye (-z) bakar, artınca sola döner. */
export function bak(p: Konum, t: { x: number; y: number; z: number }) {
  const dx = t.x - p.x, dz = t.z - p.z
  adim.yaw = Math.atan2(-dx, -dz)
  adim.egim = Math.max(-0.5, Math.min(0.5, Math.atan2(t.y - p.y - GOZ, Math.hypot(dx, dz))))
}

/** Sürülen taşıt durur ve bulunduğu yerde yere oturur. */
function aracBirak() {
  const t = adim.arac
  if (t) { Object.assign(t, { hiz: 0, guc: 0, yol: 0, kir: 0, dikey: 0, yunus: 0, yat: 0, y: arazi(t.x, t.z) }); adim.arac = null }
}

interface YuruState { acik: boolean; alan: string; asansor: 'cik' | 'in' | null; karart: boolean; tut: boolean
  /** Yanındaki binilebilir taşıt, kullanılan taşıt ve göstergeleri. */
  yakin: 'araba' | 'jet' | null; arac: 'araba' | 'jet' | null; hiz: number; irtifa: number; guc: number; uyari: string
  bin: () => void; in: () => void; zipla: () => void; sifirla: () => void; basla: () => void; bitir: (tut?: boolean) => void; asansoreBin: () => void }
export const useYuru = create<YuruState>((set, get) => ({
  acik: false, alan: '', asansor: null, karart: false, tut: true, yakin: null, arac: null, hiz: 0, irtifa: 0, guc: 0, uyari: '',
  basla: () => {
    if (get().acik) return
    const app = useApp.getState(), pl = PLACES.find((p) => p.id === app.place)
    if (useEdit.getState().editing) useEdit.getState().setEditing(false)
    useSim.getState().setFollow(null); useUcak.getState().setTakip(null)
    if (pl && app.inside && (pl.group === 'İçerisi' || pl.group === 'Asma kat')) yerineGit(pl.p, pl.t)
    else { adim.k = { x: GIRIS[0], y: 0, z: GIRIS[1] }; adim.yaw = 0; adim.egim = 0.03 }
    adim.goz = adim.k.y + GOZ; adim.binis = null; adim.vy = null; adim.arac = null
    useApp.setState({ mode: 'dis', roof: 'tam', view: '3b', selected: null, selectedSpace: null, camGoal: null })
    set({ acik: true, alan: alanAdi(adim.k), asansor: null, arac: null, yakin: null, uyari: '' })
  },
  bitir: (tut = true) => { if (get().acik) { adim.binis = null; adim.vy = null; aracBirak(); set({ arac: null, yakin: null, uyari: '', acik: false, asansor: null, karart: false, tut }) } },
  asansoreBin: () => {
    const a = get().asansor
    if (!a || adim.binis || adim.arac || adim.vy !== null) return
    adim.binis = { t: 0, y0: adim.k.y, y1: a === 'cik' ? 5.5 : 0, bas: { ...adim.k } }
  },
  zipla: () => { if (get().acik && !adim.binis && !adim.arac && adim.vy === null) adim.vy = ZIPLAMA },
  bin: () => {
    if (!get().acik || adim.binis || adim.arac || adim.vy !== null) return
    const a = yakinTasit(adim.k)
    if (!a) return
    const t = a.al()
    t.guc = 0; adim.arac = t; adim.kam = { yon: t.yon, don: 0, egim: 0, bos: 9 }
    useApp.setState({ inside: false }); set({ arac: t.tur, yakin: null, asansor: null, hiz: 0, irtifa: 0, guc: 0, uyari: '' })
  },
  in: () => {
    const t = adim.arac
    if (!t) return
    if (t.tur === 'jet' && !yerde(t)) { set({ uyari: 'Havada inilmez: önce yere kon ve dur' }); return }
    if (Math.abs(t.hiz) > 3) { set({ uyari: 'Önce dur' }); return }
    const [x, z] = kose(t, t.tur === 'jet' ? 6 : 0, t.tur === 'jet' ? 4.4 : 1.6)
    t.hiz = 0; t.guc = 0; t.yol = 0; t.kir = 0; adim.arac = null
    adim.k = bosYer(x, z, zemin(x, z, 0), kalanEsya()); adim.goz = adim.k.y + GOZ; adim.yaw = t.yon + Math.PI; adim.egim = 0; adim.vy = null
    set({ arac: null, uyari: '', alan: alanAdi(adim.k) })
  },
  sifirla: () => { if (!adim.arac) filoyuSifirla() },
}))
/** Soldaki listeden bir yer seçilince yürüyen kişi oraya geçer. */
export function yerineGit(p: readonly number[], t: readonly number[]) {
  const y = p[1] > 6 ? 5.5 : p[1] > 4 ? 3.5 : 0
  adim.k = bosYer(p[0], p[2], y, useEdit.getState().items); adim.goz = adim.k.y + GOZ; adim.binis = null; adim.vy = null
  if (adim.arac) { aracBirak(); useYuru.setState({ arac: null, uyari: '' }) }
  bak(adim.k, { x: t[0], y: t[1], z: t[2] })
}
