export const presets = [
  { scale: 0.64, distance: 112, shadows: 0, traffic: 1, people: 9, reflection: false, aa: false },
  { scale: 0.8, distance: 160, shadows: 0, traffic: 2, people: 16, reflection: true, aa: true },
  { scale: 1, distance: 245, shadows: 1, traffic: 2, people: 29, reflection: true, aa: true },
  { scale: 1.2, distance: 365, shadows: 2, traffic: 3, people: 48, reflection: true, aa: true },
]
export const keys = {
  gas: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  hand: 'Space',
  clutch: 'ShiftLeft',
  indL: 'KeyQ',
  indR: 'KeyE',
  hazard: 'KeyX',
  horn: 'KeyH',
  lights: 'KeyL',
  high: 'KeyK',
  camera: 'KeyC',
  cars: 'KeyV',
  map: 'KeyM',
  use: 'KeyF',
  reset: 'KeyR',
  radio: 'KeyB',
  photo: 'KeyP',
  missions: 'Tab',
  up: 'KeyT',
  down: 'KeyG',
  slow: 'KeyZ',
  garage: 'KeyJ',
}
export function fresh() {
  return {
    mode: 'free',
    car: 'pride',
    own: ['pride'],
    money: 65e6,
    parts: {},
    condition: {},
    fuel: {},
    trips: 0,
    records: {},
    tapes: [],
    settings: {
      ...presets[2],
      quality: 2,
      lang: 'fa',
      damage: true,
      fuel: false,
      manual: false,
      weather: 0,
      hour: 16.5,
      cycle: true,
      fx: 0.7,
      engine: 0.59,
      ambient: 0.55,
      music: 0.62,
      mute: false,
      fps: false,
      weatherFx: true,
      keys: { ...keys },
    },
  }
}
const slot = 'khodro.stories.1'
export function read() {
  let d = fresh()
  try {
    let raw = JSON.parse(localStorage.getItem(slot))
    if (raw)
      return {
        ...d,
        ...raw,
        settings: { ...d.settings, ...raw.settings, keys: { ...keys, ...raw.settings.keys } },
      }
  } catch {}
  if (!document.createElement('canvas').getContext('webgl2'))
    Object.assign(d.settings, presets[1], { quality: 1 })
  return d
}
export function save(d) {
  try {
    localStorage.setItem(slot, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
