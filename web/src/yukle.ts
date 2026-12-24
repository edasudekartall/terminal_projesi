// İkili dosyalar (GLB, HDR) base64 JSON olarak sunulur (tools/paketle.mjs); burada açılıp three.js yükleyicilerine verilir.
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

function ikili(metin: string): ArrayBuffer {
  const s = atob(JSON.parse(metin) as string), b = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
  return b.buffer
}

export class GlbYukleyici extends THREE.Loader<GLTF> {
  load(url: string, tamam: (g: GLTF) => void, ilerleme?: (e: ProgressEvent) => void, hata?: (e: unknown) => void) {
    const l = new GLTFLoader(this.manager); l.setMeshoptDecoder(MeshoptDecoder)
    new THREE.FileLoader(this.manager).load(url, (t) => {
      try { l.parse(ikili(t as string), THREE.LoaderUtils.extractUrlBase(url), tamam, (e) => hata?.(e)) } catch (e) { hata?.(e); this.manager.itemError(url) }
    }, ilerleme, hata)
  }
}

export class HdrYukleyici extends THREE.Loader<THREE.DataTexture> {
  load(url: string, tamam: (t: THREE.DataTexture) => void, ilerleme?: (e: ProgressEvent) => void, hata?: (e: unknown) => void) {
    new THREE.FileLoader(this.manager).load(url, (m) => {
      try {
        const d = new HDRLoader().parse(ikili(m as string)) as unknown as { data: Uint16Array<ArrayBuffer>; width: number; height: number; type: THREE.TextureDataType }
        const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type)
        t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = true; t.needsUpdate = true
        tamam(t)
      } catch (e) { hata?.(e); this.manager.itemError(url) }
    }, ilerleme, hata)
  }
}
