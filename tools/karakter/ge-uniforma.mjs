// Yolcu hizmet memuru (GE) modelleri: kişi modelinin giysisi ve saçı, etekli takım ve toplu saçla değişir; yüzler aynı kalır.
//   PAKETLER=.../node_modules node ge-uniforma.mjs KISI_KLASORU EK_KLASORU CIKTI
// KISI_KLASORU: iskeletli *.glb kişiler. EK_KLASORU: aynı iskelete bağlı üniforma ve saç parçaları (ge-*.json + .bin, tex/).
// Çıktı ge1..ge3.glb; ardından kisi-paketle.mjs ile web biçimine girer. Kaynak ve lisans: web/public/karakter/KAYNAK.md
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const q = createRequire(process.env.PAKETLER ? path.join(process.env.PAKETLER, 'x.js') : import.meta.url)
const { NodeIO } = q('@gltf-transform/core'), { ALL_EXTENSIONS } = q('@gltf-transform/extensions'), { prune } = q('@gltf-transform/functions'), { MeshoptDecoder, MeshoptSimplifier } = q('meshoptimizer'), sharp = q('sharp')
const [, , KISI, EK, CIKTI] = process.argv
await MeshoptDecoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const oku = (k) => io.read(path.join(KISI, k + '.glb'))
fs.mkdirSync(CIKTI, { recursive: true })

/** yuz: yüzü, eli ve ten rengi kullanılan kişi; beden: üniformanın ve bacakların geldiği kişi (parçalar ona göre oturtulmuş). */
const GE = [
  { ad: 'ge1', yuz: 'k4', beden: 'k4', ek: 'ge-1', sac: 'ge-1', sacBeden: 'k4', sacDoku: 'sac_topuz.png' },     // topuz
  { ad: 'ge2', yuz: 'k2', beden: 'k4', ek: 'ge-3', sac: 'ge-3', sacBeden: 'k4', sacDoku: 'sac_kut.png' },       // düz küt
  { ad: 'ge3', yuz: 'k3', beden: 'k3', ek: 'ge-2', sac: 'ge-2', sacBeden: 'k3', sacDoku: 'sac_atkuyrugu.png' }, // at kuyruğu
]

