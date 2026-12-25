import {
  roads,
  buildings,
  parks,
  pois,
  dist,
  bounds,
  dest,
  route,
  angle,
  point,
  usable,
  segs,
} from './network.js'
import { icon } from './icons.js'
export const marks = [
  { x: 46.5, z: 584.4, t: '★', fa: 'بوستان هنرمندان', en: 'Artists Park' },
  { x: -101.2, z: -47.4, t: '◆', fa: 'خیابان سنایی', en: 'Sanaei St.' },
  { x: -424, z: 9.1, t: '◆', fa: 'کریمخان', en: 'Karim Khan' },
  { x: -171, z: 0.5, t: '◆', fa: 'پل کریمخان', en: 'Karim Khan Bridge' },
  ...pois
    .filter((p) => ['car_repair', 'fuel', 'car', 'parking'].includes(p.type))
    .map((p) => ({
      x: p.x,
      z: p.y,
      t: { car_repair: 'G', fuel: 'F', car: 'D', parking: 'P' }[p.type],
      fa: p.name,
      en: p.en || p.type,
    })),
]
const priority = (r) => (/سنایی|ایرانشهر|نجات|کریم خان|طالقانی|مطهری/.test(r.name) ? 100 : 0)
const named = roads
  .filter((r) => r.name && r.major && r.p.length > 1)
  .sort((a, b) => priority(b) - priority(a) + b.p.length - a.p.length)
const poly = (c, p) => {
  c.beginPath()
  for (let v of p) c.lineTo(v[0], v[1])
}
export class Navigator {
  constructor(L) {
    this.L = L
    this.center = { x: -165, z: 20 }
    this.zoom = 1
    let canvas = (this.base = document.createElement('canvas'))
    canvas.width = 2080
    canvas.height = 2540
    let c = canvas.getContext('2d')
    c.translate(1200, 1250)
    c.fillStyle = '#28333e'
    c.fillRect(-1200, -1250, 2080, 2540)
    c.fillStyle = '#313e49'
    for (let b of buildings) {
      poly(c, b.p)
      c.fill()
    }
    c.fillStyle = '#306455'
    for (let b of parks) {
      poly(c, b.p)
      c.fill()
    }
    c.lineCap = 'round'
    c.lineJoin = 'round'
    for (let edge of [1, 0])
      for (let r of roads) {
        c.strokeStyle = edge ? '#121e29' : r.major ? '#c9d6db' : '#7d919c'
        c.lineWidth = 2 * r.w + edge * 3
        poly(c, r.p)
        c.stroke()
      }
  }
  clear() {
    this.goal = null
    this.path = []
  }
  go(p, q) {
    this.goal = q.e ? q : dest(q.x, q.z)
    this.recalc(p)
  }
  recalc(p) {
    this.path = route(p, this.goal)
    this.distance = 0
    this.next = ''
    for (let i = 0; i < this.path.length - 1; i++) {
      let a = this.path[i],
        b = this.path[i + 1],
        c = this.path[i + 2]
      this.distance += dist(a, b)
      if (c && !this.next && dist(a, b) > 1 && dist(b, c) > 1) {
        let turn = angle(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x))
        if (Math.abs(turn) > 0.55)
          this.next =
            this.distance < 110
              ? turn > 0
                ? this.L('به راست بپیچ', 'Turn right')
                : this.L('به چپ بپیچ', 'Turn left')
              : this.L('مستقیم برو', 'Continue straight')
      }
    }
  }
  draw(el, p, small, traffic = []) {
    const c = el.getContext('2d'),
      w = el.width,
      h = el.height,
      mid = small ? p : this.center,
      k = small ? 1.72 : Math.min(w / 2050, h / 2530) * this.zoom
    this.scale = small ? this.scale : k
    c.fillStyle = '#101b26'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.scale(k, k)
    c.translate(-mid.x, -mid.z)
    c.drawImage(this.base, -1200, -1250)
    if (this.goal) {
      c.beginPath()
      for (let q of this.path) c.lineTo(q.x, q.z)
      c.strokeStyle = '#152225'
      c.lineJoin = 'round'
      c.lineCap = 'round'
      c.lineWidth = (small ? 13 : 14) / k
      c.stroke()
      c.strokeStyle = '#ffb817'
      c.lineWidth = (small ? 8 : 9) / k
      c.stroke()
    }
    const circle = (p, r, col) => {
      c.beginPath()
      c.arc(p.x, p.z, r / k, 0, 6.29)
      c.fillStyle = col
      c.fill()
    }
    for (let o of traffic) if (o.e) circle(o, small ? 3 : 2, '#e88452')
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    let slots = []
    for (let r of named) {
      let [x, z] = r.p[Math.floor(r.p.length / 2)],
        q = { x, z }
      if (small) {
        let near = r.p.find(
          (pt) => Math.hypot(pt[0] - p.x, pt[1] - p.z) < 82 && Math.hypot(pt[0] - p.x, pt[1] - p.z) > 24,
        )
        if (!near) continue
        x = near[0]
        z = near[1]
        q = { x, z }
        if (slots.length >= 2) break
      }
      if (
        Math.abs(x - mid.x) * k > w / 2 ||
        Math.abs(z - mid.z) * k > h / 2 ||
        slots.some((a) => dist(q, a) * k < 135)
      )
        continue
      slots.push(q)
      c.font = '800 ' + (small ? 19 : 23) / k + 'px Vazir,Arial'
      c.lineWidth = 5 / k
      c.strokeStyle = '#17212e'
      c.fillStyle = '#fff'
      let t = this.L(r.name, r.en || r.name)
      c.strokeText(t, x, z - 19 / k, 155 / k)
      c.fillText(t, x, z - 19 / k, 155 / k)
    }
    for (let a of marks) {
      if (small && dist(a, p) > 150) continue
      circle(a, small ? 13 : 17, a.t === 'F' ? '#cf713e' : a.t === '★' ? '#398961' : '#2f719f')
      c.font = 'bold ' + (small ? 17 : 22) / k + 'px Arial'
      c.fillStyle = 'white'
      c.fillText(a.t, a.x, a.z + 1 / k)
    }
    if (this.goal) {
      circle(this.goal, 16, '#12212c')
      circle(this.goal, 12, '#ffcb29')
      circle(this.goal, 5, '#182029')
    }
    c.translate(p.x, p.z)
    c.rotate(-p.yaw)
    c.scale(1 / k, 1 / k)
    c.beginPath()
    c.moveTo(0, -21)
    c.lineTo(14, 15)
    c.lineTo(0, 9)
    c.lineTo(-14, 15)
    c.closePath()
    c.lineWidth = 4
    c.strokeStyle = '#0b1b25'
    c.stroke()
    c.fillStyle = '#30e5f7'
    c.fill()
    c.restore()
  }
  clicked(el, x, y) {
    const b = el.getBoundingClientRect()
    return {
      x: this.center.x + (((x - b.left) / b.width - 0.5) * el.width) / this.scale,
      z: this.center.z + (((y - b.top) / b.height - 0.5) * el.height) / this.scale,
    }
  }
}
