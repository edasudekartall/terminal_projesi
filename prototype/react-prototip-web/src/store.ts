import { create } from 'zustand'
import type { Floor } from './data/building'

export type NavSection =
  | 'overview' | 'explore' | 'journey' | 'guest' | 'bell' | 'valet' | 'dashboard' | 'facility'

export interface CameraShot {
  position: [number, number, number]
  target: [number, number, number]
}

interface State {
  floor: Floor
  mode: 'orbit' | 'walk'
  section: NavSection
  selectedZone: string | null
  infoOpen: boolean
  shot: CameraShot | null
  shotId: number
  setFloor: (f: Floor) => void
  setMode: (m: 'orbit' | 'walk') => void
  setSection: (s: NavSection) => void
  selectZone: (id: string | null) => void
  toggleInfo: () => void
  flyTo: (shot: CameraShot) => void
}

export const FLOOR_SHOTS: Record<Floor, CameraShot> = {
  exterior: { position: [0, 3.2, 98], target: [0, 7.5, 16] },
  ground: { position: [0, 95, 55], target: [0, 0, 0] },
  mezzanine: { position: [0, 95, 55], target: [0, 5.5, 0] },
  basement: { position: [0, 95, 55], target: [0, 0, 0] },
  airside: { position: [-30, 26, -85], target: [0, 4, -20] },
}

export const useStore = create<State>((set) => ({
  floor: 'exterior',
  mode: 'orbit',
  section: 'explore',
  selectedZone: null,
  infoOpen: true,
  shot: FLOOR_SHOTS.exterior,
  shotId: 0,
  setFloor: (floor) =>
    set((s) => ({ floor, shot: FLOOR_SHOTS[floor], shotId: s.shotId + 1, mode: 'orbit' })),
  setMode: (mode) => set({ mode }),
  setSection: (section) => set({ section }),
  selectZone: (selectedZone) => set({ selectedZone, infoOpen: true }),
  toggleInfo: () => set((s) => ({ infoOpen: !s.infoOpen })),
  flyTo: (shot) => set((s) => ({ shot, shotId: s.shotId + 1, mode: 'orbit' })),
}))
