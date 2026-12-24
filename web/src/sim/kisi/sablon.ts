// Kişi modellerini gerektikçe indirir: her yüz, onu taşıyan ilk kişi görününce bir kez iner.
import * as THREE from 'three'
import { GlbYukleyici } from '../../yukle'
import type { Sablon } from './oyuncu'

const KOK = import.meta.env.BASE_URL + 'karakter/kisi/'
// kendi yöneticisi: açılıştaki "yükleniyor" göstergesini sonradan yeniden açmaz
const yonetici = new THREE.LoadingManager(), durum = new Map<string, Sablon | null>(), ortakDoku = new Map<string, THREE.Texture>()

async function telAl(ad: string) {
  const c = await fetch(`${KOK}${ad}-tel.json`)
  if (!c.ok) throw new Error(`${ad}-tel.json ${c.status}`)
  return Uint8Array.from(atob(await c.json()), (x) => x.charCodeAt(0)).buffer
}

/** Hazırsa şablon; değilse indirmeyi başlatır ve null döner. */
export function sablonAl(ad: string): Sablon | null {
  if (durum.has(ad)) return durum.get(ad)!
  durum.set(ad, null)
  new GlbYukleyici(yonetici).load(`${KOK}${ad}.json`, ({ scene: sahne }) => {
    // aynı doku birkaç kişide geçer; ekran kartında tek kopya kalsın
    sahne.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (m) for (const k of ['map', 'normalMap'] as const) { const d = m[k]; if (d?.name) { if (!ortakDoku.has(d.name + k)) ortakDoku.set(d.name + k, d); m[k] = ortakDoku.get(d.name + k)! } }
    })
    const kutu = new THREE.Box3().setFromObject(sahne)
    durum.set(ad, { sahne, boy: kutu.max.y - Math.max(0, kutu.min.y), telAl: ad.startsWith('ge') ? undefined : () => telAl(ad) })
  }, undefined, (e) => { console.error('Kişi modeli yüklenemedi:', ad, e); setTimeout(() => durum.delete(ad), 15000) })
  return null
}
