// An independent sky layer keeps match input and simulation running during the event.
export function eclipse(tone, at) {
  const layer = document.createElement('div'),
    sky = document.createElement('canvas'),
    title = document.createElement('strong')
  layer.id = 'eclipse'
  layer.append(sky, title)
  document.body.append(layer)
  const ctx = sky.getContext('2d'),
    tau = Math.PI * 2
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let cue = -1
  function draw() {
    const t = (Date.now() - at) / 1000
    if (t >= 17) {
      layer.remove()
      return
    }
    requestAnimationFrame(draw)
    const w = (sky.width = Math.min(innerWidth, 1440)),
      h = (sky.height = Math.round((w * innerHeight) / innerWidth)),
      r = Math.min(w, h)
    let beat = t < 0 ? Math.floor(t) + 5 : t < 7 ? 5 : t < 12 ? 6 : 7
    if (beat !== cue) {
      cue = beat
      tone(
        beat < 5 ? 560 : beat === 5 ? 150 : beat === 6 ? 82 : 1120,
        beat < 5 ? 0.32 : 2,
        'triangle',
      )
    }
    title.textContent =
      t < 0
        ? '星の裂け目　 ' + Math.ceil(-t)
        : t < 3
          ? '観測開始　／　01'
          : t < 7
            ? ''
            : t < 12
              ? '星蝕　・　ECLIPSE'
              : '新たな空へ'
    if (t < 0) return
    layer.style.opacity = Math.min(1, (17 - t) / 3)
    ctx.translate(w * 0.5, h * 0.29)
    const a = Math.min(1, t / 3) * Math.min(1, (17 - t) / 7),
      size = r * (0.02 + 0.13 * a)
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.2 * r)
    glow.addColorStop(0, t < 7 ? '#be5aff' : '#39eeff')
    glow.addColorStop(0.4, '#20136eaa')
    glow.addColorStop(1, '#090c4200')
    ctx.globalAlpha = a
    ctx.fillStyle = glow
    ctx.fillRect(-w, -h, 2 * w, 2 * h)
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < (reduce ? 24 : 210); i++) {
      const angle = i * 2.4 + (reduce ? 0 : t * 0.13),
        f = reduce ? 0.45 : (i * 0.618 + t * 0.31) % 1
      const dist = size + r * Math.pow(t < 7 ? 1 - f : f, 3)
      ctx.beginPath()
      ctx.moveTo(Math.cos(angle) * dist, Math.sin(angle) * dist)
      ctx.lineTo(
        Math.cos(angle) * (dist + dist * 0.12),
        Math.sin(angle) * (dist + dist * 0.12),
      )
      ctx.strokeStyle = i % 3 ? '#52cbff76' : '#ffafff9a'
      ctx.stroke()
    }
    ctx.shadowBlur = 18
    ctx.shadowColor = '#68ffff'
    for (let i = 0; i < 7; i++) {
      ctx.beginPath()
      ctx.ellipse(
        0,
        0,
        size * (1.1 + i * 0.21),
        size * (0.3 + i * 0.085),
        i * 0.36 + (reduce ? 0 : t * 0.24),
        0,
        tau,
      )
      ctx.strokeStyle = i % 2 ? '#fff7' : '#88efffcc'
      ctx.lineWidth = 1 + i * 0.28
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.beginPath()
    ctx.arc(0, 0, size, 0, tau)
    ctx.fillStyle = '#100937'
    ctx.fill()
    ctx.strokeStyle = '#f8ffff'
    ctx.lineWidth = 4
    ctx.stroke()
    if (t > 7 && !reduce) {
      ctx.beginPath()
      ctx.arc(0, 0, (t - 7) * r * 0.65, 0, tau)
      ctx.strokeStyle = '#afffff99'
      ctx.lineWidth = 9
      ctx.stroke()
    }
  }
  draw()
}
