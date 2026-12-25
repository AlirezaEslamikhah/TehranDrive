import * as T from 'three'
import { clamp, mix, random } from './network.js'
export const hours = [6.1, 9, 12, 16.5, 18.5, 21, 0]
export const weatherFa = ['آفتابی', 'ابری', 'باران ملایم', 'باران شدید', 'مه', 'هوای آلوده', 'برف سبک']
export const weatherEn = ['Clear', 'Cloudy', 'Drizzle', 'Heavy rain', 'Fog', 'Tehran haze', 'Light snow']
export const hoursFa = ['طلوع', 'صبح', 'ظهر', 'عصر', 'غروب', 'شب', 'نیمه‌شب']
export const hoursEn = ['Sunrise', 'Morning', 'Noon', 'Afternoon', 'Sunset', 'Night', 'Midnight']
export class Climate {
  constructor(display, city, s) {
    this.display = display
    this.city = city
    this.s = s
    const { scene } = display
    this.hemi = new T.HemisphereLight(0xfff5e4, 0x938793, 2)
    const sun = (this.light = new T.DirectionalLight(0xffdb9f, 2.2))
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 46, bottom: -46, near: 1, far: 208 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00045
    sun.shadow.normalBias = 0.053
    this.beam = new T.SpotLight(0xffefba, 0, 60, 0.58, 0.51, 1.4)
    scene.add(this.hemi, sun, sun.target, this.beam, this.beam.target)
    this.dir = new T.Vector3()
    this.overlay = document.getElementById('rain')
    this.ctx = this.overlay.getContext('2d')
    this.overlay.width = 1400
    this.overlay.height = 860
    let rd = random(892)
    this.drops = Array.from({ length: 640 }, () => [rd() * 1400, rd() * 860, rd() + 0.5])
    const bg = new T.Mesh(
      new T.SphereGeometry(1400, 26, 18),
      new T.ShaderMaterial({
        uniforms: { a: { value: new T.Color() }, b: { value: new T.Color() }, sun: { value: this.dir } },
        vertexShader:
          'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: `uniform vec3 a,b,sun;varying vec3 ray;
 void main(){vec3 d=normalize(ray);float f=max(dot(d,sun),0.);gl_FragColor=vec4(mix(a,b,smoothstep(0.,.64,d.y))+vec3(1.0,.73,.32)*(pow(f,16.)*.23+pow(f,720.)*.68),1.);
 #include <colorspace_fragment>
 }`,
        side: T.BackSide,
        depthWrite: false,
      }),
    )
    bg.userData.gpu = true
    bg.renderOrder = -10
    this.bg = bg
    scene.add(bg)
  }
  tick(d, hour, dt) {
    this.driver = d
    const { scene, camera, gpu } = this.display,
      s = this.s,
      w = s.weather
    let day = clamp(Math.sin(((hour - 6) * Math.PI) / 13) * 3.6 + 0.24, 0, 1),
      gold = clamp(1 - Math.min(Math.abs(hour - 6.3), Math.abs(hour - 18.3)) / 2, 0, 1)
    this.night = day < 0.38
    this.wet = w === 2 ? 0.44 : w === 3 ? 1 : 0
    this.grip = [1, 1, 0.84, 0.68, 0.94, 0.96, 0.55][w]
    let dark = new T.Color(0x17223d),
      horizon = new T.Color([0xf3dfc8, 0xb2c0c8, 0x9caebb, 0x788796, 0xd6d9d9, 0xc7ad91, 0xd1d7dd][w])
    let c = horizon.lerp(new T.Color(0xff9560), gold * (w ? 0.25 : 0.8)).lerp(dark, 1 - day)
    this.sky = '#' + c.getHexString()
    scene.fog.color.copy(c)
    const range = Math.min(this.display.cpu ? 180 : 420, s.distance) * [1, 1, 0.8, 0.64, 0.38, 0.59, 0.68][w]
    scene.fog.near = range * 0.19
    scene.fog.far = range
    let top = new T.Color(w ? 0x758ba0 : 0x4c91c9)
      .lerp(new T.Color(0x594669), gold)
      .lerp(new T.Color(0x070e20), 1 - day)
    this.top = '#' + top.getHexString()
    this.bg.position.copy(camera.position)
    this.bg.material.uniforms.a.value.copy(c)
    this.bg.material.uniforms.b.value.copy(top)
    this.dir
      .set(
        Math.cos(((hour - 6) * Math.PI) / 13),
        0.17 + Math.max(0, Math.sin(((hour - 6) * Math.PI) / 13)),
        0.48,
      )
      .normalize()
    this.ambient = 0.34 + day * 0.39 - this.wet * 0.12
    this.sun = day * (w ? 0.21 : 0.49)
    this.hemi.color.set(this.night ? 0x92affe : 0xfff8ee)
    this.hemi.intensity = 0.59 + 1.4 * day - this.wet * 0.31
    const sun = this.light
    sun.intensity = this.sun * 4.7
    sun.color.set(0xffefcb).lerp(new T.Color(0xff9554), gold)
    sun.position.copy(this.dir).multiplyScalar(95)
    sun.position.x += d.x
    sun.position.z += d.z
    sun.target.position.set(d.x, 0, d.z)
    let size = s.shadows === 2 ? 2048 : 1024
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    this.beam.position.set(d.x, d.level + 1.03, d.z)
    this.beam.target.position.set(d.x - Math.sin(d.yaw) * 13, d.level, d.z - Math.cos(d.yaw) * 13)
    this.beam.intensity = d.high ? 225 : d.lights ? 94 : 0
    scene.environment = s.reflection ? this.display.reflection || null : null
    scene.environmentIntensity = day * 0.6 + 0.23
    this.city.mat.update(this.night, this.wet)
    const ctx = this.ctx
    ctx.clearRect(0, 0, 1400, 860)
    if (s.weatherFx && (this.wet || w === 6)) {
      let snow = w === 6
      ctx.strokeStyle = snow ? '#ffffffc2' : '#deedff85'
      ctx.lineWidth = snow ? 3 : 1
      ctx.beginPath()
      for (let [x, y, q] of this.drops.slice(0, snow ? 300 : this.wet * 600)) {
        y = (y + q * dt * (snow ? 69 : 870)) % 860
        x = (x + dt * 34) % 1400
        ctx.moveTo(x, y)
        ctx.lineTo(x + (snow ? 1 : -q * 4), y + q * (snow ? 3 : 18))
      }
      ctx.stroke()
    }
  }
}
