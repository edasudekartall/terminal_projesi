import { useApp, type Quality } from '../store'

const ADLAR: Record<Quality, string> = { dusuk: 'Kalite: düşük', orta: 'Kalite: orta', yuksek: 'Kalite: yüksek' }

/** Görüntü kalitesi: düşükte zemin yansıması ve köşe gölgesi kapanır, eski cihazlar rahatlar. */
export function Kalite() {
  const quality = useApp((s) => s.quality)
  const setQuality = useApp((s) => s.setQuality)
  return (
    <select aria-label="Görüntü kalitesi" value={quality} onChange={(e) => setQuality(e.target.value as Quality)} className="shrink-0 rounded-full bg-black/30 px-3 py-1.5 text-[13px] text-white outline-none">
      {(Object.keys(ADLAR) as Quality[]).map((q) => <option key={q} value={q}>{ADLAR[q]}</option>)}
    </select>
  )
}
