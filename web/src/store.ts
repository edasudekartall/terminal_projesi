import { create } from 'zustand'

export type LightPreset = 'gunduz' | 'gunbatimi' | 'gece'
export type Quality = 'dusuk' | 'orta' | 'yuksek'

export type View = '3b' | '2b'
export type RoofMode = 'kesit' | 'gizli' | 'tam'
export type Mode = 'maket' | 'dis'
export type FloorId = 'giris' | 'asma'

export interface Place { id: string; label: string; group: string; mode: Mode; roof: RoofMode; p: [number, number, number]; t: [number, number, number] }
export const PLACES: Place[] = [
  { id: 'dis', label: 'Dış görünüm', group: 'Dışarısı', mode: 'dis', roof: 'tam', p: [0, 4.2, 112], t: [0, 7.5, 16] },
  { id: 'kus', label: 'Kuşbakışı', group: 'Dışarısı', mode: 'dis', roof: 'tam', p: [-75, 85, 120], t: [0, 0, 0] },
  { id: 'giris', label: 'Giriş ve araçlar', group: 'Dışarısı', mode: 'dis', roof: 'tam', p: [14, 3.2, 46], t: [0, 1.6, 27] },
  { id: 'apron', label: 'Apron', group: 'Dışarısı', mode: 'dis', roof: 'tam', p: [-34, 5, -56], t: [4, 1.5, -84] },
  { id: 'karsilama', label: 'Karşılama', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [-3, 1.65, 4.5], t: [7.4, 1.2, 14] },
  { id: 'giriskapi', label: 'Giriş kapısı', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [0, 1.65, 12.5], t: [0, 1.2, 19] },
  { id: 'checkin', label: 'Check-in', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [-4, 1.65, 5.5], t: [6, 1.0, 4] },
  { id: 'bekleme', label: 'Bekleme salonu', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [12, 1.65, -3], t: [-4, 0.9, -13] },
  { id: 'lounge', label: 'Lounge', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [41, 1.65, 9], t: [30, 1.0, -3] },
  { id: 'alacarte', label: 'A la Carte ve bar', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [-37, 1.65, 3], t: [-29, 0.9, -10] },
  { id: 'suit', label: 'Süit', group: 'Asma kat', mode: 'dis', roof: 'tam', p: [31.39, 7.3, 16.44], t: [28.69, 6.2, 12.35] },
  { id: 'spa', label: 'Spa ve cam asansör', group: 'Asma kat', mode: 'dis', roof: 'tam', p: [-29.63, 7.15, -2.85], t: [-31.5, 6.8, -5.8] },
  { id: 'asansor', label: 'Asansör ve merdiven', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [-29.5, 1.65, 4.5], t: [-34.7, 3.2, -1] },
  { id: 'mescit', label: 'Mescit', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [36.6, 1.65, 16.9], t: [33.8, 0.8, 13.6] },
  { id: 'restoran', label: 'Üst kat restoran', group: 'Asma kat', mode: 'dis', roof: 'tam', p: [-40.01, 7.2, -8.88], t: [-45.59, 7.0, -2.53] },
  { id: 'bar', label: 'Üst kat bar', group: 'Asma kat', mode: 'dis', roof: 'tam', p: [-35.33, 7.2, -12.98], t: [-37.3, 6.5, -8.14] },
  { id: 'piyano', label: 'Lobi ve piyano', group: 'İçerisi', mode: 'dis', roof: 'tam', p: [-2.63, 1.65, 8.08], t: [-8.53, 0.9, 9.81] },
  { id: 'maket', label: 'Kesit maket', group: 'Plan', mode: 'maket', roof: 'kesit', p: [-30, 120, 150], t: [0, 0, 0] },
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
  quality: Quality
  selected: string | null
  hovered: string | null
  setLight: (l: LightPreset) => void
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
  setMode: (mode) => set((st) => ({ mode, inside: false, roof: mode === 'dis' ? 'tam' : 'kesit', camGoal: { p: mode === 'dis' ? [0, 4.2, 112] : [-30, 120, 150], t: mode === 'dis' ? [0, 7.5, 16] : [0, 0, 0], n: (st.camGoal?.n ?? 0) + 1 } })),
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
  quality: 'orta',
  selected: null,
  hovered: null,
  setLight: (light) => set({ light }),
  setQuality: (quality) => set({ quality }),
  select: (selected) => set({ selected, selectedSpace: null }),
  hover: (hovered) => set({ hovered }),
}))
