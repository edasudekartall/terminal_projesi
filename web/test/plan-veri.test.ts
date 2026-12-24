import assert from 'node:assert/strict'
import test from 'node:test'
import type { AgentView } from '../src/sim/simStore'
import { katOf, line, miniDonusum, noktalar, path } from '../src/ui/planVeri.ts'

const kisi = (o: Partial<AgentView>): AgentView => ({ id: 1, kind: 0, template: 0, x: 0, z: 0, heading: 0, moving: false, inCar: false, carrying: false, journey: 1, step: 0, party: o.id ?? 1, ...o })
/** SVG `rotate(a) translate(tx tz)` dönüşümünü bir noktaya uygular. */
function uygula(d: string, x: number, z: number) {
  const [a, tx, tz] = d.match(/-?\d+(\.\d+)?/g)!.map(Number), r = (a * Math.PI) / 180, px = x + tx, pz = z + tz
  return [px * Math.cos(r) - pz * Math.sin(r), px * Math.sin(r) + pz * Math.cos(r)]
}

test('mini haritada kişi ortada, baktığı yön yukarıda', () => {
  for (const yaw of [0, 0.7, Math.PI / 2, Math.PI, -2.1]) {
    const d = miniDonusum(12, -5, yaw)
    const [ox, oz] = uygula(d, 12, -5)
    assert.ok(Math.hypot(ox, oz) < 0.01)
    // yürüyüşteki ileri yönü: (-sin yaw, -cos yaw)
    const [x, z] = uygula(d, 12 - Math.sin(yaw) * 10, -5 - Math.cos(yaw) * 10)
    assert.ok(Math.abs(x) < 0.02 && Math.abs(z + 10) < 0.02, `yaw ${yaw}: ${x}, ${z}`)
  }
})

test('kişi türleri ayrılır, araçtaki parti tek nokta olur', () => {
  const n = noktalar([
    kisi({ id: 1 }), kisi({ id: 2, kind: 1 }), kisi({ id: 3, kind: 2 }), kisi({ id: 4, kind: 3 }),
    kisi({ id: 5, inCar: true }), kisi({ id: 6, inCar: true, party: 5 }),
  ], 'giris')
  assert.deepEqual(n.map((p) => [p.id, p.tur]), [[1, 'misafir'], [2, 'personel'], [3, 'personel'], [4, 'arac'], [5, 'arac']])
})

test('kişi yalnız bulunduğu katın planında görünür', () => {
  assert.deepEqual(noktalar([kisi({ id: 7, y: 5.5 })], 'asma').map((p) => p.id), [7]); assert.deepEqual(noktalar([kisi({ y: 5.5 })], 'giris'), [])
  assert.deepEqual(noktalar([kisi({})], 'asma'), [])
  assert.equal(katOf(0), 'giris'); assert.equal(katOf(3.5), 'asma'); assert.equal(katOf(5.5), 'asma')
})

test('yol çizgisi', () => { assert.equal(line([[0, 0], [1, 2]]), 'M0.00,0.00L1.00,2.00'); assert.equal(path([[0, 0], [1, 2]]), 'M0.00,0.00L1.00,2.00Z') })
