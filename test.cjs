const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
// Only the texture loader needs a DOM stub in this headless physics test.
global.document = {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
}
const source = buildSync({
  stdin: {
    contents:
      "export * from './src/arena';export * from './src/sim';export * from './src/supplies';export * from './src/weapons';export * from './src/edit';export * from './src/team'",
    resolveDir: __dirname,
  },
  bundle: true,
  platform: 'node',
  loader: { '.jpg': 'dataurl' },
  write: false,
}).outputFiles[0].text
const mod = { exports: {} }
new Function('module', 'exports', 'require', source)(mod, mod.exports, require)
const { Arena, Game, placement } = mod.exports
const arena = new Arena({ add() {} }, false)
arena.obs = []
const players = Array.from({ length: 8 }, (_, i) => ({ id: 'p' + i }))
for (let mode = 0; mode < 4; mode++) {
  let game = new Game(mode, players, arena)
  assert.equal(game.s.ps.length, [16, 16, 15, 16][mode])
  assert(game.s.ps.every((p) => p.gliding && p.y === 28))
  assert.equal(game.s.drops.length, arena.size)
  for (let i = 0; i < 160; i++) game.step(0.05)
  assert(game.s.ps.every((p) => !p.gliding))
  assert.equal(game.s.phase, 1)
  game.s.time = 39
  game.step(0.05)
  assert.equal(game.s.phase, 2)
  for (const p of game.s.ps) if (p.team !== 0) p.hp = 0
  game.step(0.05)
  assert.equal(game.s.win, 0)

  assert.deepEqual(
    game.s.ps.slice(0, 8).map((p) => p.team),
    players.map((_, i) => Math.floor(i / (mode + 1))),
  )
}
let duel = new Game(4, players.slice(0, 2), arena)
const [a, b] = duel.s.ps
Object.assign(a, { x: 0, z: 0, yaw: 0 })
Object.assign(b, { x: 0, z: -9, yaw: Math.PI })
duel.s.bs.push(placement(a, 1))
arena.sync(duel.s.bs)
for (let i = 0; i < 4; i++) duel.shoot(a)
assert.equal(b.hp, 150)
assert.equal(duel.s.bs.length, 0)
for (let i = 0; i < 6; i++) duel.shoot(a)
assert.equal(b.hp, 0)
duel.step(1 / 60)
assert.equal(duel.s.win, 0)
let game = new Game(5, players.slice(0, 1), arena)
Object.assign(game.s.ps[0], { x: 0, z: 0, yaw: 0 })
Object.assign(game.inputs.p0, { k: 3, fire: true, dz: 1 })
for (let i = 0; i < 100; i++) game.step(1 / 60)
assert(game.s.ps[0].y > 5)
console.log(
  'Teams, wall protection, destruction, duel victory, continuous stairs OK',
)
for (let hz of [20, 30, 60, 120]) {
  arena.sync([])
  let g = new Game(5, players.slice(0, 1), arena),
    p = g.s.ps[0]
  Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0 })
  Object.assign(g.inputs.p0, { run: true, k: 3, fire: true, dz: 1, yaw: 0 })
  for (let i = 0; i < hz * 2; i++) g.step(1 / hz)
  assert(Math.abs(p.z + 18) < 0.05)
  assert(p.y > 11, 'stairs at ' + hz + 'Hz, y=' + p.y)
  Object.assign(g.inputs.p0, { run: false, fire: false, dz: 0, crouch: true })
  g.step(1 / hz)
  assert(p.crouch && !p.running)
}
arena.sync([])
let duck = new Game(4, players.slice(0, 2), arena)
const [shooter, enemy] = duck.s.ps
Object.assign(shooter, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.04 })
Object.assign(enemy, { x: 0, y: 0, z: -7, crouch: true })
duck.shoot(shooter)
assert.equal(enemy.hp, 150)
enemy.crouch = false
duck.shoot(shooter)
assert(enemy.hp < 150)
let royale = new Game(0, players.slice(0, 2), arena)
assert.equal(royale.s.ps.length, 16)
assert.equal(royale.s.drops.length, arena.size)
for (let i = 0; i < 160; i++) royale.step(0.05)
assert(royale.s.ps.every((p) => !p.gliding))
let player = royale.s.ps[0]
royale.s.ps = royale.s.ps.slice(0, 2)
const control = royale.inputs.p0
assert.equal(player.w, 2)
assert.equal(player.mats, 0)
assert.equal(player.shield, 0)
assert(!player.bag.some(Boolean))
assert(!player.mag.some(Boolean))
assert(!player.reserve.some(Boolean))
royale.s.drops = [{ x: player.x, z: player.z - 1, type: 0, id: 99, gun: 4 }]
control.open = true
for (let i = 0; i < 12; i++) royale.step(0.05)
assert(player.progress > 0 && player.progress < 1)
control.open = false
royale.step(0.05)
assert.equal(player.progress, 0)
control.open = true
for (let i = 0; i < 20; i++) royale.step(0.05)
control.open = false
assert.equal(royale.s.drops.length, 3)
assert(!player.bag.some(Boolean))
for (let n = 3; n > 0; n--) {
  control.target = mod.exports.targetItem(player, royale.s.drops, arena).id
  control.take++
  royale.step(0.05)
  royale.step(0.05)
  assert.equal(royale.s.drops.length, n - 1)
}
assert(player.bag[4])
assert.equal(player.mag[4], 3)
assert.equal(player.reserve[3], 6)
assert.equal(player.pots, 1)
control.drink++
for (let i = 0; i < 32; i++) royale.step(0.05)
assert.equal(player.shield, 50)
assert.equal(player.pots, 0)
player.mag[4] = 0
player.reserve[3] = 2
for (let i = 0; i < 53; i++) royale.step(0.05)
assert.equal(player.mag[4], 2)
assert.equal(player.reserve[3], 0)
for (const i of mod.exports.gunIds) {
  assert(mod.exports.weapon(i).geometry.attributes.position.count > 0)
}
console.log(
  'Empty start, hold cancel, chest, manual loot, shield, ammo and 6 weapons OK',
)
for (let i = 0; i < 4000 && royale.s.win === -1; i++) royale.step(0.05)
assert.notEqual(royale.s.win, -1)
console.log('Sprint 20-120 Hz, crouch hitbox, drop, loot, end condition OK')
for (let yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
  arena.sync([])
  const game = new Game(5, players.slice(0, 2), arena),
    [p, q] = game.s.ps
  const u = mod.exports.direction(yaw)
  Object.assign(p, { x: u.x * 1.82, z: u.z * 1.82, yaw })
  Object.assign(q, { x: 12, z: 13 })
  Object.assign(game.inputs.p0, { k: 1, fire: true, yaw })
  game.step(0.02)
  assert.equal(game.s.bs.length, 0, 'wall overlaps builder')
  p.x = p.z = 0
  p.cd = 0
  q.x = u.x * 2
  q.z = u.z * 2
  game.step(0.02)
  assert.equal(game.s.bs.length, 0, 'wall overlaps friend')
  q.x = q.z = 10
  p.cd = 0
  game.step(0.02)
  assert.equal(game.s.bs.length, 1, 'clear wall')
  game.inputs.p0.fire = false
  game.inputs.p0.dz = 1
  game.inputs.p0.run = true
  for (let i = 0; i < 20; i++) game.step(0.05)
  assert(Math.hypot(p.x, p.z) <= 1.501)
  game.inputs.p0.dz = -1
  game.step(0.05)
  assert(Math.hypot(p.x, p.z) < 1.1)
}
console.log('Four directions, self and friend wall protection, free retreat OK')

