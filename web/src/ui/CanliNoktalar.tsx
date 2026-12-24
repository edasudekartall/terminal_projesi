import { useEffect, useRef } from 'react'
import { live } from '../sim/simStore'
import type { FloorId } from '../store'
import { NOKTA_RENK, noktalar } from './planVeri'

const NS = 'http://www.w3.org/2000/svg'

/** Simülasyondaki kişi ve araçları plan üzerinde her karede yerine koyar. React ağacını yeniden çizmez. */
export function CanliNoktalar({ kat, r }: { kat: FloorId; r: number }) {
  const g = useRef<SVGGElement>(null)
  useEffect(() => {
    const kok = g.current!, havuz: SVGCircleElement[] = []
    let kare = 0
    const ciz = () => {
      const n = noktalar(live.agents, kat)
      while (havuz.length < n.length) {
        const c = document.createElementNS(NS, 'circle')
        c.setAttribute('stroke', '#fffaf0'); c.setAttribute('stroke-width', String(r * 0.3))
        kok.appendChild(c); havuz.push(c)
      }
      havuz.forEach((c, i) => {
        const p = n[i]
        c.style.display = p ? '' : 'none'
        if (!p) return
        c.setAttribute('cx', p.x.toFixed(2)); c.setAttribute('cy', p.z.toFixed(2))
        c.setAttribute('r', String(p.tur === 'arac' ? r * 1.5 : r)); c.setAttribute('fill', NOKTA_RENK[p.tur])
      })
      kare = requestAnimationFrame(ciz)
    }
    kare = requestAnimationFrame(ciz)
    return () => { cancelAnimationFrame(kare); kok.replaceChildren() }
  }, [kat, r])
  return <g ref={g} style={{ pointerEvents: 'none' }} />
}
