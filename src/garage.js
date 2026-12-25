import * as T from 'three'
import { cars, makeCar } from './vehicles.js'
import { shadow } from './traffic.js'
import { stats } from './physics.js'
import { btn, at } from './menu.js'
import { field, drop } from './controls.js'
import { clamp } from './network.js'
const tunes = ['engine', 'brakes', 'tires', 'sport', 'gearbox', 'turbo']
const market = [
  'فقط یه لکه رنگ داره',
  'ماشین خانم دکتر بوده',
  'موتور پلمپ، زیر پا نرم',
  'فقط مصرف شخصی',
  'جمعه‌ها تا نونوایی رفته',
  'بوقش از روز اول سالمه!',
]
export function offer(c) {
  let i = cars.indexOf(c),
    mileage = 13000 + ((i * 20759) % 176000),
    condition = 94 - ((i * 17) % 27)
  return {
    mileage,
    condition,
    year: 1404 - ((i * 7) % 17),
    paint: condition - 4,
    owners: 1 + (i % 4),
    text: market[i % market.length],
    price: Math.round((c.price * (0.71 - mileageDiscount(mileage))) / 1e5) * 1e5,
  }
}
const mileageDiscount = (n) => n / 1500000
export function disposeCar(g) {
  g?.traverse((o) => {
    if (o.isMesh && o.material.opacity !== 0.56) {
      o.geometry.dispose()
      o.material.map?.dispose()
      o.material.dispose()
    }
  })
}
export class Garage {
  constructor(display, data, L, money, say) {
    Object.assign(this, { display, data, L, money, say })
    const scene = (this.scene = new T.Scene())
    scene.background = new T.Color(0x101c29)
    scene.fog = new T.Fog(0x172330, 14, 38)
    scene.environment = display.reflection || null
    this.cam = new T.PerspectiveCamera(38, 1, 0.08, 90)
    let light = new T.DirectionalLight(0xffead2, 2.45)
    light.position.set(-5, 8, -5)
    let rim = new T.DirectionalLight(0x8bc6ff, 2)
    rim.position.set(6, 2, 4)
    scene.add(light, rim, new T.HemisphereLight(0xf3f8ff, 0xa1a5b7, 2))
    let floor = new T.Mesh(
      new T.CylinderGeometry(18, 18, 0.4, 64),
      new T.MeshStandardMaterial({ color: 0x263744, roughness: 0.38 }),
    )
    floor.position.y = -0.225
    scene.add(floor)
    for (let i = 0; i < 3; i++) {
      const ring = new T.Mesh(
        new T.RingGeometry(3.4 + i * 0.25, 3.43 + i * 0.25, 90),
        new T.MeshBasicMaterial({ color: i === 0 ? 0xffc236 : 0x738395, side: T.DoubleSide }),
      )
      ring.rotation.x = -1.571
      ring.position.y = -0.005
      scene.add(ring)
    }
    for (let i = -6; i <= 6; i++) {
      let b = new T.Mesh(
        new T.BoxGeometry(0.09, 10, 0.12),
        new T.MeshBasicMaterial({ color: i % 4 ? 0x8093a6 : 0xffcf35 }),
      )
      b.position.set(i * 1.7, 4.9, 6.8)
      b.rotation.z = -0.35
      scene.add(b)
    }
    this.rot = 0.76
    this.last = 0
  }
  pick(i, garage = false) {
    this.index = (i + cars.length) % cars.length
    this.c = cars[this.index]
    this.garage = garage
    this.o = { ...this.data.parts[this.c.id] }
    this.refresh()
  }
  refresh() {
    let c = this.c
    if (this.car) {
      this.scene.remove(this.car)
      disposeCar(this.car)
    }
    this.car = makeCar(c, this.o)
    this.car.add(shadow(c))
    this.scene.add(this.car)
    this.car.userData.update({ lights: true, damage: this.data.condition[c.id] || 0 })
    this.rot = 0.69
  }
  render(dt, drag) {
    let camera = this.cam,
      dis = this.display
    if (!drag) this.rot += dt * 0.29
    this.car.rotation.y = this.rot
    camera.aspect = innerWidth / innerHeight
    camera.setViewOffset(innerWidth, innerHeight, this.L(1, -1) * innerWidth * 0.18, 0, innerWidth, innerHeight)
    let dist = Math.max(6.4, this.c.length * 1.72) * Math.max(1, 1.66 / camera.aspect)
    camera.position.set(0, dist * 0.363, -dist)
    camera.lookAt(0, this.c.height * 0.51, 0)
    camera.updateProjectionMatrix()
    ;(dis.gpu || dis.cpu).render(this.scene, camera, {
      dir: new T.Vector3(-0.42, 0.76, -0.5),
      ambient: 0.77,
      sun: 0.52,
      top: '#07101c',
      sky: '#182b3a',
    })
  }
  get free() {
    return this.data.mode === 'free'
  }
  get owned() {
    return this.free || this.data.own.includes(this.c.id)
  }
  cost() {
    if (this.free) return 0
    let prev = this.data.parts[this.c.id] || {},
      sum = 0
    for (let k of Object.keys(this.o))
      if (prev[k] !== this.o[k]) sum += tunes.includes(k) ? (this.o[k] ? 5e6 : 0) : 750000
    return sum
  }
  spend(x) {
    if (!this.free && this.data.money < x) {
      this.say(this.L('موجودی کافی نیست', 'Not enough funds'))
      return false
    }
    if (!this.free) this.data.money -= x
    return true
  }
  commit() {
    const d = this.data,
      c = this.c
    if (!this.owned || !this.spend(this.cost())) return false
    d.car = c.id
    d.parts[c.id] = { ...this.o }
    return true
  }
  transaction(a) {
    let c = this.c,
      d = this.data,
      u = offer(c)
    if (a === 'repair' && this.owned && this.spend(this.repair())) d.condition[c.id] = 0
    if (a === 'sell' && d.own.includes(c.id) && d.own.length > 1) {
      d.money += this.resale()
      d.own = d.own.filter((id) => id !== c.id)
      if (d.car === c.id) d.car = d.own[0]
      delete d.parts[c.id]
    }
    if (!this.owned && (a === 'used' || a === 'buy') && this.spend(a === 'buy' ? c.price : u.price)) {
      d.own.push(c.id)
      d.condition[c.id] = a === 'buy' ? 0 : 1 - u.condition / 100
      d.fuel[c.id] = 1
      this.say(this.L('به گاراژ اضافه شد', 'Added to garage'))
    }
    this.refresh()
  }
  resale() {
    return Math.round(this.c.price * 0.51 * (1 - (this.data.condition[this.c.id] || 0)))
  }
  repair() {
    return Math.round((this.data.condition[this.c.id] || 0) * this.c.price * 0.12)
  }
  stats() {
    let c = this.c,
      x = stats(c, this.o),
      y = stats(c, this.data.parts[c.id] || {}),
      L = this.L
    return [
      [L('اسب بخار', 'HP'), x.power, y.power],
      [L('چسبندگی', 'Grip'), Math.round(x.grip * 100), Math.round(y.grip * 100)],
      [L('ترمز', 'Brakes'), x.braking, y.braking],
      [L('تعویض دنده', 'Shift'), x.shift + 's', y.shift + 's'],
    ]
      .map(
        ([t, n, old]) =>
          '<div><small>' + t + '</small><b>' + (old !== n ? '<del>' + old + '</del> ' : '') + n + '</b></div>',
      )
      .join('')
  }
  html() {
    let { data: d, c, o, L, money } = this,
      used = offer(c),
      owned = this.owned,
      id = c.id,
      custom = this.garage && owned
    const list = cars.map((a) => L(a.fa, a.name) + (this.free ? '' : d.own.includes(a.id) ? ' ✓' : ''))
    const f = (k, a, b, type = 'checkbox', def = false, extra = '') =>
      field(k, L(a, b), o[k] ?? def, type, extra)
    let controls =
      '<h3>' +
      L('بدنه و کابین', 'Exterior and interior') +
      '</h3><div class="paint">' +
      ['#f7f3e9', '#313339', '#d3c9ba', '#bb2c38', '#22407a', '#daa031', ...(d.tapes.length ? ['#00d2cf'] : [])]
        .map(
          (col) =>
            '<button aria-label="' +
            col +
            '" style="background:' +
            col +
            '" data-go="color:' +
            col +
            '"></button>',
        )
        .join('') +
      '</div>' +
      f('color', 'رنگ بدنه', 'Paint', 'color', c.color) +
      f('interior', 'رنگ صندلی', 'Interior', 'color', '#30291f') +
      f('headlight', 'رنگ چراغ', 'Headlight', 'color', '#fff2ce') +
      drop(
        'finish',
        L('پوشش', 'Finish'),
        o.finish === 'matte' ? 1 : 0,
        L(['متالیک', 'مات'], ['Metallic', 'Matte']),
      ) +
      drop(
        'rims',
        L('رینگ', 'Rims'),
        o.rims || 0,
        L(['ساده', 'پنج پر', 'اسپرت'], ['Stock', 'Five spoke', 'Sport']),
      ) +
      f('wheelSize', 'اندازه چرخ', 'Wheel size', 'range', 1, 'min=".91" max="1.09" step=".01"') +
      f('tint', 'دودی شیشه', 'Tint', 'range', 0.55, 'min="0" max="1" step=".05"') +
      f('suspension', 'ارتفاع', 'Height', 'range', 0, 'min="-.05" max=".07" step=".01"') +
      f('plate', 'پلاک هفت رقمی', 'Plate digits', 'text', '2746311', 'inputmode="numeric" maxlength="7"') +
      f('spoiler', 'بال عقب', 'Spoiler') +
      f('bumper', 'سپر اسپرت', 'Bumper') +
      f('sticker', 'برچسب تهران', 'Sticker') +
      f('exhaust', 'اگزوز', 'Exhaust') +
      '<h3>' +
      L('ارتقا', 'Performance') +
      '</h3>' +
      tunes
        .map((k, i) =>
          f(
            k,
            ['تقویت موتور', 'ترمز', 'لاستیک', 'فنربندی', 'گیربکس', 'توربو'][i],
            ['Engine', 'Brakes', 'Tires', 'Suspension', 'Gearbox', 'Turbo'][i],
          ),
        )
        .join('')
    let marketHtml =
      '<div class="used"><h3>' +
      L('آگهی محلی', 'Used listing') +
      '</h3><p>' +
      L(used.text, 'One small spot of paint. Runs nicely.') +
      '</p><p>' +
      L('مدل ', 'Year ') +
      used.year +
      '　 •　' +
      used.mileage.toLocaleString() +
      ' km</p><p>' +
      L('سلامت فنی ', 'Mechanical ') +
      used.condition +
      '%　' +
      L('رنگ ', 'Paint ') +
      used.paint +
      '%　' +
      L('مالک ', 'Owners ') +
      used.owners +
      '</p></div>' +
      btn('used', L('خرید کارکرده • ', 'Buy used • ') + money(used.price), 'ShoppingBag', 'gold') +
      btn('buy', L('خرید صفر • ', 'Buy new • ') + money(c.price), 'Star', 'bar')
    return (
      '<section class="showroom"><div class="carname"><small>' +
      String(this.index + 1).padStart(2, '0') +
      ' / ' +
      cars.length +
      '　　 ' +
      c.drive.toUpperCase() +
      '　 •　' +
      c.mass +
      ' KG</small><h2>' +
      L(c.fa, c.name) +
      '</h2><div>' +
      c.name.toUpperCase() +
      '</div></div><div class="showkeys">' +
      btn('prev', '', 'ChevronLeft') +
      btn('next', '', 'ChevronRight') +
      '</div></section><aside class="side panel"><header><h2>' +
      L(custom ? 'گاراژ' : 'انتخاب خودرو', custom ? 'Garage' : 'Vehicles') +
      '</h2>' +
      btn('back', '', 'X', 'close') +
      '</header>' +
      (!this.free ? '<h3>' + money(d.money) + '</h3>' : '') +
      drop('model', L('خودرو', 'Vehicle'), this.index, list) +
      '<div id="stats">' +
      this.stats() +
      '</div>' +
      (owned
        ? '<div class="options">' +
          (custom
            ? controls
            : '<p>' +
              L('سلامت خودرو', 'Condition') +
              '　' +
              Math.round(100 - (d.condition[c.id] || 0) * 100) +
              '%</p>') +
          btn('repair', L('تعمیر • ', 'Repair • ') + money(this.free ? 0 : this.repair()), 'Wrench', 'bar') +
          (!this.free && d.own.length > 1
            ? btn('offer', L('فروش • ', 'Sell • ') + money(this.resale()), 'Coins', 'bar')
            : '') +
          '</div>' +
          (!custom ? btn('custom', L('شخصی‌سازی', 'Customize'), 'Settings', 'bar') : '') +
          btn(
            'apply',
            L('انتخاب و رانندگی', 'Drive') + (this.cost() ? ' • ' + money(this.cost()) : ''),
            'Play',
            'gold',
          )
        : marketHtml) +
      '</aside>'
    )
  }
}
