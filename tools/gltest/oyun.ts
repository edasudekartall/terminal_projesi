// Zıplama, araba ve jet kuralları: ekransız, tuşa basan bir oyuncu gibi (60 kare/sn).
import { terminal } from '../../web/src/data/terminal'
import type { Item } from '../../web/src/data/types'
import { arazi } from '../../web/src/shell/arazi'
import { bosYer, destek, engel, havada, zemin, ZIPLAMA, type Konum } from '../../web/src/yuru/engel'
import { arabaCarpar, arabaSur, HAZIR_JET, jetSur, KALKIS, SINIR, yeniTasit, yerde, type Komut } from '../../web/src/yuru/surus'
const items = terminal.items as Item[], H = 1 / 60, bos: Komut = { gaz: 0, don: 0, cik: 0, fren: false }; let hata = 0
const dene = (ad: string, ok: boolean, ek = '') => { if (!ok) hata++; console.log(ok ? 'tamam' : 'HATA', ad, ek) }
const zipla = (k: Konum, dx: number, dz: number) => { let vy = ZIPLAMA, en = k.y, t = 0, son = { k, kondu: false, vy }; do { son = havada(son.k, dx * H, dz * H, vy, H, items); vy = son.vy; en = Math.max(en, son.k.y); t += H } while (!son.kondu && t < 5); return { k: son.k, en, t } }

let r = zipla({ x: -2.4, y: 0, z: 30 }, 0, 0); dene('zıplama yere döner', r.k.y === 0 && r.en > 0.85 && r.en < 1.05, `${r.en.toFixed(2)} m, ${r.t.toFixed(2)} sn`)
// her alçak masaya dört yandan zıplanır: üstünde durulur, içine düşülmez
let cikti = 0, ic = 0, masa = 0
for (const i of items) {
  const h = terminal.catalog.find((c) => c.id === i.catalogId)!.dims.h
  if (!['sekizgen-sehpa', 'mermer-masa', 'bistro-masa', 'mutfak-adasi'].includes(i.catalogId)) continue
  masa++; let ust = false
  for (let a = 0; a < 8; a++) { const s = Math.sin(a * Math.PI / 4), c = Math.cos(a * Math.PI / 4), b: Konum = { x: i.position[0] + s * 1.2, y: i.position[1], z: i.position[2] + c * 1.2 }; if (engel(b.x, b.z, b.y, items)) continue; const q = zipla(b, -s * 1.7, -c * 1.7).k; if (Math.abs(q.y - i.position[1] - h) < 0.02) ust = true; if (engel(q.x, q.z, q.y, items) === 'eşya' && Math.abs(destek(q.x, q.z, q.y, items) - q.y) > 0.02) ic++ }
  if (ust) cikti++
}
dene('masaların üstüne çıkılır', cikti > masa * 0.8 && !ic, `${cikti}/${masa}, içine düşen ${ic}`)
{ const m = items.find((i) => i.catalogId === 'sekizgen-sehpa')!; let k: Konum = { x: m.position[0], y: 0.45, z: m.position[2] }, vy = 0; for (let n = 0; n < 240; n++) { const q = havada(k, 0, 0, vy, H, items); k = q.k; vy = q.vy } dene('eşyanın üstünde durulur', Math.abs(k.y - 0.45) < 0.01, k.y.toFixed(2)) }
{ const k = zipla({ x: -30, y: 5.5, z: 3.2 }, 0, 0).k; dene('asma katta zıplayınca asma katta kalınır', Math.abs(k.y - zemin(k.x, k.z, 5.6)) < 0.01, k.y.toFixed(2)) }

