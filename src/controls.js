import { at, btn, dialog } from './menu.js'
import { keys } from './save.js'
import { weatherFa, weatherEn, hours, hoursEn, hoursFa } from './weather.js'
export const field = (id, name, value, kind = 'checkbox', extra = '') =>
  '<label><span>' +
  name +
  '</span><input data-val="' +
  id +
  '" type="' +
  kind +
  '" ' +
  (kind === 'checkbox' ? (value ? 'checked' : '') : 'value="' + value + '"') +
  ' ' +
  extra +
  '></label>'
export const drop = (id, name, value, list) =>
  '<label><span>' +
  name +
  '</span><select data-val="' +
  id +
  '">' +
  list
    .map((x, i) => '<option value="' + i + '" ' + (+value === i ? 'selected' : '') + '>' + x + '</option>')
    .join('') +
  '</select></label>'
export function climate(s, L, t) {
  let idx = hours.reduce((best, h, i) => (Math.abs(t - h) < Math.abs(t - hours[best]) ? i : best), 0)
  return (
    drop('hour', L('زمان', 'Time'), idx, L(hoursFa, hoursEn)) +
    drop('weather', L('آب و هوا', 'Weather'), s.weather, L(weatherFa, weatherEn))
  )
}
export function settings(s, L, t) {
  let bool = (k, a, b) => field(k, L(a, b), s[k]),
    slider = (k, a, b, min = 0, max = 1, step = 0.05) =>
      field(k, L(a, b), s[k], 'range', 'min="' + min + '" max="' + max + '" step="' + step + '"')
  return dialog(
    L('تنظیمات', 'Settings'),
    '<div class="columns"><div><h3>' +
      L('شهر و رانندگی', 'City and driving') +
      '</h3>' +
      climate(s, L, t) +
      bool('cycle', 'گردش شبانه‌روز', 'Day cycle') +
      drop(
        'traffic',
        L('ترافیک', 'Traffic'),
        s.traffic,
        L(['خاموش', 'سبک', 'عادی', 'سنگین', 'ساعت شلوغی'], ['Off', 'Light', 'Normal', 'Heavy', 'Rush hour']),
      ) +
      slider('people', 'عابر پیاده', 'Pedestrians', 0, 60, 1) +
      bool('manual', 'دنده دستی • T / G', 'Manual • T / G') +
      bool('damage', 'آسیب در رانندگی آزاد', 'Free drive damage') +
      bool('fuel', 'مصرف سوخت', 'Fuel consumption') +
      '</div><div><h3>' +
      L('تصویر', 'Graphics') +
      '</h3>' +
      drop(
        'quality',
        L('کیفیت', 'Preset'),
        s.quality,
        L(['پایین', 'متوسط', 'بالا', 'فوق‌العاده'], ['Low', 'Medium', 'High', 'Ultra']),
      ) +
      slider('scale', 'مقیاس تصویر', 'Resolution', 0.5, 1.4) +
      slider('distance', 'فاصله دید', 'Draw distance', 90, 375, 5) +
      drop(
        'shadows',
        L('سایه', 'Shadows'),
        s.shadows,
        L(['خاموش', 'متوسط', 'بالا'], ['Off', 'Medium', 'High']),
      ) +
      bool('aa', 'لبه‌های صاف پس از بارگذاری', 'Antialias on reload') +
      bool('reflection', 'بازتاب', 'Reflections') +
      bool('weatherFx', 'جلوه‌های جوی', 'Particles') +
      bool('fps', 'نرخ فریم', 'Show FPS') +
      '</div><div><h3>' +
      L('صدا و موسیقی', 'Audio and radio') +
      '</h3>' +
      bool('mute', 'بی‌صدا', 'Mute') +
      slider('engine', 'موتور', 'Engine') +
      slider('ambient', 'محیط', 'Ambience') +
      slider('music', 'رادیو', 'Music') +
      slider('fx', 'افکت‌ها', 'Effects') +
      '<label class="file">' +
      L('پخش فایل موسیقی شخصی', 'Local music file') +
      '<input id="track" type="file" accept="audio/*"></label>' +
      btn('help', L('تغییر کلیدها', 'Rebind controls'), 'Keyboard', 'bar') +
      btn('clear', L('پاک کردن پیشرفت', 'Reset progress'), 'RotateCcw', 'bar danger') +
      '</div></div>' +
      btn('back', L('تأیید', 'Done'), 'Check', 'gold'),
    'wide',
  )
}
export function controls(s, L) {
  let names = L(
    [
      'گاز',
      'ترمز و دنده عقب',
      'چپ',
      'راست',
      'ترمز دستی',
      'کلاچ',
      'راهنمای چپ',
      'راهنمای راست',
      'فلاشر',
      'بوق',
      'چراغ',
      'نور بالا',
      'دوربین',
      'انتخاب خودرو',
      'نقشه',
      'تعامل',
      'بازنشانی',
      'رادیو',
      'عکاسی',
      'مأموریت‌ها',
      'دنده بالاتر',
      'دنده پایین‌تر',
      'صحنه آهسته',
      'گاراژ',
    ],
    [
      'Throttle',
      'Brake and reverse',
      'Left',
      'Right',
      'Handbrake',
      'Clutch',
      'Indicate left',
      'Indicate right',
      'Hazards',
      'Horn',
      'Lights',
      'High beams',
      'Camera',
      'Vehicles',
      'Map',
      'Interact',
      'Recover',
      'Radio',
      'Photo',
      'Missions',
      'Shift up',
      'Shift down',
      'Slow motion',
      'Garage',
    ],
  )
  return dialog(
    L('راهنمای کنترل', 'Controls'),
    '<p>' +
      L(
        'برای تغییر کلید روی آن کلیک کن. با کشیدن ماوس دوربین می‌چرخد. با چرخ ماوس زوم کن.',
        'Click to rebind. Drag to orbit. Scroll to zoom.',
      ) +
      '</p><div class="keys">' +
      Object.keys(keys)
        .map((k, i) => btn('bind:' + k, names[i] + '<kbd>' + s.keys[k].replace('Key', '') + '</kbd>'))
        .join('') +
      '</div><p>' +
      L('Esc برای توقف و بازگشت', 'Esc to pause or return') +
      '</p>' +
      btn('back', L('بازگشت', 'Back'), 'Check', 'gold'),
    'wide',
  )
}
