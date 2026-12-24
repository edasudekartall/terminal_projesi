import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import init, { Sim } from './pkg/terminal_sim'
import data from '../../../data/terminal.json'
import { kontrolOku } from './kontrol'
import { live, useSim, type AgentView } from './simStore'
import { canliUcak, isikSaati, ucaklariOku, useUcak } from './ucakStore'

/** Rust (WASM) simülasyonunu her karede ilerletir; ajanları `live` içine yazar. */
export function SimRunner() {
  const sim = useRef<Sim | null>(null)
  const acc = useRef(0)
  const setReady = useSim((s) => s.setReady)
  useEffect(() => {
    let alive = true
    init().then(() => {
      if (!alive) return
      const s = new Sim(JSON.stringify(data), 2026)
      // tarayıcının saatiyle başla, en erken 07:00
      const now = new Date()
      const t = Math.max(7 * 3600, now.getHours() * 3600 + now.getMinutes() * 60)
      s.set_time(t - 3600)
      s.step(3600) // bir saat öncesinden koş: terminal boş başlamasın, saat de doğru olsun
      sim.current = s
      live.grid = Array.from(Sim.grid())
      setReady(true)
      ;(window as unknown as { __sim: unknown }).__sim = {
        live, useSim, canliUcak, useUcak,
        /** Deneme için: çizim beklemeden ilerletir. */
        ilerlet: (dt: number) => { s.step(dt); ucaklariOku(s.ucaklar()); return s.time() },
      }
    })
    return () => { alive = false }
  }, [setReady])
  useFrame((_, dt) => {
    const s = sim.current
    if (!s) return
    const { running, speed } = useSim.getState()
    if (running) s.step(Math.min(dt, 0.1) * speed)
    const raw = s.agents()
    const out: AgentView[] = []
    const byId = new Map<number, AgentView>()
    for (let i = 0; i < raw.length; i += 13) {
      const a: AgentView = {
        id: raw[i], kind: raw[i + 1], template: raw[i + 2], x: raw[i + 3], z: raw[i + 4], heading: raw[i + 5],
        moving: raw[i + 6] > 0, inCar: raw[i + 7] > 0, carrying: raw[i + 8] > 0, journey: raw[i + 9], step: raw[i + 10], party: raw[i + 11], y: raw[i + 12],
      }
      out.push(a); byId.set(a.id, a)
    }
    live.agents = out; live.byId = byId
    kontrolOku(s.kontrol())
    ucaklariOku(s.ucaklar())
    acc.current += dt
    if (acc.current > 0.5) {
      acc.current = 0
      live.density = s.density()
      useSim.getState().setSnapshot(s.time(), Array.from(s.counters()))
      isikSaati(s.time())
      const f = useSim.getState().follow
      if (f !== null && !byId.has(f)) useSim.getState().setFollow(null)
    }
  })
  return null
}
