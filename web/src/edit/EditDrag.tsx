import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import * as THREE from 'three'
import { itemOf, useEdit } from './editStore'

/** Düzenleme modunda seçili eşyayı zemin düzleminde sürükler (0,1 m adım). */
export function EditDrag() {
  const { camera, gl, controls } = useThree()
  useEffect(() => {
    const ray = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const hit = new THREE.Vector3()
    let drag: { id: string; plane: THREE.Plane; off: THREE.Vector2; ilk: [number, number] | null; tasindi: boolean } | null = null
    const c = () => controls as unknown as { enabled: boolean } | null
    const toPlane = (ev: PointerEvent, plane: THREE.Plane) => {
      const r = gl.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ndc, camera)
      return ray.ray.intersectPlane(plane, hit)
    }
    const start = (e: Event) => {
      const { id, x, z } = (e as CustomEvent).detail as { id: string; x: number; z: number }
      const it = itemOf(id)
      if (!it) return
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -it.position[1])
      drag = { id, plane, off: new THREE.Vector2(it.position[0] - x, it.position[2] - z), ilk: null, tasindi: false }
      const ct = c(); if (ct) ct.enabled = false
      document.body.style.cursor = 'grabbing'
    }
    const move = (ev: PointerEvent) => {
      if (!drag) return
      // yalnız dokunmak taşıma sayılmaz: geçmişe kayıt eklenmez, yinele listesi silinmez
      if (!drag.tasindi) {
        drag.ilk ??= [ev.clientX, ev.clientY]
        if (Math.hypot(ev.clientX - drag.ilk[0], ev.clientY - drag.ilk[1]) < 4) return
        drag.tasindi = true
        useEdit.getState().begin()
      }
      const p = toPlane(ev, drag.plane)
      if (!p) return
      const snap = (v: number) => Math.round(v * 10) / 10
      useEdit.getState().move(drag.id, snap(p.x + drag.off.x), snap(p.z + drag.off.y))
    }
    const end = () => {
      if (!drag) return
      drag = null
      const ct = c(); if (ct) ct.enabled = true
      document.body.style.cursor = ''
    }
    window.addEventListener('duzen-surukle', start)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    return () => { window.removeEventListener('duzen-surukle', start); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end) }
  }, [camera, gl, controls])
  return null
}
