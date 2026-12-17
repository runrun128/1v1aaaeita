const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
// Only the texture loader needs a DOM stub in this headless physics test.
global.document = {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
}
const source = buildSync({
  stdin: {
    contents: "export * from './src/arena';export * from './src/sim'",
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
  assert.equal(game.s.drops.length, 52)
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
assert.equal(royale.s.drops.length, 52)
for (let i = 0; i < 160; i++) royale.step(0.05)
assert(royale.s.ps.every((p) => !p.gliding))
let player = royale.s.ps[0]
royale.s.drops.unshift({ x: player.x, z: player.z, id: 99, type: 1 })
royale.step(0.05)
assert(player.boost)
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
