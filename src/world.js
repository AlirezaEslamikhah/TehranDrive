import * as T from 'three'
import infill from './infill.json' with { type: 'json' }
import curbs from './curbs.json' with { type: 'json' }
import {
  buildings,
  parks,
  segs,
  point,
  random,
  nearest,
  dist,
  heightAt,
  bounds,
  phase,
  pois,
} from './network.js'
import { materials, blueId, blueUV } from './materials.js'
const V = T.Vector3,
  white = 0xffffff,
  C = new T.Color(),
  treeTop = new T.IcosahedronGeometry(1, 0)
const norm = new V(),
  dir = new V(),
  one = [0, 0, 1, 1]
class Batch {
  constructor() {
    this.p = []
    this.c = []
    this.u = []
    this.n = []
    this.id = []
  }
  face(a, b, c, d, color, uv = one) {
    const i = this.p.length / 3
    C.set(color)
    norm.fromArray(b).sub(dir.fromArray(a))
    norm.cross(dir.fromArray(c).sub(new V(...a))).normalize()
    let [s, t, u, v] = uv
    for (let pt of d ? [a, b, c, d] : [a, b, c]) {
      this.p.push(...pt)
      this.c.push(C.r, C.g, C.b)
      this.n.push(norm.x, norm.y, norm.z)
    }
    this.id.push(i, i + 1, i + 2)
    this.u.push(s, t, u, t, u, v)
    if (d) {
      this.id.push(i, i + 2, i + 3)
      this.u.push(s, v)
    }
  }
  box(x, y, z, w, h, l, color, rot = 0) {
    let co = Math.cos(rot),
      si = Math.sin(rot)
    const pt = (a, b, c) => [x + co * a + si * c, y + b, z - si * a + co * c]
    const a = w / 2,
      b = h / 2,
      c = l / 2
    let A = pt(-a, -b, -c),
      B = pt(a, -b, -c),
      D = pt(-a, -b, c),
      E = pt(a, -b, c),
      F = pt(-a, b, -c),
      G = pt(a, b, -c),
      H = pt(-a, b, c),
      I = pt(a, b, c)
    this.face(B, A, F, G, color)
    this.face(D, E, I, H, color)
    this.face(A, D, H, F, color)
    this.face(E, B, G, I, color)
    this.face(H, I, G, F, color)
  }
  geo(mat) {
    let g = new T.BufferGeometry()
    for (let [k, a, n] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['color', this.c, 3],
      ['uv', this.u, 2],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(a, n))
    g.setIndex(this.id)
    let mesh = new T.Mesh(g, mat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }
}
const ring = (p, fn) => p.forEach(([x, z], i) => fn(x, z, ...p[(i + 1) % p.length], i))
function roof(batch, p, y, col) {
  let pts = p.map(([x, z]) => new T.Vector2(x, z))
  for (let [a, b, c] of T.ShapeUtils.triangulateShape(pts, [])) {
    const P = (i) => [p[i][0], y, p[i][1]]
    batch.face(P(a), P(c), P(b), null, col)
  }
}
const uv = (k) => [
  (k % 4) * 0.25 + 0.002,
  1 - (Math.floor(k / 4) + 1) / 8 + 0.002,
  ((k % 4) + 1) * 0.25 - 0.002,
  1 - Math.floor(k / 4) / 8 - 0.002,
]
function wall(batch, x, z, X, Z, y, Y, color, tex) {
  batch.face([x, y, z], [X, y, Z], [X, Y, Z], [x, Y, z], color, tex)
}
export class City {
  constructor(scene, low) {
    this.group = new T.Group()
    scene.add(this.group)
    this.mat = materials()
    this.mat.road.userData.road = true
    this.mat.walk.userData.ground = true
    this.cells = new Map()
    this.solid = []
    this.lights = []
    this.walks = []
    this.low = low
    const cell = (x, z) => {
      let a = Math.floor(x / 85),
        b = Math.floor(z / 85),
        key = a * 100 + b
      if (!this.cells.has(key))
        this.cells.set(key, {
          x: (a + 0.5) * 85,
          z: (b + 0.5) * 85,
          build: [],
          seg: [],
          trees: [],
          curb: [],
          objects: [],
          parks: [],
          key,
        })
      return this.cells.get(key)
    }
    const obs = (x, z, X, Z, width = 0.22, bridge = false) =>
      this.solid.push({
        x: (x + X) / 2,
        z: (z + Z) / 2,
        length: Math.hypot(Z - z, X - x),
        width,
        yaw: Math.atan2(X - x, Z - z),
        bridge,
      })
    const rnd = random(1267)
    const underBridge = (q) =>
      Math.abs(q.z) < 34 && q.x > -371 && q.x < 267 && nearest(q, (e) => e.r.deck).d < 6.3
    for (let b of [...buildings, ...infill]) {
      let x = 0,
        z = 0,
        area = 0
      ring(b.p, (u, v, U, V) => {
        x += u
        z += v
        area += u * V - U * v
        obs(u, v, U, V)
      })
      b.x = x / b.p.length
      b.z = z / b.p.length
      b.rev = area > 0
      b.f = Math.floor(rnd() * 6)
      b.h = b.h || 7 + Math.floor(rnd() * 6) * 3.25
      cell(b.x, b.z).build.push(b)
    }
    for (let p of parks) {
      cell(...p.p[0]).parks.push(p)
      for (let [x, z] of p.p) cell(x, z).trees.push({ x, z })
      if (p.name.includes('هنرمندان')) {
        for (let i = 0; i < 170; i++) {
          let x = 72 + rnd() * 141,
            z = 470 + rnd() * 218
          if (Math.abs(z - 584) < 5 || (x > 143 && z > 612)) continue
          cell(x, z).trees.push({ x, z })
          obs(x - 0.16, z, x + 0.16, z, 0.34)
        }
        cell(63, 584).objects.push({ x: 63, z: 584, yaw: -Math.PI / 2, kind: 'park' })
        for (let i = 0; i < 12; i++) {
          let z = 478 + 17 * i,
            x = 54 + (z - 460) * 0.06
          if (Math.abs(z - 584) > 8) cell(x, z).objects.push({ x, z, kind: 'bench', yaw: -Math.PI / 2 })
        }
      }
    }
    for (let p of curbs) ring(p, (x, z, X, Z) => cell((x + X) * 0.5, (z + Z) * 0.5).curb.push([x, z, X, Z]))
    for (let e of segs) {
      const { r, a, b, len } = e
      cell((a.x + b.x) / 2, (a.z + b.z) / 2).seg.push(e)
      if (r.deck) {
        for (let s of [-1, 1]) {
          let p = point(e, 0, s * r.w),
            q = point(e, len, s * r.w)
          obs(p.x, p.z, q.x, q.z, 0.18, true)
        }
        continue
      }
      if (e.len > 17 && r.type !== 'service') {
        for (let s of [-1, 1]) {
          for (let t = 8; t < len - 5; t += r.major ? 13 : 20) {
            const q = point(e, t, s * (r.w + 0.97)),
              c = cell(q.x, q.z)
            if (underBridge(q) || nearest(q, (f) => !f.r.deck).d < r.w + 0.46) continue
            if (rnd() > 0.27) {
              c.trees.push(q)
              obs(q.x - 0.13, q.z, q.x + 0.13, q.z, 0.3)
            } else c.objects.push({ ...q, kind: 'lamp', yaw: e.yaw })
          }
          const start = point(e, 5, s * (r.w + 1.64))
          this.walks.push({ ...start, e, len: len - 10 })
        }
      }
      if (e.len > 63 && r.major && rnd() > 0.48) {
        let p = point(e, 17, -r.w - 1.3)
        cell(p.x, p.z).objects.push({ ...p, yaw: e.yaw + 0.17, kind: 'motor' })
      }
      if (e.len > 14 && r.major && r.name && a.links.size >= 3) {
        let q = point(e, 5, r.w + 0.58)
        cell(q.x, q.z).objects.push({ ...q, kind: 'sign', num: blueId(r.name), yaw: e.yaw })
      }
      for (let f of e.rev ? [e, e.rev] : [e])
        if (f.b.signal && f.len > 9) {
          let q = point(f, f.len - 5, f.r.w + 0.29)
          cell(q.x, q.z).objects.push({ ...q, kind: 'signal', e: f, yaw: f.yaw })
        }
      for (let p of [a, b])
        if (
          p.x <= bounds[0] + 0.12 ||
          p.z <= bounds[1] + 0.12 ||
          p.x >= bounds[2] - 0.12 ||
          p.z >= bounds[3] - 0.12
        ) {
          let t = p === a ? Math.min(2, len) : Math.max(0, len - 2),
            q = point(e, t),
            l = point(e, t, r.w + 1),
            u = point(e, t, -r.w - 1)
          obs(l.x, l.z, u.x, u.z, 0.5)
          cell(q.x, q.z).objects.push({ ...q, kind: 'block', w: r.w, yaw: e.yaw })
        }
    }
    for (let p of pois)
      if (['fuel', 'car', 'parking', 'car_repair', 'cafe'].includes(p.type)) {
        let n = nearest({ x: p.x, z: p.y }, (e) => !e.r.deck),
          e = n.e
        let side = (p.y - n.z) * e.dx - (p.x - n.x) * e.dz < 0 ? -1 : 1
        if (n.t < 5 || n.t > e.len - 5) continue
        let q = point(e, n.t, side * (e.r.w + 1.5))
        cell(q.x, q.z).objects.push({ ...q, kind: p.type, yaw: e.yaw + side * Math.PI * 0.5 })
      }
    for (let p of pois)
      if (['taxi', 'bus_stop'].includes(p.type)) {
        let n = nearest({ x: p.x, z: p.y }, (e) => !e.r.deck),
          e = n.e,
          q = point(e, n.t, e.r.w + 1.37)
        cell(q.x, q.z).objects.push({ ...q, kind: p.type, yaw: e.yaw + Math.PI / 2 })
      }
    for (let cell of this.cells.values()) cell.trees = cell.trees.filter((q) => !underBridge(q))
    const floor = new Batch()
    floor.face(
      [-1800, -0.08, 1600],
      [1500, -0.08, 1600],
      [1500, -0.08, -1600],
      [-1800, -0.08, -1600],
      white,
      [0, 0, 825, 800],
    )
    this.plane = floor.geo(this.mat.walk)
    this.plane.castShadow = false
    scene.add(this.plane)
  }
  generate(cell) {
    const group = (cell.group = new T.Group()),
      rnd = random(cell.key + 1113),
      all = {},
      get = (k) => (all[k] ??= new Batch()),
      plain = get('plain'),
      shop = get('shop'),
      road = get('road'),
      mark = get('mark')
    this.group.add(group)
    for (let b of cell.build) {
      const { x, z, h } = b
      let p = b.rev ? b.p.slice().reverse() : b.p
      let artist = b.name?.includes('هنرمندان')
      roof(plain, p, h, 0xb9afa0)
      const fac = get('f' + b.f)
      ring(p, (x, z, X, Z, i) => {
        let len = Math.hypot(X - x, Z - z)
        if (len < 0.15) return
        let k = artist ? 16 : Math.floor(rnd() * 16)
        let sections = Math.max(1, Math.round(len / 6.7))
        if (len > 3.8 && h > 3.2) {
          for (let j = 0; j < sections; j++) {
            let s = j / sections,
              t = (j + 1) / sections
            wall(
              shop,
              x + (X - x) * s,
              z + (Z - z) * s,
              x + (X - x) * t,
              z + (Z - z) * t,
              -0.1,
              3.2,
              white,
              uv(artist ? 16 : (k + j) % 16),
            )
          }
        } else wall(plain, x, z, X, Z, -0.1, Math.min(h, 3.2), 0xbfa997)
        if (h > 3.2)
          wall(fac, x, z, X, Z, 3.2, h, white, [
            0,
            0,
            Math.max(0.5, Math.round(len / 4.2) * 0.5),
            Math.max(0.5, Math.round((h - 3.2) / 3.2) * 0.5),
          ])
        if (len > 6 && len < 37) {
          let yaw = Math.atan2(z - Z, X - x)
          plain.box((X + x) / 2, h, (Z + z) / 2, len + 0.22, 0.25, 0.32, 0xe8ddc8, yaw)
          if ((b.f === 1 || b.f === 4) && rnd() > 0.3)
            for (let k = 6.4; k < h - 0.4; k += 3.1) {
              plain.box((X + x) / 2, k, (Z + z) / 2, len * 0.48, 0.2, 1.35, 0xc9bbb0, yaw)
              plain.box((X + x) / 2, k + 0.34, (Z + z) / 2, len * 0.48, 0.57, 1.18, 0x908278, yaw)
            }
        }
      })
      plain.box(x, h + 0.6, z, 1.42, 1.24, 1.33, 0x689fac)
      plain.box(x, h + 1.25, z, 1.5, 0.12, 1.43, 0xc0c7b9)
      if (rnd() > 0.5) plain.box(x + 1.6, h + 1.35, z + 1.4, 3.3, 2.7, 3.4, 0xc8b19f)
    }
    for (let p of cell.parks) roof(plain, p.p, -0.042, 0x799745)
    for (let [x, z, X, Z] of cell.curb) {
      let len = Math.hypot(X - x, Z - z),
        n = Math.max(1, Math.ceil(len / 1.55))
      for (let j = 0; j < n; j++) {
        let t = (j + 0.5) / n
        plain.box(
          x + t * (X - x),
          0.04,
          z + t * (Z - z),
          0.23,
          0.21,
          len / n + 0.006,
          j % 2 ? 0x29866c : 0xe2e2d5,
          Math.atan2(X - x, Z - z),
        )
      }
    }
    for (let e of cell.seg) {
      let { r, len, a, b } = e,
        w = r.w
      function strip(batch, i, j, l, u, col, h = 0) {
        let pt = (t, off) => {
          let p = point(e, t, off)
          return [p.x, h + (r.deck ? heightAt(p.x) : 0), p.z]
        }
        batch.face(pt(i, l), pt(i, u), pt(j, u), pt(j, l), col, [0, 0, (u - l) / 8, (j - i) / 8])
      }
      strip(road, r.deck ? 0 : -0.7, r.deck ? len : len + 0.7, -w, w, white)
      for (let p of [a, b])
        if (!r.deck) {
          for (let j = 0; j < 10; j++) {
            let t = (j * Math.PI) / 5,
              u = t + Math.PI / 5
            road.face(
              [p.x, 0, p.z],
              [p.x + w * Math.cos(u), 0, p.z + w * Math.sin(u)],
              [p.x + w * Math.cos(t), 0, p.z + w * Math.sin(t)],
              null,
              0xffffff,
              [0, 0, 0.3, 0.3],
            )
          }
        }
      if (r.deck) {
        for (let s of [-1, 1]) {
          let l = point(e, 0, w * s),
            q = point(e, len, w * s),
            j = heightAt(l.x),
            k = heightAt(q.x)
          plain.face(
            [l.x, j - 0.58, l.z],
            [q.x, k - 0.58, q.z],
            [q.x, k + 0.8, q.z],
            [l.x, j + 0.8, l.z],
            0xb4b5b3,
          )
        }
        for (let i = 9; i < len; i += 25) {
          let q = point(e, i),
            h = heightAt(q.x)
          plain.box(q.x, h / 2 - 0.18, q.z, 1.4, h, 2.35, 0x9e9c91, e.yaw)
        }
      }
      if (r.major || r.lanes >= 2) {
        let lo = a.links.size > 2 ? 5 : 0,
          hi = len - (b.links.size > 2 ? 5 : 0)
        if (hi > lo)
          for (let s of [-1, 1])
            strip(mark, lo, hi, s * (w - 0.31) - 0.05, s * (w - 0.31) + 0.05, 0xbdbcb3, 0.013)
        let lanes = r.lanes || 2
        for (let i = 1; i < lanes; i++) {
          let mid = (i * 2 * w) / lanes - w
          for (let j = lo; j < hi; j += 6.7)
            strip(mark, j, Math.min(j + 2.9, hi), mid - 0.067, mid + 0.067, r.one ? 0xe2dfcc : 0xedd184, 0.018)
        }
        if (hi > 10 && b.links.size >= 3)
          for (let i = -w + 0.45; i < w - 0.34; i += 0.85)
            strip(mark, hi - 2.15, hi, i, i + 0.41, 0xe5e1d2, 0.02)
      }
    }
    for (let { x, z } of cell.trees) {
      const y = 4.6 + rnd() * 2.7,
        w = 1.5 + rnd() * 0.83
      plain.box(x, y * 0.46, z, 0.32, y, 0.33, 0x645649)
      plain.box(x, 1, z, 0.34, 2, 0.35, 0xd1c9b4)
      let pos = treeTop.attributes.position
      if (rnd() > 0.8) {
        plain.box(x + 0.5, 0.51, z + 0.42, 0.59, 1.13, 0.42, 0x808d7a)
        plain.box(x + 0.5, 1.08, z + 0.42, 0.65, 0.05, 0.48, 0x434e42)
      }
      for (let k = 0; k < 3; k++) {
        let px = x + (rnd() - 0.5) * 2.15,
          pz = z + (rnd() - 0.5) * 2.15,
          sy = y + k * 0.93
        for (let t = 0; t < pos.count; t += 3) {
          const pt = (j) => [px + pos.getX(j) * w, sy + pos.getY(j) * (w + 0.7), pz + pos.getZ(j) * w]
          plain.face(
            pt(t),
            pt(t + 1),
            pt(t + 2),
            null,
            [0x507137, 0x728c39, 0x88a749, 0x49672a, 0x547542][Math.floor(rnd() * 3) + (k ? 0 : 2)],
          )
        }
      }
    }
    for (let o of cell.objects) {
      let { x, z, yaw, kind } = o,
        at = (d, l = 0) => [
          x + Math.cos(yaw) * d + Math.sin(yaw) * l,
          z - Math.sin(yaw) * d + Math.cos(yaw) * l,
        ]
      const box = (d, h, l, w, y, len, c) => {
        let [X, Z] = at(d, l)
        plain.box(X, h, Z, w, y, len, c, yaw)
      }
      if (kind === 'lamp') {
        box(0, 3.8, 0, 0.13, 7.6, 0.13, 0x555d5e)
        box(0, 7.6, 0, 3.4, 0.11, 0.15, 0x41494e)
        for (let s of [-1, 1]) {
          let [X, Z] = at(s * 1.6)
          get('glow').box(X, 7.54, Z, 0.65, 0.15, 0.38, 0xffebae, yaw)
        }
      } else if (kind === 'sign') {
        box(0, 1.68, 0, 0.09, 3.36, 0.09, 0x59616b)
        wall(get('blue'), ...at(-1.2, 0.07), ...at(1.2, 0.07), 2.3, 3.5, white, blueUV(o.num))
      } else if (kind === 'signal') {
        box(0, 1.9, 0, 0.12, 3.8, 0.12, 0x34373b)
        box(0, 3.4, 0, 0.56, 1.52, 0.4, 0x171d1f)
        let lens = []
        for (let i = 0; i < 3; i++) {
          let [X, Z] = at(0, 0.23),
            light = new T.Mesh(new T.SphereGeometry(0.181, 8, 5), new T.MeshBasicMaterial())
          light.position.set(X, 3.85 - i * 0.45, Z)
          lens.push(light)
          group.add(light)
        }
        this.lights.push({ lens, e: o.e, group })
      } else if (kind === 'motor') {
        for (let s of [-1, 1]) {
          box(0, 0.283, s * 0.65, 0.17, 0.56, 0.57, 0x232731)
          box(0, 0.29, s * 0.65, 0.19, 0.34, 0.36, 0x9b9b92)
        }
        box(0, 0.49, 0, 0.36, 0.34, 0.95, 0x3f4954)
        box(0, 0.74, -0.31, 0.38, 0.36, 0.51, 0xa43034)
        box(0, 0.8, 0.32, 0.4, 0.14, 0.7, 0x232328)
        box(0, 0.68, -0.65, 0.1, 0.82, 0.09, 0xbfc1c3)
        box(0, 1.04, -0.65, 0.77, 0.07, 0.06, 0x1c2224)
        box(0, 0.88, -0.73, 0.25, 0.23, 0.09, 0xf7eade)
      } else if (kind === 'park') {
        for (let side of [-1, 1]) box(side * 4, 1.945, 0, 0.42, 4.05, 0.55, 0xcba573)
        box(0, 4, 0, 9.1, 0.7, 0.6, 0x2b5b45)
        let texture = uv(26)
        wall(shop, ...at(-2.25, 0.34), ...at(2.25, 0.34), 3.3, 5.3, white, texture)
        box(0, -0.016, -39, 5, 0.035, 80, 0xc2ae83)
      } else if (kind === 'bench') {
        box(0, 0.52, 0, 2.6, 0.17, 0.62, 0xaa6644)
        box(0, 0.96, -0.25, 2.6, 0.52, 0.12, 0xb16d48)
        for (let s of [-1, 1]) box(s * 0.93, 0.21, 0, 0.14, 0.53, 0.58, 0x2f403c)
      } else if (kind === 'cafe') {
        box(0, 0.48, 0, 0.1, 0.95, 0.1, 0x37322e)
        box(0, 0.98, 0, 0.93, 0.085, 0.76, 0xc18253)
        for (let s of [-1, 1]) {
          box(s * 0.78, 0.35, 0, 0.45, 0.7, 0.45, 0x644e39)
          box(s * 0.93, 0.87, 0, 0.085, 0.41, 0.45, 0x793f2e)
        }
        box(0, 1.78, 0, 0.055, 1.6, 0.055, 0xeee8d8)
        box(0, 2.5, 0, 2.7, 0.12, 1.68, 0xc95334)
        for (let k = -1; k <= 1; k++) box(k * 0.86, 2.51, 0, 0.36, 0.14, 1.7, 0xf7e7c9)
      } else if (['car', 'parking', 'fuel', 'car_repair'].includes(kind)) {
        let index = { car: 8, parking: 10, fuel: 3, car_repair: 7 }[kind]
        box(0, 1.73, 0, 0.11, 3.42, 0.11, 0x61626b)
        if (kind === 'fuel') {
          box(0, 1, 0, 1.4, 1.9, 0.9, 0xdb4b2c)
          box(0, 1.45, 0, 1.44, 0.63, 0.94, 0xf6ebd7)
          box(0, 1.45, 0.47, 0.96, 0.35, 0.03, 0x162332)
          box(0, 3.56, 0, 5.6, 0.44, 2.1, 0xca3727)
          box(0, 3.7, 0, 5.61, 0.11, 2.12, 0xffdb68)
        } else {
          let tex = uv(index)
          tex[1] = tex[3] - 0.04
          wall(shop, ...at(-1.94), ...at(1.94), 2.71, 3.42, white, tex)
        }
      } else if (kind === 'block') {
        box(0, 0.38, 0, o.w * 2, 0.8, 0.56, 0xdb462e)
        for (let i = -o.w + 0.3; i < o.w; i += 1.05) box(i, 0.41, 0, 0.46, 0.48, 0.59, 0xf2ebdd)
      } else {
        box(0, 2.67, 0, 4.3, 0.22, 1.54, kind === 'taxi' ? 0xffb100 : 0x208b91)
        box(0, 0.56, 0, 3.15, 0.13, 0.62, 0x597b7c)
        for (let s of [-1, 1]) box(s * 1.7, 1.3, 0, 0.1, 2.66, 0.12, 0x565f5c)
      }
    }
    for (let [key, b] of Object.entries(all))
      if (b.p.length) {
        let obj = b.geo(this.mat[key])
        if (key === 'road' || key === 'mark') obj.castShadow = false
        group.add(obj)
      }
  }
  update(p, range, time) {
    for (let cell of this.cells.values()) {
      let visible = (p.x - cell.x) ** 2 + (p.z - cell.z) ** 2 < (range + 70) ** 2
      if (!cell.group && visible) this.generate(cell)
      if (cell.group && !visible && (p.x - cell.x) ** 2 + (p.z - cell.z) ** 2 > (range + 305) ** 2) {
        this.group.remove(cell.group)
        this.lights = this.lights.filter((l) => l.group !== cell.group)
        for (let c of cell.group.children) {
          c.geometry.dispose()
          if (c.geometry.type === 'SphereGeometry') c.material.dispose()
        }
        cell.group = null
      }
      if (cell.group) cell.group.visible = visible
    }
    for (let s of this.lights)
      if (s.group.visible)
        s.lens.forEach((l, i) =>
          l.material.color.setHex(phase(s.e, time) === i ? [0xff2211, 0xffac10, 0x3aff82][i] : 0x25282b),
        )
  }
}
