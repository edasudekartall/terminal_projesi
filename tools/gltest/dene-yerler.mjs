import { kare, cek, dugme, metin, bekle, eksik, ctx } from './sayfa.mjs'
const [, , on, ...yer] = process.argv; await kare(9, 350)
if (on !== '-') { dugme(on); await kare(6, 300) }
for (const y of yer) { const [d, ad] = y.split('='); if (d) dugme(d); const t = Date.now(); await kare(5, 60); const s = Date.now() - t; await kare(2, 100); cek(`/tmp/w/web/app_${ad}.png`); console.log(ad, (s / 5) | 0, 'ms/kare') }
console.log('eksik', [...eksik], 'gl', ctx.getError()); process.exit(0)
