import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const cache = new Map()
export function editedGeometry(b, cube) {
  if (!b.mask || b.k === 3) return cube
  let key = b.k * 512 + b.mask
  if (cache.has(key)) return cache.get(key)
  const parts = [],
    n = b.k === 1 ? 3 : 2
  for (let i = 0; i < n * n; i++) {
    if (b.mask & (1 << i)) continue
    const col = i % n,
      row = Math.floor(i / n)
    let g = new T.BoxGeometry()
    if (n === 3) {
      const levels = [3, 2.2, 1, 0],
        top = levels[row],
        base = levels[row + 1]
      g.scale(1 / 3, (top - base) / 3, 1).translate(
        (col - 1) / 3,
        (top + base) / 6 - 0.5,
        0,
      )
    } else
      g.scale(0.5, 1, 0.5).translate((col - 0.5) * 0.5, 0, (row - 0.5) * 0.5)
    parts.push(g)
  }
  const geometry = parts.length ? mergeGeometries(parts) : cube
  cache.set(key, geometry)
  return geometry
}
function localX(b, x, z) {
  return [x - b.x, b.z - z, b.x - x, z - b.z][b.r]
}
export function floorHole(b, x, z) {
  const h = localX(b, x, z),
    v = [z - b.z, x - b.x, b.z - z, b.x - x][b.r]
  return b.mask & (1 << ((v >= 0 ? 2 : 0) + (h >= 0 ? 1 : 0)))
}
export function wallRange(b, x, z, y, height) {
  if (!b.mask) return true
  const u = localX(b, x, z),
    v = y - b.y
  for (let col = 0; col < 3; col++) {
    if (Math.abs(u - ((col - 1) * 4) / 3) > 0.66667 + 0.38) continue
    for (let row = 0; row < 3; row++) {
      if (b.mask & (1 << (row * 3 + col))) continue
      if (v < [3, 2.2, 1][row] && v + height > [2.2, 1, 0][row]) return true
    }
  }
  return false
}
export function nearPiece(p, b) {
  return (
    Math.hypot(p.x - b.x, p.z - b.z, p.y + 1 - (b.y + (b.k === 2 ? 0 : 1.5))) <
    6.5
  )
}
export function editTarget(p, bs, yaw, pitch) {
  const eye = new T.Vector3(p.x, p.y + 1.35, p.z)
  const dir = new T.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  )
  let best,
    score = Infinity
  for (let b of bs) {
    if (b.team !== p.team || !nearPiece(p, b)) continue
    let v = new T.Vector3(b.x, b.y + (b.k === 2 ? 0 : 1.5), b.z).sub(eye)
    const dot = v.clone().normalize().dot(dir)
    if (dot < -0.12) continue
    let cost = v.length() + (1 - dot) * 6
    if (cost < score) {
      score = cost
      best = b
    }
  }
  return best
}
export function applyEdit(game, id, request) {
  const s = game.s,
    p = s.ps.find((q) => q.id === id),
    b = s.bs.find((o) => o.uid === request?.uid)
  if (
    !p?.hp ||
    p.down ||
    p.gliding ||
    !b ||
    !b.uid ||
    b.team !== p.team ||
    !nearPiece(p, b) ||
    !Number.isInteger(request.mask)
  )
    return false
  const mask = request.mask
  if (mask < 0 || mask >= (b.k === 1 ? 511 : b.k === 2 ? 15 : 4)) return false
  if (
    b.k === 1 &&
    s.ps.some(
      (q) =>
        q.hp &&
        Math.abs(b.r % 2 ? q.x - b.x : q.z - b.z) < 0.5 &&
        Math.abs(localX(b, q.x, q.z)) < 2.42 &&
        wallRange({ ...b, mask }, q.x, q.z, q.y, q.crouch ? 1.59 : 2.14),
    )
  )
    return false
  if (b.k === 3) b.r = mask
  else b.mask = mask
  game.arena.sync(s.bs)
  return true
}
export function editor(b, p, modal, item, done) {
  modal(['', '壁を編集', '床を編集', '階段を編集'][b.k])
  let mask = b.k === 3 ? b.r : b.mask || 0
  const n = b.k === 1 ? 3 : 2
  const grid = document.createElement('div')
  grid.className = 'editGrid'
  grid.style.gridTemplateColumns = 'repeat(' + n + ',1fr)'
  item(
    b.k === 3
      ? '上り方向を選択してください。'
      : '開けたいマスを選んで確定します。黄色のマスが開きます。',
  )
  document.getElementById('body').append(grid)
  let flip = b.k === 1 && [p.z - b.z, p.x - b.x, b.z - p.z, b.x - p.x][b.r] < 0
  function paint() {
    for (let el of grid.children) {
      const i = +el.dataset.index,
        on = b.k === 3 ? mask === i : !!(mask & (1 << i))
      el.className = on ? 'cut' : ''
      el.textContent =
        b.k === 3 ? ['北 ↑', '西 ←', '南 ↓', '東 →'][i] : on ? '✕' : ''
      el.setAttribute('aria-pressed', String(on))
    }
  }
  for (let j = 0; j < n * n; j++) {
    const i = flip ? j - (j % n) + n - 1 - (j % n) : j
    let el = document.createElement('button')
    el.dataset.index = i
    el.setAttribute('aria-label', 'マス ' + (j + 1))
    el.onclick = () => {
      mask = b.k === 3 ? i : mask ^ (1 << i)
      paint()
    }
    grid.append(el)
  }
  paint()
  if (b.k === 1) {
    let row = document.createElement('div')
    row.className = 'patterns'
    for (let [label, code] of [
      ['窓', 16],
      ['出入口', 144],
      ['アーチ', 504],
    ]) {
      let btn = document.createElement('button')
      btn.textContent = label
      btn.onclick = () => {
        mask = code
        paint()
      }
      row.append(btn)
    }
    document.getElementById('body').append(row)
  }
  item('元に戻す', () => {
    mask = b.k === 3 ? b.initial : 0
    paint()
  })
  item('確定', () => done({ uid: b.uid, mask }), 'yellow')
}
