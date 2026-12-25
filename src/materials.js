import * as T from 'three'
import { random, roads } from './network.js'
function canvas(w, h, fn) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  let c = el.getContext('2d', { willReadFrequently: true })
  const rect = (x, y, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  fn(c, rect)
  let m = new T.CanvasTexture(el)
  m.colorSpace = T.SRGBColorSpace
  m.wrapS = m.wrapT = T.RepeatWrapping
  m.anisotropy = 4
  return m
}
const rd = random(889)
export const shops = [
  'نانوایی سنگک داغ',
  'کافه کوچه',
  'کتاب‌فروشی باران',
  'داروخانه شبانه‌روزی',
  'سوپرمارکت رضا',
  'میوه و تره‌بار',
  'چلوکبابی شمیران',
  'مکانیکی برادران',
  'نمایشگاه اتومبیل',
  'آبمیوه شاداب',
  'پارکینگ شبانه‌روزی',
  'خشکشویی تمیز',
  'بستنی زعفرونی',
  'لوازم یدکی تهران',
  'قالیشویی تمیزتر',
  'دیزی سرای عمو حسن',
  'خانه هنرمندان ایران',
  'تاکسی تلفنی • بوق نزن',
  'نان بربری عمو علی',
  'فقط یه لکه رنگ داره',
]
const signs = [
  'ایرانشهر',
  'کریم خان زند',
  'سنایی',
  'استاد نجات اللهی',
  'آیت الله مطهری',
  'طالقانی',
  'بوستان هنرمندان',
  'میدان هفت تیر',
]
const paint = [
  '#ab4734',
  '#094b4d',
  '#273e6a',
  '#038960',
  '#a92432',
  '#438540',
  '#923522',
  '#225887',
  '#284758',
  '#d56025',
  '#117199',
  '#795036',
]
function atlas(night) {
  return canvas(2048, 2048, (c, r) => {
    for (let i = 0; i < 32; i++) {
      let x = (i % 4) * 512,
        y = Math.floor(i / 4) * 256,
        street = i >= 20,
        sign = street ? signs[(i - 20) % 8] : shops[i]
      c.save()
      c.translate(x, y)
      r(0, 0, 512, 256, '#312e30')
      if (!street) {
        for (let j = 0; j < 5; j++) {
          let color = night ? '#f5ae55' : '#8ab4c2'
          r(102 * j + 4, 89, 94, 158, color)
          r(102 * j + 4, 105, 94, 141, night ? '#c6884f' : '#304758')
          for (let s = 0; s < 3; s++) {
            r(j * 102 + 5, 146 + s * 38, 92, 5, '#151d23')
            for (let l = 0; l < 6; l++)
              r(
                j * 102 + 8 + 14 * l,
                125 + s * 38,
                11,
                21,
                ['#ceb18c', '#758980', '#874c41', '#ba8a5f', '#caa938'][Math.floor(rd() * 5)],
              )
          }
          r(j * 102 + 7, 92, 15, 148, '#ffffff25')
        }
        if (i % 4 === 0 || i === 7 || i === 10) for (let y = 92; y < 250; y += 8) r(11, y, 490, 7, '#647076')
        if (i % 3 === 1 && i !== 10) {
          r(0, 85, 512, 167, '#665d53')
          for (let k = 0; k < 20; k++) r(k * 26, 90, 22, 155, '#84817a')
          r(196, 80, 120, 176, '#2d393f')
          r(206, 90, 100, 84, '#7996a0')
          r(205, 183, 100, 58, '#536061')
        }
        if (i % 3 === 2) {
          r(0, 85, 512, 169, '#283a49')
          for (let k = 0; k < 5; k++) {
            r(k * 102 + 3, 92, 98, 149, night ? '#efba73' : '#668495')
            r(k * 102 + 5, 94, 27, 145, '#ffffff20')
            r(k * 102 + 3, 133, 98, 6, '#364655')
            r(k * 102 + 3, 221, 98, 20, '#263946')
          }
        }
      } else {
        r(0, 0, 512, 256, '#134c89')
        r(6, 9, 500, 238, '#f1f3e7')
        r(10, 13, 492, 230, '#165298')
      }
      if (!street) {
        r(1, 1, 510, 83, paint[i % paint.length])
        r(4, 78, 504, 4, '#e9bf68')
        r(0, 84, 512, 16, '#0005')
      }
      c.fillStyle = '#fff9e9'
      c.textAlign = 'center'
      c.direction = 'rtl'
      c.font = '900 ' + (street ? 68 : 46) + 'px Vazir, sans-serif'
      c.fillText(sign, 256, street ? 126 : 58, 470)
      if (street) {
        c.font = 'bold 31px Arial'
        c.fillText(
          [
            'Iranshahr',
            'Karim Khan Zand',
            'Sanaei',
            'Nejatollahi',
            'Motahari',
            'Taleghani',
            'Artists Park',
            'Haft Tir',
          ][(i - 20) % 8],
          256,
          191,
          458,
        )
      }
      c.restore()
    }
  })
}
function facade(i, night) {
  return canvas(512, 512, (c, r) => {
    let brick = i === 1 || i === 3
    r(0, 0, 512, 512, ['#debfa4', '#bc7856', '#cbc8ba', '#bda184', '#c0b7a4', '#cabfae'][i])
    for (let j = 0; j < 512; j += brick ? 10 : 33)
      for (let x = -(j % 2) * 10; x < 512; x += brick ? 30 : 127)
        r(
          x + (brick && j % 20 ? -15 : 0),
          j,
          brick ? 29 : 125,
          brick ? 9 : 31,
          'rgba(77,48,30,' + rd() * 0.155 + ')',
        )
    for (let j = 0; j < 2; j++)
      for (let b = 0; b < 2; b++) {
        c.save()
        c.translate(j * 256, b * 256)
        const dx = i === 4 ? 8 : 36,
          ww = 256 - dx * 2,
          light = night && rd() > 0.4
        if (i === 2 || i === 0) r(4, 0, 15, 256, '#f7efdb')
        r(dx - 8, 37, ww + 16, 171, '#69554a')
        r(dx - 5, 46, ww + 10, 162, '#f5f2df')
        let g = c.createLinearGradient(0, 44, 0, 204)
        g.addColorStop(0, light ? '#ffeb9d' : '#243647')
        g.addColorStop(1, light ? '#e69348' : '#7b9aa8')
        r(dx, 50, ww, 150, g)
        r(dx, 48, ww, 23, '#0003')
        r(dx + ww * 0.67, 51, ww * 0.33, 149, '#11223634')
        for (let x = 0; x <= ww; x += ww / 3) r(dx + x, 50, 5, 150, '#dad8d0')
        r(dx, 94, ww, 5, '#e3e0de')
        r(dx - 12, 207, ww + 24, 7, '#ffead2')
        r(dx - 9, 214, ww + 22, 11, '#0004')
        if (rd() > 0.63) {
          r(169, 174, 72, 46, '#0004')
          r(166, 160, 72, 46, '#d1d3c9')
          r(174, 164, 37, 36, '#64737a')
          for (let k = 0; k < 6; k++) r(171, 166 + k * 6, 43, 2, '#caccbd')
        }
        if (i % 3 === 1) {
          r(0, 168, 256, 7, '#423e3c')
          for (let j = 0; j < 256; j += 17) r(j, 170, 4, 54, '#4f4c41')
        }
        r(0, 240, 256, 16, '#0002')
        c.restore()
      }
  })
}
const streetNames = [...new Set(roads.filter((r) => r.major && r.name).map((r) => r.name))]
export const blueId = (name) => streetNames.indexOf(name)
export const blueUV = (i) => [
  ((i % 6) + 0.009) / 6,
  1 - (Math.floor(i / 6) + 0.98) / 10,
  ((i % 6) + 0.991) / 6,
  1 - (Math.floor(i / 6) + 0.02) / 10,
]
function streetAtlas() {
  return canvas(1920, 1600, (c, r) => {
    streetNames.forEach((name, i) => {
      const x = (i % 6) * 320,
        y = Math.floor(i / 6) * 160,
        english = roads.find((q) => q.name === name && q.en)?.en || ''
      r(x, y, 320, 160, '#154080')
      r(x + 5, y + 6, 310, 148, '#f4f8f7')
      r(x + 9, y + 10, 302, 140, '#15559d')
      c.textAlign = 'center'
      c.fillStyle = 'white'
      c.font = '900 47px Vazir, sans-serif'
      c.fillText(name, x + 160, y + (english ? 84 : 96), 280)
      if (english) {
        c.font = 'bold 22px Arial'
        c.fillText(english, x + 160, y + 125, 274)
      }
    })
  })
}
export function materials() {
  const plain = (map = null, basic = false) =>
    new (basic ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ side: T.DoubleSide, vertexColors: true, map })
  const road = canvas(512, 512, (c, r) => {
    r(0, 0, 512, 512, '#55575b')
    for (let i = 0; i < 46500; i++)
      r(rd() * 512, rd() * 512, rd() * 3, rd() * 3, rd() < 0.45 ? '#d4cab22a' : '#12131736')
    for (let i = 0; i < 30; i++) r(rd() * 512, rd() * 512, 2, rd() * 150, '#88827221')
  })
  const tiles = canvas(128, 128, (c, r) => {
    r(0, 0, 128, 128, '#93897f')
    for (let i = 0; i < 128; i += 32)
      for (let j = 0; j < 128; j += 16) r(i, j, 31, 15, rd() > 0.42 ? '#c4b9a8' : '#bdb4a6')
  })
  const m = {
    road: new T.MeshPhongMaterial({ map: road, vertexColors: true, side: T.DoubleSide, specular: 0x121313 }),
    plain: plain(),
    walk: plain(tiles),
    mark: plain(null, true),
    shop: plain(atlas(false)),
    glow: plain(null, true),
  }
  m.blue = plain(streetAtlas(), true)
  const pairs = [[m.shop, atlas(true)]]
  for (let i = 0; i < 6; i++) {
    m['f' + i] = plain(facade(i, false))
    pairs.push([m['f' + i], facade(i, true)])
  }
  for (let p of pairs) p.push(p[0].map)
  let last = null
  m.update = (night, rain) => {
    if (night !== last) {
      last = night
      for (let [mat, dark, day] of pairs) {
        mat.map = night ? dark : day
        mat.emissiveMap = mat.map
        mat.emissive.setHex(night ? 0xa48965 : 0x000000)
        mat.needsUpdate = true
      }
    }
    m.road.color.set(rain ? 0x8994a0 : 0xffffff)
    m.road.specular.set(rain ? 0x939eb3 : 0x121313)
    m.road.shininess = rain ? 26 : 3
  }
  return m
}
export const signId = (name) =>
  20 +
  Math.max(
    0,
    signs.findIndex((t) => name.includes(t)),
  )
