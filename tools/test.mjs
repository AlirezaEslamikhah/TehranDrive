import assert from 'node:assert/strict'
import * as T from 'three'
import { Driver } from '../src/physics.js'
import { Traffic } from '../src/traffic.js'
import { cars } from '../src/catalog.js'
import { Jobs } from '../src/missions.js'
import { Garage, offer } from '../src/garage.js'
import { fresh } from '../src/save.js'
import {
  heightAt,
  origin,
  spawn,
  dist,
  nearest,
  dest,
  usable,
  point,
  route,
  roads,
  nodes,
  edges,
  signals,
  angle,
} from '../src/network.js'
import './models.mjs'
const secs = (d, t, k, grip = 1) => {
  for (let i = 0; i < Math.round(t * 90); i++) d.step(1 / 90, { turn: 0, ...k }, grip)
}
let drivers = cars.slice(0, 5).map((c) => new Driver(c, {}, [], () => {}))
for (let d of drivers) {
  secs(d, 5, { gas: 1 })
  assert(d.z > 50 && d.speed > 10 && d.gear >= 2)
  console.log(d.spec.name, 'after 5s', Math.round(d.speed * 3.6), 'km/h', d.gear)
}
assert(drivers[3].speed > drivers[0].speed)
let d = drivers[0]
secs(d, 4, { hand: true })
assert(Math.abs(d.speed) < 0.1)
secs(d, 2, { back: 1 })
assert(d.reverse && d.speed < -4)
d.reset()
secs(d, 2, { gas: 1, turn: 1 })
assert(Math.abs(angle(d.yaw - origin.yaw)) > 0.4)
let stops = [1, 0.68].map((grip) => {
  d.reset(spawn)
  secs(d, 4, { gas: 1 })
  let z = d.z
  secs(d, 4, { hand: true }, grip)
  return d.z - z
})
assert(stops[1] > stops[0])
console.log('stopping distances', stops)
let impacts = 0,
  obstacle = { x: 2, z: 39, yaw: Math.PI / 2, width: 0.35, length: 11 }
d = new Driver(cars[0], {}, [obstacle], () => impacts++)
for (let i = 0; i < 400; i++) {
  d.nearby([])
  secs(d, 1 / 90, { gas: 1 })
}
assert(d.z < 38 && impacts > 0)
console.log('contact', impacts, d.z)
d.reset()
assert(Math.abs(d.speed) < 0.01 && d.street.d < 3)
for (let name of ['کریم خان', 'نجات', 'ایرانشهر', 'سنایی', 'مطهری', 'طالقانی']) {
  let e = edges.find((e) => usable(e) && e.r.name.includes(name) && e.len > 14)
  assert(e)
  for (let [a, b] of [
    [spawn, point(e, 10)],
    [point(e, 10), spawn],
  ]) {
    const path = route(a, dest(b.x, b.z))
    assert(path.length >= 2)
    for (let i = 1; i < path.length - 2; i++) assert(path[i].out.some((e) => e.b === path[i + 1]))
    assert(dist(path.at(-1), b) < 2)
  }
}
assert(roads.length > 700 && nodes.size > 2000 && signals.length > 20)
let wrong = route(point(origin, 54), dest(...Object.values(point(origin, 14))))
assert(wrong.length > 3)
console.log('one way detour', wrong.length)
let sample = 0
for (let i = 0; i < edges.length; i += 61) {
  if (!usable(edges[i])) continue
  let b = point(edges[i], edges[i].len * 0.42)
  let path = route(spawn, dest(b.x, b.z))
  assert(path.every((p) => Number.isFinite(p.x + p.z)))
  for (let z = 1; z < path.length - 2; z++) assert(path[z].out.some((e) => e.b === path[z + 1]))
  sample++
}
console.log('checked directed paths', sample)
const scene = new T.Scene(),
  traf = new Traffic(scene, () => {})
d.reset(spawn)
let moving = 0,
  total = 0
for (let i = 0; i < 1500; i++) {
  traf.tick(0.06, d, i * 0.06, 3, false, false)
  if (i > 50)
    for (let o of traf.active) {
      assert(Number.isFinite(o.x + o.z + o.speed))
      if (o.e) {
        assert(o.e.a.out.includes(o.e))
        moving += +(o.speed > 1)
        total++
      }
    }
}
console.log('moving fraction', moving / total)
assert(moving / total > 0.28)
const save = fresh(),
  nav = {
    go(p, q) {
      this.goal = q
    },
    clear() {
      this.goal = null
    },
  }
const jobs = new Jobs(
  save,
  nav,
  (fa, en) => en,
  () => {},
  (n) => n,
)
jobs.attach(scene)
for (let id of ['bread', 'parcel', 'taxi', 'tour', 'park', 'school', 'trial']) {
  d.reset(spawn)
  let m = save.money
  jobs.begin(id, d)
  let steps = 0
  while (jobs.active && steps++ < 6) {
    let q = nav.goal
    assert(q && Number.isFinite(q.x))
    jobs.tick({ ...d, speed: 5 }, 0.1, 1)
    jobs.tick(
      { ...q, level: q.e.r.deck ? heightAt(q.x) : 0, yaw: q.e.yaw, reverse: true, speed: 0, accel: 0, skid: 0 },
      0.1,
      2,
    )
  }
  assert(!jobs.active && save.money > m, id)
}
assert(save.trips === 7)
console.log('7 mission state machines passed')
let g = new Garage(
  {},
  save,
  (a, b) => b,
  String,
  () => {},
)
save.mode = 'career'
g.pick(1)
let funds = save.money
g.transaction('used')
assert(save.own.includes(cars[1].id))
assert.equal(save.money, funds - offer(cars[1]).price)
g.o.engine = true
assert(g.commit())
assert(save.parts.peugeot206.engine)
g.transaction('sell')
assert.equal(save.car, 'pride')
assert.equal(save.own.length, 1)
console.log('purchase, upgrade and resale passed')
import { home } from '../src/menu.js'
import { marks } from '../src/navigation.js'
globalThis.document = { fullscreenElement: null }
assert(home(fresh(), (a) => a).includes('شروع بازی'))
assert(home(fresh(), (a, b) => b).includes('Play'))
delete globalThis.document
for (let q of marks.slice(0, 4)) console.log('Destination', q.fa, dest(q.x, q.z).e.r.name)
const deck = dest(-171, 0.5)
assert(deck.e.r.deck)
d = new Driver(cars[0], {}, [], () => {})
d.reset({ ...deck, yaw: deck.e.yaw, level: 5.4 })
secs(d, 12, { gas: 1 })
assert(d.x > 21 && d.level > 5)
console.log('Bridge drive passed')
for (let chapter = 0; chapter < 4; chapter++) {
  d.reset(spawn)
  jobs.begin('story', d)
  let steps = 0
  while (jobs.active && steps++ < 6) {
    let q = nav.goal
    jobs.tick(
      { ...q, level: q.e.r.deck ? heightAt(q.x) : 0, yaw: q.e.yaw, reverse: true, speed: 0, accel: 0, skid: 0 },
      0.1,
      2,
    )
  }
  assert.equal(save.chapter, chapter + 1)
}
console.log('All story chapters passed')
