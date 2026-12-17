import * as T from 'three'
import { weapon } from './weapons'
export const colors = ['#ffd250', '#a582ff', '#ff9247', '#46f6ff']
const mats = new Map()
function mat(c) {
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.52,
        metalness: 0.22,
      }),
    )
  return mats.get(c)
}
const cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 12),
  orb = new T.SphereGeometry(0.24, 12, 8)
const halo = new T.RingGeometry(0.58, 0.635, 32),
  beam = new T.CylinderGeometry(0.085, 0.27, 3.9, 10)
const rims = colors.map(
  (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }),
)
const glow = new T.MeshBasicMaterial({
  color: 0xffdf73,
  transparent: true,
  opacity: 0.19,
  depthWrite: false,
})
function model(d) {
  let g = new T.Group()
  function part(geo, m, x, y, z, w, h, l) {
    let o = new T.Mesh(geo, m)
    o.position.set(x, y, z)
    o.scale.set(w, h, l)
    g.add(o)
    return o
  }
  const box = (c, ...v) => part(cube, mat(c), ...v)
  if (d.type === 0) {
    box(0x783016, 0, 0.35, 0, 1.16, 0.65, 0.72)
    box(0xd47619, 0, 0.75, 0, 1.16, 0.21, 0.71)
    for (let s of [-1, 1]) {
      box(0xfeb230, 0.43 * s, 0.44, 0, 0.112, 0.88, 0.78)
      box(0xffc240, 0, 0.34 + s * 0.27, 0, 1.19, 0.072, 0.766)
    }
    box(0xffde50, 0, 0.51, 0, 0.245, 0.29, 0.83)
    box(0x351b34, 0, 0.51, 0, 0.096, 0.158, 0.851)
    part(beam, glow, 0, 2.3, 0, 1, 1, 1)
  } else if (d.type === 1) {
    let gun = weapon(d.gun)
    gun.rotation.y = 1.3
    gun.rotation.z = 0.18
    g.add(gun)
  } else if (d.type === 2) {
    box(0x174244, 0, 0, 0, 0.52, 0.33, 0.32)
    for (let j = -1; j <= 1; j++)
      part(tube, mat(0xffae29), j * 0.14, 0.21, 0, 0.057, 0.25, 0.057)
    box(0xf9de6e, 0, 0, 0.17, 0.24, 0.068, 0.02)
  } else {
    part(orb, rims[3], 0, 0, 0, 1, 1, 1)
    part(tube, mat(0x153261), 0, 0.2, 0, 0.144, 0.09, 0.144)
    part(tube, mat(0xe6faff), 0, 0.27, 0, 0.13, 0.09, 0.13)
    box(0xffffff, 0, 0, 0, 0.08, 0.24, 0.49)
    box(0xffffff, 0, 0, 0, 0.21, 0.075, 0.49)
  }
  return g
}
export function lootView(scene) {
  const pool = new Map()
  function reset() {
    for (const o of pool.values()) scene.remove(o)
    pool.clear()
  }
  function update(drops, t, focus) {
    const live = new Set()
    for (let d of drops) {
      if ((d.x - focus.x) ** 2 + (d.z - focus.z) ** 2 > 65 ** 2) continue
      live.add(d.id)
      if (!pool.has(d.id)) {
        let g = new T.Group(),
          ring = new T.Mesh(halo, rims[d.type])
        ring.rotation.x = -Math.PI / 2
        ring.position.y = 0.035
        if (d.type) ring.scale.setScalar(0.62)
        g.add(model(d), ring)
        g.position.set(d.x, 0, d.z)
        scene.add(g)
        pool.set(d.id, g)
      }
      let g = pool.get(d.id).children[0]
      if (d.type) {
        g.rotation.y = d.type === 1 ? 0.21 * Math.cos(t * 2) : t * 1.3 + d.id
        g.position.y = 0.57 + Math.sin(t * 3 + d.id) * 0.08
        let age =
          performance.now() * 0.001 -
          (g.userData.born ??= performance.now() * 0.001)
        g.position.y +=
          Math.max(0, Math.sin(Math.min(1, age * 2.3) * Math.PI)) * 0.62
      }
    }
    for (let [id, g] of pool)
      if (!live.has(id)) {
        g.removeFromParent()
        pool.delete(id)
      }
  }
  return { update, reset }
}
