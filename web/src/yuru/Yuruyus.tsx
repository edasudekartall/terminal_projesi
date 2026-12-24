// Kişi olarak yürüme: göz hizasında kamera, WASD ve ok tuşları, sürükleyerek bakış, merdiven ve asansör.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useEdit } from '../edit/editStore'
import { insideBuilding } from '../shell/roof'
import { useSim } from '../sim/simStore'
import { ortak } from '../scene/bina'
import { useApp } from '../store'
import { alanAdi, asansorde, ASANSOR, GOZ, yuru } from './engel'
import { adim, useYuru } from './yuruStore'

type Yon = 'ileri' | 'geri' | 'sol' | 'sag' | 'donSol' | 'donSag' | 'hiz'
const KOD: Record<string, Yon> = {
  KeyW: 'ileri', KeyS: 'geri', KeyA: 'sol', KeyD: 'sag', ArrowUp: 'ileri', ArrowDown: 'geri', ArrowLeft: 'donSol', ArrowRight: 'donSag', ShiftLeft: 'hiz', ShiftRight: 'hiz',
}
const HARF: Record<string, Yon> = { w: 'ileri', s: 'geri', a: 'sol', d: 'sag' }
const yonOf = (e: KeyboardEvent): Yon | undefined => KOD[e.code] ?? HARF[e.key.toLowerCase()] ?? KOD[e.key]
/** Yazı alanı, liste ya da düzenleme açıkken tuşlar yürüyüşe gitmez. */
const mesgul = (e: KeyboardEvent) => {
  const h = e.target as HTMLElement | null
  return e.ctrlKey || e.metaKey || e.altKey || !!h?.closest?.('input, textarea, select, [contenteditable="true"]') || useEdit.getState().editing
}
interface Kontrol { enabled: boolean; target: THREE.Vector3; update: () => void; minDistance: number; maxPolarAngle: number }
const HIZ = 2.4, KOSU = 5, DONUS = 1.9

