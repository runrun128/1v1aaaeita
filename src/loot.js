import * as T from 'three'
export const colors = ['#3bdfff', '#ffb52f', '#7afe75']
export const rewards = ['体力・シールド +50', '武器強化　威力 +25%', '木材 +30']
const chest = new T.BoxGeometry(0.94, 0.61, 0.66),
  bar = new T.BoxGeometry(0.12, 0.65, 0.69),
  halo = new T.RingGeometry(0.66, 0.73, 30),
  beam = new T.CylinderGeometry(0.19, 0.33, 4.5, 10)
const dark = new T.MeshStandardMaterial({ color: 0x302145 })
const palettes = colors.map((color) => [
  new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.46,
  }),
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  }),
  new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
])
export function lootView(scene) {
  const pool = new Map()
  function reset() {
    for (let chest of pool.values()) scene.remove(chest)
    pool.clear()
  }
  function update(drops, t) {
    let live = new Set()
    for (let d of drops) {
      live.add(d.id)
      if (!pool.has(d.id)) {
        let g = new T.Group(),
          [glow, light, rim] = palettes[d.type]
        function add(geo, m, x, y) {
          let o = new T.Mesh(geo, m)
          o.position.set(x, y, 0)
          g.add(o)
          return o
        }
        add(chest, glow, 0, 0.45)
        add(bar, dark, -0.29, 0.45)
        add(bar, dark, 0.29, 0.45)
        add(beam, light, 0, 2.5)
        add(halo, rim, 0, 0.04).rotation.x = -Math.PI / 2
        g.position.set(d.x, 0, d.z)
        scene.add(g)
        pool.set(d.id, g)
      }
      let g = pool.get(d.id)
      g.rotation.y = t * 0.57 + d.id
      g.children[4].scale.setScalar(1 + Math.sin(t * 4 + d.id) * 0.09)
    }
    for (let [key, o] of pool)
      if (!live.has(key)) {
        scene.remove(o)
        pool.delete(key)
      }
  }
  return { update, reset }
}
