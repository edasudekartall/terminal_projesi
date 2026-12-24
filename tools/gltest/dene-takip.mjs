import { kare, cek, dugme, metin, eksik, ctx, hatalar } from './sayfa.mjs'
await kare(8, 300); cek('/tmp/w/web/app_dis.png')
dugme('120×'); await kare(45, 5); dugme('1×'); console.log(metin().slice(0, 160))
const s = [...document.querySelectorAll('select')].find((x) => x.textContent.includes('GE')); const o = [...s.options].find((x) => /gelen|giden/.test(x.textContent)) ?? s.options[1]
console.log('seç', o.textContent); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, o.value); s.dispatchEvent(new window.Event('change', { bubbles: true })); await kare(24, 5); cek('/tmp/w/web/app_takip.png'); console.log('takip', metin().slice(-700)); console.log(window.__kam().map((x) => +x.toFixed(1)))
console.log('eksik', [...eksik], 'gl', ctx.getError(), hatalar.length); process.exit(0)
