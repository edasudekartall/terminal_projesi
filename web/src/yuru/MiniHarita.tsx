import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { catalogById, terminal } from '../data/terminal'
import { useEdit } from '../edit/editStore'
import type { FloorId } from '../store'
import { CanliNoktalar } from '../ui/CanliNoktalar'
import { FILL, katOf, line, miniDonusum, path } from '../ui/planVeri'
import { insideBuilding } from '../shell/roof'
import { adim, useYuru } from './yuruStore'

/** Haritanın gösterdiği yarıçap (m). */
const YARICAP = 15

/** Katın sabit çizimi; yürürken yalnızca üst grubun dönüşümü değişir. */
const Zemin = memo(function Zemin({ kat }: { kat: FloorId }) {
  const tum = useEdit((s) => s.items)
  const esya = useMemo(() => tum.filter((i) => {
    const c = catalogById.get(i.catalogId)
    return i.floorId === kat && c && !['aydinlatma', 'zemin', 'dekor'].includes(c.category)
  }), [tum, kat])
  return (
    <>
      {kat === 'giris' && terminal.envelope!.lobes.map((l) => <circle key={l.id} cx={l.center[0]} cy={l.center[1]} r={l.radius + 0.3} fill="#d8cfc0" />)}
      {(terminal.slabs ?? []).filter((s) => s.floorId === kat).map((s) => <path key={s.id} fillRule="evenodd" d={path(s.polygon) + (s.holes ?? []).map(path).join('')} fill="#cbbfa9" />)}
      {terminal.spaces.filter((s) => s.floorId === kat).map((s) => <path key={s.id} d={path(s.polygon)} fill={FILL[s.type] ?? '#e5ddd0'} />)}
      {esya.map((i) => {
        const { w, d } = catalogById.get(i.catalogId)!.dims
        return <rect key={i.id} x={-w / 2} y={-d / 2} width={w} height={d} fill="#8a7660" opacity={0.6} transform={`translate(${i.position[0]} ${i.position[2]}) rotate(${-i.rotation})`} />
      })}
      {terminal.walls.filter((w) => w.kind === 'cam_cephe' || w.floorId === kat).map((w) => (
        <path key={w.id} d={line(w.path)} fill="none" stroke={w.kind === 'cam_cephe' ? '#6aa5b8' : '#3c3128'} strokeWidth={Math.max(w.thickness, 0.28)} strokeLinecap="round" />
      ))}
    </>
  )
})

/** Yürürken sağdaki mini harita: baktığın yön yukarıda, kişiler canlı. */
export function MiniHarita() {
  const acik = useYuru((s) => s.acik)
  return acik ? <Harita /> : null
}

const kat0 = () => katOf(insideBuilding(adim.k.x, adim.k.z) ? adim.k.y : 0)
function Harita() {
  const dunya = useRef<SVGGElement>(null)
  const [kat, setKat] = useState<FloorId>(kat0)
  const arac = useYuru((s) => s.arac), R = arac === 'jet' ? 170 : arac ? 55 : YARICAP
  useEffect(() => {
    let kare = 0
    const izle = () => {
      dunya.current?.setAttribute('transform', miniDonusum(adim.k.x, adim.k.z, adim.yaw))
      setKat(kat0()) // aynı değer yeniden çizdirmez
      kare = requestAnimationFrame(izle)
    }
    izle()
    return () => cancelAnimationFrame(kare)
  }, [])
  return (
    <svg role="img" aria-label={`Mini harita, ${kat === 'asma' ? 'asma kat' : 'giriş katı'}`} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}
      className="aspect-square w-[clamp(104px,30vw,200px)] rounded-full border-2 border-white/25 bg-[#22382c] shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
      <g ref={dunya}>
        <Zemin kat={kat} />
        <CanliNoktalar kat={kat} r={arac ? 0.9 : 0.42} />
      </g>
      <path transform={`scale(${R / YARICAP})`} d="M0,-1.25 L0.85,0.95 L0,0.45 L-0.85,0.95Z" fill="#b9683a" stroke="#fffaf0" strokeWidth={0.22} strokeLinejoin="round" />
    </svg>
  )
}
