// Araçların ortak yolları. Hepsi depoya göre bulunur; ortam değişkenleriyle değiştirilebilir.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const BURASI = path.dirname(fileURLToPath(import.meta.url))
export const KOK = path.resolve(BURASI, '../..')
export const WEB = path.join(KOK, 'web')
/** Derlenmiş site. */
export const DIST = path.resolve(process.env.DIST ?? path.join(WEB, 'dist'))
/** Görüntülerin yazıldığı klasör. */
export const CIKTI = path.resolve(process.env.CIKTI ?? path.join(BURASI, 'cikti'))
/** Tarayıcısız çizim paketleri: `npm install` bu klasörde bir kez çalıştırılır. */
export const paket = createRequire(path.join(BURASI, 'package.json'))
/** Web projesinin kendi paketleri (derleyici). */
export const webPaket = createRequire(path.join(WEB, 'package.json'))
export const cikti = (ad) => { const f = path.resolve(CIKTI, ad); fs.mkdirSync(path.dirname(f), { recursive: true }); return f }
