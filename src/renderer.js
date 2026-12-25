import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { clamp } from './network.js'
const col = new T.Color(),
  m = new T.Matrix4(),
  clip = new T.Frustum(),
  sun = new T.Vector3(),
  tr = new T.Matrix4(),
  tmp = new T.Matrix4()
const gamma = (c) => (c < 0.00313 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
// Shares the meshes, camera, texture maps and lighting with the GPU path.
class Software {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d', { alpha: false })
    const code = Uint8Array.from(atob(window.raster), (s) => s.charCodeAt(0))
    this.w = new WebAssembly.Instance(new WebAssembly.Module(code)).exports
    this.w.memory.grow(1830)
    this.heap = this.w.memory.buffer
    this.geo = new WeakMap()
    this.tex = new WeakMap()
    this.ptr = 19 * 1024 * 1024
  }
  alloc(size) {
    size = (size + 15) & ~15
    if (this.ptr + size >= this.heap.byteLength) {
      this.w.memory.grow(Math.ceil(size / 65536) + 256)
      this.heap = this.w.memory.buffer
      this.img = null
    }
    const ptr = this.ptr
    this.ptr += size
    return ptr
  }
  getGeometry(g) {
    let obj = this.geo.get(g),
      { position: p, color: c, normal: n, uv } = g.attributes
    let num = p.count,
      version = c?.version || 0
    if (!obj) {
      const count = g.index?.count || num
      obj = { p: this.alloc(num * 44), ix: this.alloc(count * 4), num, count, version }
      this.geo.set(g, obj)
      let id = new Uint32Array(this.heap, obj.ix, count)
      if (g.index) id.set(g.index.array)
      else for (let i = 0; i < count; i++) id[i] = i
      let v = new Float32Array(this.heap, obj.p, num * 11)
      for (let j = 0, i = 0; j < num; j++, i += 11) {
        v[i] = p.getX(j)
        v[i + 1] = p.getY(j)
        v[i + 2] = p.getZ(j)
        v[i + 3] = n?.getX(j) || 0
        v[i + 4] = n?.getY(j) || 0
        v[i + 5] = n?.getZ(j) || 0
        v[i + 6] = uv?.getX(j) || 0
        v[i + 7] = uv?.getY(j) || 0
        v[i + 8] = c ? gamma(c.getX(j)) : 1
        v[i + 9] = c ? gamma(c.getY(j)) : 1
        v[i + 10] = c ? gamma(c.getZ(j)) : 1
      }
    } else if (obj.version !== version && c) {
      let v = new Float32Array(this.heap, obj.p, num * 11)
      obj.version = version
      for (let j = 0, i = 8; j < num; j++, i += 11) {
        v[i] = gamma(c.getX(j))
        v[i + 1] = gamma(c.getY(j))
        v[i + 2] = gamma(c.getZ(j))
      }
    }
    return obj
  }
  getTexture(tex) {
    if (!tex?.image?.getContext) return null
    let q = this.tex.get(tex)
    if (!q) {
      let { width: w, height: h } = tex.image
      q = { w, h, p: this.alloc(w * h * 4) }
      this.tex.set(tex, q)
    }
    if (q.version !== tex.version) {
      let img = tex.image.getContext('2d').getImageData(0, 0, q.w, q.h)
      new Uint8Array(this.heap, q.p, img.data.length).set(img.data)
      q.version = tex.version
    }
    return q
  }
  render(scene, cam, env) {
    const { ctx, w } = this,
      W = ctx.canvas.width,
      H = ctx.canvas.height,
      base = 2097152,
      F = (H * 0.5) / Math.tan((cam.fov * Math.PI) / 360)
    scene.updateMatrixWorld()
    cam.updateMatrixWorld()
    let fog = col.copy(scene.fog.color).convertLinearToSRGB()
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.67)
    sky.addColorStop(0, env.top)
    sky.addColorStop(0.78, env.sky)
    sky.addColorStop(1, env.sky)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    let arr = new Uint8ClampedArray(this.heap, base, 4 * W * H)
    arr.set(ctx.getImageData(0, 0, W, H).data)
    w.begin(
      base,
      base + W * H * 4,
      W,
      H,
      F,
      255 * fog.r,
      255 * fog.g,
      255 * fog.b,
      scene.fog.far,
      -cam.projectionMatrix.elements[8] * W * 0.5,
    )
    let view = cam.matrixWorld.elements,
      driver = env.driver
    let light = new Float32Array(this.heap, 1300000, 14)
    if (driver) {
      let d = driver
      light.set([
        +!!(d.high || d.lights || env.wet),
        view[12] - d.x,
        view[14] - d.z,
        view[0],
        view[2],
        view[4],
        view[6],
        view[8],
        view[10],
        -Math.sin(d.yaw),
        -Math.cos(d.yaw),
        d.high ? 127 : d.lights ? 82 : 0,
        d.brake ? 58 : 12,
        env.wet || 0,
      ])
    } else light[0] = 0
    w.setup(light.byteOffset)
    clip.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    let render = (o, mat, world, icolor) => {
      let g = this.getGeometry(o.geometry),
        t = this.getTexture(mat.map)
      const ptr = 1200000,
        f = new Float32Array(this.heap, ptr, 26)
      f[25] = +!!mat.userData.road
      m.multiplyMatrices(cam.matrixWorldInverse, world).toArray(f)
      sun.copy(env.dir).transformDirection(tmp.copy(world).invert())
      sun.toArray(f, 16)
      col.copy(mat.color)
      if (icolor) col.multiply(icolor)
      col.convertLinearToSRGB()
      let full = mat.isMeshBasicMaterial ? 1 : env.ambient,
        em = mat.emissiveIntensity || 0
      for (let i = 0; i < 3; i++) {
        let b = col['rgb'[i]] * 255
        f[19 + i] = b * (full * (env.night && i === 2 ? 1.22 : 1) + em * (mat.emissive?.['rgb'[i]] || 0))
        f[22 + i] = mat.isMeshBasicMaterial ? 0 : b * env.sun * (i === 2 ? 0.8 : 1)
      }
      w.draw(g.p, g.ix, g.num, g.count, f.byteOffset, 10 * 1024 * 1024, t?.p || 0, t?.w || 0, t?.h || 0)
    }
    let ic = new T.Color()
    let order = []
    scene.traverseVisible((o) => {
      if (!o.isMesh || o.userData.gpu || !clip.intersectsObject(o)) return
      o.userData.depth = o.isInstancedMesh
        ? 1
        : o.geometry.boundingSphere.center.distanceTo(cam.position) + o.position.distanceTo(cam.position) * 0.05
      if (o.material.userData?.ground) o.userData.depth = 1e5
      order.push(o)
    })
    order.sort((a, b) => a.userData.depth - b.userData.depth)
    for (let o of order) {
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, tr)
          tr.premultiply(o.matrixWorld)
          if (o.instanceColor) o.getColorAt(i, ic)
          render(o, o.material, tr, ic)
        }
      } else render(o, Array.isArray(o.material) ? o.material[0] : o.material, o.matrixWorld)
    }
    if (!this.img || this.img.width !== W || this.img.height !== H)
      this.img = new ImageData(new Uint8ClampedArray(this.heap, base, 4 * W * H), W, H)
    ctx.putImageData(this.img, 0, 0)
    // Bound CPU cache memory after long journeys.
    if (this.ptr > 110 * 1024 * 1024) {
      this.geo = new WeakMap()
      this.tex = new WeakMap()
      this.ptr = 19 * 1024 * 1024
    }
  }
}
export class Display {
  constructor(canvas, settings) {
    this.canvas = canvas
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(62, 1, 0.12, 2200)
    this.scene.fog = new T.Fog(0xded6c5, 45, 255)
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: settings.aa,
      preserveDrawingBuffer: true,
    })
    if (gl) {
      const r = (this.gpu = new T.WebGLRenderer({
        canvas,
        context: gl,
        antialias: settings.aa,
        preserveDrawingBuffer: true,
      }))
      r.shadowMap.type = T.PCFSoftShadowMap
      const pm = new T.PMREMGenerator(r),
        room = new RoomEnvironment()
      this.reflection = pm.fromScene(room, 0.04).texture
      pm.dispose()
      room.dispose()
    } else this.cpu = new Software(canvas)
    this.resize(settings)
  }
  resize(s) {
    let k = this.cpu ? Math.min(1, 920 / innerWidth, 720 / innerHeight) : Math.min(devicePixelRatio, 1.5)
    k *= s.scale
    if (this.cpu) k = Math.min(k, 1190 / innerWidth, 810 / innerHeight)
    const w = Math.floor(innerWidth * k),
      h = Math.floor(innerHeight * k)
    if (this.gpu) {
      this.gpu.setSize(w, h, false)
      this.gpu.shadowMap.enabled = !!s.shadows
    } else {
      this.canvas.width = w
      this.canvas.height = h
    }
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  show(env) {
    ;(this.gpu || this.cpu).render(this.scene, this.camera, env)
  }
}
