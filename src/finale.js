import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const duration = 36
const smooth = (a, b, t) => T.MathUtils.smoothstep(t, a, b)
const tau = Math.PI * 2
export function finale(at, tone) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.1, 300)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const home = document.getElementById('home')
  const bar = document.createElement('section')
  bar.id = 'finale'
  bar.innerHTML =
    '<small>SKYBREAK　 /　 FINALE　 01</small><b></b><button>スキップ</button>'
  document.body.append(bar)
  home.inert = true
  const title = bar.querySelector('b')
  let skip = false,
    beat = -999,
    seed = 392
  bar.querySelector('button').onclick = () => {
    skip = true
  }
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const light = new T.DirectionalLight(0xffebba, 2.8)
  light.position.set(-4, 6, 2)
  scene.add(light, new T.HemisphereLight(0xffebff, 0x9964fc, 1.7))
  const sky = new T.Mesh(
    new T.SphereGeometry(160, 40, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, dawn: { value: 0 }, rift: { value: 0 } },
      vertexShader:
        'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v; uniform float clock,dawn,rift;
 void main(){
 vec3 n=normalize(v);float h=n.y+.21;
 vec3 base=mix(vec3(.91,.31,.55),vec3(.023,.032,.17),smoothstep(-.03,.46,h));
 base=mix(base,mix(vec3(1.,.71,.46),vec3(.035,.45,.94),smoothstep(-.03,.57,h)),dawn);
 float wave=sin(n.x*6.+clock*.4)*.12+sin(n.x*14.+clock*.7)*.045;
 float curtain=exp(-abs(h-.44-wave)*8.)*(.68+.24*sin(n.x*95.+clock)+.08*sin(n.x*229.));
 base+=vec3(.04,.75,.87)*curtain*(1.-dawn);
 float sun=distance(n,normalize(vec3(-.42,.02,-1.)));
 base+=vec3(1.,.64,.34)*dawn*(exp(-sun*6.)+1.-smoothstep(.085,.09,sun));
 float crack=abs(n.x+.09*sin(n.y*11.)+.023*sin(n.y*46.)+.006*sin(n.y*136.));
 base+=rift*vec3(.46,.93,1.)*(exp(-crack*34.)+1.-smoothstep(.001,.005,crack));
 gl_FragColor=vec4(base,1.);}`,
    }),
  )
  scene.add(sky)
  const stars = []
  for (let i = 0; i < 2700; i++) {
    const a = rand() * tau,
      y = rand() * 1.4 - 0.4,
      r = Math.sqrt(1 - y * y)
    stars.push(92 * r * Math.cos(a), 92 * y, 92 * r * Math.sin(a))
  }
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(stars, 3),
    ),
    new T.PointsMaterial({ color: 0xe2faff, size: 0.23, transparent: true }),
  )
  scene.add(dust)
  const stone = new T.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
  })
  const islands = []
  for (let i = 0; i < 19; i++) {
    const ring = i === 0 ? 0 : i <= 6 ? 1 : 2,
      a = ring === 1 ? (i * tau) / 6 : ((i - 7) * tau) / 12
    const radius = ring === 0 ? 0 : ring === 1 ? 5.85 : 11.45
    const pieces = []
    function part(geom, color, x, y, z, w, h, d) {
      const g = geom.index ? geom.toNonIndexed() : geom
      g.scale(w, h, d)
      g.translate(x, y, z)
      const c = new T.Color(color),
        arr = []
      for (let k = 0; k < g.attributes.position.count; k++)
        arr.push(c.r, c.g, c.b)
      g.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
      pieces.push(g)
    }
    const block = (...v) => part(new T.BoxGeometry(), ...v)
    const hex = (...v) => part(new T.CylinderGeometry(1, 1, 1, 6), ...v)
    part(
      new T.CylinderGeometry(1, 0.22, 1, 6),
      0x3e326f,
      0,
      -2.6,
      0,
      3.13,
      4.5,
      3.13,
    )
    hex(0x527493, 0, -0.58, 0, 3.19, 0.6, 3.19)
    hex(0x20e8ed, 0, -0.25, 0, 3.2, 0.13, 3.2)
    hex(0x50b68c, 0, -0.1, 0, 3.2, 0.27, 3.2)
    if (i === 0 || i % 5 === 0) {
      for (let j = 0; j < (i ? 2 : 4); j++) {
        const w = 2.3 - j * 0.34
        block(0xc33848, 0, 0.52 + j * 1.2, 0, w, 1, w)
        block(0xffd176, 0, 0.65 + j * 1.2, 0, w + 0.04, 0.36, w + 0.04)
        part(
          new T.CylinderGeometry(0.52, 1, 1, 4).rotateY(0.785),
          0x19264f,
          0,
          1.1 + j * 1.2,
          0,
          w,
          0.55,
          w,
        )
      }
    } else
      for (let k = 0; k < 5; k++) {
        const x = rand() * 3.6 - 1.8,
          z = rand() * 3.6 - 1.8,
          h = 0.6 + rand() * 1.4
        block(0x542747, x, h * 0.5, z, 0.18, h, 0.18)
        part(
          new T.DodecahedronGeometry(),
          [0xff82b8, 0xffc7cb, 0xb35896][k % 3],
          x,
          h,
          z,
          0.88,
          0.66,
          0.86,
        )
      }
    const mesh = new T.Mesh(mergeGeometries(pieces), stone)
    scene.add(mesh)
    islands.push({ mesh, radius, a, delay: rand() * 3, y: rand() * 0.8 })
  }
  const core = new T.Mesh(
    new T.OctahedronGeometry(1),
    new T.MeshNormalMaterial({ flatShading: true }),
  )
  const wire = new T.LineSegments(
    new T.EdgesGeometry(core.geometry),
    new T.LineBasicMaterial({ color: 0xffffff }),
  )
  core.add(wire)
  scene.add(core)
  const rings = []
  for (let i = 0; i < 4; i++) {
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.009, 5, 140),
      new T.MeshBasicMaterial({
        color: i % 2 ? 0xffcb74 : 0x73ffff,
        transparent: true,
      }),
    )
    scene.add(ring)
    rings.push(ring)
  }
  const flock = []
  const feather = new T.OctahedronGeometry(1)
  const plumage = [0xfff4a9, 0xff77ad, 0x48edff].map(
    (color) => new T.MeshBasicMaterial({ color }),
  )
  for (let side of [-1, 1])
    for (let j = 0; j < 22; j++) {
      const m = new T.Mesh(feather, plumage[Math.floor(j / 4) % 3])
      scene.add(m)
      flock.push({ m, j, side })
    }
  function dispose() {
    bar.remove()
    home.inert = false
    home.style.visibility = ''
    const resources = new Set()
    scene.traverse((o) => {
      if (o.geometry) {
        resources.add(o.geometry)
        resources.add(o.material)
      }
    })
    resources.forEach((r) => r.dispose())
  }
  return (renderer, abort) => {
    const t = (Date.now() - at) / 1000
    if (skip || abort || t >= duration) {
      dispose()
      return false
    }
    const phase = Math.floor(t * (t < 0 ? 1 : 2))
    if (beat !== phase) {
      beat = phase
      const note = [220, 329.63, 440, 493.88, 659.26, 493.88, 440, 329.63][
        phase % 8
      ]
      if (t < 0) tone(660, 0.27)
      else if (t < 22 || t > 24) {
        if (phase % 4 === 0) tone(t > 24 ? 196 : 110, 2.8, 'triangle')
        if (phase % 2 === 0 || (t > 12 && t < 21))
          tone(note * (t > 24 ? 1.5 : 1), 1.25)
      } else if (phase === 44) tone(77, 3, 'triangle')
    }
    if (t < 0) {
      title.textContent = '天翔の庭　 ' + Math.ceil(-t)
      return true
    }
    home.style.visibility = 'hidden'
    title.textContent = t < 3 ? '天翔の庭' : t > 31 ? '空は、また咲く。' : ''
    const dawn = smooth(23, 29, t),
      rise = smooth(5, 11, t),
      fall = smooth(24, 33, t),
      charge = smooth(12, 22, t)
    const u = sky.material.uniforms
    u.clock.value = still ? 0 : t
    u.dawn.value = dawn
    u.rift.value = smooth(3, 7, t) * (1 - smooth(14, 18, t))
    dust.material.opacity = 1 - 0.85 * dawn
    light.intensity = 2.5 + 1.6 * dawn
    const height = 4 + rise * 6 - fall * 4
    for (const { mesh, radius, a, delay, y } of islands) {
      const lift = smooth(6 + delay, 13 + delay, t),
        pull = smooth(13 + delay, 22, t),
        back = smooth(24 + delay, 33, t)
      const free = lift - back,
        angle = a + (still ? 0 : free * (0.5 + pull * 2.5)),
        r = radius * (1 + free * 0.33) * (1 - pull + back)
      mesh.position.set(
        Math.sin(angle) * r,
        y + free * (2 + delay) + pull * (1 - back) * (8 - delay),
        Math.cos(angle) * r,
      )
      mesh.rotation.set(0.17 * free, angle - a, free * 0.13)
      mesh.scale.setScalar(Math.max(0.001, 1 - pull + back))
    }
    core.position.y = height
    core.rotation.set(0.25, still ? 0 : t * 0.7, 0.2)
    core.scale.setScalar(
      0.001 + smooth(3, 8, t) * (1.1 + charge * 2) * (1 - smooth(22, 25, t)),
    )
    core.scale.y *= 1.6
    rings.forEach((ring, i) => {
      ring.position.copy(core.position)
      ring.rotation.set(1.05 + 0.19 * i, 0.25 * i, still ? 0 : t * 0.28)
      const pulse = smooth(22 + i * 0.5, 26 + i * 0.5, t)
      ring.scale.setScalar(
        0.001 + smooth(4, 10, t) * (2 + i * 0.9 + charge * 2 + 50 * pulse),
      )
      ring.material.opacity = 1 - pulse
    })
    const spread = smooth(22.5, 26, t) * (1 - smooth(30, 33, t))
    for (const { m, j, side } of flock) {
      const f = (j + 1) / 22,
        flap = still ? 0 : Math.sin(t * 2.3 - f * 1.4)
      m.position.set(
        side * f * 10 * spread,
        10 + spread * (Math.sin(f * 2.5) * 3 + flap * 2 * f),
        f * 2,
      )
      m.scale.set(0.38 * spread, spread * (2.3 - 1.55 * f), 0.38 * spread)
      m.rotation.z = -side * (0.3 + f * 0.6)
    }
    cam.aspect = innerWidth / innerHeight
    const turn = still ? 0 : Math.sin(t * 0.18) * 0.62
    const dist =
      (still ? 34 : 32 + 6 * rise - 19 * charge + 14 * dawn) *
      Math.max(1, 1.48 / cam.aspect)
    cam.position.set(
      Math.sin(turn) * dist,
      still ? 15 : 11 + rise * 7 - 6 * charge + 5 * dawn,
      Math.cos(turn) * dist,
    )
    cam.lookAt(0, 2 + rise * 5 + charge * 3 - fall * 7, 0)
    cam.updateProjectionMatrix()
    sky.position.copy(cam.position)
    renderer.render(scene, cam)
    return true
  }
}
