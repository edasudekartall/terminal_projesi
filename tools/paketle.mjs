// İkili dosyaları (GLB, HDR) her barındırmanın sunduğu JSON biçimine çevirir: içerik base64 dizgisidir.
// node paketle.mjs dosya GIREN CIKAN.json   |   node paketle.mjs karakter KLASOR CIKAN_KLASOR  (gltf + bin, dokular dışarıda kalır)
import fs from 'node:fs'
import path from 'node:path'
const [, , tur, a, b] = process.argv
const yaz = (f, buf) => { fs.writeFileSync(f, JSON.stringify(Buffer.from(buf).toString('base64'))); console.log(f, (fs.statSync(f).size / 1e6).toFixed(2), 'MB') }
if (tur === 'dosya') yaz(b, fs.readFileSync(a))
else {
  const { NodeIO } = await import('@gltf-transform/core'); const { ALL_EXTENSIONS, EXTMeshoptCompression } = await import('@gltf-transform/extensions')
  const { weld, reorder, quantize } = await import('@gltf-transform/functions'); const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer'); await MeshoptEncoder.ready
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  fs.mkdirSync(b, { recursive: true })
  for (const f of fs.readdirSync(a).filter((q) => q.endsWith('.gltf'))) {
    const kaynak = JSON.parse(fs.readFileSync(path.join(a, f), 'utf8')), d = await io.read(path.join(a, f))
    d.getRoot().listTextures().forEach((t, i) => t.setName('d' + i))
    await d.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 14 }))
    d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
    const { json, resources } = await io.writeJSON(d, { basename: 'g' })
    json.images?.forEach((im) => { im.uri = kaynak.images[+im.name.slice(1)].uri; delete im.name })
    const bin = Buffer.from(resources[json.buffers[0].uri]); delete json.buffers[0].uri
    let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const p = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)])
    const h = Buffer.alloc(20), k = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + p.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16); k.writeUInt32LE(p.length, 0); k.writeUInt32LE(0x004e4942, 4)
    yaz(path.join(b, f.replace('.gltf', '.json')), Buffer.concat([h, j, k, p]))
  }
}
