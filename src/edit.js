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
// Keep the grid independent of the solid mesh, including cells already cut out.
export function editor(b, scene, camera, done) {
  const root = new T.Group(),
    cells = [],
    ray = new T.Raycaster(),
    wall = b.k === 1,
    ramp = b.k === 3
  root.position.set(b.x, b.y + (wall ? 1.5 : ramp ? 1.5 : 0.05), b.z)
  root.rotation.set(
    wall ? 0 : ramp ? -Math.PI / 2 + 0.6435011 : -Math.PI / 2,
    (b.r * Math.PI) / 2,
    0,
    'YXZ',
  )
  scene.add(root)
  const n = wall ? 3 : 2,
    levels = wall ? [1.5, 0.7, -0.5, -1.5] : ramp ? [2.5, 0, -2.5] : [2, 0, -2]
  for (let i = 0; i < n * n; i++) {
    const row = Math.floor(i / n),
      hi = levels[row],
      lo = levels[row + 1]
    const tile = new T.Mesh(
      new T.PlaneGeometry(4 / n - 0.035, hi - lo - 0.035),
      new T.MeshBasicMaterial({
        transparent: true,
        side: T.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    )
    tile.position.set((((i % n) + 0.5) * 4) / n - 2, (hi + lo) / 2, 0)
    tile.renderOrder = 500
    cells.push(tile)
    root.add(tile)
  }
  root.updateMatrixWorld()
  let mask = ramp ? b.r : b.mask || 0,
    drag = false,
    cut = false,
    pointer
  const hud = document.getElementById('hud'),
    label = document.createElement('div')
  label.id = 'editHelp'
  label.textContent = ramp
    ? '選択で90°回転　／　照準でリセット'
    : 'なぞって離すと確定　／　照準でリセット'
  hud.append(label)
  hud.classList.add('editing')
  function hit(x = 0, y = 0) {
    camera.updateMatrixWorld()
    ray.setFromCamera({ x, y }, camera)
    const local = ray.ray
      .clone()
      .applyMatrix4(root.matrixWorld.clone().invert())
    const point = local.intersectPlane(
      new T.Plane(new T.Vector3(0, 0, 1)),
      new T.Vector3(),
    )
    if (
      !point ||
      Math.abs(point.x) > 2.05 ||
      Math.abs(point.y) > levels[0] + 0.05
    )
      return -1
    const row = wall
      ? point.y > 0.7
        ? 0
        : point.y > -0.5
          ? 1
          : 2
      : point.y > 0
        ? 0
        : 1
    const col = wall
      ? Math.abs(point.x) < 0.7
        ? 1
        : point.x < 0
          ? 0
          : 2
      : point.x < 0
        ? 0
        : 1
    return row * n + col
  }
  function paint(i) {
    if (drag && i >= 0 && !ramp) mask = cut ? mask | (1 << i) : mask & ~(1 << i)
    cells.forEach((tile, j) => {
      const removed = !ramp && mask & (1 << j)
      tile.material.color.set(
        removed ? 0xffbf42 : j === i ? 0xb6fcff : 0x039dff,
      )
      tile.material.opacity = j === i ? 0.75 : removed ? 0.36 : 0.69
    })
  }
  function start(i) {
    if (i < 0 && !ramp) return
    drag = true
    cut = !(mask & (1 << i))
    if (ramp) mask = (mask + 1) % 4
    paint(i)
  }
  function release() {
    if (drag) done({ uid: b.uid, mask })
  }
  function touch(e) {
    if (e.pointerType === 'mouse') return
    const i = hit(
      (e.clientX / innerWidth) * 2 - 1,
      1 - (e.clientY / innerHeight) * 2,
    )
    if (e.type === 'pointerdown') {
      if (pointer != null || i < 0 || e.target.closest('button')) return
      pointer = e.pointerId
      hud.setPointerCapture(pointer)
      start(i)
    }
    if (pointer !== e.pointerId) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'pointermove') paint(i)
    if (e.type === 'pointerup') release()
    if (e.type === 'pointercancel') done()
  }
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']
  events.forEach((k) => hud.addEventListener(k, touch, true))
  return {
    uid: b.uid,
    action(k) {
      if (k === 'Fire') start(hit())
      if (k === 'Aim') done({ uid: b.uid, mask: ramp ? b.initial : 0 })
      if (k === 'KeyV' || k === 'Escape') done()
    },
    tick(held) {
      if (pointer != null) return
      paint(hit())
      if (!held('Fire')) release()
    },
    dispose() {
      events.forEach((k) => hud.removeEventListener(k, touch, true))
      root.removeFromParent()
      label.remove()
      hud.classList.remove('editing')
      cells.forEach((o) => {
        o.geometry.dispose()
        o.material.dispose()
      })
    },
  }
}
