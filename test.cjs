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