// ---------- küçük yardımcılar ----------
const GEN = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2, COLOR_0: 4, JOINTS_0: 4, WEIGHTS_0: 4 }, TUR = { 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }
/** İlkelden düz geometri: her öznitelik Float32Array, eklem adları iskelete göre. */
function al(p) {
  const g = { ix: Uint32Array.from(p.getIndices().getArray()), mor: [] }, n = p.getAttribute('POSITION').getCount(), e = []
  for (const [k, w] of Object.entries(GEN)) {
    const a = p.getAttribute(k), o = new Float32Array(n * w); g[k] = o
    if (!a) { if (k === 'COLOR_0') for (let i = 0; i < n; i++) { o[i * 4 + 1] = 1; o[i * 4 + 3] = 1 } continue }
    const s = a.getElementSize(); for (let i = 0; i < n; i++) { a.getElement(i, e); for (let c = 0; c < w; c++) o[i * w + c] = c < s ? e[c] : 1 }
  }
  for (const t of p.listTargets()) { const a = t.getAttribute('POSITION'), o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a.getElement(i, e); o.set(e.slice(0, 3), i * 3) } g.mor.push(o) }
  return g
}
/** Yalnız seçilen üçgenler; kullanılmayan noktalar atılır. */
function sec(g, tut) {
  const yeni = new Map(), ix = []
  for (let i = 0; i < g.ix.length; i += 3) { const [a, b, c] = g.ix.subarray(i, i + 3); if (!tut(a, b, c)) continue; for (const v of [a, b, c]) { if (!yeni.has(v)) yeni.set(v, yeni.size); ix.push(yeni.get(v)) } }
  const kes = (a, w) => { const o = new Float32Array(yeni.size * w); for (const [e, y] of yeni) for (let c = 0; c < w; c++) o[y * w + c] = a[e * w + c]; return o }
  return { ...Object.fromEntries(Object.entries(GEN).map(([k, w]) => [k, kes(g[k], w)])), mor: g.mor.map((m) => kes(m, 3)), ix: Uint32Array.from(ix) }
}
function birlestir(a, b) {
  const n = a.POSITION.length / 3, m = b.POSITION.length / 3, ek = (x, y) => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o }
  return { ...Object.fromEntries(Object.keys(GEN).map((k) => [k, ek(a[k], b[k])])), mor: a.mor.map((t, i) => ek(t, b.mor[i] ?? new Float32Array(m * 3))), ix: Uint32Array.from([...a.ix, ...b.ix.map((v) => v + n)]) }
}
const sade = (g, ucgen, hata = 0.05) => {
  if (g.ix.length / 3 <= ucgen) return g
  const [ix] = MeshoptSimplifier.simplify(g.ix, g.POSITION, 3, ucgen * 3, hata); const G = { ...g, ix: Uint32Array.from(ix) }; return sec(G, () => true)
}
/** Birbirine bağlı parçalar (aynı yerdeki noktalar tek sayılır). */
function parcalar(g) {
  const n = g.POSITION.length / 3, ust = Int32Array.from({ length: n }, (_, i) => i), m = new Map(), bul = (x) => { while (ust[x] !== x) x = ust[x] = ust[ust[x]]; return x }
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(g.POSITION[i * 3 + c] * 2e4)).join(); if (m.has(k)) ust[bul(i)] = bul(m.get(k)); else m.set(k, i) }
  for (let i = 0; i < g.ix.length; i += 3) { ust[bul(g.ix[i])] = bul(g.ix[i + 1]); ust[bul(g.ix[i + 1])] = bul(g.ix[i + 2]) }
  const kok = [...new Set(Array.from(g.ix, bul))]
  return kok.map((k) => sec(g, (a) => bul(a) === k))
}
const kutu = (g) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; g.POSITION.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) }); return { lo, hi } }

// ---------- iskelet ----------
const insan = (d) => d.getRoot().listNodes().find((n) => n.getName() === 'Human' && n.getMesh())
const iskelet = (d) => { const s = insan(d).getSkin(); return Object.fromEntries(s.listJoints().map((j) => [j.getName(), j.getWorldMatrix()])) }
const adlar = (d) => insan(d).getSkin().listJoints().map((j) => j.getName())
const yer = (m) => [m[12], m[13], m[14]]
/**
 * Bir bedenden ötekine taşır: her nokta, bağlı olduğu kemiklere göre yerini korur; kalınlık bedenlerin boyuyla ölçeklenir.
 * Duruşlar aynı olduğundan (A duruşu) kemiğin yönü değişmez, yalnız yeri ve boyu değişir.
 */
function tasi(g, ka, kb, a, b, olcek, bas = olcek) {
  const o = { ...g, POSITION: new Float32Array(g.POSITION.length) }, ha = ka.map((k) => yer(a[k])), hb = ka.map((k) => yer(b[k]))
  for (let i = 0; i < g.POSITION.length / 3; i++) for (let w = 0; w < 4; w++) {
    const pay = g.WEIGHTS_0[i * 4 + w]; if (!pay) continue
    const j = g.JOINTS_0[i * 4 + w], s = ka[j] === 'head' ? bas : olcek
    for (let c = 0; c < 3; c++) o.POSITION[i * 3 + c] += pay * (hb[j][c] + (g.POSITION[i * 3 + c] - ha[j][c]) * s)
  }
  const sira = ka.map((k) => kb.indexOf(k)); o.JOINTS_0 = g.JOINTS_0.map((j) => sira[j]); return o
}

