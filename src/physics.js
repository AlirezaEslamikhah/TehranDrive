import * as C from 'cannon-es'
import { clamp, angle, mix, nearest, point, spawn, bounds, heightAt, usable, dist } from './network.js'
const v = (x, y, z) => new C.Vec3(x, y, z)
export const stats = (spec, opts) => ({
  power: Math.round(spec.hp * (1 + 0.16 * +!!opts.engine + 0.26 * +!!opts.turbo)),
  grip: opts.tires ? 1.16 : 1,
  braking: opts.brakes ? 10.9 : 8.5,
  shift: opts.gearbox ? 0.13 : 0.31,
})
// Plane constrained rigid body. Lateral axle impulses are limited by available grip.
export class Driver {
  constructor(spec, opts, obstacles, onHit) {
    this.world = new C.World({ gravity: v(0, 0, 0) })
    this.world.defaultContactMaterial.restitution = 0.13
    this.world.defaultContactMaterial.friction = 0.26
    this.world.solver.iterations = 8
    this.hits = onHit
    this.obstacles = obstacles
    this.grid = new Map()
    for (let o of obstacles) {
      let r = o.length * 0.5 + 22
      for (let x = Math.floor((o.x - r) / 40); x <= Math.floor((o.x + r) / 40); x++)
        for (let z = Math.floor((o.z - r) / 40); z <= Math.floor((o.z + r) / 40); z++) {
          let id = x * 1000 + z
          if (!this.grid.has(id)) this.grid.set(id, [])
          this.grid.get(id).push(o)
        }
    }
    this.local = []
    this.near = new Map()
    this.timers = 0
    this.install(spec, opts)
    this.reset(spawn)
  }
  install(spec, opts) {
    let old = this.body
    if (old) this.world.removeBody(old)
    this.spec = spec
    this.opts = opts
    this.props = stats(spec, opts)
    this.body = new C.Body({
      mass: spec.mass,
      shape: new C.Box(v(spec.width * 0.49, 0.55, spec.length * 0.485)),
      linearFactor: v(1, 0, 1),
      angularFactor: v(0, 1, 0),
      linearDamping: 0.003,
      angularDamping: 0.14,
    })
    this.body.addEventListener('collide', (e) => {
      let force = Math.abs(e.contact.getImpactVelocityAlongNormal())
      if (force > 1.8 && this.timers <= 0) {
        this.hits(force)
        this.timers = 0.65
      }
    })
    this.world.addBody(this.body)
    if (old) this.reset()
  }
  reset(loc = null) {
    let n = nearest(this.x != null ? this : spawn, (e) => usable(e) && e.len > 10, true),
      e = n.e
    if (e.rev && Math.abs(angle(e.yaw - this.yaw)) > 1.6) e = e.rev
    const pos = loc || {
      ...point(e, clamp(e === n.e ? n.t : e.len - n.t, 4, e.len - 4), e.r.one ? 0 : e.r.w * 0.42),
      yaw: e.yaw,
      level: e.r.deck ? heightAt(n.x) : 0,
    }
    Object.assign(this, {
      x: pos.x,
      z: pos.z,
      yaw: pos.yaw,
      level: pos.level || 0,
      speed: 0,
      rpm: 850,
      steer: 0,
      roll: 0,
      pitch: 0,
      gear: 1,
      wait: 0,
      skid: 0,
      accel: 0,
      reverse: false,
      throttle: 0,
      brake: false,
    })
    let b = this.body
    b.position.set(this.x, 0, this.z)
    b.quaternion.setFromAxisAngle(v(0, 1, 0), this.yaw)
    b.velocity.setZero()
    b.angularVelocity.setZero()
    b.force.setZero()
    b.torque.setZero()
    b.aabbNeedsUpdate = true
    this.street = nearest(this, null, true)
  }
  nearby(traffic) {
    const seen = new Set()
    const put = (o, car) => {
      seen.add(o)
      let b = this.near.get(o)
      if (!b) {
        b = new C.Body({
          mass: 0,
          type: car ? C.Body.KINEMATIC : C.Body.STATIC,
          shape: new C.Box(v(o.width * 0.5, 0.6, o.length * 0.5)),
          collisionFilterGroup: 2,
          collisionFilterMask: 1,
        })
        this.near.set(o, b)
        this.world.addBody(b)
      }
      b.position.set(o.x, 0, o.z)
      b.quaternion.setFromAxisAngle(v(0, 1, 0), o.yaw)
      if (car) b.velocity.set(-Math.sin(o.yaw) * o.speed, 0, -Math.cos(o.yaw) * o.speed)
      b.aabbNeedsUpdate = true
    }
    this.local = this.grid.get(Math.floor(this.x / 40) * 1000 + Math.floor(this.z / 40)) || []
    for (let o of this.local)
      if (
        Math.abs(o.x - this.x) < 14 + o.length / 2 &&
        Math.abs(o.z - this.z) < 14 + o.length / 2 &&
        (o.bridge ? this.level > 0.3 : this.level < 1.2)
      )
        put(o, false)
    for (let o of traffic) if (dist(o, this) < 20 && Math.abs(this.level - o.level) < 1.6) put(o, true)
    for (let [o, b] of this.near)
      if (!seen.has(o)) {
        this.world.removeBody(b)
        this.near.delete(o)
      }
  }
  shift(n) {
    if (this.wait <= 0) {
      this.gear = clamp(this.gear + n, 1, 6)
      this.wait = this.props.shift
    }
  }
  step(dt, k, grip) {
    this.timers -= dt
    this.wait -= dt
    const b = this.body,
      s = this.spec,
      p = this.props,
      m = s.mass,
      h = this.yaw,
      fx = -Math.sin(h),
      fz = -Math.cos(h),
      rx = -fz,
      rz = fx
    let u = b.velocity.x * fx + b.velocity.z * fz,
      w = b.velocity.x * rx + b.velocity.z * rz,
      speed = Math.abs(u)
    let fwd = k.gas || 0,
      back = k.back || 0
    if (speed < 0.35 && fwd + back > 0) this.reverse = back > fwd
    const braking = (fwd && u < -0.35) || (back && u > 0.35) || k.hand
    this.brake = !!braking
    this.throttle = braking || k.clutch || k.empty ? 0 : this.reverse ? back : fwd
    let ratio = this.reverse ? 3.24 : [0, 3.53, 2.06, 1.38, 1.03, 0.82, 0.67][this.gear],
      final = s.body === 'bus' ? 5.5 : 4.12
    let rpm = ((speed * 9.55) / s.radius) * ratio * final
    if (!k.manual && !this.reverse) {
      if (rpm > 5520 && this.throttle) this.shift(1)
      else if (rpm < 1740 && this.gear > 1) this.shift(-1)
    }
    this.rpm = mix(
      this.rpm,
      clamp(k.clutch && fwd ? 6200 : Math.max(825 + this.throttle * 770, rpm), 810, 6700),
      1 - Math.exp(-12 * dt),
    )
    let torque = p.power * 1.46 * clamp(1 - 0.38 * ((this.rpm - 3900) / 3200) ** 2, 0.53, 1)
    let a =
      (this.reverse ? -1 : 1) *
      this.throttle *
      Math.min((s.drive === 'awd' ? 6.5 : 5.2) * grip, (torque * ratio * final * 0.87) / s.radius / m) *
      (this.wait > 0 ? 0.18 : 1) *
      (1 - (this.damage || 0) * 0.36)
    if ((this.reverse && speed > 9) || rpm > 6500) a = 0
    if (k.hand && speed < 0.25) {
      b.velocity.setZero()
      a = 0
      u = 0
      w = 0
      speed = 0
    }
    let off = this.street.d > this.street.e.r.w + 0.65
    let drag = 0.14 + (0.42 * u * u) / m + (this.throttle ? 0.0 : 0.24) + (off ? 1.8 : 0)
    a -= Math.sign(u) * Math.min(speed / dt, drag + (braking ? (k.hand ? 5.85 : p.braking) * grip : 0))
    let maxSteer = (s.body === 'hatch' ? 0.61 : 0.56) / (1 + speed ** 1.57 * 0.018)
    this.steer = mix(
      this.steer,
      maxSteer * k.turn,
      1 - Math.exp(-dt * (k.turn ? 10 : 14) * Math.sqrt(1150 / m)),
    )
    const mu = grip * p.grip * (off ? 0.71 : 1),
      latMax = 9.2 * mu
    const yawRate =
      clamp(
        (u * Math.tan(this.steer)) / s.wheelbase,
        -latMax / Math.max(2, speed),
        latMax / Math.max(2, speed),
      ) * (k.hand ? 1.56 : 1)
    b.angularVelocity.y = mix(
      b.angularVelocity.y,
      yawRate,
      1 - Math.exp(-dt * (7 + 3 * mu) * (this.opts.sport ? 1.18 : 1)),
    )
    const side = clamp(-w * (k.hand ? 1.7 : 12), -latMax, latMax)
    b.force.set((a * fx + side * rx) * m, 0, (a * fz + side * rz) * m)
    this.world.step(dt)
    this.x = b.position.x
    this.z = b.position.z
    this.yaw = 2 * Math.atan2(b.quaternion.y, b.quaternion.w)
    this.speed = u
    this.accel = a
    this.skid = Math.max(0, Math.min(1, (Math.abs(w) - 0.65) / 3), k.hand && speed > 3 ? 0.75 : 0)
    let susp = (this.opts.sport ? 0.6 : 1) * (s.body === 'suv' ? 1.35 : 1)
    this.roll = mix(this.roll, -clamp(u * b.angularVelocity.y * 0.006, -0.08, 0.08) * susp, dt * 7)
    this.pitch = mix(this.pitch, clamp(a * 0.006, -0.08, 0.05) * susp, dt * 8)
    let was = this.street.e.r.deck
    let st = nearest(this, null, true)
    if ((this.level > 1 || was) && Math.abs(this.z) < 25) {
      let q = nearest(this, (e) => e.r.deck)
      if (q.d < q.e.r.w + 0.85) st = q
    }
    this.street = st
    this.level = st.e.r.deck && st.d < st.e.r.w + 0.85 ? heightAt(this.x) : 0
    if (
      !Number.isFinite(this.x + this.z) ||
      this.x < bounds[0] ||
      this.z < bounds[1] ||
      this.x > bounds[2] ||
      this.z > bounds[3]
    )
      this.reset(spawn)
  }
}
