// Tarayıcısız WebGL2 denetimi: web sahnesinin aynı kodunu (bina.ts) headless gl ile çizer.
// Derleme: npx rolldown ../tools/gltest/kare.ts ...  Çalıştırma: node kare.mjs <ışık> <kare,kare> <çıktı klasörü>
import fs from 'node:fs'
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import terminal from '../../data/terminal.json'
import { GRUPLAR, glbYukleyici, isikTak, katalogKur, LM_K, mimariKur, yananAyarla, yukleyiciAyarla, ZeminYansima, type Isik } from '../../web/src/scene/bina'
import { PLACES } from '../../web/src/store'
declare const __gl: any, __jpeg: any, __png: any
const [, , isik = 'gunduz', kareler = 'resepsiyon', out = '/tmp/w/web'] = process.argv
const B = process.env.BINA + '/'; const W = 960, H = 540
const buf = (f: string) => { const b = Buffer.from(JSON.parse(fs.readFileSync(f, 'utf8')), 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
const tex = (f: string) => {
  const d = f.endsWith('.png') ? __png.PNG.sync.read(fs.readFileSync(f)) : __jpeg.decode(fs.readFileSync(f), { useTArray: true, maxMemoryUsageInMB: 2048 })
  const t = new THREE.DataTexture(new Uint8Array(d.data), d.width, d.height); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}
yukleyiciAyarla({ doku: (ad) => tex(`${B}doku/${ad}.jpg`) })
const E = {
  gunduz: { sun: [130, 95, 120], c: '#ffeed8', i: 3.0, sky: '#cfe2ef', poz: 1.28 }, gunbatimi: { sun: [-170, 40, 22], c: '#ff9d55', i: 2.0, sky: '#ffb878', poz: 1.25 }, gece: { sun: [90, 140, -80], c: '#9fb4e0', i: 0.12, sky: '#141a2c', poz: 1.1 },
}[isik as Isik]
async function main() {
  const canvas = new __gl.HeadlessCanvas(W, H); (canvas as any).style = {}; canvas.addEventListener ??= () => {}; canvas.removeEventListener ??= () => {}
  const ctx = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true })
  const r = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: true } as any); r.setSize(W, H, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
  r.toneMapping = process.env.TM === 'agx' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping; r.toneMappingExposure = E.poz * +(process.env.POZ ?? 1)
  const l = glbYukleyici(); const [a, k] = await Promise.all([l.parseAsync(buf(B + 'mimari.json'), ''), l.parseAsync(buf(B + 'katalog.json'), '')])
  const mim = mimariKur(a.scene), kat = katalogKur(k.scene); const s = new THREE.Scene(); s.background = new THREE.Color(E.sky); s.add(mim.grup)
  const cat = new Map(terminal.catalog.map((c) => [c.id, c.model.replace('glb:', '')])); let tri = 0, eksik = new Set<string>()
  for (const [model, its] of Map.groupBy(terminal.items, (i: any) => cat.get(i.catalogId)!)) {
    const ps = kat.get(model); if (!ps) { eksik.add(model); continue }
    for (const p of ps) {
      const m = new THREE.InstancedMesh(p.geo, p.mat, its.length); tri += (p.geo.index!.count / 3) * its.length
      its.forEach((it: any, i: number) => m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(...(it.position as [number, number, number])), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rotation * Math.PI / 180, 0)), new THREE.Vector3(1, 1, 1)).multiply(p.yerel)))
      m.castShadow = p.golge; m.receiveShadow = !p.mat.transparent; m.renderOrder = p.mat.transparent ? 3 : 0; m.computeBoundingSphere(); s.add(m)
    }
  }
  console.log('eşya üçgeni', Math.round(tri), 'eksik model', [...eksik])
  s.add(new THREE.HemisphereLight('#dbe9f7', '#7d7a62', 0.6)); const g = new THREE.DirectionalLight(E.c, E.i); g.position.set(...(E.sun as [number, number, number])); g.castShadow = isik !== 'gece'; g.shadow.mapSize.set(2048, 2048)
  Object.assign(g.shadow.camera, { left: -78, right: 78, top: 62, bottom: -62, near: 40, far: 340 }); g.shadow.bias = -0.0004; g.shadow.normalBias = 0.05; s.add(g)
  const yer = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a9270', roughness: 1 })); yer.position.y = -0.04; yer.receiveShadow = true; s.add(yer)
  if (fs.existsSync(`${B}isik/${isik}_zemin.jpg`)) {
    isikTak({ lm: Object.fromEntries(Object.keys(GRUPLAR).map((q) => [q, tex(`${B}isik/${isik}_${q}.jpg`)])) as any, kat0: tex(`${B}isik/${isik}_kat0.png`), kat1: tex(`${B}isik/${isik}_kat1.png`) }); yananAyarla(isik as Isik)
  } else console.log('ışık haritası yok')
  if (fs.existsSync(`${B}isik/ortam_${isik}.json`)) { const d = new HDRLoader().parse(buf(`${B}isik/ortam_${isik}.json`)) as any; const t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.flipY = true; t.needsUpdate = true; s.environment = t; s.environmentIntensity = LM_K }
  const y = new ZeminYansima(512); y.uygula(true); fs.mkdirSync(out, { recursive: true }); const px = new Uint8Array(W * H * 4)
  for (const ad of kareler.split(',')) {
    const p = PLACES.find((q) => q.id === ad)!; const ic = p.group === 'İçerisi' || p.group === 'Asma kat'; const c = new THREE.PerspectiveCamera(p.mode === 'maket' ? 28 : ic ? 58 : 38, W / H, ic ? 0.08 : 0.3, 1500); c.position.set(...p.p); c.lookAt(...p.t); c.updateMatrixWorld()
    for (const b of ['cati', 'tavan'] as const) mim.bolum[b].forEach((o) => { o.visible = p.roof !== 'gizli' })
    const t0 = Date.now(); r.setRenderTarget(null); r.render(s, c); if (ic) { y.ciz(r, s, c, mim.bolum.zemin); r.render(s, c) }
    ctx.readPixels(0, 0, W, H, ctx.RGBA, ctx.UNSIGNED_BYTE, px); const im = new __png.PNG({ width: W, height: H }); for (let i = 0; i < H; i++) im.data.set(px.subarray((H - 1 - i) * W * 4, (H - i) * W * 4), i * W * 4)
    fs.writeFileSync(`${out}/${isik}_${ad}.png`, __png.PNG.sync.write(im)); console.log(ad, Date.now() - t0, 'ms', 'çağrı', r.info.render.calls, 'üçgen', r.info.render.triangles, 'gl hata', ctx.getError())
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1) })
