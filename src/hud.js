import { at, btn } from './menu.js'
import { icon } from './icons.js'
export const fmt = (t) =>
  String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor(t * 60) % 60).padStart(2, '0')
export function createHud(s, L) {
  return (
    '<div class="hudTop"><div>' +
    btn('pause', '', 'Pause') +
    '<strong id="street"></strong></div><div id="status"></div></div><div id="job"></div><button data-go="map" id="mini"><canvas width="420" height="320" id="radar"></canvas><b>N</b><kbd>M</kbd></button><div id="info"></div><div id="gauge"><div class="tacho"></div><div id="rpm"></div><small id="signals"></small><div class="speed"><span id="speed"></span><b id="gear"></b></div><section>KM/H</section><div class="meters">' +
    icon('Fuel') +
    '<meter id="fuel" max="1"></meter>' +
    icon('Wrench') +
    '<meter id="health" max="1"></meter></div></div><div id="perf"></div>'
  )
}
export function updateHud(d, nav, p, t, stats, job, L, money, radio) {
  let st = p.street.e.r
  at('street').textContent = L(st.name || 'کوچه محلی', st.en || st.name || 'Local street')
  at('speed').textContent = String(Math.round(Math.abs(p.speed) * 3.6)).padStart(3, '0')
  at('gear').textContent = p.reverse ? 'R' : (d.settings.manual ? 'M' : 'D') + p.gear
  at('rpm').style.setProperty('--pos', Math.min(245, (p.rpm / 6800) * 245) + 'deg')
  at('health').value = 1 - (d.condition[d.car] || 0)
  at('fuel').value = d.fuel[d.car] ?? 1
  at('signals').textContent =
    (p.left ? '◀ ' : '') + (p.high ? '☀' : p.lights ? '●' : '') + (p.right ? ' ▶' : '')
  at('status').innerHTML =
    (d.mode === 'career' ? icon('Coins') + money(d.money) : '') +
    (radio ? icon('Radio') + radio : '') +
    icon('Clock3') +
    fmt(t)
  at('job').textContent = job
  at('info').textContent = nav.goal
    ? (nav.next || L('به سمت مقصد', 'To destination')) +
      '  •  ' +
      Math.round(nav.distance) +
      ' ' +
      L('متر', 'm')
    : ''
  at('perf').textContent = d.settings.fps ? stats : ''
}