const team = new Game(1, players.slice(0, 1), arena)
team.s.ps[0].hp = 0
team.step(0.05)
assert.equal(team.s.win, -1)
team.s.ps[1].hp = 0
team.step(0.05)
assert.equal(team.s.win, -2)
console.log('Solo, duo, trio, squad royale rules and team survival OK')
arena.sync([])
const mining = new Game(4, players.slice(0, 2), arena)
const [miner, other] = mining.s.ps
Object.assign(miner, { x: 0, y: 0, z: 0, yaw: 0, w: 2, axe: 0 })
Object.assign(other, { x: 0, y: 0, z: -2 })
mining.harvest(miner)
assert.equal(other.hp, 115)
mining.s.bs.push(placement(miner, 1))
arena.sync(mining.s.bs)
other.z = -4
mining.harvest(miner)
mining.harvest(miner)
assert.equal(mining.s.bs.length, 0)
assert.equal(miner.mats, 62)
const forest = new Arena({ add() {} }, false)
const tree = forest.obs.find((o) => o.harvest && o.h === 4)
assert(tree)
const harvest = new Game(4, players.slice(0, 2), forest)
Object.assign(harvest.s.ps[0], { x: tree.x, z: tree.z + 1.1, yaw: 0, w: 2 })
harvest.s.ps[1].x = 100
harvest.harvest(harvest.s.ps[0])
assert.equal(harvest.s.ps[0].mats, 65)
console.log('Pickaxe melee, wall breaking and resource harvesting OK')
const { V } = mod.exports
const aim = new V(0, 1.43, 0),
  eye = new V(1, 2.1, 3.35)
