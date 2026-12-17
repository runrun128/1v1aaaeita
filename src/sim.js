import { V, clamp, direction, placement } from './arena'
export const modes = [
    'ソロ',
    'デュオ',
    'トリオ',
    'スクワッド',
    'タイマン',
    '建築練習',
  ],
  ammo = [30, 6],
  lengths = [1, 2, 3, 4, 1, 1]
export const empty = () => ({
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
    w: d.w === 1 ? 1 : 0,
    k: num(d.k, 0, 3) | 0,
    e: num(d.e, 0, 3) | 0,
    j: !!d.j,
    fire: !!d.fire,
    reload: !!d.reload,
    run: !!d.run,
  }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export class Game {
  constructor(mode, members, arena) {
    this.arena = arena
    this.inputs = {}
    this.events = []
    let size = lengths[mode],
      count =
        mode === 4
          ? 2
          : mode === 5
            ? members.length
            : Math.ceil(Math.max(8, members.length) / size) * size
    this.s = { mode, ps: [], bs: [], time: 0, r: arena.size * 1.45, win: -1 }
    for (let i = 0; i < count; i++) {
      let t = Math.floor(i / size),
        a = (t * Math.PI * 2) / (count / size) + (i % size) * 0.115,
        r = arena.size * 0.76,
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
        y: 0,
        yaw: a,
        pitch: 0,
        v: 0,
        g: true,
        hp: 150,
        kills: 0,
        mag: [...ammo],
        w: 0,
        re: 0,
        cd: 0,
        e: 0,
        walk: false,
        mats: mode === 5 ? 999 : 60,
      }
      this.s.ps.push(p)
      this.inputs[p.id] = { ...empty(), yaw: a }
    }
  }
  shoot(p) {
    let s = this.s,
      dir = direction(p.yaw, p.pitch),
      origin = new V(p.x, p.y + 1.43, p.z),
      hit = this.arena.ray(origin, dir, p.w ? 24 : 130),
      target,
      head = false
    for (let q of s.ps)
      if (q.hp && q.team !== p.team) {
        let rel = new V(q.x, q.y + 1, q.z).sub(origin),
          t = rel.dot(dir),
          point = dir.clone().multiplyScalar(t).sub(rel)
        if (
          t > 0 &&
          t < hit.dist &&
          Math.hypot(point.x, point.z) < (p.w ? 0.88 : 0.45) &&
          Math.abs(point.y) < (p.w ? 1.32 : 1.04)
        ) {
          target = q
          hit.dist = t
          head = point.y > 0.57
        }
      }
    const before = target?.hp ?? 0
    if (target && s.mode !== 5) {
      target.hp = Math.max(
        0,
        target.hp - (p.bot ? 10 : p.w ? (head ? 110 : 78) : head ? 43 : 25),
      )
      if (!target.hp) p.kills++
    } else if (!target && hit.idx >= 0) {
      let b = s.bs[hit.idx]
      b.hp -= p.w ? 80 : 34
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
      before > 100 && target?.hp <= 100,
    ])
  }
  step(dt) {
    let s = this.s
    s.time += dt
    if (s.mode !== 5)
      s.r = Math.max(
        2,
        this.arena.size *
          1.45 *
          (1 - Math.max(0, s.time - 12) / (s.mode === 4 ? 95 : 180)),
      )
    for (let p of s.ps) {
      if (!p.hp) continue
      let d = this.inputs[p.id]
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
        d.fire = l < 37 && s.time > 3
        d.j = Math.random() < 0.009
        if (Math.hypot(p.x, p.z) > s.r - 3) {
          d.yaw = Math.atan2(p.x, p.z)
          d.dz = 1
          d.fire = false
        }
      }
      p.yaw = d.yaw
      p.pitch = d.pitch
      p.e = d.e
      p.walk = !!(d.dx || d.dz)
      let speed =
          ((d.run ? 9 : 5.9) * dt) / Math.max(1, Math.hypot(d.dx, d.dz)),
        u = direction(d.yaw)
      if (p.g && d.j) p.v = 8.8
      this.arena.move(
        p,
        (u.x * d.dz - u.z * d.dx) * speed,
        (u.z * d.dz + u.x * d.dx) * speed,
        dt,
      )
      if (Math.hypot(p.x, p.z) > s.r && s.mode !== 5)
        p.hp = Math.max(0, p.hp - dt * 12)
      if (p.w !== d.w) {
        p.w = d.w
        p.re = 0
      }
      p.cd -= dt
      if (p.re > 0) {
        p.re = Math.max(0, p.re - dt)
        if (!p.re) p.mag[p.w] = ammo[p.w]
      }
      if (d.k && d.fire && p.cd <= 0 && p.mats) {
        let b = placement(p, d.k, s.bs)
        if (
          b.y < 45 &&
          !s.bs.some(
            (a) =>
              a.x === b.x &&
              a.y === b.y &&
              a.z === b.z &&
              a.k === b.k &&
              (b.k !== 3 || a.r === b.r),
          )
        ) {
          if (s.bs.length >= 260) s.bs.shift()
          s.bs.push(b)
          this.arena.sync(s.bs)
          if (s.mode !== 5) p.mats--
        }
        p.cd = 0.18
      } else if (!d.k && !p.re && !p.e) {
        if ((d.reload || !p.mag[p.w]) && p.mag[p.w] < ammo[p.w])
          p.re = p.w ? 1.8 : 1.35
        else if (d.fire && p.cd <= 0) {
          this.shoot(p)
          p.mag[p.w]--
          p.cd = p.bot ? 0.49 : p.w ? 0.72 : 0.115
        }
      }
    }
    let teams = new Set(s.ps.filter((p) => p.hp).map((p) => p.team))
    if (s.mode !== 5 && (teams.size <= 1 || !s.ps.some((p) => !p.bot && p.hp)))
      s.win = teams.size === 1 ? [...teams][0] : -2
  }
}
