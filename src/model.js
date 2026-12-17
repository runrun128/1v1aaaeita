import { wearFace } from './selfie'
import { weapon, guns } from './weapons'
import { taunt } from './emotes'
import { gear, palettes } from './gear'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const skins = [
  ['白狐', 'fff7ea', 'ff331e', '121a30', 'ffb729'],
  ['夜叉', '252443', '00ffed', '141526', 'ac90ff'],
  ['桜花', 'ffdef4', 'ff2592', '471946', 'ffcb48'],
  ['雷神', 'ffc639', '982bff', '171e36', '55ffff'],
  ['氷牙', 'e8ffff', '009dff', '223a66', '29fddb'],
  ['翠嵐', '112e36', '6eff53', '182838', 'ffdb63'],
  ...palettes.slice(1),
]
export const group = (parent, x = 0, y = 0, z = 0) => {
  let o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
export function mesh(parent, g, m, x, y, z) {
  const o = new T.Mesh(g, m)
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
const templates = [],
  mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.63,
    side: T.DoubleSide,
  })
function bake(o) {
  let all = []
  for (let c of [...o.children]) {
    if (!c.isMesh) continue
    c.updateMatrix()
    let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry
    g.applyMatrix4(c.matrix)
    let colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.tint.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    all.push(g)
    o.remove(c)
  }
  if (all.length) mesh(o, mergeGeometries(all), mat, 0, 0, 0)
}
function template(id) {
  let [, white, red, black, gold] = skins[id].map((c, i) => (i ? '#' + c : c)),
    grey = '#344059',
    dark = '#080d1d'
  let root = new T.Group(),
    torso = group(root, 0, 1, 0),
    head = group(torso, 0, 0.79, 0),
    scarf = group(torso, 0.14, 0.59, -0.16),
    gun = group(torso, -0.24, 0.37, 0.53)
  function part(p, c, g, x, y, z, r = 0, a = 0, b = 0) {
    let o = mesh(p, g, mat, x, y, z)
    o.rotation.set(a, b, r)
    o.tint = new T.Color(c)
    return o
  }
  const box = (p, c, x, y, z, w, h, d, r, a, b) =>
    part(
      p,
      c,
      new RoundedBoxGeometry(
        w,
        h,
        d,
        1,
        Math.min(0.037, w * 0.19, h * 0.19, d * 0.19),
      ),
      x,
      y,
      z,
      r,
      a,
      b,
    )
  function tube(p, c, x, y, z, w, v, h, d, r = 0, a = 0) {
    let o = part(p, c, new T.CylinderGeometry(w, v, h, 10), x, y, z, r, a)
    o.scale.z = d
    return o
  }
  function tri(p, c, ...pts) {
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    g.computeVertexNormals()
    part(p, c, g, 0, 0, 0)
  }
  tube(torso, black, 0, 0.27, 0, 0.333, 0.19, 0.55, 0.65)
  tube(torso, dark, 0, 0.02, 0, 0.215, 0.23, 0.18, 0.76)
  tube(torso, red, 0, 0.09, 0, 0.235, 0.23, 0.052, 0.78)
  box(torso, gold, 0, 0.043, 0.18, 0.113, 0.084, 0.032)
  box(torso, black, 0, 0.04, 0.2, 0.078, 0.045, 0.01)
  box(torso, grey, 0.02, 0.33, 0.178, 0.094, 0.63, 0.044, -0.76)
  for (let j = 0; j < 3; j++)
    box(
      torso,
      gold,
      0.06 + j * 0.047,
      0.36 + j * 0.05,
      0.204,
      0.09,
      0.023,
      0.018,
      -0.76,
    )
  for (let j = 0; j < 3; j++)
    tube(
      torso,
      red,
      0,
      0.557 + j * 0.04,
      0.02,
      0.29 - j * 0.018,
      0.256,
      0.116,
      0.86,
      0.12 - j * 0.11,
    )
  for (let j = 0; j < 2; j++) {
    box(
      scarf,
      red,
      0.48,
      0.05 - j * 0.12,
      -j * 0.06,
      1,
      0.137 - j * 0.036,
      0.036,
      0.16 - j * 0.24,
    )
    box(
      scarf,
      gold,
      0.9,
      0.118 - j * 0.22,
      0.024 - j * 0.06,
      0.025,
      0.14 - j * 0.036,
      0.012,
      0.16 - j * 0.24,
    )
  }
  let sword = group(torso, 0, 0.23, -0.226)
  sword.rotation.z = -0.82
  box(sword, dark, 0, 0, 0, 0.082, 1.8, 0.067)
  for (let i = 0; i < 6; i++)
    box(
      sword,
      i % 2 ? gold : red,
      0,
      0.64 + i * 0.05,
      0,
      0.09,
      0.024,
      0.072,
      0.24,
    )
  box(sword, gold, 0, 0.57, 0, 0.24, 0.038, 0.115)
  tube(head, black, 0, 0.01, -0.05, 0.212, 0.206, 0.37, 1)
  box(head, red, 0, 0.02, -0.259, 0.124, 0.124, 0.014, 0.785)
  box(head, gold, 0, 0.02, -0.269, 0.069, 0.069, 0.012, 0.785)
  tube(head, white, 0, 0.064, 0.044, 0.181, 0.213, 0.187, 0.93)
  tube(head, white, 0, -0.082, 0.044, 0.212, 0.087, 0.145, 0.93)
  for (let s of [-1, 1]) {
    const face = (c, ...a) =>
      tri(head, c, ...a.map((v, i) => (i % 3 ? v : v * s)))
    face(white, 0.045, 0.105, 0.184, 0.206, 0.024, 0.1, 0.224, 0.36, 0.019)
    face(white, 0.206, 0.024, 0.1, 0.224, 0.36, 0.019, 0.179, 0.102, -0.123)
    face(red, 0.093, 0.125, 0.163, 0.18, 0.092, 0.132, 0.21, 0.3, 0.052)
    face(dark, 0.12, 0.137, 0.149, 0.172, 0.119, 0.14, 0.199, 0.249, 0.081)
    face(white, 0, 0.148, 0.21, 0.206, 0.068, 0.13, 0, -0.11, 0.277)
    face(white, 0.206, 0.068, 0.13, 0.162, -0.092, 0.129, 0, -0.11, 0.277)
    face(white, 0.162, -0.092, 0.129, 0, -0.178, 0.185, 0, -0.11, 0.277)
    face(red, 0.025, 0.046, 0.244, 0.187, 0.119, 0.15, 0.116, 0.051, 0.202)
    face(dark, 0.022, -0.012, 0.26, 0.192, 0.066, 0.159, 0.107, -0.055, 0.222)
    face(gold, 0.042, -0.012, 0.262, 0.151, 0.034, 0.191, 0.099, -0.028, 0.233)
    face(red, 0.063, -0.08, 0.25, 0.191, -0.012, 0.167, 0.147, -0.06, 0.205)
    face(red, 0, 0.132, 0.221, 0.032, 0.079, 0.229, 0, 0.025, 0.253)
    face(dark, 0, -0.098, 0.283, 0.038, -0.094, 0.261, 0, -0.127, 0.255)
    box(head, gold, s * 0.21, -0.07, 0.045, 0.025, 0.126, 0.025)
    box(head, red, s * 0.21, -0.139, 0.045, 0.038, 0.082, 0.038)
    let arm = group(torso, s * 0.323, 0.47, 0),
      leg = group(root, s * 0.14, 1, 0)
    tube(arm, black, 0, -0.159, 0, 0.116, 0.086, 0.39, 0.98)
    tube(arm, white, 0, -0.027, 0, 0.094, 0.149, 0.158, 0.94)
    tube(arm, red, 0, -0.107, 0, 0.145, 0.15, 0.026, 0.95)
    tube(arm, grey, 0, -0.394, 0.025, 0.1, 0.075, 0.24, 1, 0, -0.16)
    for (let j = 0; j < 3; j++)
      tube(
        arm,
        j === 2 ? gold : black,
        0,
        -0.34 - j * 0.074,
        0.02 + j * 0.012,
        0.108 - j * 0.009,
        0.102 - j * 0.009,
        0.045,
        1,
      )
    box(arm, dark, 0, -0.58, 0.073, 0.144, 0.18, 0.16)
    box(arm, grey, -s * 0.064, -0.55, 0.125, 0.066, 0.12, 0.075)
    tube(leg, black, 0, -0.232, 0, 0.136, 0.114, 0.477, 1.09)
    tube(leg, dark, 0, -0.24, 0, 0.144, 0.138, 0.074, 1.06)
    box(leg, grey, s * 0.125, -0.229, 0, 0.077, 0.183, 0.204)
    box(leg, gold, s * 0.167, -0.194, 0, 0.018, 0.038, 0.124)
    tube(leg, dark, 0, -0.696, 0, 0.106, 0.077, 0.45, 0.99)
    box(leg, grey, 0, -0.516, 0.072, 0.183, 0.202, 0.117)
    box(leg, white, 0, -0.516, 0.136, 0.115, 0.121, 0.023, 0.785)
    for (let j = 0; j < 3; j++)
      tube(
        leg,
        j === 0 ? red : grey,
        0,
        -0.678 - j * 0.068,
        0,
        0.108 - j * 0.005,
        0.1 - j * 0.005,
        0.041,
        1.05,
        s * 0.12,
      )
    box(leg, black, 0, -0.902, 0.049, 0.199, 0.186, 0.32)
    box(leg, red, 0, -0.979, 0.049, 0.205, 0.046, 0.33)
    bake(arm)
    const knee = group(leg, 0, -0.46, 0)
    for (const segment of [...leg.children])
      if (segment.isMesh && segment.position.y < -0.42) {
        segment.position.y += 0.46
        knee.add(segment)
      }
    bake(knee)
    bake(leg)
  }
  if (id >= 6) {
    for (let sign of [-1, 1]) {
      const kind = (id - 6) % 4
      if (kind === 0) {
        for (let j = 0; j < 3; j++)
          part(
            head,
            j % 2 ? gold : red,
            new T.ConeGeometry(0.061, 0.23 - 0.03 * j, 5),
            sign * j * 0.071,
            0.22,
            0.1,
            -sign * j * 0.21,
          )
        box(head, gold, 0, 0.15, 0.155, 0.32, 0.055, 0.044)
      } else if (kind === 1) {
        part(
          head,
          red,
          new T.TorusGeometry(0.315, 0.02, 8, 36),
          0,
          0.37,
          -0.02,
          0,
          1.42,
        )
        box(head, gold, sign * 0.209, 0.015, 0, 0.089, 0.144, 0.17)
      } else if (kind === 2) {
        part(
          head,
          gold,
          new T.ConeGeometry(0.078, 0.37, 5),
          sign * 0.21,
          0.17,
          0.108,
          -sign * 0.68,
        )
        for (let j = 0; j < 3; j++)
          box(
            torso,
            j % 2 ? gold : red,
            sign * (0.33 + j * 0.034),
            0.45 - j * 0.06,
            0,
            0.236,
            0.066,
            0.356,
            -sign * 0.2,
          )
      } else {
        part(head, black, new T.ConeGeometry(0.423, 0.178, 12), 0, 0.285, 0)
        tube(head, gold, 0, 0.194, 0, 0.416, 0.415, 0.025, 1)
      }
      box(
        torso,
        white,
        sign * 0.132,
        0.34,
        0.183,
        0.144,
        0.164,
        0.034,
        sign * 0.32,
      )
    }
  }
  for (let p of [head, sword, scarf, gun, torso]) bake(p)
  return root
}
export function avatar(id, axeId = 0, wingId = 0, local = false) {
  const root = (templates[id] ??= template(id)).clone(),
    [body, l, r] = root.children,
    [head, tail, gun, sword, a, b] = body.children
  if (local) wearFace(head)
  const wings = gear('wing', wingId),
    axe = gear('axe', axeId)
  root.add(wings)
  wings.position.y = 2.59
  a.add(axe)
  axe.position.set(0, -0.585, 0.085)
  axe.rotation.order = 'YXZ'
  let current = -1
  root.muzzle = () =>
    gun.localToWorld(new T.Vector3(0, 0.02, guns[current]?.length || 0.52))
  let crouch = 0,
    cycle = 0
  root.pose = (
    t,
    moving,
    e,
    lobby = false,
    aim = 0,
    p = {},
    dt = 0.016,
    kick = 0,
  ) => {
    wings.visible = !!p.gliding
    crouch += ((p.crouch ? 1 : 0) - crouch) * (1 - Math.exp(-dt * 21))
    cycle += dt * (p.running ? 14 : p.crouch ? 7 : 10)
    const reload =
      p.re > 0 ? Math.sin((Math.PI * p.re) / (guns[p.w]?.reload || 1)) : 0
    const lift = kick * (guns[p.w]?.recoil || 0) * 5

    let f = Math.sin(cycle),
      wave = Math.sin(t * 6),
      dance = e === 2,
      spin = e === 3
    body.position.y =
      1 -
      0.49 * crouch +
      0.009 * Math.sin(t * 3) +
      (dance ? 0.078 * Math.abs(wave) : moving ? 0.045 * Math.abs(f) : 0)
    body.rotation.set(
      (p.running ? 0.16 : 0) + 0.13 * crouch - lift * 0.22,
      lobby ? -0.27 : 0,
      dance ? 0.21 * wave : 0,
    )
    head.rotation.set(
      0.04 + Math.sin(t * 2) * 0.04 - aim,
      lobby ? 0.32 : 0,
      e === 1 ? 0.16 : 0,
    )
    tail.rotation.z = 0.16 * Math.sin(3 * t)
    tail.rotation.y = 0.89 + 0.14 * wave
    const mining = p.w === 2 && !lobby && !e && !p.gliding
    axe.visible = mining
    gun.visible =
      !lobby && !e && !p.gliding && !!guns[p.w] && !p.drinking && !p.progress
    if (gun.visible && current !== p.w) {
      current = p.w
      gun.clear()
      gun.add(weapon(current))
    }
    gun.position.z = 0.58 - kick * 0.16
    gun.position.x = -0.315
    gun.rotation.x = -aim - lift + reload * 0.88 - body.rotation.x
    gun.rotation.z = -reload * 0.93
    gun.scale.setScalar(1.22)
    gun.position.y = 0.37 + 0.39 * Math.sin(aim)
    ;[l, r].forEach((o, i) => {
      let s = i * 2 - 1
      o.rotation.z = s * (dance ? 0.26 : 0.13)
      o.position.y = 1 - 0.49 * crouch
      o.rotation.x =
        (moving
          ? s * f * (0.61 - 0.42 * crouch)
          : dance
            ? s * wave * 0.24
            : 0) -
        1.02 * crouch
      o.children[0].rotation.x = 2.04 * crouch
    })
    ;[a, b].forEach((o, i) => {
      let s = i * 2 - 1
      o.rotation.z =
        s *
        (spin
          ? 1.55
          : dance
            ? 1.44 + wave
            : e === 1 && i
              ? 2.64 + 0.35 * wave
              : 0.19)
      o.rotation.x = p.gliding
        ? -2.89
        : e
          ? -0.18
          : lobby
            ? -0.08
            : -1.27 - aim - lift + reload * 0.67 - body.rotation.x
      o.rotation.y = !lobby && !e && i ? -0.89 : 0
    })
    if (!lobby && !p.gliding && !e && !gun.visible) {
      a.rotation.set(
        p.drinking ? -2.47 : p.progress ? -1.1 : -0.2,
        p.drinking ? 0.46 : 0,
        -0.28,
      )
      b.rotation.set(p.progress ? -1.1 : -0.28, 0, 0.28)
    }
    if (mining) {
      let phase = 1 - Math.min(1, Math.max(0, p.cd / 0.52)),
        stroke = Math.sin(phase * Math.PI) ** 2
      a.rotation.x =
        -1.06 - aim - 0.6 * Math.sin(phase * 2 * Math.PI) + stroke * 0.72
      a.rotation.z = -0.35 + 0.31 * stroke
      b.rotation.x = -0.43 - stroke * 0.75
      b.rotation.y = -0.25
      axe.rotation.set(0.87 + 1.04 * stroke, -0.28, 1.04 - 0.51 * stroke)
      body.rotation.y = 0.28 - 0.68 * stroke
    }
    taunt(root, p.gliding ? 0 : e, t, lobby, body, head, a, b, l, r)
    if (p.slide) {
      body.rotation.x = -0.4
      l.rotation.x = -1.28
      l.children[0].rotation.x = 0.21
    }
    if (p.down) {
      gun.visible = axe.visible = false
      body.rotation.x = 0.99
      a.rotation.x = b.rotation.x = -1.1
    }
    root.rotation.z = spin ? 0.09 * Math.sin(t * 9) : 0
  }
  return root
}
