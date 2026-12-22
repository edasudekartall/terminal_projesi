import { useEffect, useState } from 'react'
import { CONFIDENCE_LABEL, FLOORS, LOBES, ZONES, type Confidence } from '../data/building'
import { ACTOR_LABEL, TRACK_LABEL, getSteps, loadEngine, version, type Step } from '../engine'
import { zoneShot } from '../scene/Viewport'
import { useStore, type NavSection } from '../store'

const NAV: { id: NavSection; label: string; phase: 'live' | 'next' }[] = [
  { id: 'overview', label: 'Terminale genel bakış', phase: 'live' },
  { id: 'explore', label: '3D terminali keşfet', phase: 'live' },
  { id: 'facility', label: 'Tesis gezgini', phase: 'live' },
  { id: 'journey', label: 'Yolcu yolculuğu', phase: 'next' },
  { id: 'guest', label: 'Guest Experience', phase: 'next' },
  { id: 'bell', label: 'Bell Attendant operasyonu', phase: 'next' },
  { id: 'valet', label: 'Vale operasyonu', phase: 'next' },
  { id: 'dashboard', label: 'Simülasyon paneli', phase: 'next' },
]

const panel = 'pointer-events-auto rounded-xl border border-white/10 bg-[#0d0f12]/80 backdrop-blur'