for (let [k, z, y] of [
  [1, 2, 0],
  [3, 0, 0],
  [2, 0, 3],
]) {
  const b = { k, x: 0, y, z, r: 0, hp: 135 }
  arena.sync([b])
  const pos = k === 2 ? new V(0, 4, 1) : eye
  const end = k === 3 ? new V(0, 1.3, 0) : aim
  arena.clearSight(pos, end)
  assert(arena.parts[0].material.transparent, 'Camera cutaway missing: ' + k)
  const dir = end.clone().sub(pos).normalize()
  assert.equal(arena.ray(pos, dir, 5, false).idx, -1)
  assert.equal(arena.ray(pos, dir, 5).idx, 0)
  arena.clearSight(new V(1, 2, -3), new V(0, 1, -3))
  assert(!arena.parts[0].material.transparent)
}
arena.sync([placement({ x: 0, y: 0, z: 0, yaw: 0 }, 1)])
arena.ghostAt({ x: 0, y: 0, z: 0, yaw: 0, mats: 3 }, 1, [])
assert(!arena.ghost.visible)
console.log('View cutaway and solid shots for walls, ramps, floors OK')
arena.sync([])
const play = new Game(5, players.slice(0, 2), arena),
  man = play.s.ps[0]
Object.assign(man, { x: 0, z: 0, yaw: 0 })
Object.assign(play.inputs.p0, { yaw: 0, k: 1, fire: true })
play.step(0.025)
const patch = (mask) => mod.exports.applyEdit(play, 'p0', { uid: 1, mask })
assert(!mod.exports.applyEdit(play, 'p1', { uid: 1, mask: 16 }))
assert(patch(16))
assert.equal(arena.ray(new V(0, 1.45, 0), new V(0, 0, -1), 5).idx, -1)
assert.equal(arena.ray(new V(0.9, 1.45, 0), new V(0, 0, -1), 5).idx, 0)
for (let i = 0; i < 10; i++) arena.move(man, 0, -0.25, 0.04)
assert(man.z >= -1.51)
assert(patch(144))
man.z = -2
assert(!patch(0))
for (let i = 0; i < 6; i++) arena.move(man, 0, -0.25, 0.04)
assert(man.z < -3)
assert(patch(0))
arena.sync([])
let squad = new Game(1, players.slice(0, 2), arena)
squad.s.ps = squad.s.ps.slice(0, 3)
const [helper, friend, foe] = squad.s.ps
for (let [i, q] of squad.s.ps.entries())
  Object.assign(q, { x: i, z: 0, y: 0, g: true, gliding: false })
friend.hp = 0
mod.exports.finishHit(squad.s, friend, foe)
assert(friend.down)
squad.inputs.p0.open = true
for (let i = 0; i < 62; i++) squad.step(0.05)
assert(!friend.down && friend.hp === 50)
mod.exports.ping(squad.s, helper, arena, 0, -0.5)
assert(helper.ping.until > squad.s.time)
Object.assign(squad.inputs.p0, { open: false, dz: 1, run: true })
squad.step(0.04)
squad.inputs.p0.crouch = true
squad.step(0.04)
assert(helper.slide > 0)
console.log(
  'Edit permissions, window shots, safe door, revive, ping and slide OK',
)
arena.sync([])
let practice = new Game(5, players.slice(0, 1), arena)
let builder = practice.s.ps[0]
Object.assign(builder, { x: 0, y: 3, z: 0, g: true })
practice.s.bs = [
  { uid: 1, k: 2, x: 0, y: 3, z: 0, r: 0, hp: 135, team: 0 },
  { uid: 2, k: 3, x: 4, y: 0, z: 0, r: 0, hp: 135, team: 0 },
]
assert(mod.exports.applyEdit(practice, 'p0', { uid: 1, mask: 1 }))
assert.equal(arena.ray(new V(-1, 5, -1), new V(0, -1, 0), 4).idx, -1)
assert.equal(arena.ray(new V(1, 5, -1), new V(0, -1, 0), 4).idx, 0)
assert(mod.exports.applyEdit(practice, 'p0', { uid: 2, mask: 3 }))
assert.equal(practice.s.bs[1].r, 3)
console.log('Floor quadrants and stair rotation OK')
for (const [id, half] of [80, 96, 108].entries()) {
  const map = new Arena({ add() {} }, false, id)
  const br = new Game(0, players, map)
  assert.equal(br.s.mapId, id)
  assert.equal(map.size, half)
  assert.equal(br.s.drops.length, half)
  assert(br.s.drops.every((o) => Math.max(Math.abs(o.x), Math.abs(o.z)) < half))
  const first = br.s.ps[0]
  first.y = 0
  first.gliding = false
  for (let j = 0; j < 22; j++)
    mod.exports.supplies(
      br.s,
      first,
      { open: true, take: 0, drink: 0 },
      map,
      0.05,
    )
  assert.equal(br.s.drops.length, half + 2)
  assert.equal(new Set(br.s.drops.map((d) => d.id)).size, half + 2)
  assert.equal(br.s.dropVersion, 1)
  const practice = new Game(5, players.slice(0, 1), map)
  const builder = practice.s.ps[0]
  assert(mod.exports.canBuild(placement(builder, 1), [builder], []))
}
console.log('All maps, chest IDs and practice spawn placement OK')
