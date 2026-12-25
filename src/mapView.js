import { dialog, btn, at } from './menu.js'
import { marks } from './navigation.js'
import { clamp } from './network.js'
export const mapHTML = (L, locked, free) =>
  dialog(
    L('نقشه تهران', 'Tehran map'),
    '<div class="mapview"><canvas id="fullmap" width="1450" height="1250"></canvas><aside><p>' +
      L(
        locked
          ? 'برای تغییر مقصد، مأموریت را لغو کن.'
          : 'برای مسیریابی روی خیابان کلیک کن. با چرخ ماوس زوم کن و با کشیدن نقشه جابه‌جا شو.',
        locked
          ? 'Cancel the active mission to change route.'
          : 'Click a road to route. Scroll to zoom and drag to pan.',
      ) +
      '</p><b id="length"></b>' +
      [
        '★  ' + L('بوستان هنرمندان', 'Artists Park'),
        '◆  ' + L('سنایی', 'Sanaei'),
        '◆  ' + L('کریمخان', 'Karim Khan'),
        '◆  ' + L('پل کریمخان', 'Karim Khan Bridge'),
        'G   ' + L('تعمیرگاه', 'Garage'),
        'F   ' + L('پمپ بنزین', 'Fuel station'),
        'D   ' + L('نمایشگاه', 'Dealership'),
        'P   ' + L('پارکینگ', 'Parking'),
      ]
        .map((x, i) => btn('poi:' + i, x, 'MapPin', 'bar'))
        .join('') +
      btn('go', L('رانندگی', 'Drive'), 'Navigation', 'gold') +
      (free && !locked ? btn('jump', L('شروع از مقصد', 'Start at destination'), 'MapPin', 'bar') : '') +
      btn('unroute', L('پاک کردن مسیر', 'Clear route'), 'X', 'bar') +
      '<a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a></aside></div>',
    'wide',
  )
export function mapUI(nav, p, locked, L) {
  let el = at('fullmap'),
    drag
  function draw() {
    nav.draw(el, p, false)
    at('length').textContent = nav.goal ? Math.round(nav.distance) + L(' متر', ' m') : ''
  }
  function goto(q) {
    if (!locked) nav.go(p, q)
    draw()
  }
  el.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY }
    el.setPointerCapture(e.pointerId)
  }
  el.onpointermove = (e) => {
    if (!drag) return
    nav.center.x -= (e.movementX * el.width) / el.clientWidth / nav.scale
    nav.center.z -= (e.movementY * el.height) / el.clientHeight / nav.scale
    draw()
  }
  el.onpointerup = (e) => {
    if (drag && Math.hypot(drag.x - e.clientX, drag.y - e.clientY) < 5)
      goto(nav.clicked(el, e.clientX, e.clientY))
    drag = null
  }
  el.onwheel = (e) => {
    e.preventDefault()
    let prev = nav.clicked(el, e.clientX, e.clientY)
    nav.zoom = clamp(nav.zoom * Math.exp(-e.deltaY * 0.0013), 1, 7)
    draw()
    let q = nav.clicked(el, e.clientX, e.clientY)
    nav.center.x += prev.x - q.x
    nav.center.z += prev.z - q.z
    draw()
  }
  nav.center = { x: -165, z: 20 }
  nav.zoom = 1
  draw()
  return (i) => {
    let spot =
      i < 4
        ? marks[i]
        : marks
            .filter((m) => m.t === 'GFDP'[i - 4])
            .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
    if (spot) goto(spot)
  }
}