/** Kolun dirsek geçişini yayar: üst koldan ön kola ağırlık 14 santimde yumuşakça döner, bükülünce kumaş basamak yapmaz. */
function dirsekYay(g, kb, B, yari = 0.07) {
  for (const y of ['l', 'r']) {
    const u = kb.indexOf('upperarm_' + y), l = kb.indexOf('lowerarm_' + y), a = yer(B['upperarm_' + y]), e = yer(B['lowerarm_' + y]), h = yer(B['hand_' + y])
    const bir = (p, q) => { const v = q.map((x, i) => x - p[i]), n = Math.hypot(...v); return v.map((x) => x / n) }, m = bir([0, 0, 0], bir(a, e).map((x, i) => x + bir(e, h)[i]))
    for (let i = 0; i < g.POSITION.length / 3; i++) {
      const J = [0, 1, 2, 3].map((w) => i * 4 + w).filter((w) => g.WEIGHTS_0[w] > 0), t = m.reduce((n, x, c) => n + x * (g.POSITION[i * 3 + c] - e[c]), 0)
      const top = J.reduce((n, w) => n + (g.JOINTS_0[w] === u || g.JOINTS_0[w] === l ? g.WEIGHTS_0[w] : 0), 0); if (top < 0.9 || Math.abs(t) > yari * 1.6) continue
      const x = Math.min(1, Math.max(0, (t + yari) / (2 * yari))), on = x * x * (3 - 2 * x); g.JOINTS_0.set([u, l, 0, 0], i * 4); g.WEIGHTS_0.set([1 - on, on, 0, 0], i * 4)
    }
  }
  return g
}

/** Üst kolun ortasındaki kabarık dikiş halkasını düzler: halkanın çevresindeki noktalar komşularının ortasına çekilir. */
function kolDuzle(g, B, yer0 = 0.6, yari = 0.05, tur = 40) {
  const n = g.POSITION.length / 3, no = new Map(), w = new Uint32Array(n), P = []
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(g.POSITION[i * 3 + c] * 1e5)).join(); if (!no.has(k)) { no.set(k, P.length); P.push([...g.POSITION.subarray(i * 3, i * 3 + 3)]) } w[i] = no.get(k) }
  const kom = P.map(() => new Set()); for (let t = 0; t < g.ix.length; t += 3) for (let k = 0; k < 3; k++) { const a = w[g.ix[t + k]], b = w[g.ix[t + (k + 1) % 3]]; if (a !== b) { kom[a].add(b); kom[b].add(a) } }
  const pay = P.map((p) => {
    const y = p[0] > 0 ? 'l' : 'r', a = yer(B['upperarm_' + y]), e = yer(B['lowerarm_' + y]), v = e.map((x, c) => x - a[c]), L = Math.hypot(...v), q = p.map((x, c) => x - a[c]), t = q.reduce((m, x, c) => m + x * v[c], 0) / L
    const r = Math.sqrt(Math.max(0, q.reduce((m, x) => m + x * x, 0) - t * t)), u = Math.abs(t - L * yer0) / yari; return Math.abs(p[0]) > Math.abs(a[0]) + 0.012 && r < 0.095 && u < 1 ? (1 - u * u) : 0
  })
  let Q = P; for (let d = 0; d < tur; d++) Q = Q.map((p, i) => { if (!pay[i]) return p; const o = [0, 0, 0]; for (const j of kom[i]) for (let c = 0; c < 3; c++) o[c] += Q[j][c] / kom[i].size; return p.map((x, c) => x + (o[c] - x) * pay[i] * 0.6) })
  const N = Q.map(() => [0, 0, 0]); for (let t = 0; t < g.ix.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => w[g.ix[t + k]]), u = Q[b].map((x, k) => x - Q[a][k]), v = Q[c].map((x, k) => x - Q[a][k]), z = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i][k] += z[k] }
  for (let i = 0; i < n; i++) if (pay[w[i]]) { const m = N[w[i]], l = Math.hypot(...m) || 1; g.POSITION.set(Q[w[i]], i * 3); g.NORMAL.set(m.map((x) => x / l), i * 3) }
  return g
}

