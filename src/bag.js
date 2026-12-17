import { guns, gunIds } from './weapons'
import { keyName } from './controls'
import { weaponPicture } from './shop'
const initial = [2, ...gunIds, 7]
export let slots = [...initial]
try {
  const stored = JSON.parse(localStorage.sbSlots)
  if (
    Array.isArray(stored) &&
    stored[0] === 2 &&
    stored.length === 8 &&
    initial.every((id) => stored.includes(id))
  )
    slots = stored
} catch {}
export function inventory(p, modal, item, close) {
  modal('持ち物')
  item('2つの枠を選ぶか、ドラッグして交換。未取得の装備も配置を予約できます。')
  const grid = document.createElement('div')
  grid.id = 'slots'
  document.getElementById('body').append(grid)
  let from = -1
  function swap(a, b) {
    if (a < 1 || b < 1) return
    ;[slots[a], slots[b]] = [slots[b], slots[a]]
    localStorage.sbSlots = JSON.stringify(slots)
    from = -1
    draw()
  }
  function draw() {
    grid.replaceChildren()
    slots.forEach((w, i) => {
      const el = document.createElement('button')
      const have = w === 2 || (w === 7 ? p.pots : p.bag[w])
      const name =
        w === 2 ? 'ツルハシ' : w === 7 ? 'ポーション ×' + p.pots : guns[w].short
      el.textContent = keyName('Digit' + (i + 1)) + '　' + name
      el.disabled = !i
      el.draggable = !!i
      el.className = (!have ? 'empty ' : '') + (from === i ? 'chosen' : '')
      const icon = document.createElement('div')
      if (w === 2 || w === 7) icon.textContent = w === 2 ? '⚒' : '⚗'
      else {
        const img = new Image()
        img.src = weaponPicture(w)
        icon.append(img)
      }
      el.prepend(icon)
      el.onclick = () => {
        if (from < 0) {
          from = i
          el.classList.add('chosen')
        } else swap(from, i)
      }
      el.ondragstart = (e) => {
        from = i
        e.dataTransfer.setData('text/plain', String(i))
      }
      el.ondragover = (e) => e.preventDefault()
      el.ondrop = (e) => {
        e.preventDefault()
        swap(from, i)
      }
      grid.append(el)
    })
  }
  draw()
  item('初期配置に戻す', () => {
    slots = [...initial]
    localStorage.removeItem('sbSlots')
    from = -1
    draw()
  })
  item('戻る　／　' + keyName('Tab'), close, 'yellow')
}
