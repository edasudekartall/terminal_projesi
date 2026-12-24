import { useFilo } from './tasitlar'
import { useYuru, adim } from './yuruStore'

const panel = 'rounded-xl border border-white/10 bg-[#16130f]/85 backdrop-blur-md shadow-[0_10px_40px_rgba(0,0,0,0.35)]'

export function YuruToggle() {
  const { acik, basla, bitir } = useYuru()
  return (
    <button onClick={(e) => { e.currentTarget.blur(); if (acik) bitir(); else basla() }}
      className={`pointer-events-auto rounded-full px-4 py-2 text-[13px] ${acik ? 'bg-[#16130f]/85 text-white/80 border border-white/10 hover:bg-white/10' : 'bg-[#b9683a] text-white hover:bg-[#c97a4c]'}`}>
      {acik ? 'Yürüyüşü bitir' : 'Yürü'}
    </button>
  )
}

const tus = 'inline-block min-w-[22px] rounded-md border border-white/25 bg-white/10 px-1.5 py-0.5 text-center text-[12px] font-semibold text-white'
const dugme = 'rounded-full bg-[#b9683a] px-3 py-1.5 text-[13px] text-white'
const Gosterge = ({ ad, deger, birim }: { ad: string; deger: number; birim: string }) => (
  <div className="min-w-[72px]"><div className="text-[11px] text-white/55">{ad}</div><div className="text-[19px] font-semibold tabular-nums text-white">{deger} <span className="text-[12px] font-normal text-white/60">{birim}</span></div></div>
)
/** Araba ve jet göstergeleri ile tuşları. */
function SurusPanel() {
  const { arac, hiz, irtifa, guc, uyari } = useYuru(), jet = arac === 'jet'
  return (
    <div className={`pointer-events-auto mx-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2.5 ${panel}`}>
      <Gosterge ad="Hız" deger={hiz} birim="km/sa" />
      {jet && <><Gosterge ad="Yükseklik" deger={irtifa} birim="m" /><Gosterge ad="Motor" deger={guc} birim="%" /></>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/75 [@media(pointer:coarse)]:hidden">
        <span><b className={tus}>W</b> gaz</span><span><b className={tus}>S</b> {jet ? 'gazı kes, fren' : 'fren, geri'}</span><span><b className={tus}>A</b> <b className={tus}>D</b> dön</span>
        {jet ? <><span><b className={tus}>Boşluk</b> yüksel</span><span><b className={tus}>Shift</b> alçal</span></> : <span><b className={tus}>Boşluk</b> el freni</span>}
        <span>Fareyi sürükle: etrafa bak</span>
      </div>
      {uyari ? <span role="status" className="text-[13px] font-medium text-[#ffb98a]">{uyari}</span> : jet && irtifa < 1 && hiz > 20 && <span className="text-[13px] text-white/75">{hiz < 165 ? 'Kalkış hızı: 165 km/sa' : 'Boşluk tuşuyla havalan'}</span>}
      <button onClick={(e) => { e.currentTarget.blur(); useYuru.getState().in() }} className={dugme}>İn <span className="opacity-70 [@media(pointer:coarse)]:hidden">(E)</span></button>
    </div>
  )
}
/** Yürürken bulunulan alan, tuşlar, asansör ve binilebilir taşıt. */
export function YuruPanel() {
  const { acik, alan, asansor, asansoreBin, yakin, arac, bin, sifirla } = useYuru()
  const degisti = useFilo((s) => s.degisti)
  if (!acik) return null
  if (arac) return <SurusPanel />
  return (
    <div className={`pointer-events-auto mx-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2.5 ${panel}`}>
      <div className="text-[15px] font-semibold text-white">{alan}</div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/75 [@media(pointer:coarse)]:hidden">
        <span><b className={tus}>W</b> <b className={tus}>A</b> <b className={tus}>S</b> <b className={tus}>D</b> veya <b className={tus}>↑</b> <b className={tus}>↓</b> yürü</span>
        <span><b className={tus}>←</b> <b className={tus}>→</b> ya da fareyi sürükle: dön</span>
        <span><b className={tus}>Shift</b> hızlan</span>
        <span><b className={tus}>Boşluk</b> zıpla</span>
      </div>
      {asansor && (
        <button onClick={(e) => { e.currentTarget.blur(); asansoreBin() }} className="rounded-full bg-[#b9683a] px-3 py-1.5 text-[13px] text-white">
          Asansörle {asansor === 'cik' ? 'üst kata çık' : 'aşağı in'} <span className="opacity-70 [@media(pointer:coarse)]:hidden">(E)</span>
        </button>
      )}
      {!asansor && yakin && <button onClick={(e) => { e.currentTarget.blur(); bin() }} className={dugme}>{yakin === 'jet' ? 'Jete bin' : 'Arabaya bin'} <span className="opacity-70 [@media(pointer:coarse)]:hidden">(E)</span></button>}
      {degisti && !yakin && <button onClick={(e) => { e.currentTarget.blur(); sifirla() }} className="rounded-full border border-white/15 px-3 py-1.5 text-[13px] text-white/75 hover:bg-white/10">Araçları yerine koy</button>}
    </div>
  )
}

/** Dokunmatik ekranda basılı tutulan yön düğmeleri. */
export function YonPad() {
  const acik = useYuru((s) => s.acik), arac = useYuru((s) => s.arac)
  if (!acik) return null
  const tut = (k: 'ileri' | 'don' | 'cik', v: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); adim.dokun[k] = v },
    onPointerUp: () => { adim.dokun[k] = 0 }, onPointerCancel: () => { adim.dokun[k] = 0 }, onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const b = 'pointer-events-auto grid h-14 w-14 touch-none select-none place-items-center rounded-2xl border border-white/20 bg-[#16130f]/70 text-[22px] text-white active:bg-[#b9683a]'
  return (
    <div className="hidden grid-cols-3 gap-2 self-center [@media(pointer:coarse)]:grid">
      {arac === 'jet' ? <button aria-label="Alçal" className={b} {...tut('cik', -1)}>⤓</button> : <span />}
      <button aria-label="İleri" className={b} {...tut('ileri', 1)}>↑</button>
      {arac ? <button aria-label={arac === 'jet' ? 'Yüksel' : 'El freni'} className={b} {...tut('cik', 1)}>{arac === 'jet' ? '⤒' : '■'}</button> : <button aria-label="Zıpla" className={b} onPointerDown={(e) => { e.preventDefault(); useYuru.getState().zipla() }}>⤒</button>}
      <button aria-label="Sola dön" className={b} {...tut('don', 1)}>←</button><button aria-label="Geri yürü" className={b} {...tut('ileri', -1)}>↓</button><button aria-label="Sağa dön" className={b} {...tut('don', -1)}>→</button>
    </div>
  )
}

export function Karartma() {
  const { acik, karart } = useYuru()
  return <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-300" style={{ opacity: acik && karart ? 1 : 0 }} />
}