// ---------- ek parçalar ----------
function ekAl(id, rol) {
  const h = JSON.parse(fs.readFileSync(path.join(EK, id + '.json'))), b = fs.readFileSync(path.join(EK, id + '.bin')), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), dizi = ([y, n], T) => new T(buf, y, n / T.BYTES_PER_ELEMENT)
  const e = h.meshes.find((x) => x.rol === rol), n = e.pos[1] / 12, COLOR_0 = new Float32Array(n * 4); for (let i = 0; i < n; i++) { COLOR_0[i * 4 + 1] = 1; COLOR_0[i * 4 + 3] = 1 }
  return { kemik: h.meta.eklemler, gizle: h.meta.gizle, g: { POSITION: Float32Array.from(dizi(e.pos, Float32Array)), NORMAL: Float32Array.from(dizi(e.nor, Float32Array)), TEXCOORD_0: Float32Array.from(dizi(e.uv, Float32Array)), COLOR_0, JOINTS_0: Float32Array.from(dizi(e.J, Uint16Array)), WEIGHTS_0: Float32Array.from(dizi(e.W, Float32Array)), mor: [], ix: Uint32Array.from(dizi(e.idx, Uint32Array)) } }
}

/** Giysinin altında kalan ten: noktadan dışarı doğru en çok `d` metrede kumaş varsa gizli sayılır. */
function gizliBul(ten, giysi, d = 0.05) {
  const G = 0.03, izgara = new Map(), P = giysi.POSITION, k = (x, y, z) => x + ',' + y + ',' + z, fl = (v) => Math.floor(v / G)
  for (let i = 0; i < giysi.ix.length; i += 3) {
    const v = [0, 1, 2].map((s) => P.subarray(giysi.ix[i + s] * 3, giysi.ix[i + s] * 3 + 3)), lo = [0, 1, 2].map((c) => fl(Math.min(v[0][c], v[1][c], v[2][c]))), hi = [0, 1, 2].map((c) => fl(Math.max(v[0][c], v[1][c], v[2][c])))
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const a = k(x, y, z); if (!izgara.has(a)) izgara.set(a, []); izgara.get(a).push(v) }
  }
  const vurur = (o, r, [a, b, c]) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], p = [r[1] * e2[2] - r[2] * e2[1], r[2] * e2[0] - r[0] * e2[2], r[0] * e2[1] - r[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]
    if (Math.abs(det) < 1e-12) return false
    const t = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det; if (u < 0 || u > 1) return false
    const s = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (r[0] * s[0] + r[1] * s[1] + r[2] * s[2]) / det; if (v < 0 || u + v > 1) return false
    const L = (e2[0] * s[0] + e2[1] * s[1] + e2[2] * s[2]) / det; return L > -0.012 && L < d
  }
  const n = ten.POSITION.length / 3, z = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const o = ten.POSITION.subarray(i * 3, i * 3 + 3), r = ten.NORMAL.subarray(i * 3, i * 3 + 3), gor = new Set()
    for (let t = -0.012; t <= d && !z[i]; t += G * 0.6) for (const a of izgara.get(k(fl(o[0] + r[0] * t), fl(o[1] + r[1] * t), fl(o[2] + r[2] * t))) ?? []) { if (gor.has(a)) continue; gor.add(a); if (vurur(o, r, a)) { z[i] = 1; break } }
  }
  return z
}

