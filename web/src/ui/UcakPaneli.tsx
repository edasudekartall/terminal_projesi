import { useSim } from '../sim/simStore'
import { canliUcak, HAL_TR, useUcak } from '../sim/ucakStore'
import { useApp } from '../store'

/** Uçak seçip takip etme; liste uçağın o an ne yaptığını yazar. */
export function UcakSec() {
  const takip = useUcak((s) => s.takip)
  useSim((s) => s.simTime) // listeyi tazele
  return (
    <select aria-label="Uçak takip et" value={takip ?? ''} onChange={(e) => {
      const id = e.target.value === '' ? null : +e.target.value
      if (id !== null) useSim.getState().setFollow(null)
      useUcak.getState().setTakip(id)
    }} className="rounded-full bg-black/30 px-3 py-1.5 text-[13px] text-white outline-none">
      <option value="">Uçak takip et…</option>
      {canliUcak.hepsi.map((u) => <option key={u.id} value={u.id}>{`Uçak ${u.id + 1} · ${HAL_TR[u.hal]}`}</option>)}
    </select>
  )
}

/** Işığı simülasyonun saatine bağlar. */
export function SaatIsigi() {
  const acik = useApp((s) => s.saateGore)
  const set = useApp((s) => s.setSaateGore)
  return (
    <button aria-pressed={acik} title="Gündüz, gün batımı ve gece simülasyonun saatini izler" onClick={() => set(!acik)}
      className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] ${acik ? 'bg-[#b9683a] text-white' : 'bg-black/30 text-white/75 hover:bg-white/10'}`}>Işık saate uysun</button>
  )
}
