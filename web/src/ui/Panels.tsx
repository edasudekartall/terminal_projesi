import { useEffect, useMemo, useState } from 'react'
import { SaatIsigi, UcakSec } from './UcakPaneli'
import { catalogById, evidenceCounts, fmtDate, fmtNum, lounge, polygonArea, SPACE_TYPE_TR, spaceById, terminal } from '../data/terminal'
import { EVIDENCE_TR } from '../data/types'
import type { FloorId, LightPreset, RoofMode, View } from '../store'
import { PLACES, useApp } from '../store'
import { itemOf, useEdit } from '../edit/editStore'
import { Kalite } from './Kalite'
import { kontroller, kontrolYazi } from '../sim/kontrol'
import { agentName, fmtClock, KIND_TR, live, useSim } from '../sim/simStore'
import { GunDugmesi } from './GunDenemesi'
import simData from '../../../data/terminal.json'

/** Dar ekranda tek satırda kayan alt çubuklar. */
const CUBUK = 'max-w-full max-md:flex-nowrap max-md:overflow-x-auto max-md:[scrollbar-width:none] [&>*]:shrink-0'
const panel = 'rounded-xl border border-white/10 bg-[#16130f]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.35)]'

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; disabled?: boolean; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex shrink-0 gap-1 rounded-full bg-black/30 p-1">
      {options.map((o) => (
        <button key={o.id} disabled={o.disabled} title={o.hint} onClick={() => onChange(o.id)}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition ${value === o.id ? 'bg-[#b9683a] text-white' : o.disabled ? 'cursor-not-allowed text-white/30' : 'text-white/75 hover:bg-white/10'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  return now
}

/** Simülasyonun günü: gece yarısından sonra takvim de ilerler. */
const ILK_GUN = new Date()
const simGunu = (t: number) => fmtDate(new Date(ILK_GUN.getFullYear(), ILK_GUN.getMonth(), ILK_GUN.getDate() + Math.floor(t / 86400), 12)).slice(0, 10)

/** Üst şerit: başlık, saat ve canlı sayaçlar (sayaçlar 5. aşamada simülasyondan beslenecek). */
export function TopBar() {
  const now = useClock()
  const p2 = (n: number) => String(n).padStart(2, '0')
  const ready = useSim((s) => s.ready)
  const simTime = useSim((s) => s.simTime)
  const c = useSim((s) => s.counters)
  const stats: [string, string][] = [
    ['Gelen misafir', ready ? String(c[0]) : '–'], ['İçeride', ready ? String(c[1]) : '–'], ['Personel', ready ? String(c[2]) : '–'], ['Bekleyen araç', ready ? String(c[3]) : '–'],
  ]
  return (
    <div className={`pointer-events-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2 md:px-4 ${panel}`}>
      <div className="flex items-center gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d79a6c]">Dijital ikiz v15</div>
          <div className="text-[15px] font-semibold text-white">Terminal</div>
        </div>
        <div className="h-8 w-px bg-white/10" />
        <div>
          <div className="text-[22px] font-semibold tabular-nums leading-none text-white">{ready ? fmtClock(simTime) : `${p2(now.getHours())}:${p2(now.getMinutes())}`}</div>
          <div className="mt-1 text-[11px] text-white/50">{ready ? simGunu(simTime) : fmtDate(now).slice(0, 10)}{ready ? ' · simülasyon' : ''}</div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 max-md:w-full">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-lg bg-black/25 px-2 py-1.5 md:min-w-[96px] md:px-3">
            <div className="truncate text-[11px] text-white/50">{k}</div>
            <div className="text-[17px] font-semibold tabular-nums text-white">{v}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Sol liste: gitmek istenen yer. */
export function Places() {
  const place = useApp((s) => s.place)
  const goPlace = useApp((s) => s.goPlace)
  const [acik, setAcik] = useState(false) // yalnız dar ekranda: liste düğmeyle açılır
  const groups = [...new Set(PLACES.map((p) => p.group))]
  return (
    <div className={`pointer-events-auto max-h-full shrink-0 overflow-y-auto md:w-[200px] ${panel}`}>
      <button aria-expanded={acik} onClick={() => setAcik(!acik)} className="block px-4 py-2.5 text-left text-[13px] font-semibold text-white md:hidden">
        {acik ? 'Listeyi kapat' : 'Yerler'}
      </button>
      <div className={`p-2 md:block ${acik ? 'w-[200px]' : 'hidden'}`}>
      {groups.map((g) => (
        <div key={g} className="mb-1">
          <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">{g}</div>
          {PLACES.filter((p) => p.group === g).map((p) => (
            <button key={p.id} onClick={() => { goPlace(p.id); setAcik(false) }}
              className={`block w-full rounded-lg px-3 py-1.5 text-left text-[13.5px] transition ${place === p.id ? 'bg-[#b9683a] text-white' : 'text-white/80 hover:bg-white/10'}`}>
              {p.label}
            </button>
          ))}
        </div>
      ))}
      </div>
    </div>
  )
}

/** Alt köşe: çatı ve ışık. */
export function ViewControls() {
  const { light, setLight, roof, setRoof, mode, view, setView, floor, setFloor, selectSpace } = useApp()
  return (
    <div className={`pointer-events-auto flex flex-wrap items-center gap-2 p-1.5 ${CUBUK} ${panel}`}>
      <Seg<RoofMode> value={roof} onChange={setRoof} options={[{ id: 'tam', label: 'Çatılı' }, { id: 'kesit', label: 'Kesit' }, { id: 'gizli', label: 'Çatısız' }]} />
      <Seg<LightPreset> value={light} onChange={setLight} options={[{ id: 'gunduz', label: 'Gündüz' }, { id: 'gunbatimi', label: 'Gün batımı' }, { id: 'gece', label: 'Gece' }]} />
      <Kalite />
      {mode === 'maket' && <Seg<View> value={view} onChange={setView} options={[{ id: '3b', label: '3B' }, { id: '2b', label: '2B plan' }]} />}
      {mode === 'maket' && view === '2b' && <Seg<FloorId> value={floor} onChange={(k) => { if (k !== floor) { setFloor(k); selectSpace(null) } }} options={[{ id: 'giris', label: 'Giriş katı' }, { id: 'asma', label: 'Asma kat' }]} />}
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (<><dt className="text-white/50">{k}</dt><dd className="text-white">{v}</dd></>)
}

export function Details() {
  const selected = useApp((s) => s.selected)
  const selectedSpace = useApp((s) => s.selectedSpace)
  useEdit((s) => s.items)
  const it = itemOf(selected)
  const c = it ? catalogById.get(it.catalogId)! : null
  const sp = selectedSpace ? spaceById.get(selectedSpace) : null
  if (sp) return (
    <div className={`pointer-events-auto w-[270px] p-4 ${panel}`}>
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">Seçili alan</div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
        <Row k="Ad" v={sp.name} />
        <Row k="Tür" v={SPACE_TYPE_TR[sp.type] ?? sp.type} />
        <Row k="Kat" v={sp.floorId === 'asma' ? 'Asma kat' : 'Giriş katı'} />
        <Row k="Alan" v={`${fmtNum(polygonArea(sp.polygon), 0)} m²`} />
        <Row k="Kanıt" v={EVIDENCE_TR[sp.evidence]} />
        {sp.source && <Row k="Kaynak" v={sp.source} />}
      </dl>
      {sp.note && <p className="mt-3 text-[12px] leading-snug text-white/55">{sp.note}</p>}
      <p className="mt-3 text-[12px] leading-snug text-white/45">Sınırlar plan çiziminden oranla okundu; kesin ölçü değildir.</p>
    </div>
  )
  if (!it) return null
  return (
    <div className={`pointer-events-auto w-[270px] p-4 ${panel}`}>
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">{it ? 'Seçili öğe' : 'Salon'}</div>
      {it && c ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          <Row k="Ad" v={c.name} />
          <Row k="Tür" v={c.category} />
          <Row k="Ölçü" v={`${fmtNum(c.dims.w)} × ${fmtNum(c.dims.d)} × ${fmtNum(c.dims.h)} m`} />
          <Row k="Konum" v={`x ${fmtNum(it.position[0], 1)} · z ${fmtNum(it.position[2], 1)}`} />
          <Row k="Dönüş" v={`${Math.round(((it.rotation % 360) + 360) % 360)}°`} />
          <Row k="Alan" v={(it.spaceId && spaceById.get(it.spaceId)?.name) || "Dış alan"} />
          <Row k="Kanıt" v={EVIDENCE_TR[it.evidence ?? 'varsayim']} />
          {c.note && <Row k="Kaynak" v={c.note} />}
        </dl>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          <Row k="Ad" v={lounge.name} />
          <Row k="Kat" v="Giriş katı" />
          <Row k="Alan" v={`${fmtNum(lounge.area ?? 0, 0)} m²`} />
          <Row k="Kapasite" v={`${lounge.capacity} kişi (varsayım)`} />
          <Row k="Kanıt" v={EVIDENCE_TR[lounge.evidence]} />
          <Row k="Kaynak" v="Sunum s.10 lounge renderı, video 00:54–00:58" />
        </dl>
      )}
      {!it && <p className="mt-3 text-[12px] leading-snug text-white/55">{lounge.note}</p>}
    </div>
  )
}

export function Summary() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t) }, [])
  const ev = useMemo(evidenceCounts, [])
  const floor = useApp((s) => s.floor)
  const fl = terminal.spaces.filter((s) => s.floorId === floor && s.type !== 'terrace')
  const cells = [
    ['Kat', floor === 'asma' ? 'Asma kat' : 'Giriş katı'],
    ['Alan sayısı / toplam', `${fl.length} · ${fmtNum(fl.reduce((a, s) => a + polygonArea(s.polygon), 0), 0)} m²`],
    ['Eşya', String(terminal.items.length)],
    ['Varsayım / görsel yorum', `${ev.varsayim} / ${ev.gorsel_yorum}`],
    ['Veri güncelleme', '24.12.2026'],
    ['Şu an', fmtDate(now)],
  ]
  return (
    <div className={`pointer-events-auto grid grid-cols-3 gap-px overflow-hidden md:grid-cols-6 ${panel}`}>
      {cells.map(([k, v]) => (
        <div key={k} className="bg-black/10 px-4 py-2">
          <div className="text-[11px] text-white/50">{k}</div>
          <div className="text-[14px] font-medium text-white">{v}</div>
        </div>
      ))}
    </div>
  )
}

/** Alt orta: simülasyon denetimi (oynat, hız, yoğunluk, kişi seç). */
export function SimBar() {
  const { running, setRunning, speed, setSpeed, density, setDensity, follow, setFollow, ready } = useSim()
  useSim((s) => s.simTime) // listeyi tazele
  if (!ready) return null
  const people = live.agents.filter((a) => (a.kind === 0 && a.party === a.id) || (a.kind !== 0 && a.kind !== 3))
  return (
    <div className={`pointer-events-auto flex flex-wrap items-center gap-2 p-1.5 ${CUBUK} ${panel}`}>
      <button onClick={() => setRunning(!running)} className="rounded-full bg-[#b9683a] px-3 py-1.5 text-[13px] text-white">{running ? 'Duraklat' : 'Oynat'}</button>
      <Seg<string> value={String(speed)} onChange={(v) => setSpeed(+v)} options={[{ id: '1', label: '1×' }, { id: '10', label: '10×' }, { id: '30', label: '30×' }, { id: '120', label: '120×' }]} />
      <button onClick={() => setDensity(!density)} className={`rounded-full px-3 py-1.5 text-[13px] ${density ? 'bg-[#b9683a] text-white' : 'bg-black/30 text-white/75 hover:bg-white/10'}`}>Yoğunluk</button>
      <GunDugmesi />
      <select value={follow ?? ''} onChange={(e) => setFollow(e.target.value === '' ? null : +e.target.value)}
        className="rounded-full bg-black/30 px-3 py-1.5 text-[13px] text-white outline-none">
        <option value="">Kişi takip et…</option>
        {people.map((a) => <option key={a.id} value={a.id}>{agentName(a)}{a.kind === 0 ? (a.journey === 1 ? ' · giden' : ' · gelen') : ''}</option>)}
      </select>
      <UcakSec />
      <SaatIsigi />
    </div>
  )
}

const STEPS: Record<string, string[]> = {
  dep: simData.sim.departureSteps, arr: simData.sim.arrivalSteps, bell: simData.sim.bellSteps, ge: simData.sim.geSteps, guv: simData.sim.guvenlikSteps, pas: simData.sim.pasaportSteps, spa: simData.sim.spaSteps,
}

/** Takip edilen kişinin yolculuk adımları (noktalı sıra). */
export function FollowPanel() {
  const follow = useSim((s) => s.follow)
  const setFollow = useSim((s) => s.setFollow)
  useSim((s) => s.simTime)
  if (follow === null) return null
  const a = live.byId.get(follow)
  if (!a) return null
  const lead = a.kind === 0 && a.party !== a.id ? live.byId.get(a.party) ?? a : a
  const key = a.kind === 1 ? 'ge' : a.kind === 2 ? 'bell' : a.kind === 4 ? 'guv' : a.kind === 5 ? 'pas' : a.kind === 6 ? 'spa' : lead.journey === 2 ? 'arr' : 'dep'
  const steps = STEPS[key]
  const cur = Math.min(a.kind === 0 ? lead.step : a.step, steps.length - 1)
  const title = a.kind === 0 ? (lead.journey === 2 ? 'Gelen yolcu deneyimi' : 'Giden yolcu deneyimi') : a.kind === 1 ? 'Yolcu hizmet memuru görevi' : a.kind === 4 ? 'Güvenlik görevi' : a.kind === 5 ? 'Pasaport görevi' : a.kind === 6 ? 'Spa görevi' : 'Bagaj görevi'
  return (
    <div className={`pointer-events-auto mx-auto w-[min(760px,92vw)] px-4 py-3 ${panel}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">{title}</div>
          <div className="text-[15px] font-semibold text-white">{agentName(a)} <span className="text-[12px] font-normal text-white/50">· {KIND_TR[a.kind]}</span></div>
        </div>
        <button onClick={() => setFollow(null)} className="rounded-full bg-black/30 px-3 py-1.5 text-[12px] text-white/80 hover:bg-white/10">Takibi bırak</button>
      </div>
      <div className="mt-3 flex items-center">
        {steps.map((s, i) => (
          <div key={s} className="flex flex-1 items-center">
            <div title={s} className={`h-3 w-3 rounded-full border ${i < cur ? 'border-[#d79a6c] bg-[#d79a6c]' : i === cur ? 'border-white bg-[#b9683a] ring-4 ring-[#b9683a]/30' : 'border-white/30 bg-transparent'}`} />
            {i < steps.length - 1 && <div className={`h-px flex-1 ${i < cur ? 'bg-[#d79a6c]' : 'bg-white/20'}`} />}
          </div>
        ))}
      </div>
      <div className="mt-2 text-[13px] text-white"><span className="text-white/50">{cur + 1}/{steps.length} · </span>{steps[cur]}{kontrolYazi(kontroller.get(a.id)) && <span className="text-[#d79a6c]"> · {kontrolYazi(kontroller.get(a.id))}</span>}</div>
    </div>
  )
}
