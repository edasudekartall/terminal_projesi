import { create } from 'zustand'

export type LightPreset = 'gunduz' | 'gunbatimi' | 'gece'
export type Quality = 'dusuk' | 'orta' | 'yuksek'

interface AppState {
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
  light: 'gunduz',
  quality: 'orta',
  selected: null,
  hovered: null,
  setLight: (light) => set({ light }),
  setQuality: (quality) => set({ quality }),
  select: (selected) => set({ selected }),
  hover: (hovered) => set({ hovered }),
}))
