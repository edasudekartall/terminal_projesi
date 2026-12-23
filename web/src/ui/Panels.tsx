import { useEffect, useMemo, useState } from 'react'
import { catalogById, evidenceCounts, fmtDate, fmtNum, itemById, lounge, polygonArea, SPACE_TYPE_TR, spaceById, terminal } from '../data/terminal'
import { EVIDENCE_TR } from '../data/types'
import type { LightPreset, RoofMode, View } from '../store'
import { PLACES, useApp } from '../store'

const panel = 'rounded-xl border border-white/10 bg-[#16130f]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.35)]'

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; disabled?: boolean; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-full bg-black/30 p-1">
      {options.map((o) => (
        <button key={o.id} disabled={o.disabled} title={o.hint} onClick={() => onChange(o.id)}
          className={`rounded-full px-3 py-1.5 text-[13px] transition ${value === o.id ? 'bg-[#b9683a] text-white' : o.disabled ? 'cursor-not-allowed text-white/30' : 'text-white/75 hover:bg-white/10'}`}>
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

/** Üst şerit: başlık, saat ve canlı sayaçlar (sayaçlar 5. aşamada simülasyondan beslenecek). */
export function TopBar() {
  const now = useClock()
  const p2 = (n: number) => String(n).padStart(2, '0')
  const stats: [string, string][] = [
    ['Gelen misafir', '–'], ['İçeride', '–'], ['Personel', '–'], ['Bekleyen araç', '–'],
  ]
  return (
    <div className={`pointer-events-auto flex items-center justify-between gap-4 px-4 py-2 ${panel}`}>
      <div className="flex items-center gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d79a6c]">Dijital ikiz v7</div>
          <div className="text-[15px] font-semibold text-white">Terminal</div>
        </div>
        <div className="h-8 w-px bg-white/10" />
        <div>
          <div className="text-[22px] font-semibold tabular-nums leading-none text-white">{p2(now.getHours())}:{p2(now.getMinutes())}</div>
          <div className="mt-1 text-[11px] text-white/50">{p2(now.getDate())}.{p2(now.getMonth() + 1)}.{now.getFullYear()}</div>
        </div>
      </div>
      <div className="flex items-center gap-1">
        {stats.map(([k, v]) => (
          <div key={k} className="min-w-[96px] rounded-lg bg-black/25 px-3 py-1.5">
            <div className="text-[11px] text-white/50">{k}</div>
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
  const groups = [...new Set(PLACES.map((p) => p.group))]
  return (
    <div className={`pointer-events-auto w-[200px] p-2 ${panel}`}>
      {groups.map((g) => (
        <div key={g} className="mb-1">
          <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">{g}</div>
          {PLACES.filter((p) => p.group === g).map((p) => (
            <button key={p.id} onClick={() => goPlace(p.id)}
              className={`block w-full rounded-lg px-3 py-1.5 text-left text-[13.5px] transition ${place === p.id ? 'bg-[#b9683a] text-white' : 'text-white/80 hover:bg-white/10'}`}>
              {p.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

/** Alt köşe: çatı ve ışık. */
export function ViewControls() {
  const { light, setLight, roof, setRoof, mode, view, setView } = useApp()
  return (
    <div className={`pointer-events-auto flex flex-wrap items-center gap-2 p-1.5 ${panel}`}>
      <Seg<RoofMode> value={roof} onChange={setRoof} options={[{ id: 'tam', label: 'Çatılı' }, { id: 'kesit', label: 'Kesit' }, { id: 'gizli', label: 'Çatısız' }]} />
      <Seg<LightPreset> value={light} onChange={setLight} options={[{ id: 'gunduz', label: 'Gündüz' }, { id: 'gunbatimi', label: 'Gün batımı' }, { id: 'gece', label: 'Gece' }]} />
      {mode === 'maket' && <Seg<View> value={view} onChange={setView} options={[{ id: '3b', label: '3B' }, { id: '2b', label: '2B plan' }]} />}
    </div>
  )
}

export function Catalog() {
  const select = useApp((s) => s.select)
  const selected = useApp((s) => s.selected)
  const rows = useMemo(() => terminal.catalog.map((c) => ({ c, items: terminal.items.filter((i) => i.catalogId === c.id) })), [])
  const pick = (ids: string[]) => {
    const cur = selected ? ids.indexOf(selected) : -1
    select(ids[(cur + 1) % ids.length])
  }
  return (
    <div className={`pointer-events-auto flex w-[230px] flex-col overflow-hidden ${panel}`}>
      <div className="px-4 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">Katalog</div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {rows.map(({ c, items }) => {
          const active = selected ? itemById.get(selected)?.catalogId === c.id : false
          return (
            <button key={c.id} onClick={() => pick(items.map((i) => i.id))}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] ${active ? 'bg-[#b9683a]/25 text-white' : 'text-white/80 hover:bg-white/5'}`}>
              <span className="leading-tight">{c.name}</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/70">{items.length}</span>
            </button>
          )
        })}
      </div>
      <div className="border-t border-white/10 px-4 py-2.5 text-[11.5px] leading-snug text-white/50">Sürükle-bırak ve yeni eşya ekleme 4. aşamada gelecek.</div>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (<><dt className="text-white/50">{k}</dt><dd className="text-white">{v}</dd></>)
}

export function Details() {
  const selected = useApp((s) => s.selected)
  const selectedSpace = useApp((s) => s.selectedSpace)
  const it = selected ? itemById.get(selected) : null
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
    ['Veri güncelleme', '22.12.2026'],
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
