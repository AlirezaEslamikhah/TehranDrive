import map from './tehran.json' with { type: 'json' }
export const { roads, buildings, parks, pois, bounds } = map
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
  mix = (a, b, t) => a + (b - a) * t,
  angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export const nodes = new Map(),
  edges = [],
  segs = []
const ramps = [1436641690, 682430207, 684081256, 688365789, 161072044, 161072045]
export const heightAt = (x) => clamp(Math.min((x + 362) / 156, (249 - x) / 157), 0, 1) * 5.4
function node([x, z]) {
  let k = x + ',' + z
  if (!nodes.has(k)) nodes.set(k, { x, z, k, out: [], inc: [], links: new Set() })
  return nodes.get(k)
}
for (let r of roads) {
  r.major = ['primary', 'tertiary', 'secondary', 'trunk'].includes(r.type)
  r.w = r.lanes
    ? Math.min(6.9, r.lanes * 1.62 + 0.45)
    : r.major
      ? r.one
        ? 3.55
        : 5
      : r.type === 'service'
        ? 2.25
        : r.one
          ? 2.85
          : 3.5
  r.deck = ramps.includes(r.id)
  for (let i = 1; i < r.p.length; i++) {
    let a = node(r.p[i - 1]),
      b = node(r.p[i]),
      len = dist(a, b)
    if (!len) continue
    function add(a, b, dir) {
      let dx = (b.x - a.x) / len,
        dz = (b.z - a.z) / len,
        e = { a, b, len, dx, dz, r, dir, yaw: Math.atan2(-dx, -dz) }
      a.out.push(e)
      b.inc.push(e)
      a.links.add(b)
      b.links.add(a)
      edges.push(e)
      return e
    }
    let e = add(a, b, 1)
    segs.push(e)
    if (!r.one) {
      e.rev = add(b, a, -1)
      e.rev.rev = e
    }
  }
}
export function project(p, e) {
  let t = clamp((p.x - e.a.x) * e.dx + (p.z - e.a.z) * e.dz, 0, e.len)
  let q = point(e, t)
  return { ...q, t, d: dist(p, q), e }
}
export function point(e, t, offset = 0) {
  return { x: e.a.x + e.dx * t - e.dz * offset, z: e.a.z + e.dz * t + e.dx * offset }
}
export function nearest(p, filter = null, heading = false) {
  let best = 1e12,
    res
  for (let e of segs) {
    if (filter && !filter(e)) continue
    let x = p.x - e.a.x,
      z = p.z - e.a.z,
      t = clamp(x * e.dx + z * e.dz, 0, e.len),
      d = (x - t * e.dx) ** 2 + (z - t * e.dz) ** 2
    if (heading && e.r.deck && heightAt(p.x) > 1 && p.level < 1) d += 150
    if (d < best) {
      best = d
      res = e
    }
  }
  return project(p, res)
}
export const origin = segs.find((e) => e.r.id === 463518869)
function flood(rev) {
  let seen = new Set([origin.a])
  for (let n of seen) for (let e of rev ? n.inc : n.out) seen.add(rev ? e.a : e.b)
  return seen
}
const from = flood(false),
  to = flood(true)
for (let n of nodes.values()) n.core = from.has(n) && to.has(n)
export const usable = (e) => e.a.core && e.b.core
export const dest = (x, z) => nearest({ x, z }, usable)
export function route(start, goal) {
  const s = nearest(start, usable, true),
    g = goal.e ? goal : dest(goal.x, goal.z)
  let open = new Set(),
    cost = new Map(),
    prev = new Map()
  function push(v, d, b) {
    if (!cost.has(v) || cost.get(v) > d) {
      cost.set(v, d)
      prev.set(v, b)
      open.add(v)
    }
  }
  push(s.e.b, s.e.len - s.t, null)
  if (s.e.rev || s.t < 0.02) push(s.e.a, s.t, null)
  if (s.e === g.e && (g.t >= s.t || s.e.rev)) return [s, g]
  let end = null,
    total = Infinity
  while (open.size) {
    let v,
      score = Infinity
    for (let n of open) {
      let f = cost.get(n) + dist(n, g)
      if (f < score) {
        score = f
        v = n
      }
    }
    if (score >= total) break
    open.delete(v)
    if (v === g.e.a || (v === g.e.b && (g.e.rev || g.e.len - g.t < 0.02))) {
      total = score
      end = v
      break
    }
    for (let e of v.out) if (e.b.core) push(e.b, cost.get(v) + e.len, v)
  }
  let points = [g]
  while (end) {
    points.push(end)
    end = prev.get(end)
  }
  return [s, ...points.reverse()]
}
export const signals = []
for (let n of nodes.values()) {
  let major = n.inc.some((e) => e.r.major)
  if (
    n.inc.length &&
    ((major && n.links.size >= 4) ||
      pois.some((p) => p.type === 'traffic_signals' && Math.hypot(n.x - p.x, n.z - p.y) < 3))
  ) {
    n.signal = true
    signals.push(n)
  }
}
export function phase(e, time) {
  let ew = Math.abs(e.dx) > Math.abs(e.dz),
    t = (time + (ew ? 12 : 0)) % 24
  return t < 9.8 ? 2 : t < 11 ? 1 : 0
}
export const spawn = { ...point(origin, 22, 1.35), yaw: origin.yaw }
