import * as T from 'three'
import { random, clamp, angle, dist, point, edges, usable, phase, heightAt, mix } from './network.js'
import { cars, makeCar } from './vehicles.js'
const kinds = [0.94, 1.26, 0.71, 0.84, 1.17, 0.89]
const rnd = random(1328),
  box = new T.BoxGeometry(),
  peopleMat = new T.MeshLambertMaterial()
const shadowMat = new T.MeshBasicMaterial({
  color: 0x181c23,
  transparent: true,
  opacity: 0.56,
  depthWrite: false,
})
export function shadow(spec) {
  let m = new T.Mesh(new T.PlaneGeometry(spec.width * 1.1, spec.length * 1.03), shadowMat)
  m.rotation.x = -Math.PI / 2
  m.position.set(0.1, 0.031, 0.06)
  return m
}
function lane(e, i) {
  if (!e.r.one) return e.r.w * 0.47
  return (e.r.lanes || 1) > 1 || e.r.major ? (i % 2 === 0 ? -0.44 : 0.44) * e.r.w : 0
}
export class Traffic {
  constructor(scene, sound) {
    this.group = new T.Group()
    scene.add(this.group)
    this.all = []
    this.sound = sound
    this.active = []
    this.pool = edges.filter((e) => usable(e) && e.len > 24 && e.r.w > 2.55)
    this.clock = 0
  }
  add(i) {
    let spec = cars[[5, 1, 0, 4, 7, 9, 2, 0, 3, 5, 6, 11, 8, 12, 14, 0, 1, 15][i % 18]]
    const model = makeCar(spec, {}, true)
    model.add(shadow(spec))
    this.group.add(model)
    const car = {
      spec,
      model,
      length: spec.length,
      width: spec.width,
      i,
      kind: spec.id.includes('taxi') ? 4 : i % 6,
      x: 1e5,
      z: 1e5,
      level: 0,
    }
    this.all.push(car)
  }
  spawn(o, p) {
    for (let k = 0; k < 22; k++) {
      let e = this.local[Math.floor(rnd() * this.local.length)]
      if (!e) return
      let t = 5 + rnd() * (e.len - 12)
      if (this.clock < 1 && o.i === 0) {
        e = p.street.e
        t = p.street.t + 35
      }
      let d = lane(e, o.i),
        q = point(e, t, d)
      if (
        dist(q, p) < (this.clock > 1 ? 32 : 14) ||
        dist(q, p) > 138 ||
        this.active.some((a) => a !== o && dist(q, a) < 10)
      )
        continue
      Object.assign(o, q, {
        e,
        t,
        speed: 5 + rnd() * 3,
        yaw: e.yaw,
        offset: d,
        wait: 0,
        hold: 0,
        stop: 0,
        honked: false,
        level: e.r.deck ? heightAt(q.x) : 0,
      })
      return true
    }
    return false
  }
  tick(dt, p, time, density, wet, night) {
    this.clock += dt
    const count = [0, 9, 22, 36, 55][density] || 0
    if (this.all.length < count)
      for (let i = 0; i < Math.min(3, count - this.all.length + 1) && this.all.length < count; i++)
        this.add(this.all.length)
    this.active = this.all.slice(0, count)
    if (!this.local || this.clock > this.refresh || dist(p, this.center) > 60) {
      this.center = { x: p.x, z: p.z }
      this.local = this.pool.filter((e) => dist(p, e.a) < 170 || dist(p, e.b) < 170)
      this.refresh = this.clock + 1
    }
    for (let o of this.all) {
      if (o.i >= count) {
        o.model.visible = false
        continue
      }
      if (!o.e || o.wait > 24 || dist(p, o) > 172) {
        if (!this.spawn(o, p)) {
          o.model.visible = false
          o.x = 1e5
          o.e = null
          continue
        }
      }
      let { e, i } = o,
        rem = e.len - o.t,
        red = e.b.signal && phase(e, time) !== 2 && rem > 3,
        limit = (e.r.major ? 12.8 : 7.4) * kinds[o.kind] * (wet ? 0.76 : 1)
      let gap = red ? rem - 4 : 1e4
      if (e.b.links.size > 2 && rem < 9) limit = Math.min(limit, 6.5)
      let change = false
      for (let other of [...this.active, p]) {
        if (other === o || Math.abs(other.level - o.level) > 1.7) continue
        let dx = other.x - o.x,
          dz = other.z - o.z,
          l = dx * e.dx + dz * e.dz
        if (l < 0.22 || l > 26) continue
        let side = Math.abs(dx * e.dz - dz * e.dx)
        if (side < (o.width + other.spec.width) * 0.5 + 0.23) {
          let d = l - (o.length + other.spec.length) * 0.5 - 1.7
          gap = Math.min(d, gap)
          if (d < 9 && d > 3 && o.kind === 4) change = true
        }
      }
      if (change && e.r.one && e.r.lanes >= 2 && rem > 20 && o.t > 12 && !o.changed) {
        let q = point(e, o.t, -o.offset)
        if (dist(q, p) > 8 && !this.active.some((a) => a !== o && dist(q, a) < 7)) {
          o.alt = true
          o.changed = true
        }
      }
      if (!o.stop && o.kind === 4 && o.t > 12 && rem > 20 && rnd() < dt * 0.05) {
        o.stop = 1
        o.hold = 3.6
      }
      if (o.hold > 0) {
        limit = 0
        o.hold -= dt
      }
      limit = Math.min(limit, Math.sqrt(Math.max(0, 6 * gap)))
      if (o.speed < 0.4) o.wait += dt
      else o.wait = 0
      if (o.wait > 3 && !o.honked && !red && dist(o, p) < 28) {
        o.honked = true
        this.sound('horn', 0.12)
      }
      o.speed = Math.max(0, o.speed + clamp(limit - o.speed, -6.1 * dt, 2.5 * dt))
      o.t += o.speed * dt
      if (o.t >= o.e.len) {
        let opts = e.b.out.filter((f) => f.b.core && f.b !== e.a)
        if (!opts.length && e.rev) opts = [e.rev]
        let straight = opts.find((f) => Math.abs(angle(f.yaw - e.yaw)) < 0.5)
        let next = straight && rnd() < 0.72 ? straight : opts[Math.floor(rnd() * opts.length)]
        if (!next) {
          o.e = null
          continue
        }
        o.t -= e.len
        o.e = e = next
        o.alt = false
        o.changed = false
        o.honked = false
        o.stop = 0
      }
      o.offset = mix(o.offset, lane(e, i) * (o.alt ? -1 : 1), Math.min(1, dt * 1.3))
      let q = point(e, o.t, o.offset)
      o.x = mix(o.x, q.x, Math.min(1, dt * 10))
      o.z = mix(o.z, q.z, Math.min(1, dt * 10))
      o.yaw += angle(e.yaw - o.yaw) * Math.min(1, dt * 6)
      o.level = e.r.deck ? heightAt(o.x) : 0
      o.model.visible = true
      o.model.position.set(o.x, o.level + 0.022, o.z)
      o.model.rotation.y = o.yaw
      o.model.userData.update({
        brake: limit < o.speed || o.speed < 0.1,
        lights: night,
        right: o.hold > 0 && time % 1 < 0.5,
      })
    }
  }
}
export class Pedestrians {
  constructor(scene, walks) {
    this.walks = walks
    this.mesh = new T.InstancedMesh(box, peopleMat, 64 * 6)
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
    this.o = new T.Object3D()
    this.next = 0
  }
  tick(p, time, density, night) {
    if (!this.places || time > this.next || dist(p, this.prev) > 24) {
      this.places = this.walks.filter((o) => dist(p, o) < 95).sort((a, b) => dist(p, a) - dist(p, b))
      this.prev = { x: p.x, z: p.z }
      this.next = time + 5
    }
    let i = 0,
      obj = this.o
    for (let j = 0; j < Math.min(this.places.length * 2, Math.floor(density * (night ? 0.44 : 1))); j++) {
      let q = this.places[j % this.places.length],
        t = (j * 17.7 + (j % 5 ? time * 1.1 : 0)) % (q.len * 2),
        s = t > q.len ? -1 : 1
      t = t > q.len ? 2 * q.len - t : t
      let x = q.x + q.e.dx * t,
        z = q.z + q.e.dz * t,
        yaw = q.e.yaw + (s < 0 ? Math.PI : 0)
      if (Math.hypot(x - p.x, z - p.z) < 2.4) continue
      const part = (side, y, w, h, d, color, rot = 0) => {
        obj.position.set(x + Math.cos(yaw) * side, y, z - Math.sin(yaw) * side)
        obj.scale.set(w, h, d)
        obj.rotation.set(rot, yaw, 0, 'YXZ')
        obj.updateMatrix()
        this.mesh.setMatrixAt(i, obj.matrix)
        this.mesh.setColorAt(i++, new T.Color(color))
      }
      let swing = j % 5 ? Math.sin(time * 6 + j) * 0.4 : 0,
        c = [0x4f728f, 0x8c302d, 0x373646, 0xd3b893, 0x34464c, 0x384055][j % 6]
      part(0, 1.02, 0.4, 0.69, 0.29, c)
      part(0, 1.55, 0.257, 0.32, 0.26, 0xb78261)
      part(0, 1.7, 0.29, 0.135, 0.3, 0x26242c)
      part(0.22, 0.99, 0.16, 0.5, 0.27, j % 2 ? 0x704430 : c, -swing)
      part(-0.109, 0.37, 0.16, 0.79, 0.2, 0x2f3543, swing)
      part(0.109, 0.37, 0.16, 0.79, 0.2, 0x303948, -swing)
    }
    this.mesh.count = i
    this.mesh.instanceMatrix.needsUpdate = true
    if (i) this.mesh.instanceColor.needsUpdate = true
    this.mesh.boundingSphere = null
  }
}
