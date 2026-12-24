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
/** Yürürken bulunulan alan, tuşlar ve asansör. */
export function YuruPanel() {
  const { acik, alan, asansor, asansoreBin } = useYuru()
  if (!acik) return null
  return (
    <div className={`pointer-events-auto mx-auto flex max-w-[92vw] flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2.5 ${panel}`}>
      <div className="text-[15px] font-semibold text-white">{alan}</div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-white/75 [@media(pointer:coarse)]:hidden">
        <span><b className={tus}>W</b> <b className={tus}>A</b> <b className={tus}>S</b> <b className={tus}>D</b> veya <b className={tus}>↑</b> <b className={tus}>↓</b> yürü</span>
        <span><b className={tus}>←</b> <b className={tus}>→</b> ya da fareyi sürükle: dön</span>
        <span><b className={tus}>Shift</b> hızlan</span>
      </div>
      {asansor && (
        <button onClick={(e) => { e.currentTarget.blur(); asansoreBin() }} className="rounded-full bg-[#b9683a] px-3 py-1.5 text-[13px] text-white">
          Asansörle {asansor === 'cik' ? 'üst kata çık' : 'aşağı in'} <span className="opacity-70 [@media(pointer:coarse)]:hidden">(E)</span>
        </button>
      )}
    </div>
  )
}

/** Dokunmatik ekranda basılı tutulan yön düğmeleri. */
export function YonPad() {
  const acik = useYuru((s) => s.acik)
  if (!acik) return null
  const tut = (k: 'ileri' | 'don', v: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); adim.dokun[k] = v },
    onPointerUp: () => { adim.dokun[k] = 0 }, onPointerCancel: () => { adim.dokun[k] = 0 }, onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const b = 'pointer-events-auto grid h-14 w-14 touch-none select-none place-items-center rounded-2xl border border-white/20 bg-[#16130f]/70 text-[22px] text-white active:bg-[#b9683a]'
  return (
    <div className="hidden grid-cols-3 gap-2 self-center [@media(pointer:coarse)]:grid">
      <span /><button aria-label="İleri yürü" className={b} {...tut('ileri', 1)}>↑</button><span />
      <button aria-label="Sola dön" className={b} {...tut('don', 1)}>←</button><button aria-label="Geri yürü" className={b} {...tut('ileri', -1)}>↓</button><button aria-label="Sağa dön" className={b} {...tut('don', -1)}>→</button>
    </div>
  )
}

export function Karartma() {
  const { acik, karart } = useYuru()
  return <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-300" style={{ opacity: acik && karart ? 1 : 0 }} />
}
