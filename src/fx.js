import { guns } from './weapons'
import * as T from 'three'
const rand = Math.random
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export function visuals(scene, camera, sound) {
  const canvas = document.createElement('canvas'),
    g = canvas.getContext('2d')
  canvas.id = 'vfx'
  document.body.append(canvas)
  let atoms = [],
    tags = [],
    seen = new Map(),
    hp = new Map(),
    kick = 0,
    pain = 0,
    confetti = []
  let particles = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({ toneMapped: false }),
    480,
  )
  particles.frustumCulled = false
  particles.count = 0
  scene.add(particles)
  const tmp = new T.Object3D()
  const flash = new T.PointLight(0xffac43, 0, 4)
  scene.add(flash)
  let petals = Array.from({ length: reduced ? 0 : 54 }, () => [
    rand(),
    rand(),
    rand() * 6,
    1 + rand() * 3,
  ])
  let banner = document.createElement('div')
  banner.id = 'banner'
  document.body.append(banner)
  function title(a, b) {
    banner.replaceChildren()
    for (let label of [a, b]) {
      let node = document.createElement('div')
      node.textContent = label
      banner.append(node)
    }
    banner.getAnimations().forEach((a) => a.cancel())
    banner.animate(
      [
        { opacity: 0, transform: 'translate(-50%,20px) scale(1.55)' },
        { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.13 },
        {
          opacity: 1,
          transform: 'translate(-50%,-6px) scale(1)',
          offset: 0.75,
        },
        { opacity: 0, transform: 'translate(-50%,-35px) scale(.92)' },
      ],
      { duration: 1750, easing: 'ease-out' },
    )
  }
  function spray(pos, num, palette, speed, gravity = 13, size = 0.07) {
    for (let i = 0; i < num; i++) {
      let v = new T.Vector3(
        rand() - 0.5,
        rand() * 0.9,
        rand() - 0.5,
      ).multiplyScalar(speed)
      atoms.push({
        p: pos.clone(),
        v,
        a: rand() * 7,
        c: palette[i % palette.length],
        life: 0.26 + rand() * 0.39,
        gravity,
        size: size * (0.5 + rand()),
      })
    }
  }
  function note(p, text, color) {
    tags.push({ p: p.clone(), text, color, t: 0, x: rand() * 44 - 22 })
  }
  function harvest(b, amount, victim, local) {
    const pos = new T.Vector3(...b)
    if (victim || amount)
      spray(
        pos,
        25,
        victim ? [0x32eeff, 0xffffff] : [0xffc370, 0xffe498, 0xad5125],
        5,
        13,
        0.092,
      )
    if (local) {
      sound(victim || amount ? 'chop' : 'swing')
      if (amount)
        note(
          pos,
          victim ? String(amount) : '木材 +' + amount,
          victim ? '#fff' : '#ffed60',
        )
    }
  }
  function shot(p, a, b, v, h, damage, broken, local) {
    let from = new T.Vector3(...a),
      to = new T.Vector3(...b)
    if (local) {
      kick = guns[p?.w]?.recoil || 0.036
      flash.position.copy(from)
      flash.intensity = kick > 0.06 ? 30 : 17
      spray(flash.position, 10, [0xfffd9e, 0xff7d24], 2, 4, 0.035)
      const yaw = p?.yaw || 0
      const casing = from
        .clone()
        .add(new T.Vector3(Math.sin(yaw) * 0.58, 0.08, Math.cos(yaw) * 0.58))
      atoms.push({
        p: casing,
        v: new T.Vector3(Math.cos(yaw) * 2.75, 2.3, -Math.sin(yaw) * 2.75),
        a: rand() * 7,
        c: 0xffce46,
        life: 0.68,
        gravity: 12,
        size: 0.049,
      })
      sound(kick > 0.06 ? 'boom' : 'fire')
    }
    spray(
      to,
      v ? 17 : 9,
      v ? [0x33ecff, 0xffffff, 0x62b8ff] : [0xffcc5e, 0xfff4bb, 0xff7217],
      v ? 6 : 4,
    )
    if (local && v && damage) {
      note(
        to,
        (h ? '✦ ' : '') + damage,
        h ? '#ffdf36' : broken ? '#53faff' : '#fff',
      )
      if (broken) {
        sound('break')
        spray(to, 36, [0x53eaff, 0xbaffff], 9, 12, 0.145)
        note(to.clone().add(new T.Vector3(0, 1, 0)), 'SHIELD BREAK', '#72f9ff')
      }
    }
  }
  function track(s, p, dt) {
    let builds = new Map()
    for (let b of s.bs) {
      let id = [b.k, b.r, b.x, b.y, b.z].join()
      builds.set(id, b)
      if (!seen.has(id)) {
        for (let j = -2; j <= 2; j += 2)
          spray(
            new T.Vector3(
              b.x + (b.r % 2 ? 0 : j),
              b.y + (b.k === 1 ? 1.5 : 0.12),
              b.z + (b.r % 2 ? j : 0),
            ),
            3,
            [0x6cffff, 0xffffff, 0x55baff],
            3,
            5,
          )
        if (Math.hypot(p.x - b.x, p.z - b.z) < 9) sound('build')
      }
    }
    for (let [id, b] of seen)
      if (!builds.has(id)) {
        spray(
          new T.Vector3(b.x, b.y + 1, b.z),
          45,
          [0xffcc76, 0xc55b24, 0xffecb2],
          8,
          14,
          0.18,
        )
        if (Math.hypot(p.x - b.x, p.z - b.z) < 12) sound('break')
      }
    seen = builds
    for (let q of s.ps) {
      let prev = hp.get(q.id)
      if (prev && q.hp === 0) {
        let pos = new T.Vector3(q.x, q.y + 0.9, q.z)
        spray(pos, 70, [0x67faff, 0xffffff, 0x9375ff], 6, -4, 0.113)
        if (q.id !== p.id && p.kills > lastKills) {
          title('ELIMINATION', '撃破　' + q.name)
          sound('kill')
        }
      }
      if (q === p && prev > q.hp) pain = 0.85
      hp.set(q.id, q.hp)
    }
    lastKills = p.kills
    if (!reduced) {
      camera.rotateX(kick)
      camera.rotateZ(kick * 0.12)
    }
  }
  let lastKills = 0
  function reset() {
    seen.clear()
    hp.clear()
    tags = []
    atoms = []
    confetti = []
    pain = kick = lastKills = 0
    flash.intensity = 0
    particles.count = 0
    banner.getAnimations().forEach((a) => a.cancel())
    document.body.classList.remove('victory', 'defeat')
  }
  function finish(won) {
    document.body.classList.add(won ? 'victory' : 'defeat')
    if (won && !reduced)
      confetti = Array.from({ length: 170 }, () => [
        rand(),
        -rand() * 1.1,
        rand() * 6,
        0.31 + rand() * 0.57,
      ])
    sound(won ? 'win' : 'lose')
  }
  function draw(dt, t, active) {
    let w = innerWidth,
      h = innerHeight
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    g.clearRect(0, 0, w, h)
    if (!active) {
      for (let [x, y, a, s] of petals) {
        let u = (x + t * 0.012 * s + 0.03 * Math.cos(t + a)) % 1
        g.save()
        g.translate(u * w, ((y + t * 0.03 * s) % 1) * h)
        g.rotate(t * 0.8 + a)
        g.scale(1, Math.sin(t * 2 + a))
        g.fillStyle = a > 3 ? '#ffc1e6da' : '#ff75bbaa'
        g.beginPath()
        g.ellipse(0, 0, s * 2.4, s, 0, 0, 7)
        g.fill()
        g.restore()
      }
      return
    }
    flash.intensity *= Math.exp(-dt * 31)
    kick *= Math.exp(-dt * 18)
    atoms = atoms.filter((o) => (o.life -= dt) > 0).slice(-480)
    particles.count = atoms.length
    atoms.forEach((o, i) => {
      o.v.y -= dt * o.gravity
      o.p.addScaledVector(o.v, dt)
      tmp.position.copy(o.p)
      tmp.rotation.set(o.a + t * 8, o.a + t * 5, t * 3)
      let k = o.size * Math.min(1, o.life * 5)
      tmp.scale.set(k, k * 1.7, k * 0.38)
      tmp.updateMatrix()
      particles.setMatrixAt(i, tmp.matrix)
      particles.setColorAt(i, new T.Color(o.c))
    })
    if (atoms.length) {
      particles.instanceMatrix.needsUpdate = true
      particles.instanceColor.needsUpdate = true
    }
    if (pain > 0.01) {
      let grad = g.createRadialGradient(
        w / 2,
        h / 2,
        h * 0.22,
        w / 2,
        h / 2,
        w * 0.59,
      )
      grad.addColorStop(0, 'transparent')
      grad.addColorStop(1, 'rgba(255,28,72,' + pain + ')')
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      pain *= Math.exp(-dt * 5)
    }
    camera.updateMatrixWorld()
    tags = tags.filter((o) => (o.t += dt) < 0.84)
    for (let o of tags) {
      let pos = o.p.clone().project(camera)
      if (pos.z > 1 || pos.z < 0) continue
      g.save()
      g.globalAlpha = Math.min(1, (0.84 - o.t) * 4)
      g.translate(
        (pos.x + 1) * w * 0.5 + o.x + 26,
        (1 - pos.y) * h * 0.5 - 22 - o.t * 90,
      )
      g.font =
        'italic 1000 ' +
        (o.text.length > 8 ? 17 : Math.round(32 + 14 * Math.exp(-o.t * 11))) +
        'px Arial'
      g.lineWidth = 5
      g.strokeStyle = '#0b1337'
      g.fillStyle = o.color
      g.strokeText(o.text, 0, 0)
      g.fillText(o.text, 0, 0)
      g.restore()
    }
    confetti.forEach((o, i) => {
      o[1] += dt * o[3]
      g.save()
      g.translate(o[0] * w + Math.sin(o[2] + t * 3) * 40, o[1] * h)
      g.rotate(t * 5 + o[2])
      g.fillStyle = ['#ffe542', '#37ddff', '#ff5497', '#fff'][i % 4]
      g.fillRect(-6, -3, 13, 6)
      g.restore()
    })
  }
  return { draw, reset, harvest, shot, track, title, finish }
}

