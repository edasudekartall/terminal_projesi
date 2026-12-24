// node --test test/hareket.test.ts   (Node 22.18+; paket gerekmez)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Govde } from '../src/sim/kisi/hareket.ts'

const DT = 1 / 60
const koltuk = { id: 'k', x: 2, z: 0, yon: Math.PI, y: 0.45, basamak: 0, onX: 2, onZ: -0.45 }

test('gerçek hızda yürüyen kişiyi geride kalmadan, aynı hızla izler', () => {
  const h = { x: 0, z: 0, yon: 0, yuruyor: true }, g = new Govde(h)
  for (let i = 0; i < 300; i++) { h.z += 1.25 * DT; g.adim(DT, 1, h, null) }
  assert.ok(Math.abs(g.hiz - 1.25) < 0.02, `hız ${g.hiz}`)
  assert.ok(h.z - g.z < 0.35, `geride ${h.z - g.z}`)
  assert.ok(Math.abs(g.yon) < 0.02)
})

test('köşede yön sıçramaz', () => {
  const h = { x: 0, z: 0, yon: 0, yuruyor: true }, g = new Govde(h)
  let once = 0, enCok = 0
  for (let i = 0; i < 400; i++) { if (i < 200) h.z += 1.25 * DT; else { h.x += 1.25 * DT; h.yon = Math.PI / 2 } g.adim(DT, 1, h, null); enCok = Math.max(enCok, Math.abs(g.yon - once)); once = g.yon }
  assert.ok(enCok < 0.09, `karede ${enCok} rad`)
  assert.ok(Math.abs(g.yon - Math.PI / 2) < 0.05)
})

test('koltuğa gider, döner, oturur; yürümesi gerekince kalkıp devam eder', () => {
  const h = { x: 0, z: -1, yon: 0, yuruyor: false }, g = new Govde(h)
  for (let i = 0; i < 480; i++) g.adim(DT, 1, h, koltuk)
  assert.equal(g.otur, 1); assert.equal(g.koltuk?.id, 'k'); assert.ok(Math.hypot(g.x - 2, g.z) < 0.01)
  let enCok = 0
  for (let i = 0; i < 600; i++) { h.x -= 1.25 * DT; g.adim(DT, 1, h, null); enCok = Math.max(enCok, g.hiz) }
  assert.equal(g.otur, 0); assert.equal(g.koltuk, null); assert.ok(Math.abs(g.x - h.x) < 0.4, `uzaklık ${g.x - h.x}`)
  assert.ok(enCok < 2.4, `hız ${enCok}`)
})

test('hızlandırılmış zamanda da yetişir, araçtan inince yerine konur', () => {
  const h = { x: 0, z: 0, yon: 0, yuruyor: true }, g = new Govde(h)
  for (let i = 0; i < 120; i++) { h.z += 1.25 * 30 * DT; g.adim(DT, 30, h, null) }
  assert.ok(h.z - g.z < 0.9, `geride ${h.z - g.z}`)
  h.x = 60; g.adim(DT, 1, h, null)
  assert.equal(g.x, 60); assert.equal(g.hiz, 0)
})
