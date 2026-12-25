import { clamp } from './network.js'
export class Mixer {
  constructor(s) {
    this.s = s
    this.loops = {}
    this.station = 0
    this.muted = false
  }
  create(id, loop = false) {
    let a = new Audio(window.soundFiles[id])
    a.loop = loop
    a.volume = 0
    a.preservesPitch = false
    return a
  }
  start() {
    if (this.started) return
    this.started = true
    for (let id of ['engine', 'power', 'city', 'bike', 'rain', 'skid', 'radio1', 'radio2'])
      this.loops[id] = this.create(id, true)
    this.play('starter', 0.44)
  }
  play(id, volume = 0.4) {
    if (!this.s.mute && window.soundFiles[id]) {
      let a = this.create(id)
      a.volume = clamp(volume * this.s.fx, 0, 1)
      a.play().catch(() => {})
    }
  }
  load(file) {
    if (this.loops.local) {
      this.loops.local.pause()
      URL.revokeObjectURL(this.loops.local.src)
    }
    let a = (this.loops.local = new Audio(URL.createObjectURL(file)))
    a.loop = true
    this.station = 3
  }
  tick(active, d, wet, bike) {
    if (!this.started) return
    let levels = {
      engine: 0,
      power: 0,
      bike: bike * this.s.ambient * 0.21,
      city: 0.39 * this.s.ambient,
      rain: wet * this.s.ambient,
      skid: d.skid * 0.32 * this.s.fx,
    }
    let heavy = d.spec.hp > 138 || d.spec.body === 'truck'
    levels[heavy ? 'power' : 'engine'] =
      this.s.engine * (0.26 + 0.47 * d.throttle + (0.09 * Math.abs(d.speed)) / 18)
    for (let [id, a] of Object.entries(this.loops)) {
      let v = levels[id] ?? (id === ['', 'radio1', 'radio2', 'local'][this.station] ? this.s.music * 0.48 : 0)
      if (!active || this.s.mute) v = 0
      if ((id === 'engine' || id === 'power') && v)
        a.playbackRate = clamp(d.rpm / (heavy ? 3000 : 2200), 0.44, 2.2)
      if (id === 'skid') a.playbackRate = 0.65
      a.volume = clamp(v, 0, 1)
      if (v > 0 && a.paused) a.play().catch(() => {})
      if (v <= 0 && !a.paused) a.pause()
    }
  }
}
