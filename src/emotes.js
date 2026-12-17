import * as T from 'three'
export const emoteNames = [
  '停止',
  '手を振る',
  'リズムダンス',
  'スピン',
  '大爆笑',
  'おそいぞ',
  'かかってこい',
  '勝利のドヤ顔',
  'やれやれ',
  'パチパチ拍手',
  '余裕のステップ',
  'またね！',
]
const calls = [
  'HA HA!',
  'まだ？',
  'COME ON!',
  '余裕！',
  'おや？',
  'BRAVO!',
  '♪ EASY ♪',
  'BYE!',
]
const materials = new Map()
function bubble(id) {
  if (materials.has(id)) return materials.get(id)
  let c = document.createElement('canvas')
  c.width = 384
  c.height = 144
  let g = c.getContext('2d')
  g.fillStyle = '#0c1239'
  g.beginPath()
  g.roundRect(5, 8, 372, 111, 32)
  g.fill()
  g.fillStyle = id % 2 ? '#70faff' : '#ffed4c'
  g.beginPath()
  g.roundRect(10, 8, 360, 100, 26)
  g.fill()
  g.beginPath()
  g.moveTo(100, 94)
  g.lineTo(65, 139)
  g.lineTo(155, 97)
  g.fill()
  g.fillStyle = '#131934'
  g.font = 'italic 1000 62px Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(calls[id - 4], 190, 60, 333)
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  let m = new T.SpriteMaterial({ map, transparent: true, depthWrite: false })
  materials.set(id, m)
  return m
}
export function taunt(root, id, t, lobby, body, head, a, b, l, r) {
  if (root.callout) root.callout.visible = false
  if (id < 4 || id >= emoteNames.length) return
  let w = Math.sin(t * 6),
    fast = Math.sin(t * 13),
    slow = Math.sin(t * 3)
  head.rotation.set(0.04, 0.18, 0.03)
  body.rotation.set(0, 0, 0)
  a.rotation.set(0, 0, -0.19)
  b.rotation.set(0, 0, 0.19)
  switch (id) {
    case 4:
      body.rotation.x = 0.26 + 0.3 * fast
      head.rotation.x = -0.33 + 0.17 * fast
      a.rotation.set(-1.01, 0.96, -0.14)
      b.rotation.set(-1.01, -0.96, 0.14)
      body.position.y -= 0.055 * Math.abs(fast)
      break
    case 5:
      body.rotation.y = 0.31
      head.rotation.x = 0.39
      head.rotation.y = -0.57
      a.rotation.set(-1.48, 0.65, 0)
      b.rotation.set(-1.59, -0.87 + 0.14 * fast, 0)
      break
    case 6:
      body.rotation.y = -0.46
      head.rotation.y = 0.43
      head.rotation.z = 0.14
      b.rotation.set(-1.88 + 0.46 * w, -0.27, 0.22)
      a.rotation.z = -0.63
      break
    case 7:
      body.rotation.y = 0.55 * slow
      head.rotation.x = -0.36
      a.rotation.set(-0.45, 0, -2.18 - 0.19 * w)
      b.rotation.set(-0.45, 0, 2.18 + 0.19 * w)
      break
    case 8:
      head.rotation.y = slow * 0.56
      head.rotation.z = 0.25 * w
      a.rotation.z = -1.47 - 0.24 * w
      b.rotation.z = 1.47 + 0.24 * w
      body.position.y += 0.04 * w
      break
    case 9:
      a.rotation.set(-1.46, 0.31 + 0.25 * w, 0)
      b.rotation.set(-1.46, -0.31 - 0.25 * w, 0)
      head.rotation.x = 0.16 * w
      break
    case 10:
      body.rotation.z = 0.31 * w
      head.rotation.z = -0.34 * w
      a.rotation.z = -1.63 + 0.64 * w
      b.rotation.z = 1.63 + 0.64 * w
      l.rotation.x = 0.69 * Math.max(w, 0)
      r.rotation.x = 0.69 * Math.max(-w, 0)
      break
    case 11:
      body.rotation.y = 2.4 + 0.22 * slow
      head.rotation.y = -0.81
      b.rotation.z = 2.53 + 0.45 * fast
      a.rotation.z = -0.72
      break
  }
  if (!root.callout) {
    root.callout = new T.Sprite(bubble(id))
    root.add(root.callout)
  }
  const o = root.callout
  o.visible = true
  o.material = bubble(id)
  o.position.set(lobby ? 0.74 : 0, (lobby ? 2 : 2.56) + 0.038 * w, 0.12)
  o.scale.set(0.91, 0.34, 1).multiplyScalar((lobby ? 1 : 1.42) + 0.045 * w)
}
