import { guns, gunIds } from './weapons'
import { V } from './arena'
export const OPEN_TIME = 1
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function targetItem(p, drops, arena) {
  if (!p.hp || p.gliding || p.y > 1.65) return
  let best,
    score = Infinity
  for (let o of drops) {
    const r = distance(o, p)
    if (r > 2.6 || (o.type === 3 && p.pots >= 5)) continue
    const value = r + (o.type === 0 ? 0.25 : 0)
    if (value >= score) continue
    const origin = new V(p.x, p.y + 0.88, p.z),
      dir = new V(o.x, 0.53, o.z).sub(origin),
      len = dir.length()
    if (arena.ray(origin, dir.normalize(), len).dist < len - 0.12) continue
    score = value
    best = o
  }
  return best
}
export function fillChests(s, arena) {
  s.drops = []
  s.dropVersion = 0
  const order = [...gunIds]
  for (let i = 0; i < arena.size; i++) {
    let x, z
    let start = s.ps[i]
    if (start) {
      x = start.x - 1.61 * Math.sin(start.yaw) + 1.05 * Math.cos(start.yaw)
      z = start.z - 1.61 * Math.cos(start.yaw) - 1.05 * Math.sin(start.yaw)
      if (
        arena.obs.some(
          (o) =>
            Math.abs(o.x - x) < o.w + 0.75 && Math.abs(o.z - z) < o.d + 0.75,
        )
      ) {
        x = start.x
        z = start.z
      }
    } else {
      let tries = 0
      do {
        x = (Math.random() * 2 - 1) * (arena.size - 4)
        z = (Math.random() * 2 - 1) * (arena.size - 4)
        tries++
      } while (
        tries < 200 &&
        (arena.obs.some(
          (o) => Math.abs(o.x - x) < o.w + 1 && Math.abs(o.z - z) < o.d + 1,
        ) ||
          s.drops.some((o) => distance(o, { x, z }) < 3))
      )
    }
    if (i % 6 === 0)
      for (let j = 5; j > 0; j--) {
        let k = Math.floor(Math.random() * (j + 1))
        ;[order[j], order[k]] = [order[k], order[j]]
      }
    s.drops.push({ x, z, id: i, type: 0, gun: order[i % 6] })
  }
}
function open(s, o, arena, p) {
  s.dropVersion++
  s.drops.splice(s.drops.indexOf(o), 1)
  for (let type = 1; type <= 3; type++) {
    let a = p.yaw + [0, 0.1, 1.88, -1.94][type],
      x = o.x + Math.sin(a) * 0.79,
      z = o.z + Math.cos(a) * 0.79
    if (Math.hypot(p.x - x, p.z - z) > 2.54) {
      x = o.x
      z = o.z
    }
    if (
      arena.obs.some(
        (b) => Math.abs(x - b.x) < b.w + 0.14 && Math.abs(z - b.z) < b.d + 0.14,
      )
    ) {
      x = o.x
      z = o.z
    }
    s.drops.push({
      x,
      z,
      type,
      id: 1000 + o.id * 3 + type,
      gun: o.gun,
      amount: type === 2 ? guns[o.gun].capacity * 2 : 1,
      born: s.time,
    })
  }
}
export function supplies(s, p, d, arena, dt) {
  const o = targetItem(p, s.drops, arena)
  const tap = d.take !== p.lastTake,
    drink = d.drink !== p.lastDrink
  p.lastTake = d.take
  p.lastDrink = d.drink
  if (drink && p.pots && p.shield < 50 && !p.drinking && !p.gliding) {
    p.drinking = 1.5
    p.re = 0
  }
  if (p.drinking) {
    if (d.fire || d.j || d.run) p.drinking = 0
    else {
      p.drinking = Math.max(0, p.drinking - dt)
      if (!p.drinking) {
        p.hp += 50 - p.shield
        p.shield = 50
        p.pots--
      }
    }
  }
  if (o && o.type === 0 && d.open && !d.fire && !p.drinking) {
    if (p.openId !== o.id) {
      p.openId = o.id
      p.progress = 0
    }
    p.progress += dt
    if (p.progress + 1e-7 >= OPEN_TIME) {
      open(s, o, arena, p)
      p.progress = 0
      p.openId = -1
      p.pickup = o.id
      p.pickType = 0
      p.pickTime = s.time
    }
    return
  }
  p.progress = 0
  p.openId = -1
  if (!tap || !o || o.type === 0 || p.drinking || (!p.bot && d.target !== o.id))
    return
  let spec = guns[o.gun]
  if (o.type === 1) {
    if (!p.bag[o.gun]) {
      p.bag[o.gun] = true
      p.mag[o.gun] = spec.capacity
    } else p.reserve[spec.kind] += spec.capacity
    if (p.w < 0 || p.w === 2) {
      p.w = o.gun
      d.w = o.gun
    }
  } else if (o.type === 2) p.reserve[spec.kind] += o.amount
  else p.pots++
  p.pickup = o.id
  p.pickType = o.type
  p.pickGun = o.gun
  p.pickTime = s.time
  s.dropVersion++
  s.drops.splice(s.drops.indexOf(o), 1)
}
export function botLoot(p, s, d, arena) {
  const loaded = gunIds.find(
    (i) => p.bag[i] && (p.mag[i] || p.reserve[guns[i].kind]),
  )
  d.open = false
  if (loaded != null && p.w !== loaded) d.w = loaded
  if (p.pots && p.shield < 25 && !p.drinking) d.drink = (d.drink || 0) + 1
  const near = targetItem(p, s.drops, arena)
  if (near?.type) {
    d.take = (d.take || 0) + 1
    d.fire = false
    d.j = false
    d.dx = d.dz = 0
    return
  }
  if (loaded != null || Math.hypot(p.x, p.z) > s.r - 2) return
  let o =
    near ||
    s.drops
      .filter((x) => x.type < 2)
      .sort((x, y) => distance(x, p) - distance(y, p))[0]
  if (!o) {
    d.w = 2
    return
  }
  d.open = !!near
  d.fire = false
  d.j = false
  d.dx = 0
  d.dz = near || p.gliding ? 0 : 1
  d.yaw = Math.atan2(p.x - o.x, p.z - o.z)
}