export function Sidebar() {
  const section = useStore((s) => s.section)
  const setSection = useStore((s) => s.setSection)
  return (
    <nav className={`${panel} w-[232px] p-3`}>
      <div className="px-2 pb-3">
        <div className="text-[10px] uppercase tracking-[0.22em] text-[#d29a6c]">Dijital ikiz · prototip</div>
        <div className="mt-1 text-[15px] font-semibold tracking-wide text-stone-100">JETEX İGA Terminali</div>
        <div className="text-[11px] text-stone-500">İstanbul Havalimanı · Genel havacılık</div>
      </div>
      <ul className="space-y-0.5">
        {NAV.map((n) => (
          <li key={n.id}>
            <button
              onClick={() => setSection(n.id)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${
                section === n.id ? 'bg-white/10 text-stone-100' : 'text-stone-400 hover:bg-white/5 hover:text-stone-200'
              }`}
            >
              {n.label}
              {n.phase === 'next' && <span className="rounded bg-white/5 px-1.5 text-[9px] uppercase tracking-wider text-stone-500">sonraki aşama</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function FloorBar() {
  const floor = useStore((s) => s.floor)
  const setFloor = useStore((s) => s.setFloor)
  const mode = useStore((s) => s.mode)
  const setMode = useStore((s) => s.setMode)
  return (
    <div className="flex items-center gap-2">
      <div className={`${panel} flex p-1`}>
        {FLOORS.map((f) => (
          <button
            key={f.id}
            title={f.hint}
            onClick={() => setFloor(f.id)}
            className={`rounded-lg px-3 py-1.5 text-[12px] transition ${
              floor === f.id ? 'bg-[#c98a5e] text-[#1a120c]' : f.id === 'basement' ? 'text-stone-600 hover:text-stone-400' : 'text-stone-300 hover:bg-white/5'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className={`${panel} flex p-1`}>
        {(['orbit', 'walk'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-lg px-3 py-1.5 text-[12px] ${mode === m ? 'bg-white/15 text-stone-100' : 'text-stone-400 hover:bg-white/5'}`}
          >
            {m === 'orbit' ? 'Yörünge' : 'Yürü'}
          </button>
        ))}
      </div>
    </div>
  )
}

function Badge({ c }: { c: Confidence }) {
  const tone = c === 'verified' ? 'bg-emerald-500/15 text-emerald-300' : c === 'visual' ? 'bg-amber-500/15 text-amber-300' : 'bg-rose-500/15 text-rose-300'
  return <span className={`rounded px-1.5 py-0.5 text-[10px] ${tone}`}>{CONFIDENCE_LABEL[c]}</span>
}

function useEngineSteps() {
  const [steps, setSteps] = useState<{ dep: Step[]; arr: Step[]; v: string } | null>(null)
  useEffect(() => {
    loadEngine().then(() => setSteps({ dep: getSteps('departure'), arr: getSteps('arrival'), v: version() }))
  }, [])
  return steps
}

function StepList({ steps, filter }: { steps: Step[]; filter?: Step['actor'] }) {
  const tracks = ['passenger', 'baggage', 'documents'] as const
  return (
    <div className="space-y-3">
      {tracks.map((t) => {
        const list = steps.filter((s) => s.track === t && (!filter || s.actor === filter))
        if (!list.length) return null
        return (
          <div key={t}>
            <div className="mb-1 text-[10px] uppercase tracking-[0.16em] text-stone-500">{TRACK_LABEL[t]}</div>
            <ol className="space-y-1">
              {list.map((s) => (
                <li key={`${t}${s.no}`} className="flex gap-2 text-[12px] leading-snug text-stone-300">
                  <span className="mt-0.5 w-4 shrink-0 text-right text-[10px] text-[#d29a6c]">{s.no}</span>
                  <span>
                    {s.title}
                    <span className="block text-[10px] text-stone-500">{ACTOR_LABEL[s.actor]} · {s.source}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )
      })}
    </div>
  )
}

export function InfoPanel() {
  const section = useStore((s) => s.section)
  const open = useStore((s) => s.infoOpen)
  const toggle = useStore((s) => s.toggleInfo)
  const selected = useStore((s) => s.selectedZone)
  const selectZone = useStore((s) => s.selectZone)
  const flyTo = useStore((s) => s.flyTo)
  const floor = useStore((s) => s.floor)
  const engine = useEngineSteps()
  const zone = ZONES.find((z) => z.id === selected)

  if (!open)
    return (
      <button onClick={toggle} className={`${panel} px-3 py-2 text-[12px] text-stone-300`}>
        Bilgi panelini aç
      </button>
    )

  return (
    <aside className={`${panel} flex max-h-[calc(100vh-120px)] w-[340px] flex-col`}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <span className="text-[11px] uppercase tracking-[0.18em] text-stone-400">{NAV.find((n) => n.id === section)?.label}</span>
        <button onClick={toggle} className="text-[12px] text-stone-500 hover:text-stone-200">Kapat</button>
      </div>
      <div className="overflow-y-auto px-4 py-3 text-[12.5px] leading-relaxed text-stone-300">
        {floor === 'basement' && (
          <div className="mb-3 rounded-lg border border-rose-400/20 bg-rose-500/10 p-3 text-[12px] text-rose-200">
            Bodrum kat modellenmedi. Sunumda bodrum planı yok ve okunan kaynakların hiçbiri bodrumu tarif etmiyor.
            Ölçülü plan gelince eklenecek.
          </div>
        )}

        {section === 'overview' && (
          <div className="space-y-3">
            <p>Murat Tabanlıoğlu / Tabanlıoğlu Mimarlık tasarımı, Nazende çiçeğinden ilham alan genel havacılık terminali. Mayıs 2026'da açıldı.</p>
            <dl className="grid grid-cols-2 gap-2 text-[12px]">
              {[
                ['Terminal iç alanı', '~5.000 m²'],
                ['Hangar alanı', '~40.000 m²'],
                ['Exclusive suite', '8'],
                ['A la Carte Restaurant & Bar', '2'],
                ['Toplantı odası', '1'],
                ['Loblar', `${LOBES.length} (batı, orta, doğu)`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg bg-white/5 p-2">
                  <dt className="text-[10px] text-stone-500">{k}</dt>
                  <dd className="text-stone-100">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-stone-500">
              Ölçek: s.16'daki r:1670 ve r:1900 etiketleri. Kabuk yükseklikleri ve mobilya ölçüleri renderlardan ve fotoğraflardan tahmindir,
              mühendislik doğruluğu iddia edilmez.
            </p>
            <div className="flex flex-wrap gap-1.5"><Badge c="verified" /><Badge c="visual" /><Badge c="assumption" /></div>
          </div>
        )}

        {section === 'explore' && (zone ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-stone-100">{zone.name}</h3>
              <Badge c={zone.confidence} />
            </div>
            <div className="text-[11px] text-stone-500">
              {zone.floor === 'mezzanine' ? 'Asma kat' : zone.floor === 'ground' ? 'Giriş katı' : 'Dış mekân'} · Kaynak: {zone.source}
            </div>
            {zone.note && <p>{zone.note}</p>}
            <p className="text-[11px] text-stone-500">Konum planlardan orantıyla okundu; kesin ölçü değildir.</p>
          </div>
        ) : (
          <div className="space-y-2">
            <p>Plandaki veya sahnedeki bir etikete tıkla; kamera o alana gider ve bilgisi burada görünür.</p>
            <p className="text-[11px] text-stone-500">Yörünge: sol tık döndür, sağ tık kaydır, tekerlek yakınlaştır. Yürü: WASD, Shift hızlı, Esc çıkış.</p>
          </div>
        ))}

        {section === 'facility' && (
          <div className="space-y-3">
            {(['ground', 'mezzanine'] as const).map((f) => (
              <div key={f}>
                <div className="mb-1 text-[10px] uppercase tracking-[0.16em] text-stone-500">{f === 'ground' ? 'Giriş katı' : 'Asma kat'}</div>
                <ul className="space-y-0.5">
                  {ZONES.filter((z) => z.floor === f).map((z) => (
                    <li key={z.id}>
                      <button
                        onClick={() => {
                          useStore.getState().setFloor(f)
                          selectZone(z.id)
                          setTimeout(() => flyTo(zoneShot(z.id)), 50)
                        }}
                        className="flex w-full items-center justify-between rounded px-1.5 py-1 text-left hover:bg-white/5"
                      >
                        <span>{z.name}</span>
                        <Badge c={z.confidence} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {['journey', 'guest', 'bell', 'valet', 'dashboard'].includes(section) && (
          <div className="space-y-3">
            <div className="rounded-lg border border-amber-400/20 bg-amber-500/10 p-3 text-[12px] text-amber-100">
              Operasyon simülasyonu, mimari onaylandıktan sonra binanın içine yerleştirilecek. Aşağıdaki adımlar Rust simülasyon motorundan
              geliyor ve sunum s.13–14'teki akışları birebir izliyor. Tüm olaylar simülasyondur, canlı sistemlere bağlı değildir.
            </div>
            {!engine && <p className="text-stone-500">Simülasyon motoru yükleniyor…</p>}
            {engine && (
              <>
                {(section === 'journey' || section === 'dashboard') && (
                  <>
                    <h4 className="text-[13px] font-semibold text-stone-100">Giden yolcu</h4>
                    <StepList steps={engine.dep} />
                    <h4 className="pt-2 text-[13px] font-semibold text-stone-100">Gelen yolcu</h4>
                    <StepList steps={engine.arr} />
                  </>
                )}
                {section === 'guest' && <StepList steps={[...engine.dep, ...engine.arr]} filter="guest_experience_agent" />}
                {section === 'bell' && <StepList steps={[...engine.dep, ...engine.arr]} filter="bell_attendant" />}
                {section === 'valet' && <StepList steps={[...engine.dep, ...engine.arr]} filter="valet_attendant" />}
                <p className="text-[10px] text-stone-600">Motor: {engine.v}</p>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}
