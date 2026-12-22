import { useEffect, useMemo, useState } from 'react'
import { catalogById, evidenceCounts, fmtDate, fmtNum, itemById, lounge, polygonArea, SPACE_TYPE_TR, spaceById, terminal } from '../data/terminal'
import { EVIDENCE_TR } from '../data/types'
import type { FloorId, LightPreset, Mode, Quality, RoofMode, View } from '../store'
import { useApp } from '../store'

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

export function TopBar() {
  const { light, setLight, quality, setQuality, view, setView, floor, setFloor, goTo, roof, setRoof, mode, setMode } = useApp()
  return (
    <div className={`pointer-events-auto flex flex-wrap items-center justify-between gap-3 px-3 py-2 ${panel}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="pl-1 pr-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#d79a6c]">Dijital ikiz v4 · 3. aşama</div>
          <div className="text-[15px] font-semibold text-white">Terminal</div>
        </div>
        <Seg<Mode> value={mode} onChange={(m) => { setMode(m); setView('3b') }} options={[
          { id: 'maket', label: 'Maket' },
          { id: 'dis', label: 'Dış görünüm' },
        ]} />
        {mode === 'maket' && <Seg<View> value={view} onChange={setView} options={[{ id: '3b', label: '3B' }, { id: '2b', label: '2B plan' }]} />}
        {mode === 'maket' && <Seg<FloorId> value={floor} onChange={setFloor} options={[{ id: 'giris', label: 'Giriş katı' }, { id: 'asma', label: 'Asma kat' }]} />}
        {view === '3b' && mode === 'maket' && (
          <Seg value={'' as string} onChange={(v) => {
            if (v === 'tum') goTo([-30, 120, 150], [0, 0, 0])
            if (v === 'bati') goTo([-62, 40, 42], [-34.7, 2, -1])
            if (v === 'orta') goTo([-14, 44, 62], [0, 2, 0])
            if (v === 'lounge') goTo([46, 9, 15], [34, 1.5, -1])
          }} options={[{ id: 'tum', label: 'Tümü' }, { id: 'bati', label: 'Batı' }, { id: 'orta', label: 'Orta' }, { id: 'lounge', label: 'Lounge' }]} />
        )}
        {view === '3b' && (
          <Seg<RoofMode> value={roof} onChange={setRoof} options={[{ id: 'kesit', label: 'Kesit' }, { id: 'gizli', label: 'Çatısız' }, { id: 'tam', label: 'Çatılı' }]} />
        )}
      </div>
      <div className="flex items-center gap-3">
        <Seg<LightPreset> value={light} onChange={setLight} options={[
          { id: 'gunduz', label: 'Gündüz' }, { id: 'gunbatimi', label: 'Gün batımı' }, { id: 'gece', label: 'Gece' },
        ]} />
        <Seg<Quality> value={quality} onChange={setQuality} options={[
          { id: 'dusuk', label: 'Düşük' }, { id: 'orta', label: 'Orta' }, { id: 'yuksek', label: 'Yük.' },
        ]} />
      </div>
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
          <Row k="Alan" v={lounge.name} />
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
    ['Eşya (lounge)', String(terminal.items.length)],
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
