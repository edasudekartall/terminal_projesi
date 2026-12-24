import { createRequire } from 'node:module'
const q = createRequire('/tmp/gltest/x.js')
globalThis.__gl = q('gl'); globalThis.__jpeg = q('jpeg-js'); globalThis.__png = q('pngjs'); globalThis.self = globalThis; globalThis.window ??= globalThis
globalThis.document ??= { createElementNS: () => ({ style: {}, addEventListener() {} }) }
await import(process.env.KOD)