/** Saç noktası kafatasına `pay` metreden yakınsa ya da içindeyse derinin dışına alınır; komşular yumuşakça uyar. */
function disariIt(sac, ten, pay) {
  const { hi } = kutu(ten), P = sac.POSITION, n = P.length / 3, it = new Float32Array(n * 3), bas = []
  for (let i = 0; i < ten.POSITION.length / 3; i++) if (ten.POSITION[i * 3 + 1] > hi[1] - 0.17) bas.push(i)
  for (let tur = 0; tur < 3; tur++) {
    it.fill(0)
    for (let i = 0; i < n; i++) {
      if (P[i * 3 + 1] < hi[1] - 0.15) continue
      let en = 9, e = -1; for (const b of bas) { const d = (P[i * 3] - ten.POSITION[b * 3]) ** 2 + (P[i * 3 + 1] - ten.POSITION[b * 3 + 1]) ** 2 + (P[i * 3 + 2] - ten.POSITION[b * 3 + 2]) ** 2; if (d < en) { en = d; e = b } }
      let u = 0; for (let c = 0; c < 3; c++) u += (P[i * 3 + c] - ten.POSITION[e * 3 + c]) * ten.NORMAL[e * 3 + c]
      if (u < pay && Math.sqrt(en) < 0.05) for (let c = 0; c < 3; c++) it[i * 3 + c] = ten.NORMAL[e * 3 + c] * (pay - u)
    }
    for (let i = 0; i < P.length; i++) P[i] += it[i]
  }
}

/** Saçın altında kalan kafa derisi saç rengini alır (köşe renginin kırmızı kanalı); eski saçın izi silinir. */
function sacDibi(ten, sac) {
  const G = 0.02, kut = new Map(), an = (x, y, z) => x + ',' + y + ',' + z, P = ten.POSITION, C = ten.COLOR_0
  for (let i = 0; i < sac.POSITION.length; i += 3) { const v = sac.POSITION.subarray(i, i + 3), a = an(...Array.from(v, (x) => Math.floor(x / G))); if (!kut.has(a)) kut.set(a, []); kut.get(a).push(v) }
  const tepe = kutu(ten).hi[1]
  for (let i = 0; i < P.length / 3; i++) {
    const v = P.subarray(i * 3, i * 3 + 3); C[i * 4] = 0; if (v[1] < tepe - 0.26) continue
    const [X, Y, Z] = Array.from(v, (x) => Math.floor(x / G)); let en = 9
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) for (const s of kut.get(an(X + a, Y + b, Z + c)) ?? []) en = Math.min(en, Math.hypot(s[0] - v[0], s[1] - v[1], s[2] - v[2]))
    C[i * 4] = Math.min(1, Math.max(0, 1 - (en - 0.010) / 0.012))
  }
}

