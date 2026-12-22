// 2D kat planı: aynı mekânsal modelden çizilir. Bir bölgeye tıklayınca kamera oraya gider.
import { CATEGORY_COLOR, LOBES, MEZZANINE_SLABS, ZONES } from '../data/building'
import { zoneShot } from '../scene/Viewport'
import { useStore } from '../store'

export function Minimap() {
  const floor = useStore((s) => s.floor)
  const selected = useStore((s) => s.selectedZone)
  const selectZone = useStore((s) => s.selectZone)
  const flyTo = useStore((s) => s.flyTo)
  const planFloor = floor === 'mezzanine' ? 'mezzanine' : 'ground'
  const zones = ZONES.filter((z) => z.floor === planFloor)

  return (
    <div className="pointer-events-auto rounded-xl border border-white/10 bg-[#0d0f12]/80 p-3 backdrop-blur">
      <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-stone-400">
        <span>{planFloor === 'mezzanine' ? 'Asma kat planı' : 'Giriş katı planı'}</span>
        <span className="text-stone-500">K ↑</span>
      </div>
      <svg viewBox="-56 -24 112 48" className="h-[150px] w-[340px]">
        <rect x="-56" y="-24" width="112" height="7" fill="#2b2f33" opacity="0.6" />
        <text x="-54" y="-19" fontSize="2.6" fill="#8a8f94">APRON</text>
        <text x="-54" y="22.5" fontSize="2.6" fill="#8a8f94">YOL / GİRİŞ</text>
        {LOBES.map((l) => (
          <circle key={l.id} cx={l.x} cy={l.z} r={l.r} fill="#1a1d20" stroke="#c98a5e" strokeWidth="0.35" />
        ))}
        {planFloor === 'mezzanine' &&
          MEZZANINE_SLABS.map((s) => {
            const l = LOBES.find((x) => x.id === s.lobe)!
            const a0 = s.start
            const a1 = s.start + s.length
            const full = s.length >= Math.PI * 2 - 0.01
            const p = (r: number, a: number) => `${l.x + Math.cos(a) * r} ${l.z + Math.sin(a) * r}`
            const d = full
              ? `M ${p(s.outer, 0)} A ${s.outer} ${s.outer} 0 1 1 ${p(s.outer, Math.PI)} A ${s.outer} ${s.outer} 0 1 1 ${p(s.outer, 0)} M ${p(s.inner, 0)} A ${s.inner} ${s.inner} 0 1 0 ${p(s.inner, Math.PI)} A ${s.inner} ${s.inner} 0 1 0 ${p(s.inner, 0)}`
              : `M ${p(s.outer, a0)} A ${s.outer} ${s.outer} 0 ${s.length > Math.PI ? 1 : 0} 1 ${p(s.outer, a1)} L ${p(s.inner, a1)} A ${s.inner} ${s.inner} 0 ${s.length > Math.PI ? 1 : 0} 0 ${p(s.inner, a0)} Z`
            return <path key={s.lobe} d={d} fill="#3a2c22" fillRule="evenodd" opacity="0.85" />
          })}
        {zones.map((z) => {
          const active = z.id === selected
          return (
            <g
              key={z.id}
              className="cursor-pointer"
              onClick={() => {
                selectZone(z.id)
                flyTo(zoneShot(z.id))
              }}
            >
              <circle cx={z.x} cy={z.z} r={active ? 1.6 : 1.1} fill={CATEGORY_COLOR[z.kind] ?? CATEGORY_COLOR.default} stroke={active ? '#fff' : 'none'} strokeWidth="0.3" />
              <title>{z.name}</title>
            </g>
          )
        })}
      </svg>
      <div className="mt-1 text-[10px] text-stone-500">Plan sunum s.15–16'dan oranla çizildi. Noktaya tıkla, kamera oraya gider.</div>
    </div>
  )
}
