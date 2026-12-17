const $ = (id) => document.getElementById(id)
export const touch =
  navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const defaults = {
  KeyW: '前進',
  KeyS: '後退',
  KeyA: '左',
  KeyD: '右',
  ShiftLeft: 'ダッシュ',
  KeyC: 'しゃがむ',
  Aim: '狙う',
  Space: 'ジャンプ',
  Fire: '射撃・設置',
  Digit1: 'ツルハシ',
  Digit2: 'スロット 2',
  Digit3: 'スロット 3',
  Digit4: 'スロット 4',
  Digit5: 'スロット 5',
  Digit6: 'スロット 6',
  Digit7: 'スロット 7',
  KeyG: '宝箱を開く（長押し）',
  KeyT: '拾う',
  KeyH: 'シールドを飲む',
  KeyR: 'リロード',
  KeyQ: '壁',
  KeyE: '床',
  KeyF: '階段',
  KeyB: 'エモート',
  KeyV: '建築編集',
  Digit8: 'スロット 8',
  Tab: '持ち物',
  KeyP: 'ピン',
}
const buttons = {
  Space: 0,
  KeyR: 2,
  KeyB: 3,
  Digit1: 12,
  Prev: 4,
  Next: 5,
  KeyG: 1,
  KeyH: 8,
  Fire: 7,
  ShiftLeft: 10,
  KeyC: 11,
  Aim: 6,
  KeyQ: 14,
  KeyE: 13,
  KeyF: 15,
  Escape: 9,
}
const labels = [
  'A / ×',
  'B / ○',
  'X / □',
  'Y / △',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'LS',
  'RS',
  '↑',
  '↓',
  '←',
  '→',
]
let keymap,
  padmap,
  wait = null,
  prev = [],
  stick = null,
  looks = new Map(),
  down = {},
  sensitivity = +localStorage.sbSense || 1
function reset() {
  keymap = Object.fromEntries(
    Object.keys(defaults).map((k) => [
      k,
      k === 'Fire' ? 'Mouse0' : k === 'Aim' ? 'Mouse2' : k,
    ]),
  )
  padmap = { ...buttons }
}
reset()
try {
  const old = JSON.parse(localStorage.sbKeys || '{}'),
    pad = JSON.parse(localStorage.sbPad || '{}')
  if (old.Digit1 && !old.Digit7) {
    const a = ['Digit1', 'Digit2', 'Digit3']
    if (a.some((k) => old[k] !== k))
      [old.Digit1, old.Digit2, old.Digit3] = [
        old.Digit3,
        old.Digit1,
        old.Digit2,
      ]
  }
  if (pad.Digit3) {
    pad.Prev = pad.Digit1
    pad.Next = pad.Digit2
    pad.Digit1 = pad.Digit3
    delete pad.Digit2
    delete pad.Digit3
  }
  for (const k of Object.keys(defaults))
    if (!old[k] && Object.values(old).includes(k)) {
      let code = [
        'KeyX',
        'KeyZ',
        'KeyV',
        'KeyN',
        'KeyM',
        'KeyJ',
        'KeyU',
        'KeyO',
        'KeyP',
        'KeyL',
        'KeyK',
        'KeyY',
        'KeyI',
        'KeyD',
        'KeyF',
        'KeyR',
        'KeyC',
        'KeyQ',
        'KeyW',
        'KeyS',
        'KeyA',
      ].find(
        (c) =>
          !Object.values(old).includes(c) && !Object.values(keymap).includes(c),
      )
      if (code) keymap[k] = code
    }
  Object.assign(keymap, old)
  Object.assign(padmap, pad)
} catch {}
export const padName = (k) => labels[padmap[k]]
export const keyName = (k) =>
  keymap[k]
    .replace(/^Key|^Digit/, '')
    .replace('Left', '')
    .replace('Mouse0', '左クリック')
    .replace('Mouse2', '右クリック')
