// Gerçek tuş olaylarıyla yürüyüş: node dene-yuru.mjs <senaryo>
import { kare, cek, dugme, metin, eksik, ctx, hatalar, w } from './sayfa.mjs'
const S = process.argv[2] ?? 'giris', Y = () => window.__yuru, yaz = (...a) => console.log(...a), KODLAR = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', Shift: 'ShiftLeft', e: 'KeyE', Escape: 'Escape' }
const tus = (t, k, hedef = document.body) => hedef.dispatchEvent(new w.KeyboardEvent(t, { key: k, code: KODLAR[k] ?? k, bubbles: true, cancelable: true })), bas = (k) => tus('keydown', k), birak = (k) => tus('keyup', k), P = () => { const k = Y().k; return [k.x, k.y, k.z, Y().yaw].map((v) => +v.toFixed(2)) }
await kare(6, 250)
if (S === 'giris') {
  bas('ArrowUp'); await kare(2, 5); yaz('tuşla başladı', metin().includes('Yürüyüşü bitir'), P()); const o = P()
  for (let i = 0; i < 90 && Y().k.z > 14; i++) await kare(1, 1); yaz('ileri ok ile', o, '→', P()); cek('/tmp/w/web/y_giris.png'); birak('ArrowUp'); await kare(8, 1); const d = P(); await kare(4, 1); yaz('tuş bırakınca durdu', JSON.stringify(d) === JSON.stringify(P()))
} else if (S === 'tuslar') {
  bas('w'); await kare(2, 5); birak('w'); Y().k = { x: -2.4, y: 0, z: 12 }; Y().yaw = 0; await kare(8, 1)
  bas('d'); await kare(8, 1); birak('d'); yaz('D sağa', P()); bas('a'); await kare(8, 1); birak('a'); yaz('A sola', P()); bas('s'); await kare(8, 1); birak('s'); yaz('S geri', P()); bas('ArrowRight'); await kare(6, 1); birak('ArrowRight'); yaz('sağ ok döndü', P())
  const can = document.querySelector('canvas'), ol = (t, x, el = can) => el.dispatchEvent(new w.PointerEvent(t, { bubbles: true, clientX: x, clientY: 90, pointerId: 1, button: 0 })); const yw = Y().yaw; ol('pointerdown', 100); ol('pointermove', 220, w); ol('pointerup', 220, w); await kare(1, 1); yaz('fareyle bakış', (Y().yaw - yw).toFixed(2))
  const sel = [...document.querySelectorAll('select')].at(-1); await kare(10, 1); const q = P(); tus('keydown', 'w', sel); await kare(4, 1); yaz('listede W etkisiz', JSON.stringify(q) === JSON.stringify(P())); tus('keyup', 'w', sel)
  bas('Escape'); await kare(2, 1); yaz('Esc bitirdi', metin().includes('Yürüyüşü bitir') === false); dugme('Düzenle'); await kare(1, 1); bas('w'); await kare(4, 1); yaz('düzenlemede W etkisiz', !metin().includes('Yürüyüşü bitir')); birak('w'); dugme('Düzenlemeyi bitir'); await kare(1, 1)
} else if (S === 'duvar') { // resepsiyon bankosuna doğru yürü: içinden geçememeli
  dugme('Resepsiyon'); await kare(1, 1); dugme('Yürü'); await kare(1, 1); Y().k = { x: 3.0, y: 0, z: 8 }; Y().yaw = 0; bas('Shift'); bas('w'); await kare(40, 1); yaz('banko önünde', P(), 'banko z 2.65 ± 0.5'); cek('/tmp/w/web/y_banko.png'); birak('w'); birak('Shift'); dugme('Lounge'); await kare(2, 1); yaz('listeden lounge', P(), metin().match(/Yürüyüşü bitir/) ? 'yürüyüş sürüyor' : 'bitti'); await kare(2, 1); cek('/tmp/w/web/y_lounge.png')
} else if (S === 'asansor') {
  dugme('Yürü'); await kare(1, 1); Y().k = { x: -33.8, y: 0, z: -4.9 }; Y().yaw = Math.PI; await kare(4, 120); yaz('düğme', dugme('Asansörle üst kata')); for (let i = 0; i < 70 && (Y().binis || i < 3); i++) { await kare(1, 1); if (i === 22) cek('/tmp/w/web/y_asansor.png') } yaz('üstte', P()); await kare(4, 100); cek('/tmp/w/web/y_ust.png'); bas('w'); await kare(1, 1); birak('w'); await kare(3, 100); bas('e'); await kare(60, 1); yaz('E ile indi', P())
} else if (S === 'merdiven') {
  dugme('Yürü'); await kare(1, 1); const n = (a) => ({ x: -33.8 + 2.87 * Math.sin(a * Math.PI / 180), z: -2 + 2.87 * Math.cos(a * Math.PI / 180) }); Y().k = { ...n(205), y: 0 }; Y().yaw = Math.atan2(-Math.cos(205 * Math.PI / 180), Math.sin(205 * Math.PI / 180)); bas('w'); bas('Shift'); let f = 0, son = 0
  for (; f < 160 && Y().k.y < 5.45; f++) { const k = Y().k, a = Math.atan2(k.x + 33.8, k.z + 2) + 0.35, tx = -33.8 + 2.87 * Math.sin(a), tz = -2 + 2.87 * Math.cos(a), h = Math.atan2(-(tx - k.x), -(tz - k.z)); let e = h - Y().yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); birak('ArrowLeft'); birak('ArrowRight'); if (e > 0.12) bas('ArrowLeft'); else if (e < -0.12) bas('ArrowRight'); await kare(1, 1); if (f === 14) cek('/tmp/w/web/y_merdiven.png') } yaz('basamak', f, 'kare', P()); birak('w')
  Y().k = { x: 41.4, y: 0, z: -9.6 }
} else if (S === 'takip') { // kişi takibindeyken tuşlar yürüyüşü başlatmamalı; yürürken takip seçilirse yürüyüş bitmeli
  dugme('120×'); await kare(30, 5); dugme('1×'); const sec = [...document.querySelectorAll('select')].find((x) => x.textContent.includes('Kişi takip')), ata = (v) => { Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, 'value').set.call(sec, v); sec.dispatchEvent(new w.Event('change', { bubbles: true })) }
  const kisi = sec.options[1].value; ata(kisi); await kare(3, 5); bas('w'); await kare(3, 5); birak('w'); yaz('takipte W etkisiz', !metin().includes('Yürüyüşü bitir')); ata(''); await kare(1, 5); bas('w'); await kare(2, 5); birak('w'); yaz('takip bitince W başlattı', metin().includes('Yürüyüşü bitir')); ata(kisi); await kare(2, 5); yaz('takip seçilince yürüyüş bitti', !metin().includes('Yürüyüşü bitir'))
}
yaz('eksik', [...eksik], 'gl', ctx.getError(), 'uyarı', hatalar.length); process.exit(0)