export function Yuruyus() {
  const { camera, gl, controls, setEvents } = useThree()
  const acik = useYuru((s) => s.acik)
  const follow = useSim((s) => s.follow)
  const editing = useEdit((s) => s.editing)
  const basili = useRef(new Map<string, Yon>())
  const tempo = useRef({ ileri: 0, yan: 0, don: 0, faz: 0, alan: 0 })

  useEffect(() => { (window as unknown as { __yuru: typeof adim }).__yuru = adim }, [])
  useEffect(() => { if (follow !== null || editing) useYuru.getState().bitir() }, [follow, editing])

  useEffect(() => {
    const m = basili.current
    const bas = (e: KeyboardEvent) => {
      if (mesgul(e)) return
      const st = useYuru.getState(), y = yonOf(e)
      if (st.acik && e.key === 'Escape') { st.bitir(); return }
      if (st.acik && e.key.toLowerCase() === 'e') { st.asansoreBin(); return }
      if (!y) return
      if (!st.acik) { if (y === 'hiz' || useSim.getState().follow !== null || useApp.getState().view !== '3b') return; st.basla() }
      if (e.code.startsWith('Arrow') || e.key.startsWith('Arrow')) e.preventDefault()
      m.set(e.code || e.key, y)
    }
    const birak = (e: KeyboardEvent) => { m.delete(e.code || e.key); if (e.key === 'Shift') { m.delete('ShiftLeft'); m.delete('ShiftRight') } }
    const temizle = () => m.clear()
    window.addEventListener('keydown', bas); window.addEventListener('keyup', birak); window.addEventListener('blur', temizle)
    return () => { window.removeEventListener('keydown', bas); window.removeEventListener('keyup', birak); window.removeEventListener('blur', temizle) }
  }, [])

  useEffect(() => {
    const c = controls as unknown as Kontrol | null
    if (!acik || !c) return
    c.enabled = false; setEvents({ enabled: false }); document.body.style.cursor = ''
    const el = gl.domElement; let sur: { id: number; x: number; y: number } | null = null
    const bas = (e: PointerEvent) => { sur = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.style.cursor = 'grabbing' }
    const oyna = (e: PointerEvent) => {
      if (!sur || e.pointerId !== sur.id) return
      const k = 0.0042 * Math.min(1.6, 900 / Math.max(500, el.clientHeight))
      adim.yaw += (e.clientX - sur.x) * k; adim.egim = Math.max(-1.2, Math.min(1.2, adim.egim + (e.clientY - sur.y) * k)); sur.x = e.clientX; sur.y = e.clientY
    }
    const birak = (e: PointerEvent) => { if (sur && e.pointerId === sur.id) { sur = null; el.style.cursor = 'grab' } }
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', bas); window.addEventListener('pointermove', oyna); window.addEventListener('pointerup', birak); window.addEventListener('pointercancel', birak)
    return () => {
      el.removeEventListener('pointerdown', bas); window.removeEventListener('pointermove', oyna); window.removeEventListener('pointerup', birak); window.removeEventListener('pointercancel', birak)
      el.style.cursor = ''; basili.current.clear(); adim.dokun = { ileri: 0, yan: 0, don: 0 }; ortak.uKapi.value.w = 0
      setEvents({ enabled: true }); c.enabled = true
      if (useYuru.getState().tut) { // kamera olduğu yerde kalsın, fareyle dönmeye devam edilebilsin
        c.minDistance = 0.3; c.maxPolarAngle = 2.6
        c.target.set(camera.position.x - Math.sin(adim.yaw) * 3, camera.position.y - 0.1, camera.position.z - Math.cos(adim.yaw) * 3); c.update()
      }
    }
  }, [acik, controls, gl, camera, setEvents])

  useFrame((_, ham) => {
    if (!acik) return
    const dt = Math.min(ham, 0.1), t = tempo.current, on = new Set(basili.current.values()), d = adim.dokun
    if (adim.binis) {
      const b = adim.binis; b.t += dt
      const s = Math.max(0, Math.min(1, (b.t - 0.7) / 3.2)), e = s * s * (3 - 2 * s)
      if (b.t < 0.35) { /* kararma */ } else if (b.t < 4.3) { adim.k = { x: ASANSOR.x, y: b.y0 + (b.y1 - b.y0) * e, z: ASANSOR.z }; adim.goz = adim.k.y + GOZ }
      else { adim.k = { x: ASANSOR.x, y: b.y1, z: ASANSOR.z - 2.75 }; adim.goz = b.y1 + GOZ; adim.binis = null; adim.yaw = 0 }
      const karart = !!adim.binis && (b.t < 0.6 || b.t > 4.0)
      if (useYuru.getState().karart !== karart) useYuru.setState({ karart })
    } else {
      const hedef = (a: number, b: number) => a + (b - a) * (1 - Math.exp(-dt * 11))
      t.ileri = hedef(t.ileri, (on.has('ileri') ? 1 : 0) - (on.has('geri') ? 1 : 0) + d.ileri)
      t.yan = hedef(t.yan, (on.has('sag') ? 1 : 0) - (on.has('sol') ? 1 : 0) + d.yan)
      t.don = hedef(t.don, (on.has('donSol') ? 1 : 0) - (on.has('donSag') ? 1 : 0) + d.don)
      adim.yaw += t.don * DONUS * dt
      const n = Math.max(1, Math.hypot(t.ileri, t.yan)), v = ((on.has('hiz') ? KOSU : HIZ) * dt) / n, s = Math.sin(adim.yaw), c = Math.cos(adim.yaw)
      const dx = (-s * t.ileri + c * t.yan) * v, dz = (-c * t.ileri - s * t.yan) * v
      if (Math.abs(dx) + Math.abs(dz) > 1e-4) {
        const o = adim.k; adim.k = yuru(o, dx, dz, useEdit.getState().items)
        t.faz += Math.hypot(adim.k.x - o.x, adim.k.z - o.z)
      }
    }
    adim.goz += (adim.k.y + GOZ - adim.goz) * (1 - Math.exp(-dt * 9))
    camera.position.set(adim.k.x, adim.goz + Math.sin(t.faz * 4.2) * 0.018, adim.k.z)
    camera.rotation.set(adim.egim, adim.yaw, 0, 'YXZ'); camera.updateMatrixWorld()
    ortak.uKapi.value.set(adim.k.x, adim.k.y, adim.k.z, 1.7)
    t.alan += dt
    if (t.alan > 0.2) {
      t.alan = 0
      const st = useYuru.getState(), alan = alanAdi(adim.k), as = adim.binis ? null : asansorde(adim.k)
      if (st.alan !== alan || st.asansor !== as) useYuru.setState({ alan, asansor: as })
      const ic = insideBuilding(adim.k.x, adim.k.z)
      if (useApp.getState().inside !== ic) useApp.setState({ inside: ic })
    }
  }, -1) // yansıma ve çizimden önce
  return null
}
