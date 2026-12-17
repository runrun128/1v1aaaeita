import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const palettes = [
  ['霊峰', 'cfefff', 'ff4242', '152442', 'ffca44'],
  ['金冠', 'fffbdc', 'ffe442', '241345', 'ff8916'],
  ['深海', '093568', '33ffe7', '061530', '419aff'],
  ['天狗', 'fa312c', 'ffe694', '28111b', 'ff433c'],
  ['白夜', 'ebf8ff', '78b9ff', '333956', 'd8f4ff'],
  ['紫電', '411477', 'ff34db', '1d0c46', 'aa7aff'],
  ['日輪', 'ffcb43', 'ff6928', '872232', 'ffe1ac'],
  ['孔雀', '074751', '72ffbd', '03252f', 'f4dd64'],
  ['月蝕', '14172e', 'ff3169', '221d32', 'ffc5ce'],
  ['桃源', 'ffbfde', 'fff7cf', '763258', '9affff'],
  ['星雲', '3460d6', 'ffe66b', '281943', '55caff'],
  ['黒曜', '26273a', 'b797ff', '100f18', 'd3caff'],
  ['極光', '77fff1', 'fa91ff', '223a90', 'fffab5'],
]
export const axes = [
  '山掘り',
  '王の戦鎚',
  '海神の鉾',
  '鬼割り',
  '氷晶ピック',
  '紫電の大鎌',
  '太陽槌',
  '翡翠の槍',
  '紅月斧',
  '花水晶',
  '流星の鎌',
  '黒曜ハンマー',
  '虹の三叉槍',
]
export const gliders = [
  '風渡り',
  '黄金の翼',
  '潮騒',
  '紅蓮凧',
  '雪の羽衣',
  '夢幻飛行',
  '朝焼け',
  '翠の飛燕',
  '宵闇',
]
const models = new Map(),
  material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.22,
    side: T.DoubleSide,
  })
export function gear(type, id = 0) {
  let key = type + id
  if (models.has(key)) return models.get(key).clone()
  let [, white, bright, base, gold] = palettes[id] || palettes[0],
    parts = []
  function add(g, c, x, y, z, r = 0, a = 0) {
    g.rotateZ(r)
    g.rotateX(a)
    g.translate(x, y, z)
    if (g.index) g = g.toNonIndexed()
    let data = new Float32Array(g.attributes.position.count * 3),
      color = new T.Color('#' + c)
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  const box = (c, x, y, z, w, h, d, r, a) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z, r, a)
  const gem = (c, x, y, z, r) => add(new T.OctahedronGeometry(r), c, x, y, z)
  if (type === 'axe') {
    box(base, 0, 0.1, 0, 0.067, 1.34, 0.067)
    for (let i = 0; i < 9; i++)
      box(i % 3 ? gold : bright, 0, -0.5 + 0.133 * i, 0, 0.078, 0.035, 0.078)
    gem(gold, 0, -0.58, 0, 0.076)
    for (let s of [-1, 1]) {
      switch (id % 5) {
        case 0:
          box(white, s * 0.21, 0.7, 0, 0.46, 0.112, 0.106, -s * 0.26)
          add(
            new T.ConeGeometry(0.079, 0.36, 5),
            bright,
            s * 0.54,
            0.54,
            0,
            -s * 2.1,
          )
          break
        case 1:
          box(white, s * 0.21, 0.68, 0, 0.4, 0.31, 0.23)
          box(bright, s * 0.39, 0.68, 0, 0.11, 0.36, 0.28)
          box(base, s * 0.27, 0.68, 0, 0.045, 0.32, 0.24)
          break
        case 2:
          box(gold, s * 0.12, 0.62, 0, 0.27, 0.075, 0.08)
          add(
            new T.ConeGeometry(0.1, 0.45, 5),
            bright,
            s * 0.23,
            0.78,
            0,
            -s * 0.19,
          )
          add(new T.ConeGeometry(0.097, 0.53, 5), white, 0, 0.89, 0)
          break
        case 3:
          for (let j = -2; j <= 2; j++)
            box(
              Math.abs(j) === 2 ? gold : white,
              s * (0.24 + 0.037 * Math.abs(j)),
              0.69 + j * 0.085,
              0,
              0.25,
              0.11,
              0.11,
              -s * j * 0.19,
            )
          box(bright, s * 0.19, 0.69, 0.057, 0.16, 0.16, 0.035, 0.785)
          break
        case 4:
          for (let j = 0; j < 3; j++)
            add(
              new T.OctahedronGeometry(0.17).scale(0.62, 1.7, 0.6),
              j % 2 ? gold : white,
              s * 0.146 * j,
              0.85 - j * 0.07,
              0,
              -s * j * 0.52,
            )
      }
    }
    box(base, 0, 0.68, 0, 0.22, 0.22, 0.2, 0.785)
    gem(bright, 0, 0.68, 0.115, 0.122)
  } else {
    for (let s of [-1, 1]) {
      box(base, s * 0.54, -0.41, 0, 0.038, 1.12, 0.038, -s * 0.24)
      for (let i = 0; i < 5; i++) {
        let y = 0.22 - i * 0.069 + (id % 3 === 1 ? 0.035 * i * i : 0)
        box(
          i % 2 ? white : bright,
          s * (0.2 + i * 0.38),
          y,
          -0.065 * i,
          0.415,
          0.12,
          0.96 - 0.084 * i,
          s * (id % 3 === 1 ? 0.09 * i : -0.18),
        )
        box(
          gold,
          s * (0.2 + i * 0.38),
          y + 0.04,
          0.45 - 0.106 * i,
          0.415,
          0.06,
          0.084,
          s * (id % 3 === 1 ? 0.09 * i : -0.18),
        )
      }
      if (id % 3 === 2)
        box(white, s * 1.65, 0.15, 0, 0.15, 0.68, 0.36, -s * 0.43)
    }
    gem(gold, 0, 0.21, 0.38, 0.19)
  }
  let obj = new T.Mesh(mergeGeometries(parts), material)
  models.set(key, obj)
  return obj.clone()
}