// araba: giriş önünden halka yola, hızlanma, fren, duvar
{ const t = yeniTasit(1, 'araba', 0, 90, 0); for (let n = 0; n < 300; n++) arabaSur(t, { ...bos, gaz: 1 }, H, items, []); const v = t.hiz; let s = 0; while (t.hiz > 0.1 && s < 10) { arabaSur(t, { ...bos, gaz: -1 }, H, items, []); s += H } dene('araba hızlanır ve durur', v > 20 && v < 42 && s < 4, `5 sn'de ${(v * 3.6).toFixed(0)} km/sa, fren ${s.toFixed(1)} sn`) }
{ const t = yeniTasit(1, 'araba', 0, 100, 0); t.hiz = 8; const y0 = t.yon; for (let n = 0; n < 60; n++) arabaSur(t, { ...bos, gaz: 0.3, don: 1 }, H, items, []); dene('A sola döner', t.yon > y0 + 0.3 && t.x > 0.5) }
for (const [ad, x, z, yon] of [['batı lobu', -34, 60, Math.PI], ['orta lob', 12, 60, Math.PI], ['doğu lobu', 30, 60, Math.PI], ['giriş kapısı', -2.4, 34, Math.PI], ['hangar', 150, -150, Math.PI / 2]] as const) {
  const t = yeniTasit(1, 'araba', x, z, yon); let ici = 0; for (let n = 0; n < 900; n++) { arabaSur(t, { ...bos, gaz: 1 }, H, items, []); if (arabaCarpar(t, items, [])) ici++ } dene(`araba duvardan geçmez: ${ad}`, ici === 0 && Math.abs(t.hiz) < 8, `(${t.x.toFixed(0)}, ${t.z.toFixed(0)})`)
  const z0 = t.z, x0 = t.x; for (let n = 0; n < 120; n++) arabaSur(t, { ...bos, gaz: -1 }, H, items, []); dene('  geri vitesle kurtulur', Math.hypot(t.x - x0, t.z - z0) > 2)
}
{ const t = yeniTasit(1, 'araba', 0, 90, 0), onu = [{ x: 0, z: 110, yon: 0.4, boy: 2.7, en: 0.98 }]; for (let n = 0; n < 600; n++) arabaSur(t, { ...bos, gaz: 1 }, H, items, onu); dene('araba başka araca girmez', t.z < 106 && !arabaCarpar(t, items, onu), t.z.toFixed(1)) }
{ const t = yeniTasit(1, 'araba', -300, 60, -Math.PI / 2); let gom = 0; for (let n = 0; n < 1800; n++) { arabaSur(t, { ...bos, gaz: 1 }, H, items, []); if (Math.abs(t.y - arazi(t.x, t.z)) > 1.2) gom++ } dene('araba tepeye oturur ve sınırda durur', !gom && Math.hypot(t.x, t.z) <= SINIR.araba, `y ${t.y.toFixed(1)}`) }
{ const t = yeniTasit(1, 'araba', 0, 90, 0), ust = [{ x: 0.3, z: 90.5, yon: 0.1, boy: 2.7, en: 0.98 }]; for (let n = 0; n < 240; n++) arabaSur(t, { ...bos, gaz: 1 }, H, items, ust); dene('üstüne gelinen araba kurtulur', t.z > 100, t.z.toFixed(0)) }
// kapıdaki iki sedan binince çıkabiliyor mu
for (const i of items.filter((q) => q.catalogId === 'sedan-uzun')) { const t = yeniTasit(1, 'araba', i.position[0], i.position[2], i.rotation * Math.PI / 180), k = items.filter((q) => q !== i); for (let n = 0; n < 180; n++) arabaSur(t, { ...bos, gaz: 1, don: 0.2 }, H, k, []); dene(`${i.id} yola çıkar`, Math.hypot(t.x - i.position[0], t.z - i.position[2]) > 6, `${Math.hypot(t.x - i.position[0], t.z - i.position[2]).toFixed(0)} m`) }

// jet: apronda bekleyen jet döner, kalkar, dolaşır, yumuşak iner
{
  const t = yeniTasit(1, 'jet', HAZIR_JET.x, HAZIR_JET.z, HAZIR_JET.yon), ko = (k: Partial<Komut>, sn: number) => { for (let n = 0; n < sn * 60; n++) jetSur(t, { ...bos, ...k }, H) }
  ko({ cik: 1 }, 3); dene('jet dururken havalanmaz', yerde(t)); ko({ gaz: 1 }, 2); let s = 0; while (t.hiz < KALKIS && s < 40) { ko({ gaz: 1 }, 0.1); s += 0.1 } const yol = Math.hypot(t.x - HAZIR_JET.x, t.z - HAZIR_JET.z)
  dene('kalkış hızına ulaşır', s < 15 && yerde(t), `${s.toFixed(1)} sn, ${yol.toFixed(0)} m`); ko({ gaz: 1, cik: 1 }, 6); dene('Boşluk ile kalkar', t.y > 25, `${t.y.toFixed(0)} m, ${(t.hiz * 3.6).toFixed(0)} km/sa`)
  const y0 = t.yon; ko({ don: 1 }, 4); dene('havada A sola döner ve yatar', t.yon > y0 + 0.8 && t.yat < -0.5, `${((t.yon - y0) * 57.3).toFixed(0)}°`); const h = t.y; ko({}, 6); dene('tuş bırakınca düz uçar', Math.abs(t.yunus) < 0.02 && Math.abs(t.yat) < 0.02 && Math.abs(t.y - h) < 30)
  ko({ cik: 1, gaz: 1 }, 60); dene('tavan ve saha sınırı', t.y <= SINIR.tavan && Math.hypot(t.x, t.z) <= SINIR.jet + 1, `${t.y.toFixed(0)} m`)
  t.x = 600; t.z = -310; t.yon = -Math.PI / 2; t.y = 60; t.yunus = 0; let d = 0; while (!yerde(t) && d < 60) { ko({ cik: -0.4, gaz: -1 }, 0.1); d += 0.1 } dene('piste iner', yerde(t) && d < 60, `${d.toFixed(0)} sn`); ko({ gaz: -1 }, 15); dene('frenle durur', t.hiz < 0.5 && t.y === arazi(t.x, t.z), `${t.hiz.toFixed(1)} m/sn, y ${t.y.toFixed(1)}, x ${t.x.toFixed(0)}, motor ${t.guc}`)
}
{ const t = yeniTasit(1, 'jet', 0, 90, Math.PI); for (let n = 0; n < 1200; n++) jetSur(t, { ...bos, gaz: 1 }, H); dene('jet yerde binaya girmez', t.z > 20, t.z.toFixed(0)) }
{ const y = bosYer(HAZIR_JET.x, HAZIR_JET.z + 4.4, 0, items); dene('jetten inilen yer boş', Math.hypot(y.x - HAZIR_JET.x, y.z - HAZIR_JET.z) < 8) }
process.exit(hata ? 1 : 0)
