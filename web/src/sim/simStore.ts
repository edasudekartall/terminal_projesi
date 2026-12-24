import { create } from 'zustand'

// Simülasyon durumu: ajan anlık görüntüsü ref üzerinden, sayaçlar ve seçimler store üzerinden.

export interface AgentView {
  id: number; kind: number; template: number; x: number; z: number; heading: number
  moving: boolean; inCar: boolean; carrying: boolean; journey: number; step: number; party: number
  /** Yerden yükseklik (m): giriş katı 0, spa 5,5. */
  y: number
}

export const KIND_TR = ['Misafir', 'Yolcu hizmet memuru (GE)', 'Bell Attendant', 'Araç', 'Güvenlik görevlisi', 'Pasaport memuru', 'Spa görevlisi']
export const GUEST_TR = ['İş insanı', 'Beyaz elbiseli misafir', 'Aile babası', 'Aile annesi', 'Çocuk']
export const GE_TR = ['Selin', 'Defne', 'Ada', 'Elif']
export const BELL_TR = ['Kerem', 'Emre', 'Mert', 'Can']
export const GUVENLIK_TR = ['Murat', 'Zeynep', 'Hakan', 'Burak', 'Okan', 'Derya', 'Serkan']
export const PASAPORT_TR = ['Cem', 'Aylin', 'Tolga', 'Nur', 'Volkan']
export const SPA_TR = ['Ece']

export const live: { agents: AgentView[]; byId: Map<number, AgentView>; density: Float32Array | null; grid: number[] } = {
  agents: [], byId: new Map(), density: null, grid: [-56, -30, 112, 64],
}

interface SimState {
  ready: boolean
  running: boolean
  speed: number
  simTime: number
  counters: number[]
  follow: number | null
  density: boolean
  setReady: (r: boolean) => void
  setRunning: (r: boolean) => void
  setSpeed: (s: number) => void
  setSnapshot: (t: number, c: number[]) => void
  setFollow: (id: number | null) => void
  setDensity: (d: boolean) => void
}

export const useSim = create<SimState>((set) => ({
  ready: false, running: true, speed: 30, simTime: 9 * 3600, counters: [0, 0, 0, 0, 0], follow: null, density: false,
  setReady: (ready) => set({ ready }),
  setRunning: (running) => set({ running }),
  setSpeed: (speed) => set({ speed }),
  setSnapshot: (simTime, counters) => set({ simTime, counters }),
  setFollow: (follow) => set({ follow }),
  setDensity: (density) => set({ density }),
}))

export function agentName(a: AgentView) {
  if (a.kind === 0) return GUEST_TR[a.template] ?? 'Misafir'
  if (a.kind === 1) return `GE ${GE_TR[a.template] ?? ''}`.trim()
  if (a.kind === 2) return `Bell Attendant ${BELL_TR[a.template] ?? ''}`.trim()
  if (a.kind === 4) return `Güvenlik ${GUVENLIK_TR[a.template] ?? ''}`.trim()
  if (a.kind === 5) return `Pasaport ${PASAPORT_TR[a.template] ?? ''}`.trim()
  if (a.kind === 6) return `Spa ${SPA_TR[a.template] ?? ''}`.trim()
  return 'Araç'
}

export function fmtClock(t: number) {
  const s = Math.floor(t) % 86400
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}`
}
