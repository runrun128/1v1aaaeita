import { finishHit, aid, rescue, slide } from './team'
import { guns, gunIds } from './weapons'
import { fillChests, supplies, botLoot } from './supplies'
import { emoteNames } from './emotes'
import { V, clamp, direction, placement, canBuild } from './arena'
export const modes = [
    'ソロ',
    'デュオ',
    'トリオ',
    'スクワッド',
    'タイマン',
    '建築練習',
  ],
  ammo = guns.map((g) => g?.capacity || 0),
  lengths = [1, 2, 3, 4, 1, 1]
export const isRoyale = (mode) => mode >= 0 && mode <= 3
export const capacity = (mode) => Math.floor(16 / lengths[mode]) * lengths[mode]
export const empty = () => ({
  open: false,
  take: 0,
  target: -1,
  drink: 0,
  dx: 0,
  dz: 0,
  yaw: 0,
  pitch: 0,
  k: 0,
  w: 0,
  e: 0,
})
export function input(d) {
  let num = (x, l, h) => (Number.isFinite(x) ? clamp(x, l, h) : 0)
  return {
    dx: num(d.dx, -1, 1),
    dz: num(d.dz, -1, 1),
    yaw: num(d.yaw, -1e6, 1e6),
    pitch: num(d.pitch, -1.35, 1.35),
    w: num(d.w, -1, 6) | 0,
    open: !!d.open,
    take: num(d.take, 0, 1e7) | 0,
    target: num(d.target, -1, 1e7) | 0,
    drink: num(d.drink, 0, 1e7) | 0,
    k: num(d.k, 0, 3) | 0,
    e: num(d.e, 0, emoteNames.length - 1) | 0,
    j: !!d.j,
    fire: !!d.fire,
    reload: !!d.reload,
    run: !!d.run,
    crouch: !!d.crouch,
    ads: !!d.ads,
  }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export class Game {
  constructor(mode, members, arena) {
    this.arena = arena
    this.inputs = Object.create(null)
    this.events = []
    this.pieceId = 0
    let size = lengths[mode],
      count = isRoyale(mode) ? capacity(mode) : mode === 4 ? 2 : members.length
    this.s = {
      mapId: arena.mapId,
      mode,
      ps: [],
      bs: [],
      time: 0,
      r: arena.size * 1.45,
      win: -1,
    }
    for (let i = 0; i < count; i++) {
      let t = Math.floor(i / size),
        a = (t * Math.PI * 2) / (count / size) + (i % size) * 0.115,
        r = mode === 5 ? Math.round(arena.size * 0.19) * 4 : arena.size * 0.76,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r
      for (
        let j = 0;
        j < 50 &&
        arena.obs.some(
          (o) => Math.abs(x - o.x) < o.w + 1 && Math.abs(z - o.z) < o.d + 1,
        );
        j++
      ) {
        a += 0.065
        x = Math.sin(a) * r
        z = Math.cos(a) * r
      }
      const p = {
        id: 'bot' + i,
        name: 'BOT ' + (i + 1),
        skin: i % 6,
        ...members[i],
        bot: !members[i],
        team: t,
        x,
        z,
        y: isRoyale(mode) ? 28 : 0,
        gliding: isRoyale(mode),
        shield: isRoyale(mode) ? 0 : 50,
        bag: guns.map((g) => !!g && !isRoyale(mode)),
        reserve: [0, 0, 0, 0],
        pots: 0,
        drinking: 0,
        progress: 0,
        lastTake: 0,
        lastDrink: 0,
        crouch: false,
        running: false,
        yaw: a,
        pitch: 0,
        v: 0,
        g: !isRoyale(mode),
        hp: isRoyale(mode) ? 100 : 150,
        kills: 0,
        mag: isRoyale(mode) ? ammo.map(() => 0) : [...ammo],
        w: isRoyale(mode) ? 2 : 0,
        re: 0,
        cd: 0,
        e: 0,
        walk: false,
        mats: isRoyale(mode) ? 0 : mode === 5 ? 999 : 60,
      }
      this.s.ps.push(p)
      this.inputs[p.id] = { ...empty(), yaw: a, w: p.w }
    }
    if (isRoyale(mode)) {
      fillChests(this.s, arena)
      this.s.phase = 1
    }
  }
  harvest(p) {
    const s = this.s,
      dir = direction(p.yaw, clamp(p.pitch, -0.84, 0.84))
    const origin = new V(p.x, p.y + (p.crouch ? 0.74 : 1.06), p.z)
    const hit = this.arena.ray(origin, dir, 3.15)
    let victim = null,
      amount = 0
    for (let q of s.ps) {
      if (!q.hp || q.team === p.team || q.gliding || s.mode === 5) continue
      const delta = new V(q.x, q.y + (q.crouch ? 0.7 : 1), q.z).sub(origin),
        t = delta.dot(dir)
      if (
        t > 0 &&
        t < hit.dist &&
        delta.addScaledVector(dir, -t).length() < 0.98
      ) {
        victim = q
        hit.dist = t
      }
    }
    if (victim) {
      amount = Math.min(35, victim.hp)
      victim.hp -= amount
      victim.shield = Math.max(0, victim.shield - amount)
      finishHit(s, victim, p)
    } else if (hit.resource || hit.idx >= 0) {
      if (hit.idx >= 0) {
        const wall = s.bs[hit.idx]
        wall.hp -= 75
        if (wall.hp <= 0) {
          s.bs.splice(hit.idx, 1)
          this.arena.sync(s.bs)
        }
      }
      if (s.mode !== 5) {
        amount = Math.min(hit.idx >= 0 ? 1 : 5, 999 - p.mats)
        p.mats += amount
      }
    }
    this.events.push([
      p.id,
      origin.toArray(),
      origin.addScaledVector(dir, hit.dist).toArray(),
      victim?.id,
      false,
      Math.ceil(amount),
      false,
      true,
    ])
  }
  shoot(p) {
    const spec = guns[p.w]
    if (!spec || !p.bag[p.w]) return
    let s = this.s,
      dir = direction(p.yaw, p.pitch),
      origin = new V(p.x, p.y + (p.crouch ? 0.93 : 1.43), p.z),
      hit = this.arena.ray(origin, dir, spec.range),
      target,
      head = false
    for (let q of s.ps)
      if (q.hp && !q.gliding && q.team !== p.team) {
        let rel = new V(q.x, q.y + (q.crouch ? 0.7 : 1), q.z).sub(origin),
          t = rel.dot(dir),
          point = dir.clone().multiplyScalar(t).sub(rel)
        if (
          t > 0 &&
          t < hit.dist &&
          Math.hypot(point.x, point.z) < (p.w === 1 ? 0.88 : 0.45) &&
          Math.abs(point.y) < (q.crouch ? 0.7 : 1.04)
        ) {
          target = q
          hit.dist = t
          head = point.y > (q.crouch ? 0.28 : 0.57)
        }
      }
    const before = target?.hp ?? 0,
      shieldBefore = target?.shield || 0
    if (target && s.mode !== 5) {
      const damage = p.bot
        ? Math.min(20, Math.ceil(spec.damage * 0.38))
        : head
          ? spec.head
          : spec.damage
      target.hp = Math.max(0, target.hp - damage)
      target.shield = Math.max(0, target.shield - damage)
      finishHit(s, target, p)
    } else if (!target && hit.idx >= 0) {
      let b = s.bs[hit.idx]
      b.hp -= Math.max(18, spec.damage + 9)
      if (b.hp <= 0) {
        s.bs.splice(hit.idx, 1)
        this.arena.sync(s.bs)
      }
    }
    this.events.push([
      p.id,
      origin.toArray(),
      origin.addScaledVector(dir, hit.dist).toArray(),
      target?.id,
      head,
      Math.round(before - (target?.hp ?? 0)),
      shieldBefore > 0 && !target?.shield,
    ])
  }
  step(dt) {
    let s = this.s
    s.time += dt
    if (isRoyale(s.mode)) {
      const radius = this.arena.size,
        rings = [
          radius * 1.45,
          radius * 0.85,
          radius * 0.52,
          radius * 0.27,
          9,
          2,
        ],
        i = Math.min(4, Math.floor(s.time / 38)),
        local = s.time - 38 * i
      s.phase = i + 1
      s.wait = Math.max(0, Math.ceil(14 - local))
      s.r =
        rings[i] + (rings[i + 1] - rings[i]) * clamp((local - 14) / 24, 0, 1)
    } else if (s.mode !== 5)
      s.r = Math.max(
        2,
        this.arena.size *
          1.45 *
          (1 - Math.max(0, s.time - 12) / (s.mode === 4 ? 95 : 180)),
      )
    for (let p of s.ps) {
      if (!p.hp) continue
      let d = this.inputs[p.id]
      if (p.down) {
        aid(p, d, s, this.arena, dt)
        this.arena.move(p, 0, 0, dt)
        continue
      }
      if (p.bot) {
        let q = s.ps
          .filter((q) => q.hp && q.team !== p.team)
          .sort((a, b) => dist(p, a) - dist(p, b))[0]
        if (!q) continue
        let l = dist(p, q),
          a = s.time * 2 + p.team
        d.yaw = Math.atan2(p.x - q.x, p.z - q.z) + Math.sin(a) * 0.083
        d.pitch = Math.atan2(q.y - p.y - 0.2, l)
        d.dz = l > 11 ? 1 : 0.08
        d.dx = Math.sin(a * 0.7) * 0.68
        d.fire = l < 37 && s.time > (isRoyale(s.mode) ? 10 : 3)
        d.j = Math.random() < 0.009
        if (Math.hypot(p.x, p.z) > s.r - 3) {
          d.yaw = Math.atan2(p.x, p.z)
          d.dz = 1
          d.fire = false
        }
      }
      if (p.bot && isRoyale(s.mode)) botLoot(p, s, d, this.arena)
      if (p.bot && s.mode > 0 && s.mode < 4) {
        let q = s.ps.find((o) => o.team === p.team && o.down && o.hp)
        if (q) {
          d.yaw = Math.atan2(p.x - q.x, p.z - q.z)
          d.dz = rescue(p, s, this.arena) ? 0 : 1
          d.dx = 0
          d.fire = false
          d.j = false
          d.open = true
        }
      }
      slide(p, d, s)
      p.yaw = d.yaw
      p.pitch = d.pitch
      p.e = d.e
      p.walk = Math.hypot(d.dx, d.dz) > 0.03
      p.crouch = d.crouch && p.g && !d.j && !p.gliding
      p.running = !!(d.run && p.walk && !p.crouch && !d.ads && !p.gliding)
      if (p.gliding) p.v = -4.5 + 23 * dt
      let speed =
          ((p.gliding
            ? 6.4
            : p.crouch
              ? 2.6
              : d.ads
                ? 3.8
                : p.running
                  ? 9
                  : 5.9) *
            dt) /
          Math.max(1, Math.hypot(d.dx, d.dz)),
        u = direction(d.yaw)
      if (p.slide > 0) {
        speed =
          ((4 + 12 * p.slide) * dt) / (Math.hypot(p.glideX, p.glideZ) || 1)
        p.slide = Math.max(0, p.slide - dt)
      }
      if (p.g && d.j) p.v = 8.8
      this.arena.move(
        p,
        (p.slide ? p.glideX : u.x * d.dz - u.z * d.dx) * speed,
        (p.slide ? p.glideZ : u.z * d.dz + u.x * d.dx) * speed,
        dt,
      )
      if (p.gliding) {
        if (!p.g) continue
        p.gliding = false
      }

      if (Math.hypot(p.x, p.z) > s.r && s.mode !== 5) {
        p.hp = Math.max(0, p.hp - dt * 12)
        p.shield = Math.max(0, p.shield - dt * 12)
      }
      if (!p.hp) {
        finishHit(s, p)
        continue
      }
      if (s.mode > 0 && s.mode < 4 && aid(p, d, s, this.arena, dt)) continue
      if (isRoyale(s.mode)) supplies(s, p, d, this.arena, dt)
      if (p.w !== d.w && (d.w === 2 || p.bag[d.w])) {
        p.w = d.w
        p.re = 0
      }
      p.cd -= dt
      const spec = guns[p.w]
      const finite = isRoyale(s.mode)
      if (p.drinking || p.progress) continue
      if (p.re > 0 && spec) {
        p.re = Math.max(0, p.re - dt)
        if (!p.re) {
          const amount = Math.min(
            spec.capacity - p.mag[p.w],
            finite ? p.reserve[spec.kind] : Infinity,
          )
          p.mag[p.w] += amount
          if (finite) p.reserve[spec.kind] -= amount
        }
      }
      if (!d.k && p.w === 2) {
        if (d.fire && p.cd <= 0 && !p.e) {
          p.cd = 0.52
          this.harvest(p)
        }
      } else if (d.k && d.fire && (p.buildDelay || 0) <= s.time && p.mats) {
        let b = placement(p, d.k, s.bs)
        if (canBuild(b, s.ps, s.bs)) {
          if (s.bs.length >= 260) s.bs.shift()
          b.uid = ++this.pieceId
          b.team = p.team
          b.initial = b.r
          s.bs.push(b)
          this.arena.sync(s.bs)
          if (s.mode !== 5) p.mats--
          p.buildDelay = s.time + 0.1
        }
      } else if (!d.k && !p.re && !p.e && spec && p.bag[p.w]) {
        if (
          (d.reload || !p.mag[p.w]) &&
          p.mag[p.w] < spec.capacity &&
          (!finite || p.reserve[spec.kind])
        )
          p.re = spec.reload
        else if (d.fire && p.cd <= 0 && p.mag[p.w] > 0) {
          this.shoot(p)
          p.mag[p.w]--
          p.cd = p.bot ? Math.max(0.49, spec.delay) : spec.delay
        }
      }
    }
    let teams = new Set(s.ps.filter((p) => p.hp && !p.down).map((p) => p.team))
    for (let q of s.ps)
      if (q.down && q.hp && !teams.has(q.team)) {
        q.hp = 0
        finishHit(s, q)
      }
    if (
      s.mode !== 5 &&
      (teams.size <= 1 || !s.ps.some((p) => !p.bot && teams.has(p.team)))
    )
      s.win = teams.size === 1 ? [...teams][0] : -2
  }
}
