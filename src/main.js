import { Garage, disposeCar } from './garage.js'
import { Jobs } from './missions.js'
import { mapHTML, mapUI } from './mapView.js'
import { Climate, hours } from './weather.js'
import { settings, controls, climate, drop, field } from './controls.js'
import * as T from 'three'
import { Display } from './renderer.js'
import { City } from './world.js'
import { Driver } from './physics.js'
import { cars, makeCar } from './vehicles.js'
import { Traffic, Pedestrians, shadow } from './traffic.js'
import { Rig, views, viewsEn } from './camera.js'
import { Mixer } from './audio.js'
import { read, save, presets } from './save.js'
import { Navigator, marks } from './navigation.js'
import { heightAt, dist, angle, spawn, clamp, dest, nearest, usable, point } from './network.js'
import { home, at, btn, dialog } from './menu.js'
import { createHud, updateHud, fmt } from './hud.js'
import { icon } from './icons.js'
const data = read(),
  s = data.settings,
  L = (a, b) => (s.lang === 'fa' ? a : b),
  money = (n) => Math.round(n).toLocaleString(L('fa-IR', 'en-US')) + L(' تومان', ' T')
let scene,
  screen,
  city,
  rig,
  driver,
  car,
  traffic,
  peds,
  world,
  sky,
  nav = new Navigator(L),
  audio = new Mixer(s),
  page = 'home',
  live = false,
  loading = false,
  toast,
  elapsed = 0,
  last = 0,
  keys = {},
  hold = false,
  blink = '',
  lights = null,
  high = false,
  slow = false,
  cam = 0,
  t = s.hour
const main = at('page'),
  hud = at('hud'),
  canvas = at('screen')
function say(msg, time = 2900) {
  clearTimeout(toast)
  at('notice').textContent = msg
  toast = setTimeout(() => (at('notice').textContent = ''), time)
}
const jobs = new Jobs(data, nav, L, say, money)
let poi,
  routeTime = 0,
  returnTo = null
function persist() {
  if (!save(data)) say(L('ذخیره محلی در دسترس نیست', 'Local saving unavailable'))
}
if (data.mode === 'career' && !data.own.includes(data.car)) data.car = data.own[0]
const spec = () => cars.find((c) => c.id === data.car) || cars[0]
function hit(f) {
  audio.play('crash', Math.min(1, 0.15 + f / 20))
  if (s.damage || data.mode === 'career')
    data.condition[data.car] = Math.min(0.95, (data.condition[data.car] || 0) + f * 0.008)
}
function install() {
  let c = spec(),
    opts = data.parts[c.id] || {}
  if (car) {
    scene.remove(car)
    disposeCar(car)
  }
  car = makeCar(c, opts)
  car.add(shadow(c))
  scene.add(car)
  if (!driver) driver = new Driver(c, opts, city.solid, hit)
  else driver.install(c, opts)
  rig.set(0)
  cam = 0
}
let onReady = null,
  showroom,
  watching = false,
  hidden = false,
  snapPending = false