/** Takımın turuncusu sahnenin ışığında kırmızıya kaçmasın: yalnız turuncu kumaş yeniden boyanır. */
async function takimDokusu() {
  const { data, info } = await sharp(path.join(EK, 'tex/ge_takim.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 4) { const [r, g, b] = data.subarray(i, i + 3); if (r > 150 && r > g * 1.7 && b < g) { data[i] = r * 0.84; data[i + 1] = g * 1.0; data[i + 2] = b * 0.56 } }
  return sharp(data, { raw: info }).png().toBuffer()
}
const TAKIM = await takimDokusu()

for (const k of GE) {
  const d = await oku(k.yuz), kok = d.getRoot(), beden = k.beden === k.yuz ? d : await oku(k.beden), A = iskelet(beden), B = iskelet(d), kb = adlar(d), human = insan(d), skin = human.getSkin(), ust = kok.listNodes().find((n) => n.listChildren().includes(human))
  const boy = (yer(B.neck_01)[1] - yer(B.foot_l)[1]) / (yer(A.neck_01)[1] - yer(A.foot_l)[1]), ayni = beden === d
  const uni = ekAl(k.ek, 'ust'), sacEk = ekAl(k.sac, 'sac'), tm = human.getMesh().listPrimitives()[0]
  let ten = al(tm)
  if (ayni) { const z = new Set(uni.gizle); ten = sec(ten, (a, b, c) => !z.has(a) && !z.has(b) && !z.has(c)) }
  // parçalar: gömlek + ceket + broş + düğmeler (ust), etek (alt); küçük süsler seyreltilir
  const P = parcalar(uni.g), etek = P.find((g) => { const { lo, hi } = kutu(g); return lo[1] < 0.6 && hi[0] - lo[0] > 0.3 }), ustler = P.filter((g) => g !== etek).map((g) => { const { lo, hi } = kutu(g); return hi[0] - lo[0] > 0.1 ? g : sade(g, g.ix.length > 9000 ? 900 : 60, 0.2) })
  let giy = ustler.reduce(birlestir), alt = etek, sac = sacEk.g
  if (ayni) { const f = (g, ka) => ({ ...g, JOINTS_0: g.JOINTS_0.map((j) => kb.indexOf(ka[j])) }); giy = f(giy, uni.kemik); alt = f(alt, uni.kemik); sac = f(sac, sacEk.kemik) }
  else {
    const T = (g, ka) => tasi(g, ka, kb, A, B, boy); giy = T(giy, uni.kemik); alt = T(alt, uni.kemik)
    // baş boyu gövdeden ayrı ölçülür: iki kafanın genişlik ve derinliği
    const kafa = (g, h) => { const s = sec(g, (a) => g.POSITION[a * 3 + 1] > h + 0.09), { lo, hi } = kutu(s); return { en: hi[0] - lo[0], boy: hi[2] - lo[2], tepe: hi[1], arka: lo[2] } }
    const bt = al(insan(beden).getMesh().listPrimitives()[0]), ka = kafa(bt, yer(A.head)[1]), kc = kafa(ten, yer(B.head)[1]), sb = Math.max(kc.en / ka.en, kc.boy / ka.boy)
    console.log(k.ad, 'gövde ölçeği', boy.toFixed(3), 'baş', sb.toFixed(3)); sac = tasi(sac, sacEk.kemik, kb, A, B, boy, sb)
    const { hi } = kutu(sac), kay = [0, kc.tepe + (kutu(sacEk.g).hi[1] - ka.tepe) * sb - hi[1], kc.arka - (kutu(sac).lo[2] - (kutu(sacEk.g).lo[2] - ka.arka) * sb)]
    for (let i = 0; i < sac.POSITION.length; i++) sac.POSITION[i] += kay[i % 3] ?? 0
    disariIt(sac, ten, 0.007)
    // bacak ve ayak: pantolonlu kişide bacak yok, üniformanın geldiği bedenden taşınır; ten rengi yüzün dokusundan
    const kalca = yer(A.thigh_l)[1] - 0.05, bacak = tasi(sec(bt, (a, b, c) => [a, b, c].every((v) => bt.POSITION[v * 3 + 1] < kalca && Math.abs(bt.POSITION[v * 3]) < 0.3 && !/hand|lowerarm|index|middle|ring|pinky|thumb/.test(adlar(beden)[bt.JOINTS_0[v * 4]]))), adlar(beden), kb, A, B, boy), sinir = yer(B.thigh_l)[1] - 0.05
    const eller = (v) => /hand|lowerarm|index|middle|ring|pinky|thumb/.test(kb[ten.JOINTS_0[v * 4]])
    ten = birlestir(sec(ten, (a, b, c) => [a, b, c].every((v) => ten.POSITION[v * 3 + 1] > sinir || eller(v))), bacak)
    const z = gizliBul(ten, birlestir(giy, alt)), boyun = yer(B.neck_01)[1] + 0.03; ten = sec(ten, (a, b, c) => ![a, b, c].every((v) => z[v] && ten.POSITION[v * 3 + 1] < boyun))
    const ay = kok.listNodes().find((n) => n.getName().startsWith('Human.') && n.getMesh()?.listPrimitives()[0].getMaterial().getName().startsWith('ayakkabi')), kaynak = beden.getRoot().listNodes().find((n) => n.getName() === 'Human.toigo_flats')
    k.ayakkabi = { g: tasi(al(kaynak.getMesh().listPrimitives()[0]), adlar(beden), kb, A, B, boy), m: ay.getMesh().listPrimitives()[0].getMaterial(), doku: kaynak.getMesh().listPrimitives()[0].getMaterial() }
  }
  // kolun içindeki ten hiç görünmez: bilekten 8 santim yukarısı atılır
  const kolIci = (v) => { const x = ten.POSITION[v * 3], y = x > 0 ? 'l' : 'r', h = yer(B['hand_' + y]), e = yer(B['lowerarm_' + y]), n = Math.hypot(...h.map((q, c) => q - e[c])); return Math.abs(x) > Math.abs(yer(B['upperarm_' + y])[0]) + 0.01 && ten.POSITION[v * 3 + 1] > h[1] && h.reduce((m, q, c) => m + (q - ten.POSITION[v * 3 + c]) * (q - e[c]) / n, 0) > 0.08 }
  ten = sec(ten, (a, b, c) => ![a, b, c].every(kolIci))
  dirsekYay(kolDuzle(giy, B), kb, B); sacDibi(ten, sac)

  const tenMal = tm.getMaterial(), buf = kok.listBuffers()[0]
  const at = (n) => { n.getMesh()?.listPrimitives().forEach((p) => p.dispose()); n.getMesh()?.dispose(); n.dispose() }
  for (const n of kok.listNodes().filter((x) => x.getMesh())) {
    const rol = n.getMesh().listPrimitives().map((p) => p.getMaterial().getName().split('.')[0]); if (n === human || /^uzak_(ten)$/.test(n.getName()) || rol.some((r) => ['ust', 'alt', 'sac'].includes(r)) || (k.ayakkabi && rol.includes('ayakkabi'))) at(n)
  }
  const doku = (ad, img) => d.createTexture(ad).setImage(img).setMimeType('image/png'), kum = doku('ge_takim', TAKIM), sacD = doku(k.ad + '_sac', fs.readFileSync(path.join(EK, 'tex', k.sacDoku)))
  const mal = (ad, t) => d.createMaterial(ad).setBaseColorTexture(t).setMetallicFactor(0).setRoughnessFactor(0.85)
  const mUst = mal('ust.ge', kum), mAlt = mal('alt.ge', kum), mSac = mal('sac.ge', sacD).setAlphaMode('MASK').setDoubleSided(true)
  const ekle = (ad, g, m, renk = true) => {
    const p = d.createPrimitive().setMaterial(m).setIndices(d.createAccessor().setType('SCALAR').setArray(g.POSITION.length / 3 > 65535 ? g.ix : Uint16Array.from(g.ix)).setBuffer(buf))
    for (const [o, w] of Object.entries(GEN)) if (o !== 'COLOR_0' || renk) p.setAttribute(o, d.createAccessor().setType(TUR[w]).setArray(o === 'JOINTS_0' ? Uint8Array.from(g[o]) : g[o]).setBuffer(buf))
    g.mor.forEach((t) => p.addTarget(d.createPrimitiveTarget().setAttribute('POSITION', d.createAccessor().setType('VEC3').setArray(t).setBuffer(buf))))
    ust.addChild(d.createNode(ad).setMesh(d.createMesh(ad).addPrimitive(p)).setSkin(skin))
  }
  ekle('Human', ten, tenMal); ekle('Human.takim', giy, mUst); ekle('Human.etek', alt, mAlt); ekle('Human.sac', sac, mSac, false)
  const morsuz = (g) => ({ ...g, mor: [] })
  ekle('uzak_ten', morsuz(sade(ten, 2600)), tenMal); ekle('uzak_ust', sade(giy, 1700), mUst); ekle('uzak_alt', sade(alt, 500), mAlt); ekle('uzak_sac', sade(sac, 2200), mSac, false)
  if (k.ayakkabi) { ekle('Human.ayakkabi', k.ayakkabi.g, k.ayakkabi.m); ekle('uzak_ayakkabi', sade(k.ayakkabi.g, 300), k.ayakkabi.m) }
  await d.transform(prune())
  for (const t of kok.listTextures()) t.setName(t.getName())
  await io.write(path.join(CIKTI, k.ad + '.glb'), d)
  console.log(k.ad, 'ten', ten.ix.length / 3, 'takım', giy.ix.length / 3, 'etek', alt.ix.length / 3, 'saç', sac.ix.length / 3, 'dokular', kok.listTextures().map((t) => t.getName()).join(' '))
}
