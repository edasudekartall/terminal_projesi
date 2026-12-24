import { useMemo, useRef, useState } from 'react'
import { catalogById, SPACE_TYPE_TR, terminal } from '../data/terminal'
import type { P2 } from '../data/types'
import { useEdit } from '../edit/editStore'
import { useApp, type FloorId } from '../store'
import { CanliNoktalar } from './CanliNoktalar'
import { FILL, line, NOKTA_AD, NOKTA_RENK, path, type NoktaTuru } from './planVeri'

// 2B plan: 3B sahneyle aynı JSON'dan çizilir. Kuzey (apron) yukarıda.
const KATLAR: { id: FloorId; ad: string }[] = [{ id: 'giris', ad: 'Giriş katı' }, { id: 'asma', ad: 'Asma kat' }]

function centroid(p: P2[]): P2 {
  let a = 0, cx = 0, cz = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]
    const f = x1 * z2 - x2 * z1
    a += f; cx += (x1 + x2) * f; cz += (z1 + z2) * f
  }
  if (Math.abs(a) < 1e-6) return p[0]
  return [cx / (3 * a), cz / (3 * a)]
}

export function Plan2D() {
  const floor = useApp((s) => s.floor)
  const selectedSpace = useApp((s) => s.selectedSpace)
  const selected = useApp((s) => s.selected)
  const setFloor = useApp((s) => s.setFloor)
  const selectSpace = useApp((s) => s.selectSpace)
  const select = useApp((s) => s.select)
  const [vb, setVb] = useState({ x: -78, y: -34, w: 156, h: 70 })
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null)
  const svg = useRef<SVGSVGElement>(null)

  const spaces = useMemo(() => terminal.spaces.filter((s) => s.floorId === floor), [floor])
  const walls = useMemo(() => terminal.walls.filter((w) => w.kind === 'cam_cephe' || w.floorId === floor), [floor])
  const all = useEdit((s) => s.items)
  const items = useMemo(() => all.filter((i) => i.floorId === floor && catalogById.get(i.catalogId)!.category !== 'aydinlatma'), [floor, all])
  const slabs = (terminal.slabs ?? []).filter((s) => s.floorId === floor)

  const toWorld = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect()
    const s = Math.max(vb.w / r.width, vb.h / r.height)
    const ox = vb.x + (vb.w - r.width * s) / 2, oy = vb.y + (vb.h - r.height * s) / 2
    return [ox + (cx - r.left) * s, oy + (cy - r.top) * s, s] as const
  }

  return (
    <div className="pointer-events-auto absolute inset-0 bg-[#1b2d23]">
      <svg ref={svg} className="h-full w-full cursor-grab active:cursor-grabbing" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onWheel={(e) => {
          const [wx, wy] = toWorld(e.clientX, e.clientY)
          const k = e.deltaY > 0 ? 1.12 : 1 / 1.12
          setVb((v) => ({ x: wx - (wx - v.x) * k, y: wy - (wy - v.y) * k, w: v.w * k, h: v.h * k }))
        }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y } }}
        onPointerMove={(e) => {
          if (!drag.current) return
          const [, , s] = toWorld(e.clientX, e.clientY)
          setVb((v) => ({ ...v, x: drag.current!.vx - (e.clientX - drag.current!.x) * s, y: drag.current!.vy - (e.clientY - drag.current!.y) * s }))
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerLeave={() => { drag.current = null }}
      >
        <defs>
          <pattern id="g1" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#2f4a3b" strokeWidth="0.03" /></pattern>
          <pattern id="g5" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#g1)" /><path d="M5 0H0V5" fill="none" stroke="#45684f" strokeWidth="0.06" /></pattern>
        </defs>
        <rect x={-200} y={-200} width={400} height={400} fill="url(#g5)" />
        {/* lob zeminleri */}
        {terminal.envelope!.lobes.map((l) => floor === 'giris'
          ? <circle key={l.id} cx={l.center[0]} cy={l.center[1]} r={l.radius + 0.3} fill="#d8cfc0" />
          : <circle key={l.id} cx={l.center[0]} cy={l.center[1]} r={l.radius + 0.3} fill="#22382c" stroke="#7c9a86" strokeWidth={0.12} strokeDasharray="0.8 0.5" />)}
        {floor === 'asma' && <text x={0} y={0.4} fontSize={1.2} textAnchor="middle" fill="#9fbaa7" style={{ pointerEvents: 'none' }}>Galeri boşluğu (aşağısı giriş katı)</text>}
        {slabs.map((sl) => (
          <path key={sl.id} fillRule="evenodd" d={path(sl.polygon) + (sl.holes ?? []).map(path).join('')} fill="#cbbfa9" />
        ))}
        {spaces.map((s) => (
          <path key={s.id} d={path(s.polygon)} fill={FILL[s.type] ?? '#e5ddd0'} stroke={selectedSpace === s.id ? '#b9683a' : '#9c8e7a'}
            strokeWidth={selectedSpace === s.id ? 0.35 : 0.08} strokeDasharray={s.evidence === 'varsayim' ? '0.5 0.35' : undefined}
            onClick={(e) => { e.stopPropagation(); selectSpace(s.id) }} className="cursor-pointer" />
        ))}
        {walls.map((w) => (
          <path key={w.id} d={line(w.path)} fill="none"
            stroke={w.kind === 'cam_cephe' ? '#6aa5b8' : w.kind === 'isikli_panel' ? '#bfe6dc' : '#3c3128'}
            strokeWidth={w.kind === 'cam_cephe' ? 0.22 : Math.max(w.thickness, 0.12)} strokeLinecap="round" />
        ))}
        {items.map((it) => {
          const c = catalogById.get(it.catalogId)!
          if (c.category === 'zemin' || c.category === 'dekor') return null
          const round = Math.abs(c.dims.w - c.dims.d) < 0.02 && c.category !== 'yatak'
          return (
            <g key={it.id} transform={`translate(${it.position[0]} ${it.position[2]}) rotate(${-it.rotation})`} className="cursor-pointer"
              onClick={(e) => { e.stopPropagation(); select(it.id) }}>
              {round
                ? <circle r={Math.max(c.dims.w, c.dims.d) / 2} fill={selected === it.id ? '#b9683a' : '#8a7660'} opacity={0.85} />
                : <rect x={-c.dims.w / 2} y={-c.dims.d / 2} width={c.dims.w} height={c.dims.d} rx={0.08} fill={selected === it.id ? '#b9683a' : '#8a7660'} opacity={0.85} />}
            </g>
          )
        })}
        {spaces.map((s) => {
          const [x, z] = centroid(s.polygon)
          const big = (s.area ?? 0) > 200 || ['lounge', 'reception', 'checkin', 'dutyfree', 'waiting'].includes(s.type)
          return (
            <text key={s.id + 't'} x={x} y={z} fontSize={big ? 1.05 : 0.75} textAnchor="middle" fill="#3a2f25" fontWeight={600}
              style={{ pointerEvents: 'none', fontFamily: 'Inter, system-ui, sans-serif' }}>
              {s.name.length > 28 ? SPACE_TYPE_TR[s.type] ?? s.name : s.name}
            </text>
          )
        })}
        <CanliNoktalar kat={floor} r={0.45} />
        <g transform={`translate(${vb.x + 3} ${vb.y + vb.h - 3})`}>
          <rect width={10} height={0.4} fill="#e9e1d2" /><text y={-0.8} fontSize={1} fill="#e9e1d2">0</text><text x={10} y={-0.8} fontSize={1} fill="#e9e1d2" textAnchor="end">10 m</text>
        </g>
        <g transform={`translate(${vb.x + vb.w - 5} ${vb.y + 6})`}>
          <path d="M0,-3 L1.1,0.8 L0,0 L-1.1,0.8Z" fill="#e9e1d2" /><text y={2.6} fontSize={1} fill="#e9e1d2" textAnchor="middle">Apron</text>
        </g>
      </svg>
      <div className="pointer-events-none absolute bottom-24 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <div role="group" aria-label="Kat" className="pointer-events-auto flex gap-1 rounded-full bg-black/55 p-1">
          {KATLAR.map((k) => (
            <button key={k.id} aria-pressed={floor === k.id} onClick={() => { if (floor !== k.id) { setFloor(k.id); selectSpace(null) } }}
              className={`rounded-full px-3 py-1.5 text-[13px] transition ${floor === k.id ? 'bg-[#b9683a] text-white' : 'text-white/75 hover:bg-white/10'}`}>
              {k.ad}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-black/40 px-3 py-1 text-[12px] text-white/70">
          {floor === 'giris' && (Object.keys(NOKTA_AD) as NoktaTuru[]).map((t) => (
            <span key={t} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full border border-[#fffaf0]" style={{ background: NOKTA_RENK[t] }} />{NOKTA_AD[t]}</span>
          ))}
          <span>Kesik çizgili alanlar varsayım. Tekerlek yakınlaştırır, sürükleyince kayar.</span>
        </div>
      </div>
    </div>
  )
}
