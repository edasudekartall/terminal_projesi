// Kişi modellerini web için paketler:  node kisi-paketle.mjs KAYNAK_KLASOR ../../web/public/karakter
// Kaynak: mağaza simülasyonunun ui/varlik/kisi klasörü (*.glb iskeletli kişi, *.tel saç kılavuz eğrileri).
// Geometri meshopt ile sıkışır; dokular dışarı alınır ve aynı olanlar tek dosyada birleşir.
// Gerekenler: @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer, sharp
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
const q = createRequire(process.env.PAKETLER ? path.join(process.env.PAKETLER, 'x.js') : import.meta.url)
const { NodeIO } = q('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = q('@gltf-transform/extensions')
const { reorder, quantize } = q('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = q('meshoptimizer'), sharp = q('sharp')
const [, , KAYNAK, CIKTI] = process.argv
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const yaz = (f, b) => { fs.writeFileSync(f, JSON.stringify(Buffer.from(b).toString('base64'))); return fs.statSync(f).size }
for (const k of ['kisi', 'doku']) fs.mkdirSync(path.join(CIKTI, k), { recursive: true })

/** Konumlar metre kalmalı (kumaş ve saç gölgelendiricisi metreyle çalışır): bölmek yerine 1/16384 m'ye yuvarlanır. */
const yuvarla = (a) => { const d = a.getArray(); for (let i = 0; i < d.length; i++) d[i] = Math.round(d[i] * 16384) / 16384; a.setArray(d) }
/** En büyük kenar; yakından bakılan yüz ve saç büyük, gerisi küçük kalır. */
const KENAR = { ten: 1024, ten_n: 512, sac: 1024, sac_n: 512, ust: 1024, alt: 512, takim: 1024, takim_n: 512, kas: 256, kirpik: 256, goz: 256, dis: 128, ayakkabi: 256 }

let toplam = 0
const dokular = new Map()
// klasörde duran dokular yeniden yazılmaz: yalnız birkaç kişi eklenince de aynı dosyalar paylaşılır
for (const n of fs.readdirSync(path.join(CIKTI, 'doku'))) dokular.set(createHash('sha1').update(fs.readFileSync(path.join(CIKTI, 'doku', n))).digest('hex'), n)
for (const f of fs.readdirSync(KAYNAK).filter((x) => x.endsWith('.glb')).sort()) {
  const ad = f.slice(0, -4), d = await io.read(path.join(KAYNAK, f)), kok = d.getRoot(), gorulen = new Set()
  for (const m of kok.listMeshes()) for (const p of m.listPrimitives()) {
    for (const h of [p, ...p.listTargets()]) { const a = h.getAttribute('POSITION'); if (a && !gorulen.has(a)) { gorulen.add(a); yuvarla(a) } }
    for (const t of p.listTargets()) t.setAttribute('NORMAL', null)
  }
  const uri = []
  for (const t of kok.listTextures()) {
    const rol = t.getName().replace(/^(ge|[ek])\d?_/, ''), kenar = KENAR[rol] ?? 512
    const b = await sharp(t.getImage()).resize({ width: kenar, height: kenar, fit: 'inside', withoutEnlargement: true }).webp({ quality: rol.endsWith('_n') ? 78 : 80, alphaQuality: 85, effort: 6 }).toBuffer()
    const oz = createHash('sha1').update(b).digest('hex')
    if (!dokular.has(oz)) { const n = `${ad}_${rol}.webp`; dokular.set(oz, n); fs.writeFileSync(path.join(CIKTI, 'doku', n), b); toplam += b.length }
    uri.push(dokular.get(oz)); t.setName(dokular.get(oz)).setImage(b)
  }
  await d.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(NORMAL|TEXCOORD|COLOR|JOINTS|WEIGHTS)/, patternTargets: /^$/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeColor: 8, quantizeWeight: 8 }))
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
  const { json, resources } = await io.writeJSON(d, { basename: 'g' })
  json.images.forEach((im) => { im.uri = `../doku/${im.name}`; delete im.bufferView })
  const bin = Buffer.from(resources[json.buffers[0].uri]); delete json.buffers[0].uri
  const dolgu = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]), j = dolgu(Buffer.from(JSON.stringify(json)), 32), p = dolgu(bin, 0), h = Buffer.alloc(20), k = Buffer.alloc(8)
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + p.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16); k.writeUInt32LE(p.length, 0); k.writeUInt32LE(0x004e4942, 4)
  const a = yaz(path.join(CIKTI, 'kisi', ad + '.json'), Buffer.concat([h, j, k, p])), tel = path.join(KAYNAK, ad + '.tel'), b = fs.existsSync(tel) ? yaz(path.join(CIKTI, 'kisi', ad + '-tel.json'), fs.readFileSync(tel)) : 0
  toplam += a + b; console.log(ad, 'model', (a / 1e6).toFixed(2), 'tel', (b / 1e6).toFixed(2), 'MB')
}
console.log('doku', dokular.size, 'toplam', (toplam / 1e6).toFixed(2), 'MB')
