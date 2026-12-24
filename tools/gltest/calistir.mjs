// Buradaki .ts araçlarını derleyip çalıştırır: node tools/gltest/calistir.mjs <erisim|yuru-yol|oyun|kare> [seçenekler]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { CIKTI, KOK, paket, WEB, webPaket } from './ortam.mjs'
const [arac] = process.argv.splice(2, 1)
if (!['erisim', 'yuru-yol', 'oyun', 'kare'].includes(arac)) { console.error('Kullanım: node tools/gltest/calistir.mjs <erisim|yuru-yol|oyun|kare> [seçenekler]'); process.exit(2) }
if (arac === 'kare') { // yalnız bu araç çizer
  globalThis.__gl = paket('gl'); globalThis.__jpeg = paket('jpeg-js'); globalThis.__png = paket('pngjs'); globalThis.self = globalThis; globalThis.window ??= globalThis
  globalThis.document ??= { createElementNS: () => ({ style: {}, addEventListener() {} }) }
  process.env.BINA ??= path.join(WEB, 'public/bina'); process.env.CIKTI ??= CIKTI
}
const { rolldown } = await import(pathToFileURL(webPaket.resolve('rolldown')))
const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'gltest-')), dosya = path.join(klasor, `${arac}.mjs`)
process.on('exit', () => fs.rmSync(klasor, { recursive: true, force: true }))
const b = await rolldown({ input: path.join(KOK, 'tools/gltest', `${arac}.ts`), platform: 'node', resolve: { modules: [path.join(WEB, 'node_modules'), 'node_modules'] } })
await b.write({ file: dosya, format: 'esm', codeSplitting: false })
await import(pathToFileURL(dosya))
