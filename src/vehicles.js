// Original parametric model kit. Local axes x right, y up, z toward boot.
import * as T from 'three'
export { cars } from './catalog.js'
const rubber = '#1d2026',
  black = '#10141a',
  trim = '#2a3039',
  metal = '#b7c1ce',
  rim = '#dde7ed',
  steel = '#70787f',
  red = '#c51120',
  amber = '#e7851b'
const prism = new T.BoxGeometry(1, 1, 1),
  colors = new Map(),
  tau = Math.PI * 2
function rgb(c) {
  if (!colors.has(c)) colors.set(c, new T.Color(c).toArray())
  return colors.get(c)
}
// Batch all rigid details by material, including lamps (vertex colours with HDR when lit)
class Batch {
  constructor() {
    this.p = []
    this.c = []
    this.n = []
    this.groups = {}
  }
  mark(k, start) {
    ;(this.groups[k] ??= []).push([start, this.c.length])
  }
  quad(c, a, b, d, e, dir) {
    let x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      u = d[0] - a[0],
      v = d[1] - a[1],
      w = d[2] - a[2]
    const normal = new T.Vector3(y * w - z * v, z * u - x * w, x * v - y * u).normalize()
    const rev = dir && normal.x * dir[0] + normal.y * dir[1] + normal.z * dir[2] < 0
    if (rev) normal.negate()
    const order = rev ? [a, d, b, a, e, d] : [a, b, d, a, d, e],
      col = rgb(c)
    for (let j = 0; j < (e ? 6 : 3); j++) {
      this.p.push(...order[j])
      this.c.push(...col)
      this.n.push(normal.x, normal.y, normal.z)
    }
  }
  add(g, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      v = new T.Vector3()
    let { position, normal } = g.attributes,
      col = rgb(c)
    for (let i = 0; i < (g.index?.count ?? position.count); i++) {
      const k = g.index ? g.index.getX(i) : i
      v.fromBufferAttribute(position, k)
      v.set(v.x * sx, v.y * sy, v.z * sz).applyQuaternion(q)
      this.p.push(v.x + x, v.y + y, v.z + z)
      v.fromBufferAttribute(normal, k).applyQuaternion(q)
      this.n.push(v.x, v.y, v.z)
      this.c.push(...col)
    }
  }
  box(c, ...args) {
    this.add(prism, c, ...args)
  }
  tube(c, a, b, r, sides = 8) {
    const e = new T.Vector3(...b).sub(new T.Vector3(...a)),
      l = e.length()
    const rot = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), e.normalize()),
    )
    this.add(
      new T.CylinderGeometry(r, r, l, sides, 1, true),
      c,
      ...a.map((x, i) => (x + b[i]) * 0.5),
      1,
      1,
      1,
      rot.x,
      rot.y,
      rot.z,
    )
  }
  mesh(parent, material) {
    if (!this.p.length) return
    let geo = new T.BufferGeometry()
    for (let [k, v] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(v, 3))
    let m = new T.Mesh(
      geo,
      material ?? new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x272727 }),
    )
    parent.add(m)
    m.castShadow = m.receiveShadow = true
    return m
  }
}
function texturePanel(parent, mode, text, y, z, w, h, x = 0, rotation = 0, taxi = false) {
  if (typeof document === 'undefined') return
  const c = document.createElement('canvas'),
    g = c.getContext('2d')
  c.width = 512
  c.height = Math.round((512 * h) / w)
  g.fillStyle = mode === 'plate' ? (taxi ? '#ffbe25' : '#f9f9f2') : mode === 'label' ? 'transparent' : '#10141a'
  g.fillRect(0, 0, c.width, c.height)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#111'
  if (mode === 'plate') {
    g.fillStyle = '#124195'
    g.fillRect(0, 0, 53, c.height)
    for (let [i, color] of ['#048e51', '#fff', '#da3533'].entries()) {
      g.fillStyle = color
      g.fillRect(7, 12 + i * 7, 39, 7)
    }
    g.fillStyle = '#fff'
    g.font = 'bold 14px Arial'
    g.fillText('I.R.', 26, 66)
    g.fillText('IRAN', 26, 83)
    g.fillStyle = '#19191c'
    g.fillRect(396, 0, 4, c.height)
    g.lineWidth = 6
    g.strokeRect(0, 0, c.width, c.height)
    let n = ('' + text)
      .replace(/[^0-9۰-۹]/g, '')
      .padEnd(7, '1')
      .replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])
    for (let [txt, x, y, size] of [
      [n.slice(0, 2), 110, 54, 82],
      [taxi ? 'ت' : 'ب', 198, 54, 65],
      [n.slice(2, 5), 311, 54, 81],
      ['ایران', 453, 19, 26],
      [n.slice(5, 7), 454, 64, 66],
    ]) {
      g.font = 'bold ' + size + 'px Tahoma, Arial'
      g.fillText(txt, x, y)
    }
  } else {
    g.fillStyle = mode === 'label' ? '#f3f7f9' : '#ffb22f'
    g.shadowBlur = 5
    g.shadowColor = '#000'
    g.shadowOffsetY = 4
    g.font = 'bold ' + Math.floor(c.height * 0.78) + 'px Arial'
    g.fillText(text, 256, c.height * 0.5, 490)
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  const p = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: t, transparent: mode === 'label', toneMapped: false }),
  )
  p.position.set(x, y, z)
  p.rotation.y = rotation
  parent.add(p)
  return p
}
function wheel(radius, width, design, s, moto) {
  let b = new Batch(),
    r = radius,
    w = width,
    inner = r * (design === 2 ? 0.782 : 0.71)
  function disk(c, diameter, depth, off = 0) {
    b.add(new T.CylinderGeometry(diameter, diameter, depth, 20), c, off * s, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2)
  }
  disk(rubber, r, w * 0.8)
  for (let side of [-1, 1])
    b.add(
      new T.TorusGeometry(r * 0.885, r * 0.115, 6, 20),
      rubber,
      w * 0.37 * side,
      0,
      0,
      1,
      1,
      1,
      0,
      Math.PI / 2,
    )
  disk('#101217', inner, w * 1.08)
  disk(steel, inner * 0.78, w * 1.1)
  b.add(new T.TorusGeometry(inner * 0.97, 0.013, 5, 20), rim, s * w * 0.556, 0, 0, 1, 1, 1, 0, Math.PI / 2)
  let count = moto ? 12 : design === 0 ? 8 : design === 1 ? 5 : 10
  for (let i = 0; i < count; i++) {
    let a = (tau * i) / count
    b.box(
      design === 2 ? '#8896a6' : metal,
      s * w * 0.573,
      inner * 0.55 * Math.cos(a),
      inner * 0.55 * Math.sin(a),
      0.018,
      inner * 0.87,
      moto ? 0.013 : inner * (design === 0 ? 0.29 : design === 1 ? 0.36 : 0.135),
      a,
    )
  }
  disk(metal, 0.38 * inner, 0.028, 0.6 * w)
  disk(trim, 0.188 * inner, 0.032, 0.61 * w)
  for (let i = 0; i < 4; i++)
    b.box(
      steel,
      s * (w * 0.6 + 0.017),
      inner * 0.287 * Math.cos((i * Math.PI) / 2),
      inner * 0.287 * Math.sin((i * Math.PI) / 2),
      0.01,
      0.014,
      0.014,
    )
  return b
}
// Subdivide long glass and roof spans before shaping the crown and windscreen.
// Shared edges split at identical positions, so window seals stay aligned.
function camber(batch, front, back, az, bz, height, amount) {
  const { p, n, c } = batch,
    lo = height * 0.622,
    span = bz - az,
    mid = (az + bz) * 0.5
  batch.p = []
  batch.n = []
  batch.c = []
  function slope(z) {
    if (z < az) return -0.061 + 0.114 * Math.min(1, (az - z) / (az - front))
    if (z > bz) return -0.061 + 0.114 * Math.min(1, (z - bz) / (back - bz))
    return 0.013 - 0.074 * Math.pow(((z - mid) * 2) / span, 2)
  }
  function bend(v) {
    const [x, y, z, a, b, d] = v
    const factor = Math.max(0, Math.min(1, (y - lo) / (height - lo)))
    const q = amount * factor
    if (q === 0) return v
    let f = slope(z),
      dz = (slope(z + 0.001) - slope(z - 0.001)) * 500
    const ny = b / (1 + (amount * f) / (height - lo)),
      nz = d - ny * q * dz,
      l = Math.hypot(a, ny, nz) || 1
    return [x, y + q * f, z, a / l, ny / l, nz / l]
  }
  function tri(a, b, d, depth = 0) {
    let x = Math.abs(a[2] - b[2]),
      y = Math.abs(b[2] - d[2]),
      z = Math.abs(d[2] - a[2])
    if (depth < 9 && Math.max(x, y, z) > 0.31) {
      if (y > x && y >= z) [a, b, d] = [b, d, a]
      else if (z > x && z > y) [a, b, d] = [d, a, b]
      const m = a.map((n, i) => (n + b[i]) * 0.5)
      tri(a, m, d, depth + 1)
      tri(m, b, d, depth + 1)
    } else
      for (let v of [a, b, d]) {
        let [x, y, z, nx, ny, nz] = bend(v)
        batch.p.push(x, y, z)
        batch.n.push(nx, ny, nz)
        batch.c.push(v[6], v[7], v[8])
      }
  }
  const vertex = (i) => [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2], c[i], c[i + 1], c[i + 2]]
  for (let i = 0; i < p.length; i += 9) {
    if (
      Math.max(p[i + 1], p[i + 4], p[i + 7]) > lo &&
      Math.max(p[i + 2], p[i + 5], p[i + 8]) >= front &&
      Math.min(p[i + 2], p[i + 5], p[i + 8]) <= back
    )
      tri(vertex(i), vertex(i + 3), vertex(i + 6))
    else
      for (let j = i; j < i + 9; j++) {
        batch.p.push(p[j])
        batch.n.push(n[j])
        batch.c.push(c[j])
      }
  }
}

