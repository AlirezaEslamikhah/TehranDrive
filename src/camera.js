import * as T from 'three'
import { angle, mix, clamp, dist } from './network.js'
export const views = ['تعقیب', 'نزدیک', 'دور', 'داخل کابین', 'کاپوت', 'سپر', 'سینمایی', 'مدار آزاد']
export const viewsEn = ['Chase', 'Close', 'Far', 'Cockpit', 'Hood', 'Bumper', 'Cinema', 'Orbit']
export class Rig {
  constructor(camera) {
    this.cam = camera
    this.mode = 0
    this.zoom = 1
    this.spin = 0
    this.pitch = 0
    this.reset = true
  }
  set(i) {
    this.mode = i
    this.zoom = 1
    this.spin = 0
    this.pitch = 0
    this.fx = 0
    this.fz = 0
    this.fy = 0
    this.reset = true
  }
  move(x, y) {
    this.spin -= x * 0.006
    this.pitch = clamp(this.pitch + y * 0.005, -0.33, 1.18)
  }
  follow(d, model, dt, t, held, photo, obs) {
    const c = this.cam,
      mode = this.mode,
      s = d.spec,
      v = Math.abs(d.speed),
      eye = model.userData.seat
    let cockpit = mode === 3 || mode === 4 || mode === 5
    model.userData.cockpit?.(mode === 3)
    model.visible = mode !== 5
    if (!held && mode !== 7) ((this.spin *= Math.exp(-dt * 4)), (this.pitch *= Math.exp(-dt * 4)))
    if (mode === 6) this.spin = t * 0.37
    if (this.reset || cockpit) this.yaw = d.yaw
    this.yaw += angle(d.yaw - this.yaw) * (1 - Math.exp(-dt * 8))
    let a = this.yaw + this.spin
    let target = new T.Vector3(
      d.x + (this.fx || 0),
      d.level + 0.46 * s.height + (this.fy || 0),
      d.z + (this.fz || 0),
    )
    let pos
    if (cockpit) {
      let local =
        mode === 3 && eye
          ? eye.clone()
          : new T.Vector3(
              0,
              mode === 5 ? 0.52 : s.height * 0.81,
              mode === 5 ? -s.length / 2 - 0.1 : -s.length * 0.27,
            )
      pos = local.applyQuaternion(model.quaternion).add(model.position)
      target.copy(pos).add(new T.Vector3(-Math.sin(a), -(mode === 3 ? 0.14 : 0.06) - this.pitch, -Math.cos(a)))
    } else {
      const length = Math.max(3.85, s.length)
      let gap = ([6.95, 5.05, 10.4, 0, 0, 0, 7, 7][mode] + (length - 4) * 0.74) * this.zoom
      let pitch = clamp([0.372, 0.29, 0.422, 0, 0, 0, 0.145, 0.23][mode] + this.pitch, 0.03, 1.5)
      let x = Math.sin(a) * Math.cos(pitch),
        z = Math.cos(a) * Math.cos(pitch)
      if (!photo && d.level < 1.2)
        for (let o of obs) {
          let dx = o.x - target.x,
            dz = o.z - target.z
          if (Math.abs(dx) > gap + o.length || Math.abs(dz) > gap + o.length || o.bridge) continue
          let nx = Math.cos(o.yaw),
            nz = -Math.sin(o.yaw),
            f = x * nx + z * nz
          if (Math.abs(f) < 1e-5) continue
          let u = (dx * nx + dz * nz) / f
          if (u > 1 && u < gap && Math.abs((x * u - dx) * nz - (z * u - dz) * nx) < o.length / 2 + 0.22)
            gap = Math.max(1, u - 0.32)
        }
      pos = target.clone().add(new T.Vector3(x * gap, Math.sin(pitch) * gap + d.accel * 0.013, z * gap))
      if (mode < 3) target.add(new T.Vector3(-Math.sin(a) * 2.6, 0.34, -Math.cos(a) * 2.6))
    }
    const fov = (cockpit ? 68 : 59) + (photo ? 0 : Math.min(11, v * 0.35))
    c.fov = mix(c.fov, fov, 1 - Math.exp(-dt * 4))
    c.updateProjectionMatrix()
    c.position.copy(pos)
    c.lookAt(target)
    this.reset = false
  }
}
