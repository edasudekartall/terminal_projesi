// GLB sıkıştırma: node sikistir.mjs GIREN CIKAN   (@gltf-transform/core, extensions, functions, meshoptimizer gerekir)
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, weld, reorder, quantize } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import fs from 'node:fs'
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [, , a, b] = process.argv
const d = await io.read(a)
await d.transform(dedup({ keepUniqueNames: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 16, quantizationVolume: 'mesh' }))
d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
fs.writeFileSync(b, await io.writeBinary(d)); console.log(b, (fs.statSync(b).size / 1e6).toFixed(2), 'MB')