export function playSound(ctx, name) {
  let now = ctx.currentTime
  function synth(freq, to, span, volume, type = 'sine', delay = 0) {
    let source,
      amp = ctx.createGain(),
      start = now + delay
    if (type === 'noise') {
      source = ctx.createBufferSource()
      let buffer = ctx.createBuffer(
          1,
          Math.ceil(ctx.sampleRate * span),
          ctx.sampleRate,
        ),
        data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      source.buffer = buffer
      let filter = ctx.createBiquadFilter()
      filter.frequency.setValueAtTime(freq, start)
      filter.frequency.exponentialRampToValueAtTime(to, start + span)
      source.connect(filter).connect(amp)
    } else {
      source = ctx.createOscillator()
      source.type = type
      source.frequency.setValueAtTime(freq, start)
      source.frequency.exponentialRampToValueAtTime(to, start + span)
      source.connect(amp)
    }
    amp.gain.setValueAtTime(volume, start)
    amp.gain.exponentialRampToValueAtTime(0.0001, start + span)
    amp.connect(ctx.destination)
    source.start(start)
    source.stop(start + span)
  }
  if (name === 'swing' || name === 'chop') {
    synth(2600, 130, 0.28, 0.17, 'noise')
    if (name === 'chop') {
      synth(420, 54, 0.21, 0.28, 'triangle', 0.08)
      synth(3300, 440, 0.14, 0.33, 'noise', 0.08)
    }
  } else if (name === 'fire' || name === 'boom') {
    let s = name === 'boom' ? 1.8 : 1
    synth(7200, 480, 0.068, 0.5, 'noise')
    synth(4200, 190, 0.35 * s, 0.44, 'noise')
    synth(126, 43, 0.33 * s, 0.23, 'triangle')
    synth(1250, 95, 0.45 * s, 0.17, 'noise', 0.082)
    synth(3600, 1700, 0.075, 0.11, 'noise', name === 'boom' ? 0.39 : 0.09)
    synth(185, 36, 0.24 * s, 0.26)
    synth(2200, 430, 0.13, 0.095, 'noise', 0.062)
  } else if (name === 'build') {
    synth(280, 76, 0.18, 0.17, 'triangle')
    synth(1800, 290, 0.12, 0.17, 'noise')
    synth(550, 330, 0.1, 0.06, 'triangle', 0.093)
  } else if (name === 'break') {
    synth(7500, 310, 0.35, 0.22, 'noise')
    ;[1550, 2300, 3700].forEach((f, i) =>
      synth(f, f * 0.72, 0.28, 0.04, 'sine', i * 0.045),
    )
  } else {
    const notes = {
      win: [392, 523, 659, 784, 1047, 1319],
      lose: [370, 311, 247],
      kill: [660, 988, 1320],
      start: [330, 494, 659],
    }[name]
    notes?.forEach((f, i) => {
      synth(f, f, 0.59, 0.1, 'triangle', i * 0.112)
      synth(f / 2, f / 2, 0.52, 0.08, 'sine', i * 0.112)
    })
  }
}
