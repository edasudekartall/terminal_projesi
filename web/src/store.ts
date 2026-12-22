import { create } from 'zustand'

export type LightPreset = 'gunduz' | 'gunbatimi' | 'gece'
export type Quality = 'dusuk' | 'orta' | 'yuksek'

export type View = '3b' | '2b'
export type FloorId = 'giris' | 'asma'

interface AppState {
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