export function controls({ modal, item, action, look, playing, back }) {
  document.body.classList.toggle('touch', touch)
  function settings() {
    modal('キー設定・感度')
    item(
      '変更したい項目を選び、新しいキーを押すと自動保存されます。重複時は入れ替えます。Esc で入力をキャンセル。',
    )
    let range = document.createElement('input')
    range.type = 'range'
    range.min = 0.25
    range.max = 3
    range.step = 0.05
    range.value = sensitivity
    let label = item('視点感度　× ' + sensitivity)
    range.oninput = () => {
      localStorage.sbSense = sensitivity = +range.value
      label.textContent = '視点感度　× ' + sensitivity
    }
    $('body').append(range)
    item(
      'パッドはLB・RBで武器変更。宝箱ボタンの短押しで拾う。十字キーでメニュー移動、Aで決定、Bで戻る。',
    )
    let table = document.createElement('div')
    table.className = 'bindings'
    $('body').append(table)
    table.innerHTML = '<b>アクション</b><b>キー</b><b>パッド</b>'
    for (let [k, name] of Object.entries(defaults)) {
      let span = document.createElement('span')
      span.textContent = name
      table.append(span)
      for (let map of [keymap, padmap]) {
        let btn = document.createElement('button')
        btn.textContent = map === keymap ? keyName(k) : labels[map[k]]
        if (map === padmap && !(k in map)) {
          table.append(document.createElement('span'))
          continue
        }
        btn.onclick = () => {
          cancel()
          wait = { map, k, btn, old: btn.textContent }
          btn.textContent = '入力待ち'
          btn.scrollIntoView({ block: 'nearest' })
          btn.className = 'selected'
        }
        table.append(btn)
      }
    }
    item('設定を閉じる', () => $('close').click(), 'yellow')
    item('初期設定に戻す', () => {
      reset()
      sensitivity = 1
      localStorage.sbSense = 1
      save()
      settings()
    })
  }
  function cancel() {
    if (wait) {
      wait.btn.textContent = wait.old
      wait.btn.className = ''
      wait = null
    }
  }
  function save() {
    localStorage.sbKeys = JSON.stringify(keymap)
    localStorage.sbPad = JSON.stringify(padmap)
  }
  function capture(code, map) {
    if (!wait || wait.map !== map) return
    let k = wait.k,
      old = Object.keys(map).find((x) => map[x] === code)
    if (old) map[old] = map[k]
    map[k] = code
    save()
    let scroll = document.querySelector('article').scrollTop
    cancel()
    settings()
    document.querySelector('article').scrollTop = scroll
    const message = item(
      '✓ 保存しました　' +
        defaults[k] +
        '　' +
        (map === keymap ? keyName(k) : labels[map[k]]),
    )
    message.className = 'saved'
    setTimeout(() => message.remove(), 1600)
  }
  function set(key, v) {
    if (!key) return
    if (v && !down[key]) action(key)
    down[key] = v
  }
  function mapped(code) {
    if (code === 'ShiftRight' && !Object.values(keymap).includes(code))
      code = 'ShiftLeft'
    return Object.keys(keymap).find((k) => keymap[k] === code)
  }
  window.addEventListener('keydown', (e) => {
    if (wait && !wait.btn.isConnected) cancel()
    if (
      !wait &&
      mapped(e.code) === 'Tab' &&
      document.querySelector('#modal:not([hidden]) #slots')
    ) {
      e.preventDefault()
      if (!e.repeat) back()
      return
    }
    if (e.repeat) {
      if (playing()) e.preventDefault()
      return
    }
    if (e.code === 'Escape') {
      if (wait) cancel()
      else back()
      return
    }
    if (wait) {
      e.preventDefault()
      capture(e.code, keymap)
      return
    }
    if (playing()) {
      e.preventDefault()
      set(mapped(e.code), true)
    }
  })
  window.addEventListener('keyup', (e) => set(mapped(e.code), false))
  window.onblur = clear
  document.addEventListener('visibilitychange', clear)
  function clear() {
    down = {}
    stick = null
    looks.clear()
    $('knob').style.transform = ''
  }
  $('modal').addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('.bindings')) cancel()
    },
    true,
  )
  document.addEventListener('mousedown', (e) => {
    if (
      wait &&
      e.button < 5 &&
      (!e.target.closest('button') || e.target === wait.btn)
    ) {
      capture('Mouse' + e.button, keymap)
      return
    }
    if (playing() && document.pointerLockElement)
      set(mapped('Mouse' + e.button), true)
  })
  document.addEventListener('mouseup', (e) =>
    set(mapped('Mouse' + e.button), false),
  )
  window.oncontextmenu = (e) => {
    if (playing() || wait) e.preventDefault()
  }
  window.onmousemove = (e) => {
    if (playing() && document.pointerLockElement)
      look(
        e.movementX * sensitivity * 0.0027,
        e.movementY * sensitivity * 0.0025,
      )
  }
  let hud = $('hud')
  hud.onpointerdown = (e) => {
    if (e.pointerType === 'mouse') {
      if (!document.pointerLockElement && playing())
        $('world')
          .requestPointerLock?.()
          ?.catch(() => {})
      return
    }
    if (!playing()) return
    e.preventDefault()
    let el = e.target.closest('[data-key]'),
      slot = e.target.closest('#guns b')
    if (slot) {
      action(slot.dataset.slot)
      return
    }
    if (el) {
      el.pressKey = el.dataset.key
      set(el.pressKey, true)
      el.setPointerCapture(e.pointerId)
      if (el.dataset.key !== 'Fire') return
    } else hud.setPointerCapture(e.pointerId)
    if (e.target.closest('#stick')) {
      let r = $('stick').getBoundingClientRect()
      stick = {
        id: e.pointerId,
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        r: r.width * 0.37,
        dx: 0,
        dz: 0,
      }
      hud.onpointermove(e)
    } else looks.set(e.pointerId, [e.clientX, e.clientY])
  }
  hud.onpointermove = (e) => {
    if (stick?.id === e.pointerId) {
      let x = e.clientX - stick.x,
        y = e.clientY - stick.y,
        l = Math.max(Math.hypot(x, y), stick.r)
      stick.dx = x / l
      stick.dz = -y / l
      $('knob').style.transform =
        'translate(' + (x / l) * stick.r + 'px,' + (y / l) * stick.r + 'px)'
    } else if (looks.has(e.pointerId)) {
      let [x, y] = looks.get(e.pointerId)
      look(
        (e.clientX - x) * 0.005 * sensitivity,
        (e.clientY - y) * 0.005 * sensitivity,
      )
      looks.set(e.pointerId, [e.clientX, e.clientY])
    }
  }
  hud.onlostpointercapture =
    hud.onpointercancel =
    hud.onpointerup =
      (e) => {
        if (e.pointerType === 'mouse') return
        if (stick?.id === e.pointerId) {
          stick = null
          $('knob').style.transform = ''
        }
        looks.delete(e.pointerId)
        const el = e.target.closest('[data-key]')
        set(el?.pressKey || el?.dataset.key, false)
      }
  function poll(dt) {
    let pad = [...(navigator.getGamepads?.() || [])].find(Boolean),
      x = 0,
      z = 0
    let pressed = pad?.buttons.map((b) => b.pressed) || []
    const axis = (i) => (Math.abs(pad?.axes[i] || 0) > 0.16 ? pad.axes[i] : 0)
    for (let i = 0; i < pressed.length; i++)
      if (pressed[i] && !prev[i]) {
        if (wait && !wait.btn.isConnected) cancel()
        if (wait) {
          if (i !== 9) capture(i, padmap)
          else cancel()
          continue
        }
        if (playing()) action(Object.keys(padmap).find((k) => padmap[k] === i))
        else {
          let list = [
            ...document.querySelectorAll(
              $('modal').hidden ? '#home button' : '#modal button',
            ),
          ].filter((el) => el.offsetWidth)
          let j = list.indexOf(document.activeElement)
          if (i === 0) (list[j] || list[0])?.click()
          if (i === 1) back()
          if (i >= 12 && i <= 15)
            list[
              (j + (i === 12 || i === 14 ? -1 : 1) + list.length) % list.length
            ]?.focus()
        }
      }
    prev = pressed
    if (playing()) {
      x = axis(0)
      z = -axis(1)
      if (pad)
        look(axis(2) * dt * 3.6 * sensitivity, axis(3) * dt * 2.6 * sensitivity)
    }
    return {
      x: x + (stick?.dx || 0),
      z: z + (stick?.dz || 0),
      held: (k) => playing() && (!!down[k] || !!pressed[padmap[k]]),
      pad: !!pad,
    }
  }
  return { poll, clear, settings, cancel }
}
