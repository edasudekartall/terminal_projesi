import { create } from 'zustand'
import { TOHUM_SAYISI, type Kosu } from './gunHesap'
import type { IsciMesaji } from './gunIsci'

interface GunState {
  acik: boolean
  durum: 'bos' | 'kosuyor' | 'hazir' | 'hata'
  kosular: Kosu[]
  ac: (a: boolean) => void
  kos: () => void
}
let isci: Worker | null = null
const durdur = () => { isci?.terminate(); isci = null }

export const useGun = create<GunState>((set, get) => ({
  acik: false, durum: 'bos', kosular: [],
  ac: (acik) => {
    set({ acik })
    if (acik && get().durum !== 'hazir') get().kos()
    if (!acik && get().durum === 'kosuyor') { durdur(); set({ durum: 'bos', kosular: [] }) }
  },
  kos: () => {
    durdur()
    set({ durum: 'kosuyor', kosular: [] })
    const bitir = (durum: 'hazir' | 'hata') => { durdur(); set({ durum }) }
    try {
      isci = new Worker(new URL('./gunIsci.ts', import.meta.url), { type: 'module' })
      isci.onerror = () => bitir('hata')
      isci.onmessage = (e: MessageEvent<IsciMesaji>) => {
        if ('hata' in e.data) { bitir('hata'); return }
        const kosular = [...get().kosular, e.data.kosu]
        set({ kosular })
        if (kosular.length === TOHUM_SAYISI) bitir('hazir')
      }
    } catch { bitir('hata') }
  },
}))
