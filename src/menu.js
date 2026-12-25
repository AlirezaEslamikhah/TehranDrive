import { icon } from './icons.js'
export const at = (id) => document.getElementById(id)
export const btn = (id, title, ic, cls = '') =>
  '<button ' +
  (!title ? 'aria-label="' + id + '" ' : '') +
  'data-go="' +
  id +
  '" class="' +
  cls +
  '">' +
  (ic ? icon(ic) : '') +
  '<span>' +
  title +
  '</span></button>'
export function home(d, L) {
  const s = d.settings
  const entries = [
    ['play', L(d.last ? 'ادامه بازی' : 'شروع بازی', d.last ? 'Continue' : 'Play'), 'Play'],
    ['free', L('رانندگی آزاد', 'Free drive'), 'CarFront'],
    ['career', L('حالت داستانی', 'Career'), 'Flag'],
    ['cars', L('انتخاب خودرو', 'Vehicle selection'), 'CarFront'],
    ['garage', L('گاراژ', 'Garage'), 'Warehouse'],
    ['map', L('نقشه', 'City map'), 'Map'],
    ['settings', L('تنظیمات', 'Settings'), 'Settings'],
  ]
  entries[1][2] = 'Route'
  return (
    '<div class="home"><div class="cover"></div><div class="wash"></div><div class="tools">' +
    btn('full', '', document.fullscreenElement ? 'Minimize' : 'Maximize') +
    btn('mute', '', s.mute ? 'VolumeX' : 'Volume2') +
    btn('lang', L('EN', 'فارسی'), 'Globe2') +
    '</div>' +
    '<section class="homepanel"><div class="brand"><h1>تهران <b>درایو</b></h1><div class="sub"><i></i>KHODRO STORIES<i></i></div></div>' +
    '<nav>' +
    entries
      .map(
        ([id, t, ic], i) =>
          '<button ' +
          (!t ? 'aria-label="' + id + '" ' : '') +
          'data-go="' +
          id +
          '" class="choice ' +
          (!i ? 'selected' : '') +
          '">' +
          icon(ic) +
          '<span>' +
          t +
          '</span><em></em></button>',
      )
      .join('') +
    '</nav></section>' +
    '<div class="location">' +
    icon('MapPin') +
    '<div>' +
    L('تهران، خیابان ایرانشهر', 'Tehran, Iranshahr St.') +
    '<small>35°42′55″ N &nbsp; 51°25′08″ E</small></div></div>' +
    '<footer><div><kbd>Enter</kbd>' +
    L('انتخاب', 'Select') +
    '<kbd>↑ ↓</kbd>' +
    L('جابجایی', 'Navigate') +
    '</div>' +
    btn('help', L('راهنمای کنترل', 'Controls'), 'Keyboard') +
    '</footer></div>'
  )
}
export function dialog(title, body, extra = '') {
  return (
    '<div class="veil ' +
    extra +
    '"><section class="panel"><header><h2>' +
    title +
    '</h2>' +
    btn('back', '', 'X', 'close') +
    '</header>' +
    body +
    '</section></div>'
  )
}
