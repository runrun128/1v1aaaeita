const lens = document.createElement('canvas')
lens.id = 'lens'
lens.hidden = true
document.getElementById('hud').prepend(lens)
let previous = ''
export function scope(id) {
  const key = [id, innerWidth, innerHeight].join()
  if (key === previous) return
  previous = key
  lens.hidden = !id
  if (!id) return
  const g = lens.getContext('2d'),
    w = (lens.width = innerWidth),
    h = (lens.height = innerHeight),
    r = Math.min(w, h) * 0.461
  g.translate(w / 2, h / 2)
  g.fillStyle = '#030717f8'
  g.beginPath()
  g.rect(-w / 2, -h / 2, w, h)
  g.arc(0, 0, r, 0, Math.PI * 2)
  g.fill('evenodd')
  let glass = g.createRadialGradient(0, 0, r * 0.46, 0, 0, r)
  glass.addColorStop(0, '#13304300')
  glass.addColorStop(0.86, '#236c9918')
  glass.addColorStop(1, '#03102aaa')
  g.fillStyle = glass
  g.beginPath()
  g.arc(0, 0, r, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#76d4fabb'
  g.lineWidth = 1.5
  g.stroke()
  function line(x, y, a, b, width = 1, color = '#091427') {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(a, b)
    g.stroke()
  }
  for (let n = 0; n < 4; n++) {
    g.rotate(Math.PI / 2)
    line(6, 0, r, 0, 1.5)
    line(0.56 * r, 0, r, 0, 5)
    for (let j = 1; j <= 8; j++) {
      let d = (j * r) / 15,
        l = j % 2 ? 4 : 8
      line(d, -l, d, l)
    }
  }
  if (id === 4)
    for (let j = 1; j <= 4; j++)
      line(-j * 6, (j * r) / 7.5, j * 6, (j * r) / 7.5)
  else {
    line(-12, 10, 0, 0, 3, '#ff4420')
    line(0, 0, 12, 10, 3, '#ff4420')
  }
  g.fillStyle = '#ff3320'
  g.beginPath()
  g.arc(0, 0, 2.5, 0, 7)
  g.fill()
  g.font = 'bold 14px monospace'
  g.fillStyle = 'white'
  g.textAlign = 'center'
  g.fillText(id === 4 ? 'SR   •   4×' : 'DMR   •   2×', 0, r * 0.77)
}
