import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const types = ['中口径弾', '散弾', '小口径弾', '大口径弾']
export const guns = [
  [
    'アサルトライフル',
    'AR',
    30,
    0.115,
    25,
    43,
    130,
    1.35,
    0,
    0x4cbfff,
    0.036,
    0.63,
  ],
  [
    'ポンプショットガン',
    'SG',
    6,
    0.72,
    78,
    110,
    24,
    1.8,
    1,
    0xff632c,
    0.087,
    0.79,
  ],
  null,
  [
    'サブマシンガン',
    'SMG',
    36,
    0.072,
    16,
    24,
    53,
    1.45,
    2,
    0x48f5b5,
    0.022,
    0.39,
  ],
  ['スナイパー', 'SR', 3, 1.35, 99, 160, 200, 2.45, 3, 0xbb81ff, 0.119, 1.03],
  ['ピストル', 'PST', 15, 0.235, 30, 51, 72, 1.05, 2, 0xffce38, 0.043, 0.26],
  [
    'ヘビーライフル',
    'DMR',
    12,
    0.37,
    48,
    83,
    155,
    1.95,
    0,
    0xff5989,
    0.061,
    0.86,
  ],
].map((row) => {
  if (!row) return null
  const [
    name,
    short,
    capacity,
    delay,
    damage,
    head,
    range,
    reload,
    kind,
    color,
    recoil,
    length,
  ] = row
  return {
    name,
    short,
    capacity,
    delay,
    damage,
    head,
    range,
    reload,
    kind,
    color,
    recoil,
    length,
  }
})
export const gunIds = [0, 1, 3, 4, 5, 6]
export function itemName(o) {
  if (!o) return ''
  if (o.type === 0) return '宝箱'
  if (o.type === 1) return guns[o.gun].name
  if (o.type === 2) return types[guns[o.gun].kind] + ' × ' + o.amount
  return 'シールドポーション'
}
const cache = [],
  mat = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.28,
    roughness: 0.39,
  })
export function weapon(id) {
  if (cache[id]) return cache[id].clone()
  let { length: L, color: C } = guns[id],
    dark = 0x14203a,
    metal = 0x495974,
    white = 0xf6f7ff,
    parts = []
  function part(g, c, x, y, z, r = 0) {
    g.rotateX(r)
    g.translate(x, y, z)
    if (g.index) g = g.toNonIndexed()
    let shade = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < arr.length; i += 3) shade.toArray(arr, i)
    g.setAttribute('color', new T.BufferAttribute(arr, 3))
    g.deleteAttribute('uv')
    parts.push(g)
  }
  const box = (c, x, y, z, w, h, d, r) =>
    part(new T.BoxGeometry(w, h, d), c, x, y, z, r)
  const pipe = (c, x, y, z, r, l) =>
    part(new T.CylinderGeometry(r, r, l, 12), c, x, y, z, Math.PI / 2)
  box(dark, 0, -0.095, -0.09, 0.094, 0.235, 0.103, -0.22)
  box(C, 0, 0.011, 0, 0.155, 0.148, id === 5 ? 0.34 : 0.49)
  box(metal, 0, -0.06, 0, 0.159, 0.044, 0.36)
  if (id !== 5) {
    box(dark, 0, 0.01, -0.31, 0.097, 0.092, 0.3)
    box(id === 1 ? 0xa64b27 : metal, 0, -0.003, -0.41, 0.137, 0.166, 0.2)
    box(C, 0, -0.009, -0.513, 0.154, 0.202, 0.036)
    box(dark, 0, 0.094, -0.02, 0.09, 0.033, 0.39)
  }
  pipe(dark, 0, 0.02, L / 2, 0.044, L)
  pipe(C, 0, 0.02, L - 0.048, 0.058, 0.095)
  pipe(0x080e1d, 0, 0.02, L, 0.034, 0.01)
  if (id === 1) {
    pipe(metal, 0, -0.062, 0.415, 0.04, 0.54)
    box(0x803522, 0, -0.053, 0.385, 0.142, 0.106, 0.26)
    for (let j = 0; j < 5; j++)
      box(0xe59b53, 0, -0.06, 0.29 + j * 0.05, 0.15, 0.094, 0.015)
    for (let j = 0; j < 4; j++)
      pipe(0xffbc36, 0.083, 0.024, j * 0.057 - 0.18, 0.024, 0.047)
  } else if (id === 5) {
    box(white, 0, 0.082, 0.029, 0.149, 0.066, 0.382)
    box(dark, 0, 0.13, 0.18, 0.04, 0.038, 0.034)
    box(C, 0, -0.211, -0.067, 0.12, 0.051, 0.125)
  } else {
    box(metal, 0, -0.16, 0.108, 0.112, id === 3 ? 0.36 : 0.25, 0.138, -0.16)
    box(C, 0, id === 3 ? -0.34 : -0.288, 0.14, 0.124, 0.052, 0.15)
    if (id === 3) pipe(dark, 0, 0.02, 0.288, 0.075, 0.169)
    else {
      box(id === 4 ? metal : white, 0, 0.01, 0.35, 0.151, 0.137, 0.27)
      for (let j = 0; j < 5; j++)
        box(dark, 0, 0.054, 0.245 + j * 0.048, 0.16, 0.047, 0.018)
    }
  }
  if (id === 4 || id === 6) {
    let r = id === 4 ? 0.095 : 0.068
    box(dark, 0, 0.144, -0.06, 0.09, 0.11, 0.12)
    pipe(dark, 0, 0.217, -0.03, r, 0.4)
    pipe(C, 0, 0.217, -0.19, r + 0.012, 0.045)
    pipe(0x51dfff, 0, 0.217, -0.238, r - 0.018, 0.02)
    pipe(metal, 0, 0.02, L - 0.152, 0.063, 0.19)
  } else if (id !== 5) box(white, 0, 0.15, -0.09, 0.065, 0.077, 0.1)
  cache[id] = new T.Mesh(mergeGeometries(parts), mat)
  return cache[id].clone()
}
