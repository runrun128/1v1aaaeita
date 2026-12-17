import { V, direction } from './arena'
export function finishHit(s, target, by) {
  if (target.hp) return
  const ally =
    s.mode > 0 &&
    s.mode < 4 &&
    s.ps.some((q) => q !== target && q.team === target.team && q.hp && !q.down)
  if (!target.down && ally) {
    target.down = true
    target.hp = 50
    target.shield = 0
    target.crouch = true
    target.e = 0
    target.progress = target.drinking = target.re = target.slide = 0
    target.knockedBy = by?.id
  } else {
    target.down = false
    const credit = by || s.ps.find((q) => q.id === target.knockedBy)
    if (credit) credit.kills++
  }
}
export function rescue(p, s, arena) {
  if (p.down || !p.hp || p.gliding) return
  return s.ps.find((q) => {
    if (!q.down || !q.hp || q.team !== p.team) return false
    const v = new V(q.x - p.x, q.y - p.y, q.z - p.z),
      l = v.length()
    return (
      l < 2.65 &&
      arena.ray(new V(p.x, p.y + 0.75, p.z), v.normalize(), l).dist >= l - 0.05
    )
  })
}
export function aid(p, d, s, arena, dt) {
  if (p.down) {
    p.hp = Math.max(0, p.hp - 2 * dt)
    if (!p.hp) finishHit(s, p)
    return true
  }
  const q = rescue(p, s, arena)
  if (q && (p.bot || d.open) && !d.fire) {
    if (p.helping !== q.id) p.revive = 0
    p.helping = q.id
    p.revive += dt
    p.progress = 0
    if (p.revive >= 3) {
      q.down = false
      q.hp = 50
      q.knockedBy = null
      p.revive = 0
      p.helping = null
    }
    return true
  }
  p.helping = null
  p.revive = 0
  return false
}
export function ping(s, p, arena, yaw, pitch) {
  if (
    !p.hp ||
    p.lastPing > s.time - 0.4 ||
    !Number.isFinite(yaw) ||
    !Number.isFinite(pitch)
  )
    return
  p.lastPing = s.time
  const origin = new V(p.x, p.y + 1.4, p.z),
    dir = direction(yaw, pitch)
  const point = origin.addScaledVector(dir, arena.ray(origin, dir, 45).dist)
  p.ping = {
    x: point.x,
    z: point.z,
    y: Math.max(0.3, point.y),
    until: s.time + 10,
  }
}
export function slide(p, d, s) {
  if (
    p.running &&
    p.g &&
    d.crouch &&
    !d.j &&
    (!p.nextSlide || s.time >= p.nextSlide)
  ) {
    p.slide = 0.7
    p.nextSlide = s.time + 1.65
    let u = direction(d.yaw)
    p.glideX = u.x * d.dz - u.z * d.dx
    p.glideZ = u.z * d.dz + u.x * d.dx
  }
  if (d.j || !d.crouch || !p.g) p.slide = 0
}
