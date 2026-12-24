import { create } from 'zustand'

export type LightPreset = 'gunduz' | 'gunbatimi' | 'gece'
export type Quality = 'dusuk' | 'orta' | 'yuksek'

export type View = '3b' | '2b'
export type RoofMode = 'kesit' | 'gizli' | 'tam'
export type Mode = 'maket' | 'dis'
export type FloorId = 'giris' | 'asma'

export interface Place { id: string; label: string; group: string; mode: Mode; roof: RoofMode; p: [number, number, number]; t: [number, number, number] }
const ic = { mode: 'dis', roof: 'tam' } as const
export const PLACES: Place[] = [
  { id: 'dis', label: 'Dış görünüm', group: 'Dışarısı', ...ic, p: [-16, 5.2, 78], t: [-1, 5.0, 6] },
  { id: 'kus', label: 'Kuşbakışı', group: 'Dışarısı', ...ic, p: [-58, 62, 84], t: [0, 2, 0] },
  { id: 'giris', label: 'Giriş ve araçlar', group: 'Dışarısı', ...ic, p: [7, 2.6, 40], t: [-2.6, 2.4, 20] },
  { id: 'apron', label: 'Apron', group: 'Dışarısı', ...ic, p: [-34, 5, -56], t: [4, 3, -20] },
  { id: 'ucaklar', label: 'Uçaklar', group: 'Dışarısı', ...ic, p: [-78, 13, -44], t: [-14, 2, -104] },
  { id: 'pist', label: 'Pist', group: 'Dışarısı', ...ic, p: [40, 16, -222], t: [-90, 4, -310] },
  { id: 'giriskapi', label: 'Giriş kapısı', group: 'İçerisi', ...ic, p: [-2.4, 1.65, 11.5], t: [-2.4, 1.9, 19] },
  { id: 'resepsiyon', label: 'Resepsiyon', group: 'İçerisi', ...ic, p: [-3.6, 1.65, 10.8], t: [3.0, 2.0, 1.5] },
  { id: 'piyano', label: 'Lobi ve piyano', group: 'İçerisi', ...ic, p: [0.8, 1.6, 15.2], t: [4.6, 1.8, 9.5] },
  { id: 'pasaport', label: 'Pasaport ve güvenlik', group: 'İçerisi', ...ic, p: [-2.0, 1.65, 8.2], t: [-9, 1.5, 1.6] },
  { id: 'bekleme', label: 'Bekleme salonu', group: 'İçerisi', ...ic, p: [-15.6, 1.65, -8.4], t: [-4, 1.7, -12.4] },
  { id: 'dutyfree', label: 'Duty Free', group: 'İçerisi', ...ic, p: [-0.6, 1.65, -14.0], t: [13, 2.4, -3.0] },
  { id: 'lounge', label: 'Lounge', group: 'İçerisi', ...ic, p: [23.4, 1.7, -1.6], t: [34, 2.5, -0.4] },
  { id: 'oyun', label: 'Oyun alanı', group: 'İçerisi', ...ic, p: [36.0, 1.65, -10.6], t: [28.4, 1.2, -8.6] },
  { id: 'bar', label: 'Bar', group: 'İçerisi', ...ic, p: [-19.4, 1.65, -9.2], t: [-28.0, 1.9, -8.2] },
  { id: 'mescit', label: 'Mescit', group: 'İçerisi', ...ic, p: [22.0, 1.65, 12.2], t: [24.6, 1.2, 6.8] },
  { id: 'asansor', label: 'Cam asansör ve merdiven', group: 'İçerisi', ...ic, p: [-27.4, 1.65, -0.4], t: [-34.4, 3.4, -2.4] },
  { id: 'restoran', label: 'A la Carte restoran', group: 'Asma kat', ...ic, p: [-38.2, 7.15, -7.4], t: [-45, 7.3, -14.6] },
  { id: 'spa', label: 'Spa girişi', group: 'Asma kat', ...ic, p: [-29.2, 7.1, 0.6], t: [-31.6, 6.9, -7] },
  { id: 'spaoda', label: 'Spa ve masaj', group: 'Asma kat', ...ic, p: [-27.2, 7.35, -6.9], t: [-24.9, 6.3, -10.2] },
  { id: 'suit', label: 'Süit 1', group: 'Asma kat', ...ic, p: [-43.7, 7.05, 4.5], t: [-48, 7.0, 2.2] },
  { id: 'suit6', label: 'Süit 6', group: 'Asma kat', ...ic, p: [30.5, 5.1, 11.9], t: [27.4, 4.9, 14.6] },
  { id: 'maket', label: 'Çatısız maket', group: 'Plan', mode: 'maket', roof: 'gizli', p: [-26, 118, 118], t: [-2, 0, 0] },
]

interface AppState {
  inside: boolean
  place: string
  goPlace: (id: string) => void
  mode: Mode
  setMode: (m: Mode) => void
  roof: RoofMode
  setRoof: (r: RoofMode) => void
  camGoal: { p: [number, number, number]; t: [number, number, number]; n: number } | null
  goTo: (p: [number, number, number], t: [number, number, number]) => void
  view: View
  floor: FloorId
  selectedSpace: string | null
  setView: (v: View) => void
  setFloor: (f: FloorId) => void
  selectSpace: (id: string | null) => void
  light: LightPreset
  /** Işık simülasyonun saatini izler; elle ışık seçilince kapanır. */
  saateGore: boolean
  quality: Quality
  selected: string | null
  hovered: string | null
  setLight: (l: LightPreset) => void
  setSaateGore: (a: boolean) => void
  setQuality: (q: Quality) => void
  select: (id: string | null) => void
  hover: (id: string | null) => void
}

export const useApp = create<AppState>((set) => ({
  place: 'dis',
  inside: false,
  goPlace: (id) => set((st) => {
    const pl = PLACES.find((x) => x.id === id)!
    return { place: id, inside: pl.group === 'İçerisi' || pl.group === 'Asma kat', mode: pl.mode, roof: pl.roof, view: '3b', camGoal: { p: pl.p, t: pl.t, n: (st.camGoal?.n ?? 0) + 1 } }
  }),
  mode: 'dis',
  setMode: (mode) => set((st) => ({ mode, inside: false, roof: mode === 'dis' ? 'tam' : 'gizli', camGoal: { p: mode === 'dis' ? [-16, 5.2, 78] : [-26, 118, 118], t: mode === 'dis' ? [-1, 5.0, 6] : [-2, 0, 0], n: (st.camGoal?.n ?? 0) + 1 } })),
  roof: 'tam',
  setRoof: (roof) => set({ roof }),
  camGoal: null,
  goTo: (p, t) => set((st) => ({ camGoal: { p, t, n: (st.camGoal?.n ?? 0) + 1 } })),
  view: '3b',
  floor: 'giris',
  selectedSpace: null,
  setView: (view) => set({ view }),
  setFloor: (floor) => set({ floor }),
  selectSpace: (selectedSpace) => set({ selectedSpace, selected: null }),
  light: 'gunduz',
  saateGore: true,
  quality: 'orta',
  selected: null,
  hovered: null,
  setLight: (light) => set({ light, saateGore: false }),
  setSaateGore: (saateGore) => set({ saateGore }),
  setQuality: (quality) => set({ quality }),
  select: (selected) => set({ selected, selectedSpace: null }),
  hover: (hovered) => set({ hovered }),
}))