// Traffic shares immutable geometry until its lamps change state. Only the colour
// attribute needs a separate array and each car remains a single draw call.
function trafficCar(template, groups) {
  const clone = template.clone(),
    mesh = clone.children[0].children[0]
  let original = mesh.geometry.attributes.color,
    colors = null,
    prev = 0
  clone.userData.update = ({ lights, brake, left, right, reverse } = {}) => {
    let state = (lights ? 1 : 0) | (brake ? 2 : 0) | (left ? 4 : 0) | (right ? 8 : 0) | (reverse ? 16 : 0)
    if (state === prev) return
    prev = state
    if (!colors) {
      let geo = new T.BufferGeometry()
      colors = original.clone()
      for (let [k, attr] of Object.entries(mesh.geometry.attributes))
        geo.setAttribute(k, k === 'color' ? colors : attr)
      mesh.geometry = geo
    }
    for (let [kind, spans] of Object.entries(groups)) {
      const level =
        kind === 'brake'
          ? brake
            ? 8
            : lights
              ? 2.05
              : 0
          : kind === 'left'
            ? left
              ? 6
              : 0
            : kind === 'right'
              ? right
                ? 6
                : 0
              : kind === 'reverse'
                ? reverse
                  ? 4
                  : 0
                : lights
                  ? 5
                  : 0
      for (let [a, b] of spans)
        for (let j = a; j < b; j++) {
          let c = original.array[j]
          if (kind === 'left' || kind === 'right') colors.array[j] = level ? level * [1, 0.35, 0.002][j % 3] : c
          else colors.array[j] = level ? level * c : c
        }
    }
    colors.needsUpdate = true
  }
  return clone
}
const cache = new Map()
export function makeCar(spec, options = {}, lite = false) {
  const o = options,
    { id, body, face, wheelbase: wb, radius: r } = spec
  const taxi = id.includes('taxi'),
    bus = body === 'bus',
    moto = body === 'moto',
    truck = body === 'truck',
    suv = body === 'suv',
    hatch = ['wagon', 'hatch', 'suv'].includes(body),
    classic = face === 10,
    old = classic || face === 0 || face === 6 || truck
  const X = spec.width / 2,
    Z = spec.length / 2,
    H = spec.height
  const [start, A, B, end, front, rear] = spec.profile
  const sx = start * Z,
    az = A * Z,
    bz = B * Z,
    ex = end * Z,
    F = H * front,
    R = H * rear
  const col = o.color || spec.color
  const key = id + '_' + col
  if (lite && cache.has(key)) {
    return trafficCar(...cache.get(key))
  }
  const car = new T.Group(),
    chassis = new T.Group()
  car.add(chassis)
  chassis.position.y = Number(o.suspension) || 0
  let paint = new Batch(),
    detail = lite ? paint : new Batch(),
    glass = lite ? paint : new Batch(),
    lights = lite ? paint : new Batch(),
    wear = new Batch(),
    wheels = [],
    steerWheel,
    bumperMesh,
    needle
  const G = lite ? '#33424c' : '#394d61',
    base = bus ? 0.34 : truck ? 0.32 : suv ? 0.273 : 0.18
  const hood = face === 1 ? 0.799 : classic ? 0.923 : bus ? 0.96 : face === 0 ? 0.9 : 0.871
  const top = (z) =>
    z < sx
      ? F * (hood + ((1 - hood) * (z + Z)) / (sx + Z))
      : z > ex
        ? R * (1 - ((z - ex) / (Z - ex)) * (old ? 0.048 : 0.083))
        : F + ((R - F) * (z - sx)) / (ex - sx)
  const belt = (z) => F + ((R - F) * (z - sx)) / (ex - sx)
  const frontAxle = -wb / 2 + (hatch && !suv ? -0.062 : truck ? -0.224 : 0.015)
  const rearAxle = frontAxle + wb,
    tire = moto ? 0.1 : bus ? 0.307 : truck ? 0.206 : suv ? 0.235 : old ? 0.161 : 0.202
  function lamp(k, c, fn) {
    let i = lights.c.length
    fn(c)
    lights.mark(k, i)
  }
  function block(k, c, ...args) {
    lamp(k, c, (v) => lights.box(v, ...args))
  }
  for (let z of [frontAxle, rearAxle])
    for (let s of moto ? [1] : [-1, 1]) {
      const x = moto ? 0 : s * (X - tire * 0.51 - 0.016)
      if (lite) {
        paint.add(new T.CylinderGeometry(r, r, tire, 12), rubber, x, r, z, 1, 1, 1, 0, 0, Math.PI / 2)
        paint.add(
          new T.CylinderGeometry(r * 0.65, r * 0.65, tire + 0.012, 10),
          steel,
          x,
          r,
          z,
          1,
          1,
          1,
          0,
          0,
          Math.PI / 2,
        )
      } else {
        let pivot = new T.Group()
        car.add(pivot)
        pivot.position.set(x, r, z)
        let mesh = wheel(r, tire, o.rims == null ? (old ? 0 : (face % 2) + 1) : +o.rims, s, moto).mesh(pivot)
        mesh.scale.set(1, Number(o.wheelSize) || 1, Number(o.wheelSize) || 1)
        wheels.push({ pivot, mesh, front: z === frontAxle })
      }
    }
  let eye = new T.Vector3(-X * 0.46, H * 0.812, az + (bz - az) * 0.29)
  if (!moto) {
    // Wheel openings are cut from each side panel. The undertray is inset behind the wheels.
    let cuts = [-Z, -Z + 0.092, sx, ex, Z - 0.092, Z]
    const wheelY = r * 1.09,
      arcR = r * 1.135
    for (let axle of [frontAxle, rearAxle])
      for (let i = 0; i <= (lite ? 6 : 14); i++)
        cuts.push(axle - arcR * Math.cos((i * Math.PI) / (lite ? 6 : 14)))
    cuts = [...new Set(cuts)].sort((a, b) => a - b)
    const width = (z) => X - Math.max(0, Math.abs(z) - Z + 0.092) * (old ? 0.43 : 0.72)
    const arc = (z) => {
      const dz = Math.min(Math.abs(z - frontAxle), Math.abs(z - rearAxle))
      return dz <= arcR + 1e-6 ? wheelY + Math.sqrt(Math.max(0, arcR * arcR - dz * dz)) : base
    }
    const crease = (z) => Math.max(arc(z) + 0.022, top(z) - 0.083)
    for (let i = 1; i < cuts.length; i++) {
      let z = cuts[i - 1],
        q = cuts[i]
      if (q - z < 1e-4) continue
      const floor = (p) => (arc((z + q) / 2) === base ? base : arc(p))
      for (let s of [-1, 1]) {
        const a = (p) => [width(p) * s, floor(p), p],
          d = (p) => [(width(p) + 0.004) * s, crease(p), p],
          u = (p) => [(width(p) - 0.044) * s, top(p), p]
        paint.quad(col, a(z), a(q), d(q), d(z), [s, 0, 0])
        paint.quad(col, d(z), d(q), u(q), u(z), [s, 0.6, 0])
        if (!lite && floor(z) > base) {
          detail.quad(
            black,
            a(z),
            a(q),
            [s * (X - tire - 0.068), floor(q), q],
            [s * (X - tire - 0.068), floor(z), z],
            [0, -1, 0],
          )
          detail.quad(
            suv || truck ? trim : col,
            a(z),
            a(q),
            [(X + 0.007) * s, floor(q) + 0.027, q],
            [(X + 0.007) * s, floor(z) + 0.027, z],
            [s, 0, 0],
          )
        }
      }
      if ((q <= sx + 0.001 || z >= ex - 0.001) && !(truck && z >= ex - 0.001))
        paint.quad(
          col,
          [-width(z) + 0.044, top(z), z],
          [width(z) - 0.044, top(z), z],
          [width(q) - 0.044, top(q), q],
          [-width(q) + 0.044, top(q), q],
          [0, 1, 0],
        )
    }
    detail.box(black, 0, base + 0.036, 0, 2 * (X - tire - 0.04), 0.105, 2 * Z - 0.12)
    for (let z of [frontAxle, rearAxle])
      for (let s of [-1, 1]) {
        // Close wheel wells even with suspension travel.
        detail.box(black, s * (X - tire - 0.049), base * 0.5 + r * 1.108, z, 0.024, 2.23 * r - base, 2.303 * r)
      }
    for (let z of [-Z, Z])
      paint.box(col, 0, (base + top(z)) * 0.5, z - Math.sign(z) * 0.028, 2 * width(z), top(z) - base, 0.059)
    if (truck) {
      paint.box(col, 0, base + 0.23, (Z + ex) / 2, X * 1.53, 0.15, Z - ex)
      for (let s of [-1, 1]) paint.box(col, s * (X - 0.04), R - 0.105, (Z + ex) / 2, 0.081, 0.21, Z - ex)
      detail.box(trim, 0, R - 0.168, (Z + ex) / 2, X * 1.84, 0.024, Z - ex - 0.086)
      for (let s of [-1, 1])
        for (let j = 1; j < 6; j++)
          paint.box(col, s * X, R - 0.104, ex + ((Z - ex) * j) / 6, 0.044, 0.189, 0.064)
      for (let i = -3; i <= 3; i++)
        detail.box(steel, 0.224 * i, R - 0.151, (Z + ex) * 0.5, 0.025, 0.027, Z - ex - 0.142)
    }
    // Compound glasshouse with separate front, rear and side pillars
    const foot = X - 0.044,
      roof = X * (bus ? 0.975 : truck ? 0.888 : classic ? 0.861 : old ? 0.823 : suv ? 0.803 : 0.786)
    const row = (z, t, s = 1) => [s * (foot + (roof - foot) * t), belt(z) * (1 - t) + (H - 0.035) * t, z]
    paint.box(col, 0, H - 0.038, (az + bz) * 0.5, roof * 2, 0.059, bz - az)
    if (!lite) paint.box(col, 0, H - 0.011, (az + bz) * 0.5, roof * 1.84, 0.022, bz - az - 0.083)
    for (let s of [-1, 1]) {
      const bot = s < 0 ? sx : ex,
        up = s < 0 ? az : bz
      const p = (x, t) => [
        x * (foot + (roof - foot) * t),
        belt(bot) + (H - 0.035 - belt(bot)) * t,
        bot + (up - bot) * t,
      ]
      const panel = (b, c, x0, x1, t, u) => b.quad(c, p(x0, t), p(x1, t), p(x1, u), p(x0, u), [0, 0.12, s])
      panel(glass, G, -0.938, 0.938, 0.054, 0.925)
      panel(paint, col, -1, -0.938, 0, 1)
      panel(paint, col, 0.938, 1, 0, 1)
      panel(detail, black, -0.938, 0.938, 0, 0.054)
      panel(detail, black, -0.938, 0.938, 0.925, 1)
      if (!lite) {
        for (let x of [-0.945, 0.945]) detail.tube(black, p(x, 0.012), p(x, 0.986), 0.011, 5)
        if (s === 1 && !bus)
          for (let j = 1; j < 7; j++) detail.tube('#474b50', p(-0.93, j / 8), p(0.93, j / 8), 0.002, 4)
        if (s === -1)
          for (let j of [-0.5, 0.394]) detail.tube(trim, p(j - 0.279, 0.077), p(j + 0.387, 0.133), 0.009, 5)
      }
      const pillar = bus ? 6 : truck ? 1 : 2
      let f0 = sx + 0.055,
        f1 = az + 0.057,
        e0 = ex - (bus ? 0.06 : truck ? 0.072 : old ? 0.179 : hatch ? 0.22 : 0.254),
        e1 = bz - (bus ? 0.059 : truck ? 0.073 : 0.109)
      const middle = truck ? ex : sx + (ex - sx) * (suv ? 0.428 : hatch ? 0.51 : 0.494)
      const side = (b, c, z0, z1, u0, u1, t = 0, q = 1) =>
        b.quad(c, row(z0, t, s), row(z1, t, s), row(u1, q, s), row(u0, q, s), [s, 0.14, 0])
      side(paint, col, sx, f0, az, f1)
      side(paint, col, e0, ex, e1, bz)
      for (let j = 0; j < pillar; j++) {
        let z0 = j === 0 ? f0 : bus ? f0 + ((e0 - f0) * j) / pillar : middle,
          z1 = j === pillar - 1 ? e0 : bus ? f0 + ((e0 - f0) * (j + 1)) / pillar : middle
        let u0 = j === 0 ? f1 : bus ? f1 + ((e1 - f1) * j) / pillar : middle + 0.018,
          u1 = j === pillar - 1 ? e1 : bus ? f1 + ((e1 - f1) * (j + 1)) / pillar : middle + 0.018
        side(glass, G, z0, z1, u0, u1)
        if (suv && j === 1) {
          const c0 = row(middle + 0.722, 0, s),
            c1 = row(middle + 0.646, 1, s)
          detail.tube(trim, c0, c1, 0.037, 6)
          detail.tube(trim, [c0[0], c0[1] + 0.006, c0[2]], row(e0, 0.142, s), 0.025, 6)
        }
        if (!lite || bus || j > 0) {
          for (let [m, n] of [
            [z0, u0],
            [z1, u1],
          ])
            detail.tube(trim, row(m, 0, s), row(n, 1, s), j && m === z0 ? 0.043 : 0.023, 5)
          detail.tube(trim, row(z0, 0, s), row(z1, 0, s), 0.021, 5)
          detail.tube(trim, row(u0, 1, s), row(u1, 1, s), 0.023, 5)
        }
      }
      if (!lite) {
        detail.tube(old ? rubber : metal, row(sx, 0, s), row(ex, 0, s), 0.013, 6)
        if (!bus)
          for (let z of truck ? [sx + 0.101, ex - 0.098] : [sx + 0.125, middle, e0 - 0.032]) {
            const bottom = arc(z) > 0.22 ? arc(z) + 0.017 : base + 0.05
            detail.box(
              trim,
              s * (X + 0.005),
              (bottom + belt(z) - 0.069) / 2,
              z,
              0.006,
              belt(z) - 0.069 - bottom,
              0.009,
            )
            detail.tube(trim, [s * (X + 0.005), belt(z) - 0.069, z], row(z, 0, s), 0.005, 4)
          }
        for (let z of truck ? [ex - 0.28] : [middle - 0.171, e0 - 0.207]) {
          detail.box(trim, s * (X + 0.016), belt(z) - 0.143, z, 0.02, 0.044, 0.157)
          detail.box(old ? trim : metal, s * (X + 0.03), belt(z) - 0.134, z, 0.021, 0.035, 0.129)
        }
        detail.box(
          suv || old ? trim : steel,
          s * X,
          base + 0.031,
          (frontAxle + rearAxle) / 2,
          0.031,
          0.055,
          wb - 2.35 * r,
        )
        if (!bus) {
          let low = old ? 0.478 : 0.435
          detail.box(
            old || face === 1 || face === 2 || suv ? trim : col,
            s * (X + 0.009),
            low,
            (frontAxle + rearAxle) / 2,
            0.024,
            old || suv ? 0.049 : 0.036,
            wb - 2.24 * r,
          )
          if (!old) {
            detail.tube(
              suv ? metal : col,
              [s * (X + 0.014), base + 0.094, frontAxle + r * 1.261],
              [s * (X + 0.016), base + 0.168, rearAxle - r * 1.257],
              suv ? 0.016 : 0.014,
              5,
            )
            detail.tube(
              col,
              [s * (X + 0.013), F - 0.153, sx - 0.064],
              [s * (X + 0.013), R - 0.093, ex - 0.041],
              0.012,
              4,
            )
            if (suv)
              detail.box(trim, s * X, base + 0.061, (frontAxle + rearAxle) / 2, 0.061, 0.113, wb - 2.35 * r)
          }
        }
        if (suv || id === 'quick') {
          detail.box(steel, s * roof * 0.819, H + 0.053, (az + bz) / 2, 0.041, 0.037, bz - az - 0.124)
          for (let z of [az + 0.108, bz - 0.108])
            detail.box(trim, s * roof * 0.819, H + 0.018, z, 0.054, 0.073, 0.135)
        }
        detail.tube(
          old ? steel : col,
          [s * 0.507 * X, top(-Z + 0.172) + 0.007, -Z + 0.172],
          [s * 0.762 * X, F + 0.007, sx],
          0.009,
          4,
        )
        for (let j = 0; j < 3; j++)
          wear.tube(
            steel,
            [s * (X + 0.025), 0.51 + 0.042 * j, -0.53 + j * 0.07],
            [s * (X + 0.025), 0.437 + j * 0.047, 0.076 - j * 0.022],
            0.009,
            4,
          )
      }
      const mz = sx + (bus ? 0.066 : 0.222),
        my = F + 0.085
      detail.box(trim, s * (X + 0.021), my - 0.024, mz, 0.166, 0.046, 0.057)
      if (old || lite) paint.box(old ? trim : col, s * (X + 0.137), my, mz, 0.171, 0.102, 0.108, 0, 0.16 * s)
      else
        paint.add(
          new T.SphereGeometry(1, 10, 6),
          col,
          s * (X + 0.117),
          my,
          mz,
          0.114,
          0.065,
          0.078,
          0,
          0.16 * s,
        )
      if (!lite) detail.box(steel, s * (X + 0.137), my, mz + 0.057, 0.148, 0.081, 0.009, 0, 0.16 * s)
    }
    // Model-specific front fascias, grilles and tail clusters
    const frontY = top(-Z),
      rearY = top(Z)
    const compact = face === 1,
      renault = face === 2,
      dena = face === 3,
      hyundai = face === 4
    const headY = frontY - (bus ? 0.34 : suv ? 0.14 : 0.114)
    const tailY = rearY - (bus ? 0.29 : hatch ? 0.134 : 0.115)
    const tall = renault || truck || bus || body === 'wagon' || (compact && hatch)
    const left = (K) => (K < 0 ? 'left' : 'right')
    const corners = (mat, c, s, z, points) => {
      const v = points.map(([a, b]) => [s * X * a, b, z])
      mat.quad(c, v[0], v[1], v[2], v[3], [0, 0, Math.sign(z)])
    }
    for (let s of [-1, 1]) {
      const led = compact || dena || hyundai || face === 11 || face === 15 || face === 18
      const h = compact ? 0.072 : led ? 0.059 : old ? 0.073 : bus ? 0.14 : 0.079
      const head = compact
        ? 0.481
        : truck
          ? 0.507
          : hyundai
            ? 0.551
            : dena
              ? 0.509
              : renault
                ? 0.442
                : face === 18
                  ? 0.452
                  : 0.476
      const hi = headY + h,
        lo = headY - h,
        bc = compact ? 0.732 : dena ? 0.624 : 0.58
      const lens = (mat, c, z, inside, outside, up, down) =>
        corners(mat, c, s, z, [
          [inside, up - (led ? 0.039 : renault ? 0.026 : 0.003)],
          [outside, up],
          [outside, down + (led ? 0.037 : 0.001)],
          [inside + (led ? 0.087 : 0.016), down],
        ])
      lens(detail, black, -Z - 0.006, head - 0.026, 0.954, hi + 0.016, lo - 0.014)
      lamp('head' + s, '#c1d5e0', (v) => lens(lights, v, -Z - 0.01, head, 0.937, hi, lo))
      if (!lite) {
        for (let j = 0; j < (old ? 1 : 2); j++) {
          const cx = s * X * (bc + j * 0.152 + 0.053),
            cy = headY + (led ? 0.009 : 0)
          if (classic || truck || !old) {
            detail.add(
              new T.CylinderGeometry(0.044, 0.044, 0.011, 14),
              steel,
              cx,
              cy,
              -Z - 0.015,
              1,
              1,
              1,
              Math.PI / 2,
            )
            lamp('head' + s, '#b7c8d7', (v) =>
              lights.add(
                new T.CylinderGeometry(0.031, 0.031, 0.012, 12),
                v,
                cx,
                cy,
                -Z - 0.017,
                1,
                1,
                1,
                Math.PI / 2,
              ),
            )
          }
        }
        if (led)
          lamp('head' + s, rim, (v) =>
            lights.tube(
              v,
              [s * X * (head + 0.07), lo + 0.006, -Z - 0.026],
              [s * X * 0.89, lo + 0.047, -Z - 0.026],
              0.009,
              5,
            ),
          )
        const wrap = led ? 0.33 : 0.177
        const cornerX = s * (X + 0.02),
          h1 = hi - 0.014,
          l1 = lo + (led ? 0.043 : 0.02)
        lamp('head' + s, '#b6c5ce', (v) => {
          lights.quad(
            v,
            [s * X * 0.917, h1, -Z - 0.018],
            [s * X * 0.917, l1, -Z - 0.018],
            [cornerX, l1, -Z + 0.086],
            [cornerX, h1, -Z + 0.086],
            [s, 0, -1],
          )
          lights.quad(
            v,
            [cornerX, h1, -Z + 0.086],
            [cornerX, l1, -Z + 0.086],
            [cornerX, l1 + (led ? 0.062 : 0.016), -Z + wrap * 0.743],
            [cornerX, h1 + 0.035, -Z + wrap],
            [s, 0, 0],
          )
        })
      }
      block(
        left(s),
        old ? amber : '#adb4b5',
        s * X * 0.885,
        headY + 0.004,
        -Z - 0.018,
        0.059,
        led ? 0.068 : 0.115,
        0.018,
      )
      // Rear lamps use different outlines on hatchbacks, sedans, trucks and SUVs
      const inner = tall ? 0.713 : dena ? 0.332 : hyundai ? 0.371 : face === 5 ? 0.559 : 0.505
      const y1 = tailY + (tall ? 0.088 : dena ? 0.067 : 0.076),
        y0 = tailY - (bus ? 0.262 : tall ? 0.188 : 0.076)
      const lightShape = (mat, c, z, ins, yo, yt) =>
        corners(mat, c, s, z, [
          [ins, yt - (led ? 0.046 : 0.004)],
          [0.943, yt],
          [0.936, yo + (led ? 0.007 : 0)],
          [ins + (led ? 0.091 : 0.014), yo + (led ? 0.036 : 0)],
        ])
      lightShape(detail, classic ? metal : black, Z + 0.006, inner - 0.017, y0 - 0.012, y1 + 0.011)
      lamp('brake', '#9b0714', (v) => lightShape(lights, v, Z + 0.009, inner, y0, y1))
      const rev = tailY - (tall ? 0.058 : 0.019)
      block(
        'reverse',
        '#d4d7ce',
        s * X * (inner + (tall ? 0.109 : 0.139)),
        rev,
        Z + 0.014,
        (tall ? 0.15 : 0.168) * X,
        tall ? 0.059 : 0.042,
        0.006,
      )
      block(
        left(s),
        old ? '#bd5920' : '#ab1826',
        s * X * 0.834,
        tailY + (tall ? 0.027 : 0.026),
        Z + 0.015,
        0.17 * X,
        tall ? 0.058 : 0.042,
        0.008,
      )
      if (!lite) {
        const xx = s * (X + 0.02),
          wrap = led ? 0.342 : 0.187
        lamp('brake', '#9f0a18', (v) => {
          lights.quad(
            v,
            [s * X * 0.93, y0 + 0.009, Z + 0.012],
            [s * X * 0.93, y1, Z + 0.012],
            [xx, y1, Z - 0.086],
            [xx, y0 + 0.009, Z - 0.086],
            [s, 0, 1],
          )
          lights.quad(
            v,
            [xx, y0 + 0.009, Z - 0.086],
            [xx, y1, Z - 0.086],
            [xx, y1 + 0.022, Z - wrap],
            [xx, y0 + (led ? 0.088 : 0.043), Z - wrap * 0.874],
            [s, 0, 0],
          )
        })
        if (led)
          lamp('brake', '#e8222a', (v) =>
            lights.tube(
              v,
              [s * X * (inner + 0.142), y0 + 0.044, Z + 0.023],
              [s * X * 0.91, y0 + 0.018, Z + 0.023],
              0.01,
              6,
            ),
          )
        if (id === 'tara' || id === 'j7')
          block('brake', '#9b0714', s * X * 0.212, tailY, Z + 0.007, X * 0.429, 0.046, 0.013)
      }
    }
    const grillY = bus
      ? 0.676
      : compact
        ? headY - 0.26
        : headY - (old ? 0.003 : dena ? 0.038 : hyundai ? 0.105 : 0.031)
    const grillW = compact ? 0.519 : hyundai ? 0.505 : dena ? 0.481 : face === 18 ? 0.42 : 0.447
    const grillH = bus ? 0.191 : compact ? 0.077 : old ? 0.084 : hyundai ? 0.149 : dena ? 0.122 : 0.094
    const grill = (c, w, h, z) => {
      const scale = hyundai ? 0.664 : compact ? 0.867 : old ? 1 : 0.801
      detail.quad(
        c,
        [-X * w, grillY + h, z],
        [X * w, grillY + h, z],
        [X * w * scale, grillY - h, z],
        [-X * w * scale, grillY - h, z],
        [0, 0, -1],
      )
    }
    grill(old ? trim : metal, grillW + 0.018, grillH + 0.014, -Z - 0.008)
    grill(black, grillW, grillH, -Z - 0.012)
    if (!lite) {
      if (face === 18 || face === 15 || truck) {
        for (let j = -7; j <= 7; j++)
          detail.box(
            j === 0 ? col : steel,
            (j * X * grillW) / 8,
            grillY,
            -Z - 0.018,
            j === 0 ? 0.041 : 0.009,
            grillH * 1.782,
            0.009,
          )
      } else
        for (let j = -2; j <= 2; j++)
          detail.box(
            hyundai || classic || face === 19 ? metal : trim,
            0,
            grillY + j * grillH * 0.351,
            -Z - 0.018,
            X * grillW * (old ? 1.94 : 1.536 + j * 0.102),
            hyundai ? 0.017 : 0.011,
            0.012,
          )
      let bm = new Batch()
      const by = base + (truck ? 0.053 : 0.129)
      for (let dir of [-1, 1]) {
        const cap = classic ? metal : old ? trim : col
        bm.box(cap, 0, by, dir * (Z + 0.007), X * 1.91, classic ? 0.099 : old ? 0.126 : 0.17, 0.091)
        bm.box(black, 0, base + 0.022, dir * (Z + 0.008), X * 1.795, 0.053, 0.057)
        bm.box(old ? steel : trim, 0, by + 0.047, dir * (Z + 0.056), X * 1.813, 0.018, 0.016)
        for (let s of [-1, 1]) {
          bm.box(cap, s * (X - 0.017), by, dir * (Z - 0.11), 0.066, old ? 0.122 : 0.149, 0.262)
          bm.box(trim, s * X * 0.748, by - 0.012, dir * (Z + 0.061), 0.193, 0.07, 0.015)
          if (dir === 1) block('brake', '#840712', s * X * 0.742, by - 0.011, Z + 0.071, 0.135, 0.032, 0.012)
          else if (!old)
            block('head' + s, '#a4abba', s * X * 0.742, by - 0.011, -Z - 0.071, 0.115, 0.032, 0.012)
        }
      }
      bm.box(black, 0, by, -Z - 0.06, X * 1.091, compact ? 0.171 : 0.099, 0.014)
      if (compact) {
        detail.box(black, 0, headY - 0.019, -Z - 0.014, X * 1.127, 0.036, 0.021)
        detail.box(trim, 0, headY - 0.128, -Z - 0.013, X * 1.73, 0.041, 0.018)
        detail.box(trim, 0, tailY - 0.271, Z + 0.021, X * 1.781, 0.057, 0.019)
      }
      if (classic || truck) {
        for (let s of [-1, 1])
          for (let j = 0; j < 2; j++) {
            let x = s * X * (0.613 + j * 0.203)
            detail.add(
              new T.CylinderGeometry(0.078, 0.078, 0.014, 12),
              black,
              x,
              headY,
              -Z - 0.031,
              1,
              1,
              1,
              Math.PI / 2,
            )
            lamp('head' + s, '#c8d6dd', (v) =>
              lights.add(
                new T.CylinderGeometry(0.066, 0.066, 0.024, 12),
                v,
                x,
                headY,
                -Z - 0.038,
                1,
                1,
                1,
                Math.PI / 2,
              ),
            )
          }
      }
      bumperMesh = bm.mesh(chassis)
      for (let d of o.exhaust ? [-1, 1] : [-1]) {
        const x = X * 0.657 * d,
          y = base + 0.006,
          sz = o.exhaust ? 0.057 : 0.034
        detail.add(new T.CylinderGeometry(sz, sz, 0.18, 12), metal, x, y, Z - 0.016, 1, 1, 1, Math.PI / 2)
        detail.add(
          new T.CylinderGeometry(sz * 0.795, sz * 0.795, 0.191, 12),
          black,
          x,
          y,
          Z - 0.016,
          1,
          1,
          1,
          Math.PI / 2,
        )
      }
      for (let dir of [-1, 1]) {
        const y = dir < 0 ? headY : rearY - 0.071,
          z = dir * (Z + 0.031)
        if (face === 0 || renault || dena || compact) {
          detail.box(
            metal,
            0,
            y,
            z,
            compact ? 0.064 : 0.081,
            renault ? 0.106 : 0.081,
            0.011,
            0,
            0,
            compact ? 0.15 : Math.PI / 4,
          )
          detail.box(trim, 0, y, z + dir * 0.009, 0.048, renault ? 0.067 : 0.048, 0.011, 0, 0, Math.PI / 4)
          if (face === 0) detail.box(metal, 0, y, z + dir * 0.013, 0.011, 0.086, 0.01)
        } else {
          detail.add(new T.TorusGeometry(0.039, 0.009, 5, 15), metal, 0, y, z, 1.515, 1, 1)
          detail.box(metal, 0, y, z, 0.012, 0.076, 0.013, 0, 0, -0.54)
        }
      }
      const plateY = truck ? base + 0.117 : Math.max(base + 0.266, rearY - (rearY > 0.98 ? 0.251 : 0.226))
      const plate = o.plate || '۲۷۴۶۳۱۱'
      for (let d of [-1, 1]) {
        const y = d > 0 ? plateY : base + 0.174,
          z = d * (Z + (d > 0 && !truck ? 0.017 : 0.084))
        detail.box(black, 0, y, z, 0.555, 0.136, 0.026)
        texturePanel(chassis, 'plate', plate, y, z + d * 0.016, 0.524, 0.113, 0, d === 1 ? 0 : Math.PI, taxi)
      }
      if (!truck) {
        for (let s of [-1, 1]) {
          const sx = (inner) => s * X * inner,
            edge = tall ? 0.683 : dena ? 0.353 : 0.488
          detail.tube(
            trim,
            [sx(edge), rearY - 0.013, Z + 0.003],
            [sx(edge), rearY - 0.156, Z + 0.003],
            0.004,
            4,
          )
          detail.tube(
            trim,
            [sx(edge), rearY - 0.156, Z + 0.003],
            [sx(0.657), base + 0.249, Z + 0.003],
            0.004,
            4,
          )
          detail.tube(trim, [sx(0.657), base + 0.249, Z + 0.003], [0, base + 0.249, Z + 0.003], 0.004, 4)
          if (!hatch && !bus)
            detail.tube(steel, [sx(edge), rearY + 0.003, Z], [sx(0.738), R + 0.004, ex], 0.004, 4)
        }
        detail.box(trim, 0, rearY - 0.146, Z + 0.012, 0.401, 0.016, 0.024)
        texturePanel(
          chassis,
          'label',
          id === 'pride' ? 'SAIPA' : spec.name.split(' ')[0].toUpperCase(),
          rearY - 0.249,
          Z + 0.034,
          0.204,
          0.038,
          -X * 0.579,
        )
        texturePanel(
          chassis,
          'label',
          id === 'pride' ? '131' : spec.name.split(' ').at(-1),
          rearY - 0.241,
          Z + 0.034,
          id === 'pride' ? 0.098 : 0.181,
          0.041,
          X * 0.582,
        )
      } else
        texturePanel(
          chassis,
          'label',
          id === 'zamyad' ? 'Z A M Y A D' : 'P A Y K A N',
          rearY - 0.259,
          Z + 0.043,
          0.829,
          0.162,
        )
      if (o.sticker) texturePanel(chassis, 'label', 'تهران', rearY - 0.33, Z + 0.042, 0.174, 0.079, -X * 0.57)
      if (o.spoiler || (hatch && !old)) {
        let y = hatch ? H + 0.013 : rearY + 0.126,
          z = hatch ? bz + 0.047 : Z - 0.074
        paint.box(col, 0, y, z, 2 * X * 0.816, 0.04, 0.173, -0.112)
        for (let s of [-1, 1]) detail.box(trim, s * X * 0.542, y - 0.047, z - 0.023, 0.047, 0.117, 0.082)
      }
      if (!truck && !bus) {
        block(
          'brake',
          '#830b16',
          0,
          hatch ? H - 0.063 : R + 0.019,
          hatch ? bz + 0.096 : ex - 0.044,
          0.299,
          0.031,
          0.033,
        )
        detail.tube(trim, [0.09, H - 0.015, bz - 0.118], [0.091, H + 0.188, bz + 0.06], 0.01, 6)
      }
    } else {
      detail.box('#efefdb', 0, rearY - 0.207, Z + 0.028, 0.504, 0.11, 0.045)
      detail.box(old ? trim : col, 0, base + 0.1, Z, 0.98 * X * 2, 0.137, 0.077)
      detail.box(old ? trim : col, 0, base + 0.1, -Z, 0.98 * X * 2, 0.137, 0.077)
    }
    if (taxi) {
      paint.box('#ffcb13', 0, H + 0.076, (az + bz) / 2, 0.52, 0.132, 0.173)
      detail.box(trim, 0, H + 0.014, (az + bz) / 2, 0.594, 0.028, 0.197)
      for (let s of [-1, 1]) {
        if (lite) detail.box(trim, s * (X + 0.01), 0.646, 0, 0.018, 0.099, 1.727)
        else {
          for (let i = 0; i < 21; i++)
            for (let j = 0; j < 2; j++)
              detail.box(
                (i + j) % 2 ? black : '#f1f2e5',
                s * (X + 0.014),
                0.614 + j * 0.058,
                (i - 10) * 0.084,
                0.011,
                0.058,
                0.084,
              )
          texturePanel(
            chassis,
            'bus',
            'تاکسی',
            H + 0.078,
            (az + bz) / 2 + s * 0.088,
            0.436,
            0.102,
            0,
            s === 1 ? 0 : Math.PI,
          )
        }
      }
    }
    if (bus) {
      const frontDoor = frontAxle - 0.98
      for (let z of [frontDoor, 1.064, Z - 0.819]) {
        detail.box(trim, X, 0.5 * H - 0.035, z, 0.06, H * 0.833, 1.126)
        for (let n of [-1, 1]) detail.box(G, X + 0.035, H * 0.541, z + n * 0.277, 0.015, H * 0.603, 0.493)
      }
      for (let s of [-1, 1]) detail.box('#e7f4e4', s * X, H * 0.376, 0, 0.022, 0.111, Z * 1.917)
      detail.box('#d9dce0', 0, H + 0.092, 0, 1.5, 0.171, 2.644)
      if (!lite) texturePanel(chassis, 'bus', 'میدان ولیعصر', H - 0.292, -Z + 0.071, 1.828, 0.288, 0, Math.PI)
      eye.set(-0.62, 1.822, az + 0.628)
    }
    if (!lite) {
      const seat = o.interior || '#37373c',
        dash = bus ? 1.427 : F - 0.018
      let dz = eye.z - 0.704
      // Door cards and upper dash stop the terrain showing through from the seat.
      detail.box(trim, 0, dash - 0.087, (sx + dz) / 2, X * 1.843, 0.145, Math.abs(dz - sx) + 0.178)
      for (let s of [-1, 1])
        detail.box(trim, s * X * 0.894, dash - 0.155, (sx + dz) * 0.5, 0.117, 0.312, Math.abs(dz - sx) + 0.34)
      for (let s of [-1, 1]) {
        const xi = s * (X - 0.064),
          topY = F - 0.018
        detail.box(seat, xi, (base + topY) / 2, (sx + ex) * 0.5, 0.047, topY - base, ex - sx + 0.029)
        detail.box(trim, xi - s * 0.027, topY - 0.018, (sx + ex) * 0.5, 0.067, 0.064, ex - sx + 0.051)
        detail.box(steel, xi - s * 0.064, topY - 0.072, (sx + ex) * 0.5, 0.012, 0.014, ex - sx - 0.018)
        detail.tube(trim, row(sx + 0.021, 0, s), row(az + 0.014, 1, s), 0.042, 6)
        detail.tube(trim, row(ex - 0.021, 0, s), row(bz - 0.014, 1, s), 0.035, 6)
      }
      detail.box(black, 0, base + 0.123, 0, X * 1.692, 0.116, ex - sx)
      detail.box(trim, 0, dash - 0.126, dz - 0.154, X * 1.829, 0.248, 0.412)
      detail.box(seat, 0, dash - 0.16, dz + 0.034, X * 1.825, 0.122, 0.052)
      detail.box(black, eye.x, dash - 0.006, dz + 0.069, 0.404, 0.163, 0.081)
      detail.box(trim, eye.x, dash + 0.084, dz + 0.046, 0.422, 0.023, 0.121)
      detail.box('#101518', eye.x, dash + 0.056, dz + 0.111, 0.049, 0.018, 0.009)
      for (let n of [-1, 1]) {
        let vent = n * X * 0.758
        detail.box(black, vent, dash - 0.058, dz + 0.073, 0.171, 0.096, 0.015)
        for (let j = 0; j < 4; j++)
          detail.box(steel, vent, dash - 0.086 + j * 0.019, dz + 0.082, 0.16, 0.006, 0.004)
      }
      detail.box('#192f39', 0, dash - 0.143, dz + 0.078, 0.249, 0.133, 0.03)
      detail.box(trim, 0, dash - 0.29, dz + 0.101, 0.21, 0.169, 0.146)
      for (let i of [-1, 1]) {
        detail.box(steel, i * 0.101, dash - 0.134, dz + 0.102, 0.018, 0.087, 0.01)
        let x = eye.x + i * 0.091
        detail.add(new T.TorusGeometry(0.066, 0.004, 4, 24), '#d7e3fc', x, dash - 0.005, dz + 0.118)
        for (let j = 0; j < 13; j++) {
          let a = -0.81 + j * 0.393
          detail.box(
            j > 9 ? red : '#ebe8dc',
            x - 0.054 * Math.cos(a),
            dash - 0.005 + 0.054 * Math.sin(a),
            dz + 0.12,
            0.011,
            0.003,
            0.003,
            0,
            0,
            -a,
          )
        }
        let bar = new Batch()
        bar.box('#ff4a26', -0.021, 0, 0, 0.052, 0.004, 0.004)
        let pointer = bar.mesh(chassis, new T.MeshBasicMaterial({ vertexColors: true }))
        pointer.position.set(x, dash - 0.005, dz + 0.125)
        ;(needle ??= []).push(pointer)
        const px = -i * eye.x
        detail.box(seat, px, eye.y - 0.423, eye.z + 0.174, 0.453, 0.592, 0.129, -0.132)
        detail.box(seat, px, eye.y - 0.145, eye.z + 0.202, 0.294, 0.159, 0.133, -0.124)
        detail.box(seat, px, eye.y - 0.683, eye.z - 0.022, 0.453, 0.133, 0.447)
      }
      if (!truck && !bus) {
        detail.box(seat, 0, eye.y - 0.4, ex - 0.206, X * 1.676, 0.49, 0.122, -0.171)
        detail.box(black, 0, R - 0.036, ex - 0.116, X * 1.763, 0.05, 0.231)
        for (let i of [-1, 1]) detail.box(seat, eye.x * i, eye.y - 0.192, ex - 0.177, 0.31, 0.165, 0.12)
      }
      detail.box(black, 0, H - 0.149, az - 0.034, 0.223, 0.069, 0.037)
      detail.box(steel, 0, H - 0.149, az - 0.013, 0.203, 0.056, 0.012)
      const steer = new Batch()
      steer.add(new T.TorusGeometry(0.173, 0.019, 8, 26), rubber, 0, 0, 0)
      steer.box(black, 0, 0, 0, 0.157, 0.084, 0.064)
      for (let a of [0, Math.PI, Math.PI * 1.5])
        steer.box(trim, 0.116 * Math.cos(a), 0.116 * Math.sin(a), 0, 0.106, 0.041, 0.032, 0, 0, a)
      steer.box(metal, 0, 0, 0.034, 0.046, 0.022, 0.004)
      steerWheel = steer.mesh(chassis)
      steerWheel.position.set(eye.x, dash - 0.135, eye.z - 0.404)
      steerWheel.rotation.x = -0.36
    }
  } else {
    // Courier bike and helmeted rider
    eye.set(0, 1.575, -0.348)
    detail.box(trim, 0, 0.347, 0, 0.291, 0.319, 0.487)
    paint.box(col, 0, 0.725, -0.226, 0.353, 0.269, 0.392, -0.151)
    detail.box(rubber, 0, 0.823, 0.217, 0.296, 0.093, 0.584)
    for (let s of [-1, 1]) {
      detail.tube(steel, [s * 0.09, r, frontAxle], [s * 0.09, 1.061, -0.486], 0.03)
      detail.tube(trim, [s * 0.091, r, rearAxle], [s * 0.122, 0.714, 0.17], 0.034)
      detail.tube('#334255', [s * 0.123, 0.843, 0.103], [s * 0.217, 0.627, -0.229], 0.094)
      detail.tube('#334255', [s * 0.217, 0.627, -0.229], [s * 0.221, 0.32, 0.08], 0.078)
      detail.tube(black, [s * 0.221, 0.279, 0.089], [s * 0.221, 0.276, -0.111], 0.054)
      detail.tube('#354145', [s * 0.18, 1.298, -0.047], [s * 0.293, 1.049, -0.242], 0.068)
      detail.tube('#354145', [s * 0.293, 1.049, -0.242], [s * 0.312, 1.066, -0.49], 0.057)
      block(s < 0 ? 'left' : 'right', amber, s * 0.137, 0.695, 0.892, 0.059, 0.067, 0.036)
    }
    detail.box(steel, 0, 1.062, -0.49, 0.713, 0.05, 0.055)
    detail.box(black, 0, 0.874, -0.603, 0.174, 0.171, 0.133)
    detail.box(black, 0, 0.682, 0.679, 0.291, 0.123, 0.403)
    detail.tube(steel, [0, 0.27, 0], [0, 0.801, -0.413], 0.044)
    detail.box('#354145', 0, 1.108, 0.034, 0.405, 0.501, 0.247, -0.294)
    detail.add(new T.SphereGeometry(0.162, 12, 8), col, 0, 1.526, -0.108)
    detail.box(trim, 0, 1.541, -0.225, 0.241, 0.108, 0.07)
    paint.box(col, 0, 1.019, 0.674, 0.595, 0.453, 0.52)
    detail.box(black, 0, 1.159, 0.674, 0.607, 0.027, 0.534)
    block('head1', rim, 0, 0.864, -0.675, 0.197, 0.144, 0.11)
    block('brake', red, 0, 0.699, 0.877, 0.186, 0.08, 0.088)
    if (!lite) texturePanel(chassis, 'plate', o.plate || '۴۶۲۲۸۱۱', 0.57, 0.904, 0.255, 0.064)
  }
  if (lite) {
    paint.mesh(chassis)
    if (cache.size > 220) cache.delete(cache.keys().next().value)
    cache.set(key, [car, lights.groups])
    return trafficCar(car, lights.groups)
  }
  if (!old && !bus && !moto && !taxi) {
    const amount = face === 1 ? 1.17 : suv ? 0.692 : face === 2 ? 0.529 : 0.884
    for (let part of [paint, glass, detail]) camber(part, sx, ex, az, bz, H, amount)
  }
  paint.mesh(
    chassis,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: o.finish === 'matte' ? 0.04 : 0.255,
      roughness: o.finish === 'matte' ? 0.82 : 0.275,
    }),
  )
  detail.mesh(chassis)
  const windows = glass.mesh(
    chassis,
    new T.MeshPhongMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.49 + 0.484 * (o.tint ?? 0.55),
      shininess: 89,
      specular: 0xb3c6dd,
      depthWrite: false,
    }),
  )
  if (windows) windows.castShadow = false
  const damageMesh = wear.mesh(chassis)
  if (damageMesh) damageMesh.visible = false
  const lampMesh = lights.mesh(chassis, new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }))
  lampMesh.castShadow = false
  const lightAttr = lampMesh.geometry.attributes.color
  const original = lightAttr.array.slice(),
    headTint = rgb(o.headlight || '#fff2ce'),
    prev = {}
  function change(k, level, c) {
    if (prev[k] === level || !lights.groups[k]) return
    prev[k] = level
    for (let [a, b] of lights.groups[k])
      for (let i = a; i < b; i++)
        lightAttr.array[i] = level < 0 ? 0.018 : level ? c[i % 3] * level : original[i]
    lightAttr.needsUpdate = true
  }
  car.userData.seat = eye
  car.userData.cockpit = (on) => {
    if (windows) windows.visible = !on
  }
  car.userData.update = ({
    dt = 0,
    speed = 0,
    steer = 0,
    brake,
    reverse,
    lights: on,
    high,
    left,
    right,
    damage = 0,
    rpm = 0,
  } = {}) => {
    for (let w of wheels) {
      w.pivot.rotation.y = w.front ? steer : 0
      w.mesh.rotation.x -= (speed * dt) / r
    }
    if (steerWheel) steerWheel.rotation.z = steer * 4.9
    if (needle) {
      needle[0].rotation.z = 0.81 - Math.min(1, (Math.abs(speed) * 3.6) / 220) * 4.716
      needle[1].rotation.z = 0.81 - Math.min(1, rpm / 8000) * 4.716
    }
    if (damageMesh) damageMesh.visible = damage > 0.12
    if (bumperMesh) {
      bumperMesh.rotation.z = damage * 0.056
      bumperMesh.position.y = -damage * 0.05
    }
    change('brake', brake ? 3 : on ? 0.81 : 0, [1, 0.031, 0.014])
    change('reverse', reverse ? 1.2 : 0, [0.85, 0.91, 1])
    change('left', left ? 2 : 0, [1, 0.325, 0.009])
    change('right', right ? 2 : 0, [1, 0.325, 0.009])
    for (let s of [-1, 1])
      change('head' + s, damage > (s < 0 ? 0.46 : 0.84) ? -1 : high ? 3 : on ? 1.57 : 0, headTint)
  }
  return car
}
