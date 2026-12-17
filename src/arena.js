import { editedGeometry, wallRange, floorHole } from './edit'
import * as T from 'three'
import { mesh, group } from './model'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b)),
  V = T.Vector3
export function direction(y, p = 0) {
  return new V(
    -Math.sin(y) * Math.cos(p),
    Math.sin(p),
    -Math.cos(y) * Math.cos(p),
  )
}
import { wood, blocks, meadow, tufts } from './materials'
const cube = new T.BoxGeometry(),
  preview = new T.MeshBasicMaterial({
    color: 0x35ddff,
    opacity: 0.16,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    transparent: true,
    depthWrite: false,
  })
const lineMaterial = new T.LineBasicMaterial({
  color: 0x87faff,
  transparent: true,
  opacity: 0.9,
  depthWrite: false,
})
const cutaway = wood.clone()
cutaway.transparent = true
cutaway.opacity = 0.16
cutaway.depthWrite = false
// Transform the view segment into the unit cube, including sloped pieces.
const cubeBounds = new T.Box3(new V(-0.5, -0.5, -0.5), new V(0.5, 0.5, 0.5))
const localEye = new V(),
  localEnd = new V(),
  intersection = new V(),
  segment = new T.Ray()
function obstructs(piece, eye, target) {
  const inv = piece.userData.inverse
  localEye.copy(eye).applyMatrix4(inv)
  if (cubeBounds.containsPoint(localEye)) return true
  localEnd.copy(target).applyMatrix4(inv)
  segment.origin.copy(localEye)
  segment.direction.subVectors(localEnd, localEye).normalize()
  return (
    segment.intersectBox(cubeBounds, intersection) !== null &&
    intersection.distanceToSquared(localEye) <
      localEnd.distanceToSquared(localEye)
  )
}
export function placement(p, k, bs = []) {
  let r = Math.round(p.yaw / (Math.PI / 2)),
    u = direction((r * Math.PI) / 2),
    x = Math.round(p.x / 4) * 4,
    z = Math.round(p.z / 4) * 4,
    y = Math.floor((p.y + 0.3) / 3) * 3
  if (k !== 1) {
    let under = bs.find(
      (b) =>
        b.k === 3 &&
        b.x === x &&
        b.z === z &&
        b.r === ((r % 4) + 4) % 4 &&
        Math.abs(p.y - b.y - 1.5 - 0.75 * ((p.x - x) * u.x + (p.z - z) * u.z)) <
          0.45,
    )
    if (under) {
      y = under.y + 3
      x += 4 * u.x
      z += 4 * u.z
      return { k, r: under.r, x: Math.round(x), y, z: Math.round(z), hp: 135 }
    }
  }
  if (k === 1) {
    x += 2 * u.x
    z += 2 * u.z
  } else if ((p.x - x) * u.x + (p.z - z) * u.z > -0.75) {
    x += 4 * u.x
    z += 4 * u.z
  }
  return {
    k,
    r: ((r % 4) + 4) % 4,
    x: Math.round(x),
    z: Math.round(z),
    y,
    hp: 135,
  }
}
// Shared by placement, movement and the host simulation.
function wallFootprint(b, x, z, margin = 0.42) {
  const dx = Math.abs(x - b.x),
    dz = Math.abs(z - b.z)
  return (b.r % 2 ? dx : dz) < 0.08 + margin && (b.r % 2 ? dz : dx) < 2 + margin
}
export function canBuild(b, players, bs) {
  if (
    b.y >= 45 ||
    bs.some(
      (a) =>
        a.x === b.x &&
        a.y === b.y &&
        a.z === b.z &&
        a.k === b.k &&
        (a.k !== 3 || a.r === b.r),
    )
  )
    return false
  if (b.k !== 1) return true
  return !players.some(
    (p) =>
      p.hp > 0 &&
      p.y < b.y + 3 &&
      p.y + 2.18 > b.y &&
      wallFootprint(b, p.x, p.z, 0.47),
  )
}
function shape(b, o) {
  o.position.set(
    b.x,
    b.y + (b.k === 2 ? (b.y === 0 ? -0.044 : -0.07) : 1.5),
    b.z,
  )
  o.rotation.set(b.k === 3 ? 0.6435011 : 0, (b.r * Math.PI) / 2, 0, 'YXZ')
  // ramp rises toward local -Z

  o.scale.set(4, b.k === 1 ? 3 : 0.14, b.k === 1 ? 0.16 : b.k === 2 ? 4 : 5)
  o.updateMatrixWorld()
}
import { maps } from './maps'
export class Arena {
  constructor(scene, duel, mapId = 0) {
    this.mapId = mapId
    this.root = group(scene)
    this.size = duel ? 25 : maps[mapId].size
    this.obs = []
    this.builds = []
    this.parts = []
    this.ghost = mesh(this.root, cube, preview, 0, 0, 0)
    this.ghost.visible = false
    this.edges = new T.LineSegments(new T.EdgesGeometry(cube), lineMaterial)
    this.ghost.add(this.edges)
    this.ghost.renderOrder = 4
    this.edges.renderOrder = 5
    let seed = 546 + mapId * 313,
      rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let s = this.size,
      floor = mesh(this.root, cube, meadow(s, mapId), 0, -0.55, 0)
    floor.scale.set(s * 2, 1.1, s * 2)
    floor.updateMatrixWorld()
    this.floor = floor
    floor.receiveShadow = true
    let sky = mesh(
      this.root,
      new T.SphereGeometry(215, 32, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v;void main(){
 vec3 n=normalize(v);float h=max(0.,n.y);
 vec3 col=mix(vec3(1.,.72,.76),vec3(.22,.66,1.),smoothstep(0.,.31,h));
 col=mix(col,vec3(.09,.26,.81),smoothstep(.26,.87,h));
 float sun=distance(n,normalize(vec3(.44,.31,-1.)));
 col+=vec3(1.,.65,.3)*(.28*exp(-sun*5.)+1.-smoothstep(.072,.075,sun));
 gl_FragColor=vec4(col,1.);}`,
      }),
      0,
      0,
      0,
    )

    const batches = {}
    function add(g, c, x, y, z, w, h, d, a = 0) {
      g.scale(w, h, d)
      g.rotateY(a)
      g.translate(x, y, z)
      ;(batches[c] ??= []).push(g.index ? g.toNonIndexed() : g)
    }
    const box = (...v) => add(new T.BoxGeometry(), ...v)
    const solid = (x, z, w, h, d) =>
      this.obs.push({
        x,
        z,
        harvest: w === 0.64 || w === 2.6,
        w: w / 2,
        d: d / 2,
        h,
        box: new T.Box3(
          new V(x - w / 2, 0, z - d / 2),
          new V(x + w / 2, h, z + d / 2),
        ),
      })
    const red = 0xd73426,
      roof = 0x293457,
      bark = 0x593345
    if (mapId === 1) {
      for (let side of [-1, 1])
        for (let j = -4; j <= 4; j++) {
          let x = side * (13 + Math.sin(j * 1.6) * 5),
            z = j * 14
          for (let outer of [false, true]) {
            const a = outer ? x * 3.4 : x,
              b = outer ? z + 5 : z,
              h = 3 + rand() * 10,
              w = 4 + rand() * 4
            solid(a, b, w, h, 6)
            for (let k = 0; k < 5; k++)
              box(
                [0x9d453b, 0xe6894c, 0xffb566, 0xc96742, 0xffce81][k],
                a,
                ((k + 0.5) * h) / 5,
                b,
                w + (k === 4 ? 0.5 : 0),
                h / 5,
                6,
              )
          }
        }
    } else if (mapId === 2) {
      for (let j = 0; j < 12; j++) {
        let a = ((j + 0.5) * Math.PI) / 6,
          x = Math.round(Math.cos(a) * 40),
          z = Math.round(Math.sin(a) * 40)
        for (let side of [-1, 1]) {
          const u = x + (j % 2 ? side * 7 : 0),
            v = z + (j % 2 ? 0 : side * 7),
            h = side === 1 ? 6 : 3
          solid(u, v, 9, h, 9)
          box(0x365379, u, h / 2, v, 9, h, 9)
          box(0x44deff, u, h - 0.9, v, 9.1, 0.6, 9.1)
          box(0xf4fbff, u, h - 0.2, v, 9.4, 0.4, 9.4)
          if (side === 1) {
            box(0x203252, u, h + 2, v, 0.35, 4, 0.35)
            add(new T.OctahedronGeometry(), 0x80ffff, u, h + 4, v, 1, 2, 1)
          }
        }
      }
    } else
      for (let i of [-1, 1]) {
        let z = i * (duel ? 13 : 29)
        for (let j of [-1, 1]) {
          box(red, j * 3, 3, z, 0.55, 6, 0.55)
          solid(j * 3, z, 0.55, 6, 0.55)
          box(roof, j * 3, 0.6, z, 0.73, 1.2, 0.73)
        }
        box(red, 0, 5.8, z, 10, 0.52, 0.74)
        box(roof, 0, 6.18, z, 10.6, 0.28, 0.86)
        box(red, 0, 4.7, z, 8, 0.25, 0.34)
        for (let j of [-1, 1]) {
          let x = i * (duel ? 16 : 26),
            z = j * (duel ? 16 : 23)
          box(0xffdbad, x, 1.8, z, 7, 3.6, 7)
          solid(x, z, 7, 3.6, 7)
          for (let a of [-3.5, 3.5])
            for (let b of [-3.5, 3.5]) box(red, x + a, 2, z + b, 0.36, 4, 0.36)
          for (let k = 0; k < 3; k++) {
            box(roof, x, 3.8 + k * 1.65, z, 9 - 2 * k, 0.33, 9 - 2 * k)
            box(red, x, 4.5 + k * 1.65, z, 6 - 2 * k, 1.4, 6 - 2 * k)
            box(0xffbd49, x, 4.55 + k * 1.65, z, 6.1 - 2 * k, 0.48, 6.1 - 2 * k)
          }
          add(new T.ConeGeometry(1, 1, 4), roof, x, 9, z, 4, 2, 4, 0.785)
        }
      }
    for (let i = 0; i < (duel ? 34 : Math.floor(s * 2.8)); i++) {
      let x = (rand() - 0.5) * (2 * s - 3),
        z = (rand() - 0.5) * (2 * s - 3)
      if (
        (Math.abs(x) < 3 && Math.abs(z) > s * 0.45) ||
        Math.hypot(x, z) < 6 ||
        this.obs.some(
          (o) => Math.abs(x - o.x) < o.w + 2 && Math.abs(z - o.z) < o.d + 2,
        )
      )
        continue
      if (i % 3 === 0) {
        box(bark, x, 2, z, 0.64, 4, 0.64)
        solid(x, z, 0.64, 4, 0.64)
        if (mapId === 1) {
          box(0x27957e, x, 2.25, z, 0.75, 4.5, 0.75)
          for (let j of [-1, 1]) {
            box(0x25866a, x + j * 0.6, 2 + j * 0.45, z, 1.2, 0.45, 0.48)
            box(0x46ac77, x + j * 1.1, 2.6 + j * 0.45, z, 0.45, 1.5, 0.48)
          }
        } else if (mapId === 2) {
          for (let j = 0; j < 4; j++)
            add(
              new T.ConeGeometry(1, 1, 8),
              j % 2 ? 0xe2faff : 0x116073,
              x,
              3 + j,
              z,
              2 - 0.34 * j,
              3,
              2 - 0.34 * j,
            )
        } else
          for (let k = 0; k < 7; k++)
            add(
              new T.DodecahedronGeometry(1),
              [0xf55999, 0xff98bc, 0xffbed5][k % 3],
              x + rand() * 4 - 2,
              4 + rand() * 2,
              z + rand() * 4 - 2,
              2,
              1.45,
              2,
            )
      } else {
        let h = i % 2 ? 1.3 : 2.3
        solid(x, z, 2.6, h, 2.6)
        box(0xbd7641, x, h / 2, z, 2.6, h, 2.6)
        for (let j of [-1, 1]) {
          box(bark, x, h / 2 + j * (h / 2 - 0.11), z, 2.68, 0.22, 2.68)
          box(bark, x + j, h / 2, z, 0.18, h, 2.7)
        }
      }
    }
    for (let j = 0; j < 60; j++) {
      let a = j * 0.53,
        r = s * 1.5 + rand() * 38
      add(
        new T.ConeGeometry(1, 1, 7),
        0x7169ac,
        Math.sin(a) * r,
        -8,
        Math.cos(a) * r,
        16,
        20 + rand() * 55,
        16,
      )
    }
    if (!mapId) tufts(this.root, s, rand)
    for (let i = 0; i < 27; i++) {
      let a = i * 2.4
      for (let j = 0; j < 8; j++)
        add(
          new T.IcosahedronGeometry(1, 1),
          0xffefe9,
          Math.cos(a) * 110 + j * 3,
          22 + 13 * Math.sin(a * 6) + rand() * 4,
          Math.sin(a) * 110,
          8,
          2 + rand() * 4,
          6,
        )
    }
    for (let c in batches) {
      let material =
        +c === 0xbd7641
          ? blocks(0xffefd2, false)
          : +c === bark
            ? blocks(0x825564, false)
            : +c === roof
              ? blocks(0x7b88b0, true)
              : +c === 0xffdbad
                ? blocks(0xffefd0, true)
                : new T.MeshLambertMaterial({
                    color: +c,
                    flatShading: true,
                    fog: +c !== 0xffefe9,
                  })
      let o = mesh(this.root, mergeGeometries(batches[c]), material, 0, 0, 0)
      o.castShadow = +c !== 0xffefe9 && +c !== 0x7169ac
      o.receiveShadow = true
    }
    this.storm = mesh(
      this.root,
      new T.CylinderGeometry(1, 1, 65, 96, 1, true),
      new T.MeshBasicMaterial({
        color: 0xb637ff,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.32,
      }),
      0,
      26,
      0,
    )
  }
  sync(bs) {
    this.builds = bs
    while (this.parts.length > bs.length) this.root.remove(this.parts.pop())
    bs.forEach((b, i) => {
      let o =
        this.parts[i] ?? (this.parts[i] = mesh(this.root, cube, wood, 0, 0, 0))
      o.geometry = editedGeometry(b, cube)
      shape(b, o)
      o.userData.inverse ??= new T.Matrix4()
      o.userData.inverse.copy(o.matrixWorld).invert()
      o.castShadow = o.receiveShadow = true
    })
  }
  // Only change the local render material. Movement and bullet collisions stay solid.
  clearSight(eye, center) {
    const lower = center.clone()
    lower.y -= 0.84
    const upper = center.clone()
    upper.y += 0.45
    const front = lower.clone().lerp(eye, 0.13)
    for (const piece of this.parts) {
      const close = piece.position.distanceToSquared(center) < 100
      const obscured =
        close &&
        (obstructs(piece, eye, center) ||
          obstructs(piece, eye, upper) ||
          obstructs(piece, eye, lower) ||
          obstructs(piece, eye, front))
      piece.material = obscured ? cutaway : wood
    }
  }
  ghostAt(p, k, players) {
    this.ghost.visible = !!k
    if (!k) return true
    const b = placement(p, k, this.builds)
    if (
      this.builds.some(
        (o) =>
          o.k === k &&
          o.x === b.x &&
          o.y === b.y &&
          o.z === b.z &&
          (k !== 3 || o.r === b.r),
      )
    ) {
      this.ghost.visible = false
      return true
    }
    const ok = canBuild(b, players, this.builds) && p.mats > 0
    lineMaterial.color.setHex(ok ? 0x8ffaff : 0xff6379)
    preview.color.setHex(ok ? 0x35ddff : 0xff3050)
    shape(b, this.ghost)
    return ok
  }
  ray(origin, dir, limit = 150, includeBuilds = true) {
    let ray = new T.Ray(origin, dir),
      point = new V(),
      dist = limit,
      idx = -1,
      resource = false
    for (let o of this.obs)
      if (ray.intersectBox(o.box, point)) {
        let l = origin.distanceTo(point)
        if (l < dist) {
          dist = l
          resource = !!o.harvest
        }
      }
    let hit = new T.Raycaster(origin, dir, 0, dist).intersectObjects(
      includeBuilds ? [this.floor, ...this.parts] : [this.floor],
      false,
    )[0]
    if (hit) {
      resource = false
      dist = hit.distance
      idx = this.parts.indexOf(hit.object)
    }
    return { dist, idx, resource }
  }
  move(p, dx, dz, dt) {
    // Separate any residual overlap before testing movement, so the player can always leave.
    for (const b of this.builds) {
      if (
        b.k !== 1 ||
        !wallFootprint(b, p.x, p.z) ||
        !wallRange(b, p.x, p.z, p.y, p.crouch ? 1.59 : 2.14) ||
        p.y >= b.y + 3 ||
        p.y + (p.crouch ? 1.59 : 2.14) <= b.y
      )
        continue
      const axis = b.r % 2 ? 'x' : 'z'
      p[axis] = b[axis] + (p[axis] < b[axis] ? -0.501 : 0.501)
    }

    // Bound travel per collision check even on slow frames and at sprint speed.
    const n = Math.max(
      1,
      Math.ceil(Math.max(dt * 90, Math.hypot(dx, dz) / 0.11)),
    )
    for (let i = 0; i < n; i++) this.advance(p, dx / n, dz / n, dt / n)
  }
  advance(p, dx, dz, dt) {
    let floor = 0,
      ceil = Infinity
    const test = (x, z) => {
      for (let o of this.obs)
        if (
          Math.abs(x - o.x) < o.w + 0.31 &&
          Math.abs(z - o.z) < o.d + 0.31 &&
          p.y < o.h - 0.22
        )
          return false
      for (let b of this.builds)
        if (
          b.k === 1 &&
          p.y < b.y + 3 &&
          p.y + (p.crouch ? 1.59 : 2.14) > b.y &&
          wallFootprint(b, x, z) &&
          wallRange(b, x, z, p.y, p.crouch ? 1.59 : 2.14)
        )
          return false
      return true
    }
    if (test(p.x + dx, p.z)) p.x += dx
    if (test(p.x, p.z + dz)) p.z += dz
    for (let key of ['x', 'z'])
      p[key] = clamp(p[key], 0.35 - this.size, this.size - 0.35)
    for (let o of this.obs)
      if (
        Math.abs(p.x - o.x) < o.w + 0.31 &&
        Math.abs(p.z - o.z) < o.d + 0.31 &&
        p.y >= o.h - 0.22
      )
        floor = Math.max(floor, o.h)
    for (let b of this.builds) {
      let x = p.x - b.x,
        z = p.z - b.z
      if (b.k === 1) {
        if (!wallFootprint(b, p.x, p.z)) continue
        if (
          b.mask &&
          !wallRange(b, p.x, p.z, p.y, p.crouch ? 1.59 : 2.14) &&
          p.y < b.y + 3
        ) {
          if (wallRange(b, p.x, p.z, p.y, (p.crouch ? 1.59 : 2.14) + 0.25))
            ceil = Math.min(ceil, b.y + 2.2 - (p.crouch ? 1.59 : 2.14))
          continue
        }
        if (p.y >= b.y + 3 - 0.01) floor = Math.max(floor, b.y + 3)
        else if (p.y < b.y)
          ceil = Math.min(ceil, b.y - (p.crouch ? 1.59 : 2.14))
        continue
      }
      if (b.k === 2 && floorHole(b, p.x, p.z)) continue
      if (Math.abs(x) > 2.07 || Math.abs(z) > 2.07) continue
      let h =
        b.y + (b.k === 3 ? 1.5 + 0.75 * [-z, -x, z, x][b.r] : b.k === 1 ? 3 : 0)

      if (p.y >= h - 0.38) floor = Math.max(floor, h)
      else if (b.k === 2 && p.y + (p.crouch ? 1.43 : 1.91) <= h)
        ceil = Math.min(ceil, h - (p.crouch ? 1.43 : 1.91))
    }
    if (p.g && p.v <= 0 && p.y - floor < 0.15) p.y = floor
    p.v -= 23 * dt
    p.y += p.v * dt
    if (p.y >= ceil) {
      p.y = ceil
      p.v = 0
    }
    p.g = p.y <= floor
    if (p.g) {
      p.y = floor
      p.v = 0
    }
  }
  dispose() {
    this.floor.material.dispose()
    this.edges.removeFromParent()
    this.edges.geometry.dispose()
    for (let o of this.parts) o.removeFromParent()
    this.root.removeFromParent()
    this.root.traverse((o) => {
      if (o.geometry && o.geometry !== cube) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
}
