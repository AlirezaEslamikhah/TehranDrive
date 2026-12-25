import { cars, makeCar } from '../src/vehicles.js'
import { Box3 } from 'three'
import assert from 'node:assert/strict'
assert.equal(cars.length, 44)
assert.equal(new Set(cars.map((c) => c.id)).size, cars.length)
for (const c of cars) {
  const a = makeCar(c, { spoiler: true, plate: '8765432', rims: 1, exhaust: true })
  const b = makeCar(c, {}, true),
    d = makeCar(c, {}, true)
  assert.equal(b.children[0].children[0].geometry, d.children[0].children[0].geometry)
  for (const m of [a, b]) {
    m.userData.update({
      dt: 0.02,
      speed: 18,
      steer: 0.2,
      left: true,
      brake: true,
      lights: true,
      damage: 0.87,
      rpm: 4820,
    })
    m.userData.update({})
    let box = new Box3().setFromObject(m, true)
    assert(Number.isFinite(box.max.y))
    assert(Math.abs(box.min.y) < 0.1)
    assert(box.max.y >= c.height * 0.92)
    assert(box.max.z - box.min.z >= 0.8 * c.length)
    m.traverse((t) => {
      if (t.geometry) {
        let { position, normal, color } = t.geometry.attributes
        assert.equal(position.count, normal.count)
        assert.equal(position.count, color.count)
        for (let arr of [position, normal, color]) assert(arr.array.every(Number.isFinite))
      }
    })
  }
  assert.notEqual(b.children[0].children[0].geometry, d.children[0].children[0].geometry)
}
console.log('44/44 unique vehicles passed, 44/44 lite variants tested including shared mesh isolation.')
