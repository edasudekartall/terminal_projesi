// Sayfanın tamamını tarayıcısız çalıştırır (jsdom + headless gl + @napi-rs/canvas). DIST=web/dist; önce bu klasörde `npm install`, web klasöründe `npm run build`.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { cikti, DIST, paket as q } from './ortam.mjs'
const { JSDOM, VirtualConsole } = q('jsdom'), GL = q('gl'), J = q('jpeg-js'), P = q('pngjs'), NC = q('@napi-rs/canvas')
const W = +(process.env.EN ?? 960), H = +(process.env.BOY ?? 540)
const vc = new VirtualConsole(); vc.on('jsdomError', (e) => console.log('JSDOM', e.message.slice(0, 200)))
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://yerel.test/', pretendToBeVisual: true, virtualConsole: vc }); const w = dom.window
for (const k of ['window', 'document', 'HTMLElement', 'HTMLCanvasElement', 'HTMLImageElement', 'Image', 'Node', 'Element', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'SVGElement', 'getComputedStyle', 'localStorage', 'MutationObserver', 'DOMParser', 'HTMLIFrameElement', 'ProgressEvent', 'XMLSerializer', 'HTMLVideoElement', 'location'].filter((k) => k !== 'ProgressEvent')) Object.defineProperty(globalThis, k, { value: k === 'window' ? w : w[k], configurable: true, writable: true })
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true }); globalThis.self = globalThis
globalThis.PointerEvent = w.PointerEvent = w.PointerEvent ?? class extends w.MouseEvent { constructor(t, o = {}) { super(t, o); this.pointerId = o.pointerId ?? 1; this.pointerType = 'mouse' } }
globalThis.ProgressEvent = w.ProgressEvent; w.HTMLElement.prototype.setPointerCapture = w.HTMLElement.prototype.releasePointerCapture = () => {}; w.HTMLElement.prototype.hasPointerCapture = () => false
globalThis.addEventListener = w.addEventListener.bind(w); globalThis.removeEventListener = w.removeEventListener.bind(w); globalThis.dispatchEvent = w.dispatchEvent.bind(w)
let kuyruk = [], kimlik = 1; globalThis.requestAnimationFrame = w.requestAnimationFrame = (f) => { kuyruk.push([++kimlik, f]); return kimlik }; globalThis.cancelAnimationFrame = w.cancelAnimationFrame = (i) => { kuyruk = kuyruk.filter((x) => x[0] !== i) }
w.matchMedia = globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
const kutu = { x: 0, y: 0, left: 0, top: 0, right: W, bottom: H, width: W, height: H, toJSON() {} }
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(c) { this.c = c } observe(t) { setTimeout(() => this.c([{ target: t, contentRect: kutu }], this), 0) } unobserve() {} disconnect() {} }
w.Element.prototype.getBoundingClientRect = () => kutu
for (const [k, v] of [['clientWidth', W], ['clientHeight', H], ['offsetWidth', W], ['offsetHeight', H]]) Object.defineProperty(w.HTMLElement.prototype, k, { get: () => v, configurable: true })
globalThis.screen = w.screen; globalThis.innerWidth = w.innerWidth = W; globalThis.innerHeight = w.innerHeight = H; w.devicePixelRatio = globalThis.devicePixelRatio = 1; w.scrollX ??= 0
let ctx = null, gcanvas = null
const eskiCtx = w.HTMLCanvasElement.prototype.getContext
w.HTMLCanvasElement.prototype.getContext = function (t, o) {
  if (t === 'webgl2') { if (this.__c) return this.__c; const c = new GL.HeadlessCanvas(W * 1.75 | 0, H * 1.75 | 0); const g = c.getContext('webgl2', { ...o, preserveDrawingBuffer: true, antialias: false }); this.__c = g; if (!ctx) { ctx = g; gcanvas = this } Object.defineProperty(g, 'canvas', { value: this, configurable: true }); return g }
  if (t === '2d') { if (!this.__n || this.__n.width !== this.width || this.__n.height !== this.height) { this.__n = NC.createCanvas(this.width, this.height); this.__2 = this.__n.getContext('2d'); Object.defineProperty(this, 'data', { configurable: true, get() { return new Uint8Array(this.__2.getImageData(0, 0, this.width, this.height).data) } }) } return this.__2 }
  return null
}
/** WebP dokular (kişiler) tuval paketiyle çözülür. */
async function webpOku(b) { const im = await NC.loadImage(b), c = NC.createCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0); return { width: im.width, height: im.height, data: g.getImageData(0, 0, im.width, im.height).data } }
const dosya = (u) => path.join(DIST, decodeURIComponent(new URL(u, 'https://yerel.test/').pathname))
Object.defineProperty(w.HTMLImageElement.prototype, 'src', { configurable: true, get() { return this.__s ?? '' }, set(v) { this.__s = v; setTimeout(async () => { try { const b = v.startsWith('data:') ? Buffer.from(v.slice(v.indexOf(',') + 1), 'base64') : fs.readFileSync(dosya(v)); const d = /\.webp/.test(v) ? await webpOku(b) : v.startsWith('data:image/png') || /\.png/.test(v) ? P.PNG.sync.read(b) : J.decode(b, { useTArray: true, maxMemoryUsageInMB: 4096 }); for (const [k, x] of [['width', d.width], ['height', d.height], ['naturalWidth', d.width], ['naturalHeight', d.height], ['complete', true], ['data', new Uint8Array(d.data)]]) Object.defineProperty(this, k, { value: x, configurable: true }); this.dispatchEvent(new w.Event('load')) } catch (e) { console.log('RESİM HATASI', v, e.message); this.dispatchEvent(new w.Event('error')) } }, 0) } })
const eksik = new Set(); globalThis.fetch = w.fetch = async (r) => { const u = typeof r === 'string' ? r : r.url ?? String(r); try { const b = fs.readFileSync(u.startsWith('file:') ? new URL(u) : dosya(u)); return new Response(b, { status: 200, headers: { 'Content-Length': String(b.length), 'Content-Type': u.endsWith('.wasm') ? 'application/wasm' : 'application/json' } }) } catch { eksik.add(u); return new Response('', { status: 404 }) } }
const Rq = globalThis.Request; globalThis.Request = class { constructor(u) { this.url = String(u); this.headers = new Headers() } }
const hatalar = []; for (const k of ['error', 'warn']) { const e = console[k]; console[k] = (...a) => { const s = a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 700); if (!hatalar.includes(s)) { hatalar.push(s); e(k.toUpperCase(), s) } } }
process.on('unhandledRejection', (e) => console.log('RED', e?.stack?.slice(0, 600) ?? e)); process.on('uncaughtException', (e) => console.log('HATA', e?.stack?.slice(0, 600) ?? e))
await import(pathToFileURL(path.join(DIST, 'assets', fs.readdirSync(path.join(DIST, 'assets')).find((f) => /^index-.*\.js$/.test(f)))))
let zaman = performance.now()
const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
export async function kare(n, ara = 0) { for (let i = 0; i < n; i++) { const k = kuyruk; kuyruk = []; zaman += 33; for (const [, f] of k) f(zaman); await bekle(ara) } }
export function cek(ad) { const X = Math.min(gcanvas.width, W * 1.75 | 0), Y = Math.min(gcanvas.height, H * 1.75 | 0); ctx.bindFramebuffer(ctx.FRAMEBUFFER, null); const b = new Uint8Array(X * Y * 4); ctx.readPixels(0, 0, X, Y, ctx.RGBA, ctx.UNSIGNED_BYTE, b); const im = new P.PNG({ width: X, height: Y }); for (let y = 0; y < Y; y++) im.data.set(b.subarray((Y - 1 - y) * X * 4, (Y - y) * X * 4), y * X * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; fs.writeFileSync(cikti(ad), P.PNG.sync.write(im)); return [X, Y] }
export const dugme = (t) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().includes(t) || x.title?.includes(t) || x.getAttribute('aria-label')?.includes(t)); if (!b) { console.log('DÜĞME YOK', t); return false } b.click(); return true }
export const metin = () => document.getElementById('root').textContent
export { w, bekle, eksik, hatalar, ctx }
