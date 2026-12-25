import * as T from 'three'
import { dest, point, nearest, usable, angle, dist, clamp, heightAt } from './network.js'
import { dialog, btn } from './menu.js'
import { marks } from './navigation.js'
const tasks = [
  [
    'bread',
    'نون داغ',
    'Fresh bread',
    'Package',
    'تا نون سرد نشده، به نشانی زرد برس و توقف کن.',
    'Stop at the yellow marker before the bread gets cold.',
    18,
  ],
  [
    'taxi',
    'تاکسی دربست',
    'Private taxi',
    'CarFront',
    'مسافر را سوار کن و نرم بران.',
    'Pick up a passenger and drive smoothly.',
    48,
  ],
  [
    'parcel',
    'پیک محله',
    'City courier',
    'Package',
    'مرسوله را به یکی از محله‌های اطراف برسان.',
    'Drop off a parcel in a nearby street.',
    42,
  ],
  [
    'park',
    'جای پارک',
    'Parking',
    'SquareParking',
    'داخل کادر زرد، موازی خیابان بایست.',
    'Stop parallel to the road in the marked bay.',
    29,
  ],
  [
    'school',
    'آموزش رانندگی',
    'Driving school',
    'GraduationCap',
    'ترمز نرم، دنده عقب و توقف در کادر را تمرین کن.',
    'Brake gently, reverse, then park.',
    34,
  ],
  [
    'trial',
    'رکورد خیابان',
    'Time trial',
    'Timer',
    'از سه ایست بازرسی بدون ترافیک عبور کن.',
    'Pass three checkpoints without traffic.',
    55,
  ],
  [
    'tour',
    'قرار در پارک',
    'Meet at the park',
    'MapPin',
    'به ورودی بوستان هنرمندان در خیابان ایرانشهر برس.',
    'Stop on Iranshahr by Artists Park.',
    38,
  ],
]
const story = [
  [
    'bread',
    'صبح زود در ایرانشهر',
    'Early on Iranshahr',
    'عمو رضا کلید پرایدش را به تو داده. اولین سفارش محله نان سنگک برای کافه است.',
    'Uncle Reza lent you his Pride. Bring the café its first order of sangak bread.',
  ],
  [
    'parcel',
    'پاکت فراموش شده',
    'The missing envelope',
    'صاحب کافه بلیت‌های نمایش امشب را روی میز جا گذاشته. پاکت را به دست همکارش برسان.',
    'The café owner left tonight’s theatre tickets behind. Take the envelope to his colleague.',
  ],
  [
    'taxi',
    'مسافر عجول',
    'Running late',
    'یکی از بازیگرها تاکسی پیدا نکرده. سوارش کن و آرام بران تا متنش را مرور کند.',
    'An actor needs a ride. Keep it smooth so she can rehearse on the way.',
  ],
  [
    'tour',
    'شب افتتاحیه',
    'Opening night',
    'یک بلیت هم برای توست. کنار بوستان هنرمندان توقف کن تا به نمایش برسی.',
    'The final ticket is yours. Pull up by Artists Park in time for the show.',
  ],
]
const quotes = [
  'داداش کولر رو روشن کن، پختیم.',
  'از اون کوچه برو، من راه بلدم.',
  'داداش این صدای موتوره یا اگزوزه؟',
  'فقط یه دقیقه دوبله وایسا.',
  'کریمخان همیشه همین‌قدر شلوغه؟',
  'این ماشین رو چند خریدی؟',
  'به خدا دیروز این قیمت نبود.',
]
const targets = [
  [46, 584],
  [-110, -190],
  [-347, 268],
  [-590, -6],
  [67, 841],
  [-265, -603],
  [315, 102],
  [-937, 154],
]
function ahead(p, n) {
  let q = nearest(p, usable, true),
    e = q.e,
    t = q.t
  if (e.rev && Math.abs(angle(e.yaw - p.yaw)) > 1.6) {
    e = e.rev
    t = e.len - t
  }
  for (let j = 0; j < 90; j++) {
    if (e.len > n + t + 4) return { ...point(e, t + n, e.r.one ? 0 : e.r.w * 0.44), t: t + n, e, yaw: e.yaw }
    n = Math.max(n - (e.len - t), 6)
    t = 0
    let options = e.b.out.filter((f) => usable(f) && f.b !== e.a)
    options.sort((a, b) => Math.abs(angle(a.yaw - e.yaw)) - Math.abs(angle(b.yaw - e.yaw)))
    e = options[0] || e.rev
    if (!e) break
  }
  return dest(p.x, p.z + 40)
}
function stripe(g, x, z, w, l, c) {
  let o = new T.Mesh(new T.BoxGeometry(w, 0.045, l), new T.MeshBasicMaterial({ color: c }))
  o.position.set(x, 0, z)
  g.add(o)
}
export class Jobs {
  constructor(d, nav, L, say, money) {
    this.data = d
    this.nav = nav
    this.L = L
    this.say = say
    this.money = money
    this.active = null
    this.tapes = [
      [13, 178],
      [-109, -332],
      [46, 582],
      [-648, -5],
      [70, 885],
      [-300, -584],
    ].map(([x, z]) => dest(x, z))
  }
  attach(scene) {
    const mat = new T.MeshBasicMaterial({ color: 0xffc326 })
    this.icon = new T.Group()
    this.ring = new T.Mesh(new T.TorusGeometry(3.1, 0.11, 6, 32), mat)
    this.ring.rotation.x = Math.PI / 2
    this.pin = new T.Mesh(new T.ConeGeometry(0.65, 1.35, 5), mat)
    this.pin.rotation.x = Math.PI
    this.icon.add(this.ring, this.pin)
    scene.add(this.icon)
    this.icon.visible = false
    this.bay = new T.Group()
    for (let s of [-1, 1]) {
      stripe(this.bay, 1.52 * s, 0, 0.12, 6.6, 0xffcf28)
      stripe(this.bay, 0, 3.26 * s, 3.08, 0.1, 0xffcf28)
    }
    this.icon.add(this.bay)
    this.tapes.forEach((q, i) => {
      let g = (q.g = new T.Group())
      let tape = new T.Mesh(new T.BoxGeometry(0.9, 0.54, 0.18), new T.MeshBasicMaterial({ color: 0x17e0dd }))
      g.add(tape)
      for (let x of [-0.21, 0.21]) {
        let o = new T.Mesh(
          new T.CylinderGeometry(0.105, 0.105, 0.22, 12),
          new T.MeshBasicMaterial({ color: 0x132035 }),
        )
        o.rotation.x = Math.PI / 2
        o.position.x = x
        g.add(o)
      }
      scene.add(g)
      g.visible = !this.data.tapes.includes(i)
      g.position.set(q.x, 1, q.z)
    })
  }
  menu() {
    const L = this.L,
      d = this.data,
      chapter = story[d.chapter || 0]
    let part = chapter
      ? btn(
          'story',
          L('فصل ', 'Chapter ') + ((d.chapter || 0) + 1) + '  •  ' + L(chapter[1], chapter[2]),
          'BookOpen',
          'gold',
        ) +
        '<p>' +
        L(chapter[3], chapter[4]) +
        '</p>'
      : '<h3>' +
        L('پایان قصهٔ ایرانشهر • پاداش افتتاحیه را گرفتی', 'Iranshahr complete • Opening night bonus earned') +
        '</h3>'
    return dialog(
      L('مأموریت‌های تهران', 'Tehran missions'),
      (d.mode === 'career' ? part : '') +
        '<p>' +
        L('سفرهای موفق', 'Completed') +
        '  ' +
        d.trips +
        '　 •　' +
        L('کاست‌ها', 'Cassettes') +
        '  ' +
        d.tapes.length +
        ' / ' +
        this.tapes.length +
        '　 •　' +
        (d.mode === 'career' ? this.money(d.money) : L('رانندگی آزاد', 'Free drive')) +
        '</p><div class="tasks">' +
        tasks
          .map(([id, fa, en, ic, desc, de, r]) =>
            btn(
              'job:' + id,
              '<strong>' +
                L(fa, en) +
                '</strong><small>' +
                L(desc, de) +
                '</small><b>' +
                this.money(r * 1e6) +
                '</b>',
              ic,
              'bar',
            ),
          )
          .join('') +
        btn('watch', L('تماشای ترافیک', 'Observe traffic'), 'Eye', 'bar') +
        btn('photo', L('عکاسی', 'Photography'), 'Camera', 'bar') +
        '</div>' +
        (this.active ? btn('cancel', L('لغو مأموریت', 'Cancel mission'), 'X', 'bar') : '') +
        btn('back', L('بازگشت', 'Back'), 'Check', 'gold'),
      'wide',
    )
  }
  begin(id, p) {
    let narrative = id === 'story'
    if (narrative) id = story[this.data.chapter || 0][0]
    let a = tasks.find((t) => t[0] === id),
      far = targets.filter(([x, z]) => Math.hypot(p.x - x, p.z - z) > 210)
    let q = far[this.data.trips % far.length]
    let stages =
      id === 'trial'
        ? [ahead(p, 80), ahead(p, 190), ahead(p, 335)]
        : id === 'taxi'
          ? [ahead(p, 35), dest(...q)]
          : id === 'parcel'
            ? [dest(...q)]
            : id === 'tour'
              ? [dest(46, 584)]
              : [ahead(p, id === 'bread' ? 45 : id === 'park' ? 55 : 32)]
    this.active = { id, narrative, a, stages, i: 0, time: 0, rough: 0, meters: 0, max: 0 }
    this.nav.go(p, stages[0])
    this.say(this.L(a[4], a[5]))
  }
  cancel() {
    this.active = null
    this.nav.clear()
  }
  get parking() {
    return this.active?.id === 'park' || (this.active?.id === 'school' && this.active.i === 1)
  }
  tick(p, dt, t) {
    const n = this.nav,
      d = this.data,
      L = this.L,
      j = this.active
    this.icon.visible = !!n.goal
    this.tapes.forEach((q, i) => {
      if (!q.g.visible) return
      q.g.rotation.y = t * 1.6
      q.g.position.y = 1.05 + Math.sin(t * 3) * 0.25
      if (dist(p, q) < 3.45) {
        q.g.visible = false
        d.tapes.push(i)
        this.say(L('کاست پیدا شد! رنگ فیروزه‌ای آزاد شد.', 'Cassette found! Turquoise unlocked.'))
      }
    })
    if (!n.goal) return ''
    let g = n.goal,
      v = Math.abs(p.speed),
      gap = dist(p, g),
      park = this.parking
    this.icon.position.set(g.x, g.e.r.deck ? heightAt(g.x) + 0.12 : 0.12, g.z)
    this.icon.rotation.y = g.e.yaw
    this.pin.position.y = 3.7 + Math.sin(t * 3) * 0.24
    this.bay.visible = !!park
    this.ring.visible = !park
    if (!j) {
      if (gap < 7 && Math.abs(p.level - this.icon.position.y) < 2) {
        n.clear()
        this.say(L('به مقصد رسیدی', 'Destination reached'))
      }
      return ''
    }
    j.time += dt
    j.meters += v * dt
    j.rough += dt * (Math.max(0, Math.abs(p.accel) - 4) + p.skid * 2)
    j.max = Math.max(j.max, v)
    let id = j.id,
      trial = id === 'trial',
      school = id === 'school'
    let valid = gap < (trial ? 10 : 7) && (trial || v < 1) && Math.abs(p.level - this.icon.position.y) < 2
    let hint = L('روی نشان زرد توقف کن', 'Stop at the marker')
    if (id === 'taxi') hint = j.i ? L('مسافر را به مقصد برسان', 'Drop off') : L('مسافر را سوار کن', 'Pick up')
    if (trial)
      hint = j.i + 1 + ' / 3   •   ' + j.time.toFixed(1) + ' s' + (d.best ? '   ★ ' + d.best.toFixed(1) : '')
    if (id === 'bread')
      hint = L('تحویل نان', 'Bread delivery') + '  •  ' + Math.max(0, 35 - Math.floor(j.time)) + ' s'
    if (school && !j.i) {
      hint = L('تا ۱۵ کیلومتر بر ساعت شتاب بگیر و آرام بایست', 'Reach 15 km/h and brake gently')
      valid = valid && j.max > 4.14 && Math.abs(p.accel) < 2
    }
    if (park) {
      const side = Math.abs((p.x - g.x) * g.e.dz - (p.z - g.z) * g.e.dx),
        yaw = Math.abs(Math.sin(p.yaw - g.e.yaw)),
        max = clamp(1.05 - (d.records.park || 0) * 0.09, 0.57, 1.05)
      valid = side < max && gap < 2 && yaw < 0.23 && v < 0.37 && (!school || p.reverse)
      hint = school
        ? L('دنده عقب تا کادر زرد', 'Reverse into the bay')
        : L('موازی خط زرد پارک کن', 'Park parallel to the yellow lines')
    }
    if (valid) {
      if (school && j.i === 0) {
        let q = point(g.e, Math.max(1, g.t - 10))
        j.stages.push({ ...q, t: Math.max(1, g.t - 10), e: g.e })
      }
      if (++j.i < j.stages.length) {
        n.go(p, j.stages[j.i])
        if (id === 'taxi')
          this.say(L(quotes[d.trips % quotes.length], 'Take the next alley, I know a shortcut!'))
      } else {
        let bonus =
          id === 'taxi'
            ? Math.max(-15, Math.min(18, j.meters * 0.022 - j.rough * 1.55 - j.time * 0.055))
            : id === 'bread' && j.time > 35
              ? -8
              : trial
                ? Math.max(0, 30 - j.time * 0.4)
                : 0
        let amount = Math.round((j.a[6] + bonus) * 1e6)
        if (j.narrative) {
          d.chapter = (d.chapter || 0) + 1
          amount += d.chapter === story.length ? 100e6 : 10e6
        }
        d.money += amount
        d.trips++
        d.records[id] = (d.records[id] || 0) + 1
        if (trial) d.best = Math.min(j.time, d.best || 1e6)
        this.say(
          L('مأموریت انجام شد', 'Mission complete') +
            '   •   ' +
            this.money(amount) +
            (trial ? '   •   ' + j.time.toFixed(1) + ' s' : ''),
          4800,
        )
        this.cancel()
        return ''
      }
    }
    return L(j.a[1], j.a[2]) + '   •   ' + hint
  }
}
