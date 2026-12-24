// Gün denemesi işçisi: koşular ana ekranı durdurmasın diye ayrı iş parçacığında çalışır.
import data from '../../../data/terminal.json'
import { ALANLAR, binada } from './gunAlan'
import { gunuKos, TOHUM_SAYISI, type Kosu } from './gunHesap'
import init, { Sim } from './pkg/terminal_sim'

export type IsciMesaji = { kosu: Kosu } | { hata: string }
const gonder = (m: IsciMesaji) => postMessage(m)

init().then(() => {
  const json = JSON.stringify(data)
  for (let t = 1; t <= TOHUM_SAYISI; t++) {
    const s = new Sim(json, t)
    try { gonder({ kosu: gunuKos(s, ALANLAR, binada) }) } finally { s.free() }
  }
}).catch((e) => gonder({ hata: String(e) }))
