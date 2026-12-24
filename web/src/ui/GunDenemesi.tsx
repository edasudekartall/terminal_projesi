import { useMemo, useState, type PointerEvent } from 'react'
import { fmtNum } from '../data/terminal'
import { ALANLAR } from '../sim/gunAlan'
import { DILIM_SAYISI, katla, KATLAR, ozetle, saat, TOHUM_SAYISI } from '../sim/gunHesap'
import { useGun } from '../sim/gunStore'

const panel = 'rounded-xl border border-white/10 bg-[#16130f]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.35)]'
const sec = (a: boolean) => `rounded-full px-2.5 py-1 text-[12px] transition ${a ? 'bg-[#b9683a] text-white' : 'text-white/75 hover:bg-white/10'}`
const SERILER = [{ ad: 'Tüm terminal', kapasite: undefined as number | undefined }, ...ALANLAR]
const W = 320, H = 150, SOL = 26, SAG = 6, UST = 8, ALT = 20
const X = (d: number) => SOL + (d / (DILIM_SAYISI - 1)) * (W - SOL - SAG)
const kisi = (n: number) => fmtNum(n, n < 10 ? 1 : 0)

export function GunDugmesi() {
  const { acik, ac } = useGun()
  return <button aria-pressed={acik} onClick={() => ac(!acik)} className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] ${acik ? 'bg-[#b9683a] text-white' : 'bg-black/30 text-white/75 hover:bg-white/10'}`}>Gün denemesi</button>
}

/** Eksen üst sınırı: 1, 2, 5 adımlarıyla yuvarlanır. */
function ustSinir(v: number) {
  const b = 10 ** Math.floor(Math.log10(Math.max(v, 1)))
  return [1, 2, 5, 10].map((k) => k * b).find((k) => k >= v)!
}

/** Aynı günü çok kez koşup saat saat doluluğu, zirveyi ve kapasiteyi gösterir. */
export function GunDenemesi() {
  const { acik, ac, durum, kosular, kos } = useGun()
  const [seri, setSeri] = useState(0)
  const [kat, setKat] = useState<number>(1)
  const [d, setD] = useState<number | null>(null)
  const o = useMemo(() => (durum === 'hazir' ? ozetle(katla(kosular, kat), seri) : null), [durum, kosular, kat, seri])
  if (!acik) return null
  const kap = SERILER[seri].kapasite
  const ust = o ? ustSinir(Math.max(o.enCok, kap && o.enCok > kap * 0.5 ? kap : 0)) : 1
  const Y = (v: number) => UST + (1 - v / ust) * (H - UST - ALT)
  const cizgi = (v: number[]) => v.map((q, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(q).toFixed(1)}`).join('')
  const izle = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W
    setD(Math.max(0, Math.min(DILIM_SAYISI - 1, Math.round(((x - SOL) / (W - SOL - SAG)) * (DILIM_SAYISI - 1)))))
  }
  return (
    <section aria-label="Gün denemesi" className={`pointer-events-auto order-1 max-h-full w-[min(350px,92vw)] overflow-y-auto p-4 ${panel}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#d79a6c]">Gün denemesi</div>
          <div className="mt-0.5 text-[12px] text-white/60">07:00–24:00, içerideki misafir sayısı</div>
        </div>
        <button onClick={() => ac(false)} className="rounded-full bg-black/30 px-3 py-1 text-[12px] text-white/80 hover:bg-white/10">Kapat</button>
      </div>
      {durum === 'kosuyor' && (
        <div role="status" className="mt-4 text-[13px] text-white/80">
          Aynı gün farklı gelişlerle koşuluyor: {kosular.length}/{TOHUM_SAYISI}
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-[#d98a4e] transition-[width]" style={{ width: `${(100 * kosular.length) / TOHUM_SAYISI}%` }} /></div>
        </div>
      )}
      {durum === 'hata' && <div role="alert" className="mt-4 text-[13px] text-white/80">Deneme bu tarayıcıda çalıştırılamadı. <button onClick={kos} className="underline">Yeniden dene</button></div>}
      {o && (
        <>
          <div role="group" aria-label="Alan" className="mt-3 flex flex-wrap gap-1">
            {SERILER.map((s, i) => <button key={s.ad} aria-pressed={i === seri} onClick={() => setSeri(i)} className={sec(i === seri)}>{s.ad}</button>)}
          </div>
          <div role="group" aria-label="Trafik" className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-white/60">Trafik
            {KATLAR.map((k) => <button key={k} aria-pressed={k === kat} onClick={() => setKat(k)} className={sec(k === kat)}>{k}×</button>)}
          </div>
          <p className="mt-3 text-[14px] leading-snug text-white">
            En yoğun saat {saat(o.zirveDilim)}: ortalama {kisi(o.zirve)}, en çok {kisi(o.enCok)} misafir.{kap ? ` En yoğun anda doluluk %${Math.round((100 * o.enCok) / kap)} (kapasite ${kap}).` : ''}
          </p>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full touch-none" role="img" aria-label={`Saat saat misafir sayısı, en yoğun saat ${saat(o.zirveDilim)}`} onPointerMove={izle} onPointerDown={izle} onPointerLeave={() => setD(null)}>
            {[0, ust / 2, ust].map((v) => (
              <g key={v}><line x1={SOL} x2={W - SAG} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={v ? 0.1 : 0.3} /><text x={SOL - 5} y={Y(v) + 3.5} fontSize={10} textAnchor="end" fill="#fff" fillOpacity={0.6}>{fmtNum(v, Number.isInteger(v) ? 0 : 1)}</text></g>
            ))}
            {[4, 16, 28, 40, 52, 64].map((i) => <text key={i} x={X(i)} y={H - 5} fontSize={10} textAnchor="middle" fill="#fff" fillOpacity={0.6}>{saat(i)}</text>)}
            <path d={cizgi(o.cok) + [...o.az].reverse().map((v, i) => `L${X(DILIM_SAYISI - 1 - i).toFixed(1)},${Y(v).toFixed(1)}`).join('') + 'Z'} fill="#d98a4e" fillOpacity={0.22} />
            <path d={cizgi(o.ort)} fill="none" stroke="#d98a4e" strokeWidth={2} strokeLinejoin="round" />
            {kap && kap <= ust && <g><line x1={SOL} x2={W - SAG} y1={Y(kap)} y2={Y(kap)} stroke="#fff" strokeOpacity={0.75} strokeDasharray="4 3" /><text x={W - SAG} y={Y(kap) - 4} fontSize={10} textAnchor="end" fill="#fff">kapasite {kap}</text></g>}
            {d !== null && <g><line x1={X(d)} x2={X(d)} y1={UST} y2={H - ALT} stroke="#fff" strokeOpacity={0.5} /><circle cx={X(d)} cy={Y(o.ort[d])} r={4} fill="#d98a4e" stroke="#16130f" strokeWidth={2} /></g>}
          </svg>
          <div className="min-h-[18px] text-[12px] tabular-nums text-white/75">
            {d !== null ? `${saat(d)} · ortalama ${kisi(o.ort[d])} · ${kisi(o.az[d])}–${kisi(o.cok[d])} arası` : 'Çizgi ortalama, gölge en az ile en çok.'}
          </div>
          <details className="mt-2 text-[12px] text-white/75">
            <summary className="cursor-pointer">Tablo</summary>
            <table className="mt-1 w-full tabular-nums">
              <thead><tr className="text-left text-white/50"><th scope="col">Saat</th><th scope="col">Ortalama</th><th scope="col">En az</th><th scope="col">En çok</th></tr></thead>
              <tbody>{o.ort.map((v, i) => (i % 4 ? null : <tr key={i}><td>{saat(i)}</td><td>{kisi(v)}</td><td>{kisi(o.az[i])}</td><td>{kisi(o.cok[i])}</td></tr>))}</tbody>
            </table>
          </details>
          <p className="mt-2 text-[11.5px] leading-snug text-white/50">{o.gun} ayrı gün. Geliş sıklığı, bekleme süreleri ve kapasiteler varsayımdır; sonuç gerçek terminal için tahmin değildir.{kat > 1 ? ' Artan trafikte güvenlik kuyruğunun uzaması hesaba katılmaz.' : ''}</p>
        </>
      )}
    </section>
  )
}