function garageRender() {
  show('cars', showroom.html())
}
function initScreen() {
  if (screen) return
  screen = new Display(canvas, s)
  scene = screen.scene
  rig = new Rig(screen.camera)
  showroom = new Garage(screen, data, L, money, say)
  last = performance.now()
  requestAnimationFrame(loop)
}
function start() {
  if (loading) return
  audio.start()
  if (!city) {
    loading = true
    say(L('در حال آماده‌سازی خیابان‌ها…', 'Preparing streets…'))
    requestAnimationFrame(() =>
      setTimeout(async () => {
        try {
          await document.fonts.load('900 44px Vazir', 'تهران')
          initScreen()
          city = new City(scene, !!screen.cpu)
          traffic = new Traffic(scene, (...a) => audio.play(...a))
          peds = new Pedestrians(scene, city.walks)
          install()
          if (data.last) driver.reset(data.last)
          sky = new Climate(screen, city, s)
          jobs.attach(scene)
          loading = false
          live = true
          resume()
          last = performance.now()
          if (onReady) {
            onReady()
            onReady = null
          }
        } catch (e) {
          loading = false
          say(e.message)
          console.error(e)
        }
      }, 25),
    )
    return
  }
  live = true
  resume()
  if (onReady) {
    onReady()
    onReady = null
  }
}
function show(p, html) {
  say('')
  main.style.visibility = 'visible'
  at('rain').style.display = ['cars', 'home'].includes(p) ? 'none' : 'block'
  page = p
  keys = {}
  hud.style.display = 'none'
  main.innerHTML = html
  if (driver) audio.tick(false, driver, 0, 0)
}
function resume() {
  if (driver?.spec.id !== data.car) install()
  if (page === 'photo' || page === 'watch') rig.set(cam)
  watching = false
  hidden = false
  show('drive', '')
  hud.innerHTML = createHud(s, L)
  hud.style.display = 'block'
  say(
    L(
      'W حرکت   •   S ترمز و دنده عقب   •   Tab مأموریت‌ها',
      'W Drive   •   S Brake and reverse   •   Tab Missions',
    ),
    2200,
  )
}
function title() {
  live = false
  document.documentElement.dir = L('rtl', 'ltr')
  document.documentElement.lang = s.lang
  show('home', home(data, L))
}
let binding = null
function action(a) {
  if (loading) return
  if (a === 'map') {
    let p = driver || data.last || spawn
    show('map', mapHTML(L, !!jobs.active, data.mode === 'free'))
    poi = mapUI(nav, p, !!jobs.active, L)
  }
  if (a.startsWith('poi:')) poi(+a.split(':')[1])
  if (a === 'unroute') {
    if (!jobs.active) nav.clear()
    action('map')
  }
  if (a === 'go') start()
  if (a === 'jump' && data.mode === 'free' && !jobs.active) {
    if (!nav.goal) {
      say(L('اول مقصد را روی نقشه مشخص کن', 'Choose a destination first'))
      return
    }
    let q = nav.goal,
      e = q.e
    if (e.len < 13) {
      q = nearest(q, (a) => usable(a) && a.len > 13)
      e = q.e
    }
    let pos = {
      ...point(e, clamp(q.t, 6, e.len - 6), e.r.one ? 0 : e.r.w * 0.4),
      yaw: e.yaw,
      level: e.r.deck ? heightAt(q.x) : 0,
    }
    data.last = pos
    nav.clear()
    if (driver) {
      driver.reset(pos)
      rig.reset = true
    }
    start()
  }
  if (a === 'missions') show('missions', jobs.menu())
  if (a === 'story') {
    resume()
    jobs.begin('story', driver)
  }
  if (a === 'cancel') {
    jobs.cancel()
    resume()
  }
  if (a.startsWith('job:')) {
    resume()
    jobs.begin(a.split(':')[1], driver)
  }
  if (a === 'settings') show('settings', settings(s, L, t))
  if (a === 'help') show('help', controls(s, L))
  if (a.startsWith('bind:')) {
    binding = a.slice(5)
    say(L('کلید جدید را فشار بده', 'Press the new key'))
  }
  if (a === 'clear')
    show(
      'clear',
      dialog(
        L('پیشرفت بازی پاک شود؟', 'Erase your progress?'),
        btn('erase', L('پاک کردن', 'Erase'), 'RotateCcw', 'bar danger') +
          btn('back', L('انصراف', 'Cancel'), 'X', 'bar'),
      ),
    )
  if (a === 'erase') {
    driver = null
    localStorage.removeItem('khodro.stories.1')
    location.reload()
    return
  }

  if (a === 'play' || a === 'free' || a === 'career') {
    if (a !== 'play') {
      data.mode = a
      jobs.cancel()
    }
    if (data.mode === 'career' && !data.own.includes(data.car)) data.car = data.own[0]
    if (a === 'career')
      onReady = () => {
        say('')
        action('missions')
      }
    start()
  }
  if (a === 'home') {
    if (driver) data.last = { x: driver.x, z: driver.z, yaw: driver.yaw, level: driver.level }
    title()
  }
  if (a === 'back') live ? resume() : title()
  if (a === 'pause')
    show(
      'pause',
      dialog(
        L('توقف', 'Paused'),
        btn('back', L('ادامه بازی', 'Resume'), 'Play', 'gold') +
          btn('missions', L('مأموریت‌ها', 'Missions'), 'Flag', 'bar') +
          btn('cars', L('انتخاب خودرو', 'Vehicles'), 'CarFront', 'bar') +
          btn('garage', L('گاراژ', 'Garage'), 'Warehouse', 'bar') +
          btn('map', L('نقشه', 'Map'), 'Map', 'bar') +
          btn('settings', L('تنظیمات', 'Settings'), 'Settings', 'bar') +
          btn('help', L('راهنما', 'Controls'), 'Keyboard', 'bar') +
          btn('home', L('منوی اصلی', 'Main menu'), 'Map'),
      ),
    )
  if (a === 'lang') {
    s.lang = L('en', 'fa')
    title()
  }
  if (a === 'mute') {
    s.mute = !s.mute
    title()
  }
  if (a === 'full')
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen().catch(() => {})
  if (a === 'camera') {
    cam = (cam + 1) % 8
    rig.set(cam)
    say(L(views[cam], viewsEn[cam]))
  }
  if (a === 'reset') {
    driver.reset(elapsed - (driver.lastReset ?? -4) < 2 ? spawn : null)
    driver.lastReset = elapsed
    rig.reset = true
    say(L('بازگشت به خیابان', 'Back on road'))
  }
  if (a === 'cars' || a === 'garage') {
    initScreen()
    showroom.pick(cars.indexOf(spec()), a === 'garage')
    garageRender()
  }
  if (a === 'next' || a === 'prev') {
    showroom.pick(showroom.index + (a === 'next' ? 1 : -1), showroom.garage)
    garageRender()
  }
  if (a === 'custom') {
    showroom.garage = true
    garageRender()
  }
  if (a.startsWith('color:')) {
    showroom.o.color = a.slice(6)
    showroom.refresh()
    garageRender()
  }
  if (a === 'offer')
    show(
      'sell',
      dialog(
        L('خودرو فروخته شود؟', 'Sell this car?'),
        btn('sell', money(showroom.resale()), 'Coins', 'gold') + btn('cars', L('انصراف', 'Cancel'), 'X', 'bar'),
      ),
    )
  if (['repair', 'sell', 'used', 'buy'].includes(a)) {
    showroom.transaction(a)
    garageRender()
  }
  if (a === 'apply' && showroom.commit()) {
    if (driver) install()
    start()
  }
  if (a === 'use') {
    let spot = marks.filter((m) => ['F', 'D', 'G'].includes(m.t)).find((q) => dist(driver, q) < 41)
    if (spot?.t === 'G') action('garage')
    else if (spot?.t === 'D') action('cars')
    else if (spot?.t === 'F' || data.fuel[data.car] <= 0.01) {
      let cost = data.mode === 'free' ? 0 : Math.round((1 - (data.fuel[data.car] ?? 1)) * 1.6e6)
      if (data.money >= cost) {
        data.money -= cost
        data.fuel[data.car] = 1
        say(L('باک پر شد', 'Tank filled'))
      } else {
        data.fuel[data.car] = 0.13
        say(L('سوخت اضطراری', 'Emergency fuel'))
      }
    } else
      say(
        L(
          'برای خرید، تعمیر یا سوخت‌گیری به نشان D ،G یا F نزدیک شو',
          'Approach D, G or F to buy, repair or refuel',
        ),
      )
  }
  if (a === 'photo' || a === 'watch') {
    watching = a === 'watch'
    hidden = false
    rig.set(7)
    rig.zoom = watching ? 2.8 : 1.05
    rig.spin = watching ? 0.4 : 2.36
    rig.pitch = watching ? 0.42 : 0.03
    show(
      a,
      '<div class="photobar">' +
        (watching
          ? drop(
              'traffic',
              L('ترافیک', 'Traffic'),
              s.traffic,
              L(['خاموش', 'سبک', 'عادی', 'سنگین', 'اوج'], ['Off', 'Light', 'Normal', 'Heavy', 'Rush']),
            )
          : climate(s, L, t)) +
        btn('snap', L('عکس', 'Capture'), 'Camera', 'gold') +
        btn('hide', L('مخفی • U', 'Hide • U'), 'Eye') +
        btn('back', '', 'X') +
        '</div>',
    )
    say(
      L(
        'ماوس برای چرخش، WASD برای جابه‌جایی، U برای رابط، Enter برای عکس',
        'Drag to orbit, WASD to pan, U for HUD, Enter to capture',
      ),
    )
  }
  if (a === 'snap') snapPending = true
  if (a === 'hide') {
    hidden = !hidden
    main.style.visibility = hidden ? 'hidden' : 'visible'
  }

  if (a === 'horn') audio.play('horn', 0.75)
  if (a === 'lights') lights = !driver.lights
  if (a === 'high') high = !high
  if (['indL', 'indR', 'hazard'].includes(a)) blink = blink === a ? '' : a
  if (a === 'radio') {
    audio.station = (audio.station + 1) % (audio.loops.local ? 4 : 3)
    if (!audio.station) say(L('رادیو خاموش', 'Radio off'))
  }
  if (a === 'slow') {
    slow = !slow
    say(slow ? L('حرکت آهسته', 'Slow motion') : L('سرعت عادی', 'Normal speed'))
  }
  if (a === 'up' || a === 'down') driver.shift(a === 'up' ? 1 : -1)
  persist()
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('button[data-go]')
  if (b) action(b.dataset.go)
})
function select(b) {
  document.querySelectorAll('.choice').forEach((x) => x.classList.toggle('selected', x === b))
}
main.onpointerover = (e) => {
  let b = e.target.closest('.choice')
  if (b) select(b)
}
document.addEventListener('keydown', (e) => {
  let k = e.code
  if (binding) {
    e.preventDefault()
    if (k !== 'Escape') {
      let other = Object.keys(s.keys).find((n) => s.keys[n] === k)
      if (other) s.keys[other] = s.keys[binding]
      s.keys[binding] = k
      persist()
    }
    binding = null
    say('')
    action('help')
    return
  }
  if (['INPUT', 'SELECT'].includes(e.target.tagName) && k !== 'Escape' && !['photo', 'watch'].includes(page))
    return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  e.preventDefault()
  if (e.repeat) return
  if (page === 'home') {
    let list = [...document.querySelectorAll('.choice')],
      i = list.findIndex((x) => x.classList.contains('selected'))
    if (k === 'Enter' || k === 'Space') list[i]?.click()
    if (k === 'ArrowUp' || k === 'ArrowDown')
      select(list[(i + (k === 'ArrowUp' ? -1 : 1) + list.length) % list.length])
    return
  }
  if (k === 'Escape') return action(page === 'drive' ? 'pause' : 'back')
  const name = Object.keys(s.keys).find((a) => s.keys[a] === k)
  if (page === 'cars') {
    if (k === 'ArrowLeft' || k === 'ArrowRight') action(k === 'ArrowLeft' ? 'prev' : 'next')
    if (k === 'Enter') action('apply')
  }
  if (page === 'watch' || page === 'photo') {
    keys[k] = true
    if (k === 'KeyU') action('hide')
    if (k === 'Enter') action('snap')
    if (name === 'photo') action('back')
    return
  }
  if (page !== 'drive') {
    if (name === page || (name === 'garage' && page === 'cars')) action('back')
    return
  }
  keys[k] = true
  if (name && !['gas', 'back', 'left', 'right', 'clutch', 'hand'].includes(name)) action(name)
})
document.addEventListener('keyup', (e) => {
  keys[e.code] = false
})
onblur = () => {
  keys = {}
  hold = false
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && page === 'drive') action('pause')
})
addEventListener('pagehide', () => {
  if (driver) {
    data.last = { x: driver.x, z: driver.z, yaw: driver.yaw, level: driver.level }
    persist()
  }
})
onresize = () => screen?.resize(s)
canvas.onpointerdown = (e) => {
  hold = true
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointerup = () => (hold = false)
canvas.onpointermove = (e) => {
  if (hold) {
    if (page === 'cars') showroom.rot += e.movementX * 0.009
    else rig?.move(e.movementX, e.movementY)
  }
}
canvas.onwheel = (e) => {
  if (rig) rig.zoom = clamp(rig.zoom * Math.exp(e.deltaY * 0.001), 0.43, 3)
}
function input() {
  let on = (a) => +!!keys[s.keys[a]]
  let g
  try {
    g = navigator.getGamepads?.()[0]
  } catch {}
  const axis = g?.axes[0] || 0
  return {
    turn: on('left') - on('right') + (Math.abs(axis) > 0.13 ? -axis : 0),
    gas: on('gas') || g?.buttons[7]?.value || 0,
    back: on('back') || g?.buttons[6]?.value || 0,
    hand: on('hand') || g?.buttons[0]?.pressed,
    clutch: on('clutch'),
    manual: s.manual,
  }
}
let next = 0,
  saveAt = 0,
  frames = 0,
  fps = 0,
  fpsStart = 0,
  gear = 1,
  tick = false
function loop(now) {
  if (screen.cpu && !document.hidden && ['drive', 'cars', 'watch', 'photo'].includes(page)) {
    // A software surface has no swap chain. Pace it independently of GPU compositing.
    setTimeout(() => loop(performance.now()), page === 'drive' ? 13 : 30)
  } else requestAnimationFrame(loop)
  let raw = clamp((now - last) / 1000, 0.00001, 0.12)
  last = now
  if (page === 'cars') {
    showroom.render(raw, hold)
    return
  }
  if (page === 'photo' || page === 'watch') {
    let d = driver,
      up = (+!!keys.KeyW - !!keys.KeyS) * raw * 5,
      right = (+!!keys.KeyD - !!keys.KeyA) * raw * 5,
      a = rig.spin + d.yaw
    rig.fx += right * Math.cos(a) - up * Math.sin(a)
    rig.fz -= right * Math.sin(a) + up * Math.cos(a)
    rig.fy = clamp(rig.fy + raw * 4 * (+!!keys.KeyE - !!keys.KeyQ), -0.5, 28)
    if (watching) {
      elapsed += raw
      traffic.tick(raw, d, elapsed, s.traffic, sky.wet, sky.night)
      peds.tick(d, elapsed, s.people, sky.night)
      city.update(d, s.distance, elapsed)
    }
    sky.tick(d, t, elapsed)
    rig.follow(d, car, raw, elapsed, hold, true, [])
    screen.show(sky)
    if (snapPending) {
      snapPending = false
      let a = document.createElement('a'),
        tmp = document.createElement('canvas')
      tmp.width = canvas.width
      tmp.height = canvas.height
      let ctx = tmp.getContext('2d')
      ctx.drawImage(canvas, 0, 0)
      ctx.drawImage(at('rain'), 0, 0, tmp.width, tmp.height)
      a.download = 'Tehran_' + data.car + '_' + Date.now() + '.png'
      a.href = tmp.toDataURL()
      a.click()
    }
    return
  }
  if (page !== 'drive') return
  let dt = raw * (slow ? 0.31 : 1),
    d = driver
  elapsed += dt
  frames++
  if (now > fpsStart + 1000) {
    fps = Math.round((frames * 1000) / (now - fpsStart))
    frames = 0
    fpsStart = now
  }
  if (s.cycle) t = (t + dt * 0.01667) % 24
  sky.tick(d, t, elapsed)
  const k = input()
  if (s.fuel || data.mode === 'career') {
    let f = (data.fuel[data.car] = Math.max(
      0,
      (data.fuel[data.car] ?? 1) - dt * (Math.abs(d.speed) * 0.000052 + 0.000035),
    ))
    k.empty = f === 0
    if (!f && elapsed > saveAt) say(L('با F سوخت اضطراری بگیر', 'Press F for emergency fuel'))
  }

  traffic.tick(dt, d, elapsed, jobs.active?.id === 'trial' ? 0 : s.traffic, sky.wet, sky.night)
  d.nearby(traffic.active)
  let n = Math.ceil(dt * 85)
  for (let i = 0; i < n; i++) d.step(dt / n, k, sky.grip || 1)
  city.update(d, screen.cpu ? Math.min(180, s.distance) : s.distance, elapsed)
  peds.tick(d, elapsed, s.people, sky.night)
  const flash = elapsed % 1 < 0.5
  if (blink && tick !== flash) audio.play('tick', 0.45)
  if (gear !== d.gear) audio.play('shift', 0.3)
  gear = d.gear
  tick = flash
  Object.assign(d, {
    lights: lights ?? sky.night,
    high,
    left: flash && ['indL', 'hazard'].includes(blink),
    right: flash && ['indR', 'hazard'].includes(blink),
    damage: data.condition[d.spec.id] || 0,
    dt,
  })
  car.position.set(d.x, d.level + 0.026, d.z)
  car.rotation.set(d.pitch, d.yaw, d.roll, 'YXZ')
  car.userData.update(d)
  rig.follow(d, car, raw, elapsed, hold, false, d.local)
  let was = jobs.active,
    job = jobs.tick(d, dt, elapsed)
  if (was && !jobs.active) persist()
  if (nav.goal && elapsed > routeTime) {
    routeTime = elapsed + 0.62
    nav.recalc(d)
  }
  screen.show(sky)
  if (elapsed > next) {
    next = elapsed + 0.085
    audio.tick(
      true,
      d,
      sky.wet || 0,
      traffic.active.some((o) => o.spec.body === 'moto' && dist(o, d) < 22),
    )
    nav.draw(at('radar'), d, true, traffic.active)
    updateHud(
      data,
      nav,
      d,
      t,
      (screen.cpu ? 'CPU' : 'GPU') + '   ' + fps + ' FPS',
      job,
      L,
      money,
      ['', L('رادیو تهران', 'Tehran'), L('رادیو خاطره', 'Nostalgia'), L('موسیقی من', 'Local')][audio.station],
    )
  }
  if (elapsed > saveAt) {
    saveAt = elapsed + 3
    data.last = { x: d.x, z: d.z, yaw: d.yaw, level: d.level }
    persist()
  }
}
title()

main.onchange = (e) => {
  const el = e.target,
    k = el.dataset.val
  if (el.id === 'track' && el.files[0]) {
    audio.start()
    audio.load(el.files[0])
    say(L('موسیقی شخصی آماده شد', 'Local music ready'))
    return
  }
  if (!k) return
  if (page === 'cars') {
    if (k === 'model') {
      showroom.pick(+el.value, showroom.garage)
      garageRender()
      return
    }
    let v = el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : +el.value
    if (k === 'finish') v = +el.value ? 'matte' : 'metallic'
    if (k === 'plate')
      v = el.value
        .replace(/[^۰-۹0-9]/g, '')
        .padEnd(7, '1')
        .slice(0, 7)
    showroom.o[k] = v
    showroom.refresh()
    let opts = main.querySelector('.options'),
      scroll = opts?.scrollTop || 0
    garageRender()
    main.querySelector('.options').scrollTop = scroll
    return
  }
  const v = el.type === 'checkbox' ? el.checked : +el.value
  if (k === 'hour') {
    t = s.hour = hours[v]
    if (page === 'photo') {
      lights = null
      driver.lights = t < 6.5 || t >= 19
      car.userData.update({ ...driver, dt: 0 })
    }
  } else s[k] = v
  if (k === 'quality') {
    Object.assign(s, presets[v])
    action('settings')
  }
  screen?.resize(s)
  persist()
}
