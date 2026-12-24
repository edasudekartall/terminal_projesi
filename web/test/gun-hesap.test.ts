import assert from 'node:assert/strict'
import test from 'node:test'
import { BASLANGIC, DILIM_SAYISI, gunuKos, katla, ozetle, saat, type Kosu, type Motor } from '../src/sim/gunHesap.ts'

const KARE = { id: 'k', ad: 'Kare', polygon: [[0, 0], [10, 0], [10, 10], [0, 10]] as [number, number][] }
const ajan = (kind: number, x: number, z: number, inCar = 0) => [0, kind, 0, x, z, 0, 0, inCar, 0, 1, 0, 0, 0]
class Sahte implements Motor {
  t = 0
  set_time(t: number) { this.t = t }
  step(dt: number) { this.t += dt }
  /** 12:00–13:00 arası karede iki misafir; hep: bir personel, araçta bir misafir, bina dışında bir misafir, alan dışında bir misafir. */
  agents() {
    const ogle = this.t > 12 * 3600 && this.t <= 13 * 3600
    return [...ajan(1, 5, 5), ...ajan(0, 5, 5, 1), ...ajan(0, 500, 5), ...ajan(0, 50, 5), ...(ogle ? [...ajan(0, 2, 2), ...ajan(0, 3, 3)] : [])]
  }
}
const bina = (x: number) => x < 100

test('yalnız binadaki misafirler, doğru dilimde sayılır', () => {
  const k = gunuKos(new Sahte(), [KARE], bina), i = (12 * 3600 - BASLANGIC) / 900
  assert.equal(k[0].length, DILIM_SAYISI)
  assert.ok(Math.abs(k[0][0] - 1) < 1e-9)
  for (const d of [i, i + 3]) { assert.ok(Math.abs(k[0][d] - 3) < 1e-9); assert.ok(Math.abs(k[1][d] - 2) < 1e-9) }
  assert.equal(k[1][i - 1], 0); assert.equal(k[1][i + 4], 0)
})

test('trafik katı bağımsız günleri toplar, artan günü atar', () => {
  const g = (v: number): Kosu => [Array.from({ length: DILIM_SAYISI }, () => v)]
  const k = katla([g(1), g(2), g(3), g(4), g(9)], 2)
  assert.deepEqual(k.map((x) => x[0][0]), [3, 7])
})

test('özet: ortalama, aralık ve zirve saati', () => {
  const a = Array.from({ length: DILIM_SAYISI }, () => 1), b = Array.from({ length: DILIM_SAYISI }, () => 1)
  a[8] = 4; b[8] = 6; b[20] = 7
  const o = ozetle([[a], [b]], 0)
  assert.equal(o.zirve, 5); assert.equal(saat(o.zirveDilim), '09:00'); assert.equal(o.enCok, 7)
  assert.equal(o.az[8], 4); assert.equal(o.cok[8], 6); assert.equal(o.gun, 2)
})

test('saat yazımı', () => { assert.equal(saat(0), '07:00'); assert.equal(saat(5), '08:15') })
