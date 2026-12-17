import { studio, stopStudio } from './selfie'
import { finale } from './finale'
import { maps } from './maps'
import { scope } from './scope'
import { slots, inventory } from './bag'
import { nearPiece, editTarget, editor, applyEdit } from './edit'
import { ping, rescue } from './team'
import { emoteNames as names } from './emotes'
import { operations } from './ops'
import { battlePass, passXP, shop, profile, earn, weaponPicture } from './shop'
import { axes, gliders } from './gear'
import { lootView, colors } from './loot'
import { guns, gunIds, itemName, types } from './weapons'
import { targetItem, OPEN_TIME } from './supplies'
import { visuals, playSound } from './fx'
import { controls, touch, keyName, padName } from './controls'
import * as T from 'three'
import { avatar, skins, mesh } from './model'
import { Arena, direction, clamp, V } from './arena'
import { modes, Game, empty, input, lengths, isRoyale, capacity } from './sim'
import { network } from './net'
const $ = (id) => document.getElementById(id),
  canvas = $('world'),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 1, 0.05, 300)
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.18 : 1.6))
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
window.onresize = resize
scene.add(new T.HemisphereLight(0xfff6ff, 0xffc2db, 1.74))
let lights = []
for (let [x, y, z, c, i] of [
  [4, 6, 3, 0xffead2, 2.15],
  [-4, 3, -3, 0x79cdff, 4],
  [3, 2, -3, 0xff7744, 3],
]) {
  let light = new T.DirectionalLight(c, i)
  light.position.set(x, y, z)
  scene.add(light)
  lights.push(light)
  if (y === 6) {
    light.position.multiplyScalar(15)
    light.castShadow = true
    light.shadow.mapSize.setScalar(touch ? 1024 : 2048)
    Object.assign(light.shadow.camera, {
      left: -74,
      right: 74,
      top: 74,
      bottom: -74,
      near: 1,
      far: 240,
    })
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.normalBias = 0.045
    light.shadow.bias = -0.00025
  }
}
let me = {
  name:
    localStorage.sbName || 'Player' + Math.floor(1000 + Math.random() * 9000),
  skin: profile.skin,
  axe: profile.axe,
  wing: profile.wing,
  e: 0,
}
localStorage.sbName = me.name
let friends = [],
  hero,
  party = [],
  mapId = 0,
  mode = 0,
  state,
  sim,
  arena,
  models = new Map(),
  d = empty(),
  traces = [],
  last = 0,
  sync = 0,
  timer,
  muted = false,
  audio
const net = network(receive, change, toast)
function sound(name) {
  if (!muted) {
    audio ??= new AudioContext()
    playSound(audio, name)
  }
}
const fx = visuals(scene, camera, sound)
function tone(f = 600, dur = 0.08, type = 'sine') {
  if (muted) return
  audio ??= new AudioContext()
  let o = audio.createOscillator(),
    g = audio.createGain()
  o.type = type
  o.frequency.value = f
  o.frequency.exponentialRampToValueAtTime(f * 0.35, audio.currentTime + dur)
  g.gain.value = 0.075
  g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur)
  o.connect(g).connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + dur)
}
document.addEventListener('click', () => tone(), true)
function toast(s) {
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), 3300)
}
function close() {
  stopStudio()
  ctl.cancel()
  $('body').replaceChildren()
  $('modal').hidden = true
  if (state && state.win === -1) lock()
}
function modal(title) {
  stopStudio()
  document.querySelector('article').classList.remove('boutique')
  document.querySelector('article').scrollTop = 0
  ctl.clear()
  fireUntil = 0
  d.fire = false
  document.exitPointerLock?.()
  $('modal').hidden = false
  document.querySelector('h2').textContent = title
  $('body').replaceChildren()
}
function item(label, fn, cls = '') {
  let el = document.createElement(fn ? 'button' : 'p')
  el.textContent = label
  if (fn) el.onclick = fn
  el.className = cls
  $('body').append(el)
  return el
}
function field(val, placeholder, max = 12) {
  let el = document.createElement('input')
  el.value = val
  el.placeholder = placeholder
  el.maxLength = max
  $('body').append(el)
  return el
}
function dress() {
  hero?.removeFromParent()
  hero = avatar(me.skin, me.axe, me.wing, true)
  scene.add(hero)
  hero.visible = !state
}
function paint() {
  friends.forEach((o) => o.removeFromParent())
  friends = party
    .filter((p) => p.id !== net.id)
    .slice(0, 3)
    .map((p, i) => {
      let o = avatar(p.skin, p.axe, p.wing)
      o.userData.p = p
      o.position.set([1.34, -1.3, 2.29][i], 0.035, -1.15 - i * 0.17)
      o.scale.setScalar(0.84)
      scene.add(o)
      o.visible = !state
      return o
    })
  $('party').style.left = party.length > 1 ? '87%' : '76%'

  $('profile').textContent = '✎　' + me.name + '　 /　' + skins[me.skin][0]
  $('tag').textContent = (net.host ? '♛　' : '◆　') + me.name
  $('net').textContent = net.code
    ? '●　' + net.code + '　｜　' + party.length + ' 人'
    : '＋　オンラインプレイ'
  $('island').textContent =
    '◆　' +
    maps[mapId].name +
    '　／　' +
    (mode === 4 ? 50 : maps[mapId].size * 2) +
    ' m　›'
  $('mode').innerHTML =
    '<small>' +
    (isRoyale(mode) ? 'バトル・ロワイアル' : 'ゲームモード') +
    '　 /　 変更</small><i>›</i>' +
    modes[mode]
  $('play').innerHTML = net.host ? 'プレイ <i>▶</i>' : 'ホストを待機中'
  $('party').innerHTML =
    '<button aria-label="パーティーを開く">＋</button><span>' +
    (net.code ? 'パーティー ' + party.length + '/8' : 'フレンドを招待') +
    '</span>'
  party.forEach((p, i) => {
    if (p.id !== net.id) {
      let el = document.createElement('span')
      el.textContent =
        team(i) +
        '　' +
        p.name +
        ' ' +
        (names[p.e] && p.e ? '♪ ' + names[p.e] : '')
      $('party').append(el)
    }
  })
}
function team(i) {
  return mode === 5
    ? '練習'
    : mode === 4 || !mode
      ? 'P' + (i + 1)
      : 'TEAM ' + (1 + Math.floor(i / lengths[mode]))
}
function update() {
  if (net.host) {
    party[0] = { ...me, id: 'host' }
    net.send({ type: 'room', party, mode, mapId })
  } else net.send({ type: 'profile', ...me })
  paint()
}
function change(id) {
  if (!net.code) {
    party = []
    if (state) home()
  }
  if (id) {
    party = party.filter((p) => p.id !== id)
    let p = state?.ps.find((q) => q.id === id)
    if (p) p.hp = 0
  }
  if (net.ready || !net.code) update()
  if (
    !$('modal').hidden &&
    !state &&
    document.querySelector('h2').textContent === 'パーティー'
  )
    room()
}
function receive(m, id) {
  if (m.type === 'ops') {
    if (!net.host) ops(m)
    return
  }
  if (net.host) {
    if (m.type === 'edit' && sim && sim.s.win === -1) {
      const ok = applyEdit(sim, id, m.request)
      net.send({ type: 'edited', ok }, id)
      return
    }
    if (m.type === 'pin' && sim) {
      let q = sim.s.ps.find((o) => o.id === id)
      if (q) ping(sim.s, q, arena, m.yaw, m.pitch)
      return
    }
    if (m.type === 'profile') {
      let p = {
        id,
        name: String(m.name).slice(0, 12),
        skin: clamp(m.skin | 0, 0, skins.length - 1),
        axe: clamp(m.axe | 0, 0, axes.length - 1),
        wing: clamp(m.wing | 0, 0, gliders.length - 1),
        e: clamp(m.e | 0, 0, names.length - 1),
      }
      let i = party.findIndex((q) => q.id === id)
      if (i < 0) {
        party.push(p)
        if (state) net.send({ type: 'wait' }, id)
      } else party[i] = p
      update()
      if (
        !$('modal').hidden &&
        document.querySelector('h2').textContent === 'パーティー'
      )
        room()
    } else if (m.type === 'input' && sim && Object.hasOwn(sim.inputs, id))
      sim.inputs[id] = input(m.d)
    return
  }
  if (m.type === 'edited')
    toast(
      m.ok ? '編集しました' : '編集できません。距離と周囲を確認してください',
    )
  if (m.type === 'room') {
    party = m.party
    mapId = m.mapId
    mode = m.mode
    paint()
    if (
      !$('modal').hidden &&
      document.querySelector('h2').textContent === 'パーティー'
    )
      room()
  }
  if (m.type === 'start' && m.s.ps.some((p) => p.id === net.id)) {
    me.e = 0
    mapId = m.s.mapId
    mode = m.s.mode
    begin(m.s)
  }
  if (m.type === 'state' && state) {
    if (!m.s.drops && state.drops) m.s.drops = state.drops
    state = m.s
    arena.sync(state.bs)
    effects(m.events)
  }
  if (m.type === 'home') {
    home()
    me.e = 0
    update()
  }
  if (m.type === 'wait') toast('試合中です。次の試合から参加できます')
}
function room() {
  modal('パーティー')
  if (net.code) {
    item(
      (net.host ? 'ホスト　' : '参加中　') +
        net.code +
        '　 /　' +
        (net.ready ? '接続済み' : '接続中…'),
    )
    if (net.ready) {
      item('招待リンクをコピー', async () => {
        try {
          await navigator.clipboard.writeText(
            location.href.split('?')[0] + '?room=' + net.code,
          )
          toast('コピーしました')
        } catch {
          toast('ルームコードを共有してください')
        }
      })
      party.forEach((p, i) =>
        item(team(i) + '　　' + p.name + (p.id === net.id ? '　（自分）' : '')),
      )
      if (mode > 0 && mode < 4)
        item(
          'フレンド優先・入室順で' +
            lengths[mode] +
            '人ずつ同じチームになります。空き枠はBOTが参加します。',
        )
    }
    item('退室する', () => {
      net.close()
      change()
      close()
    })
  } else {
    item(
      '最大8人。ホストがモードを選んで開始します。招待リンクやコードは一緒に遊ぶ人だけに共有してください。',
    )
    item(
      'ルームを作成',
      () => {
        net.open()
        room()
      },
      'yellow',
    )
    let el = field(
      new URLSearchParams(location.search).get('room') || '',
      'ルームコード（6文字）',
      6,
    )
    item('コードで参加', () => {
      let code = el.value.trim().toUpperCase()
      if (!/^[A-Z0-9]{6}$/.test(code)) return toast('コードを確認してください')
      net.open(code)
      room()
    })
  }
}
$('party').onclick = $('net').onclick = room
$('profile').onclick = () => {
  modal('プレイヤー名')
  let el = field(me.name, '名前')
  el.autocapitalize = 'off'
  el.spellcheck = false
  el.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing)
      $('body').querySelector('button').click()
  }
  item(
    '保存',
    () => {
      if (el.value.trim()) localStorage.sbName = me.name = el.value.trim()
      update()
      close()
    },
    'yellow',
  )
}
const refreshWallet = shop({
  modal,
  me,
  update,
  dress,
  sound,
  toast,
  face: () => studio({ modal, toast, dress, close }),
})
let movie = null
const ops = operations({
  canPlayFinale: () => !state && !movie,
  startFinale(at) {
    close()
    movie = finale(at, tone)
  },
  net,
  modal,
  close,
  item,
  toast,
  refresh: refreshWallet,
  tone,
  players: () => party,
})
$('pass').onclick = () => battlePass(modal, item, refreshWallet, toast)
function emotes() {
  modal('エモート')
  names.forEach((name, i) => {
    if (i > 3 && !profile.owned.includes('emote' + i)) return
    item((['■', '✋', '♫', '⟳'][i] || '★') + '　' + name, () => {
      if (state) d.e = i
      else {
        me.e = i
        update()
      }
      close()
    })
  })
  if (!state)
    item('ショップでエモートを見る', () => {
      $('shop').click()
      document.querySelector('.shopbar button:last-of-type').click()
    })
}
$('dance').onclick = emotes
$('island').onclick = () => {
  if (!net.host) return toast('ホストがマップを選択します')
  modal('マップ選択')
  maps.forEach((m, i) =>
    item(
      m.name + '　' + 2 * m.size + ' m 四方　｜　' + m.detail,
      () => {
        mapId = i
        update()
        close()
      },
      i === mapId ? 'selected' : '',
    ),
  )
  item('タイマンは全マップ共通の50 m四方の決闘場です。')
}
$('mode').onclick = () => {
  if (!net.host) return toast('ホストがモードを選択します')
  modal('ゲームモード')
  modes.forEach((m, i) => {
    if (i === 0 || i === 4)
      item(i === 0 ? 'バトル・ロワイアル' : 'タイマン・練習').className =
        'modegroup'
    const detail =
      i === 0
        ? '16人の個人戦'
        : isRoyale(i)
          ? lengths[i] + '人 × ' + capacity(i) / lengths[i] + 'チーム'
          : i === 4
            ? '1 vs 1'
            : '資材無制限・ダメージなし'
    item(
      m + '　｜　' + detail,
      () => {
        mode = i
        update()
        close()
      },
      i === mode ? 'selected' : '',
    )
  })
  item('チーム戦はロビーのフレンド優先。残りはBOTが参加します。')
}
$('help').onclick = () => {
  modal('操作ガイド')
  item('最後まで生き残ろう。紫のストームの外では体力が減ります。')
  item(
    'iPad は左スティックで移動、右側をドラッグで視点操作。下の装備をタップして射撃・設置します。⚙ で感度とキーを設定できます。',
  )
  item('1 ツルハシ　 /　木・木箱・建築に近づいて攻撃すると木材を獲得できます。')
  item(
    keyName('KeyG') +
      ' 長押しで開封　 /　' +
      keyName('KeyT') +
      ' 拾う　 /　' +
      keyName('KeyH') +
      ' シールド使用',
  )
  item('C しゃがみ切替　 /　右クリック 長押しで狙う')
  item(
    'ソロからスクワッドまではバトル・ロワイアルです。降下中も移動できます。金色の宝箱に近づいて長押しで開封。地面の武器・弾薬・ポーションは1つずつ拾います。',
  )
  item('初期設定　WASD　移動　 /　Shift　ダッシュ　 /　Space　ジャンプ')
  item('マウス　視点　 /　左クリック　射撃・設置')
  item(
    '2〜8　装備　 /　R　リロード　 /　1　ツルハシ　 /　' +
      keyName('Tab') +
      '　持ち物を整理',
  )
  item('Q　壁　 /　E　床　 /　F　階段　 /　武器かツルハシで建築解除')
  item(
    '編集では青いマスを射撃ボタンでなぞり、離して確定。照準ボタンで初期形状に戻せます。',
  )
  item(
    keyName('KeyV') + '　建築編集　 /　' + keyName('KeyP') + '　チームのピン',
  )
  item(
    'ダッシュ中にしゃがむとスライディング。ダウンした味方の近くで ' +
      keyName('KeyG') +
      ' を3秒長押しで蘇生。スナイパーやヘビーライフルは照準でスコープを使用。',
  )
  item('B　エモート　 /　Esc　メニュー')
  item('動くとエモートを終了します。味方は水色のマーカーで表示されます。')
}
$('sound').textContent = '♫'
$('sound').onclick = () => {
  $('sound').textContent = (muted = !muted) ? '×' : '♫'
}
$('lobby').onclick = () => {
  me.e = 0
  update()
}
$('close').onclick = () => (state && state.win !== -1 ? leave() : close())
$('play').onclick = () => {
  if (!net.host || (net.code && !net.ready))
    return toast('ホストの準備を待っています')
  if (mode === 4 && party.length > 2) return toast('タイマンは2人までです')
  me.e = 0
  update()
  begin()
}
function lock() {
  if (touch || device?.pad) return
  canvas.requestPointerLock?.()?.catch(() => {})
}
const loot = lootView(scene)
let zoom = 0,
  camDistance = 4,
  aimLength = 15,
  low = 0,
  burst = 0,
  pickup = -1
for (let id of ['stance', 'zone']) {
  let el = document.createElement('div')
  el.id = id
  $('hud').append(el)
}
function begin(s) {
  stopStudio()
  zoom = low = burst = 0
  camDistance = 4
  aimLength = 15
  pickup = -1
  dropVersion = -1
  dropSync = 0

  if (state) home()
  arena = new Arena(scene, mode === 4, mapId)
  if (net.host) {
    sim = new Game(mode, party, arena)
    s = sim.s
    net.send({ type: 'start', s })
  }
  state = s
  fx.reset()
  fx.title('SKYBREAK', modes[mode] + '　／　' + maps[mapId].name)
  sound('start')
  friends.forEach((o) => (o.visible = false))
  hero.visible = false
  d = { ...empty(), w: self().w, yaw: self().yaw, pitch: -0.045 }
  ctl.clear()
  for (let id of ['back', 'platform', 'home', 'modal']) $(id).hidden = true
  $('hud').hidden = false
  lights[1].intensity = 0.72
  lights[2].intensity = 0.56
  lights[0].intensity = 3.1
  scene.background = new T.Color(0x87d6ff)
  scene.fog = new T.FogExp2(
    [0xc4d4ff, 0xffd7a3, 0xb5eaff][mapId],
    mode === 4 ? 0.012 : 0.007,
  )
  camera.fov = 71
  camera.updateProjectionMatrix()
  if (net.host) lock()
}
function home() {
  stopStudio()
  endEdit()
  scope(0)
  clearPins()
  loot.reset()
  fx.reset()
  out = []
  state = sim = null
  arena?.dispose()
  arena = null
  models.forEach((o) => {
    o.flash?.removeFromParent()
    o.removeFromParent()
  })
  models.clear()
  traces.forEach((o) => {
    o.removeFromParent()
    o.geometry.dispose()
  })
  traces = []
  document.exitPointerLock?.()
  hero.visible = true
  for (let id of ['back', 'platform', 'home']) $(id).hidden = false
  $('hud').hidden = $('modal').hidden = true
  lights[1].intensity = 4
  lights[2].intensity = 3
  lights[0].intensity = 2.15
  scene.background = scene.fog = null
  camera.fov = 34
  camera.updateProjectionMatrix()
  paint()
}
function leave() {
  if (net.host) net.send({ type: 'home' })
  else if (state?.win === -1) {
    net.close()
    party = []
  }
  home()
  update()
}
let editing = null
function endEdit(request) {
  editing?.dispose()
  editing = null
  fireUntil = 0
  ctl.clear()
  if (!request || !playing()) return
  if (!net.host) return net.send({ type: 'edit', request })
  if (!applyEdit(sim, net.id, request))
    toast('全マスの削除や、プレイヤーに重なる編集はできません')
  else tone(890)
}
function edit() {
  const p = self()
  if (!p.hp || p.gliding || p.down) return
  const dir = camera.getWorldDirection(new V())
  const direct = state.bs[arena.ray(camera.position, dir, 11).idx]
  const b =
    direct && nearPiece(p, direct) && direct.team === p.team
      ? direct
      : editTarget(p, state.bs, d.yaw, d.pitch)
  if (!b) return toast('近くの自分か味方の建築に向いてください')
  if (!$('modal').hidden) close()
  editing = editor(b, scene, camera, endEdit)
  fireUntil = 0
  d.fire = false
  d.e = 0
}
function bag() {
  inventory(self(), modal, item, close)
}
function drink(p) {
  d.drink++
  if (!p.pots) toast('シールドポーションがありません')
  else if (p.shield >= 50) toast('シールドは満タンです')
}
function mark() {
  const p = self()
  if (net.host) ping(state, p, arena, d.yaw, d.pitch)
  else net.send({ type: 'pin', yaw: d.yaw, pitch: d.pitch })
  tone(1150)
}
function pause() {
  endEdit()
  modal('メニュー')
  item('試合に戻る', close, 'yellow')
  item('持ち物', bag)
  item('建築編集', edit)
  item('ピンを置く', () => {
    mark()
    close()
  })
  item('操作ガイド', $('help').onclick)
  item('キー設定・感度', ctl.settings)
  item(net.host ? '全員でロビーへ戻る' : '退室してロビーへ', leave)
}
function self() {
  return state.ps.find((p) => p.id === net.id)
}
let ctl,
  device,
  fireUntil = 0
const playing = () => !!state && state.win === -1 && $('modal').hidden
ctl = controls({
  modal,
  item,
  playing,
  back: () => {
    if (!$('modal').hidden) $('close').click()
    else if (playing()) pause()
  },
  look: (x, y) => {
    d.yaw -= x * (1 - 0.48 * zoom)
    d.pitch = clamp(d.pitch - y * (1 - 0.48 * zoom), -1.3, 1.25)
  },
  action: (k) => {
    if (!playing()) return
    if (editing) return editing.action(k)
    if (k === 'Tab') return bag()
    if (k === 'Escape') return pause()
    if (k === 'KeyV') return edit()
    if (k === 'KeyP') return mark()
    if (k === 'KeyB') emotes()
    if (k === 'KeyC') d.crouch = !d.crouch
    if (k === 'Fire') fireUntil = performance.now() + 80
    const p = self()
    if (k === 'KeyT' || (k === 'KeyG' && device?.pad)) {
      let o = isRoyale(mode) ? targetItem(p, state.drops, arena) : null
      if (o?.type) {
        d.target = o.id
        d.take++
      }
    }
    if (k === 'KeyH') return drink(p)
    if (k === 'Prev' || k === 'Next') {
      const order = slots.filter((i) => i === 2 || p.bag[i])
      d.w =
        order[
          (order.indexOf(d.w) + (k === 'Next' ? 1 : -1) + order.length) %
            order.length
        ]
      d.k = 0
    }
    if (/^Digit[1-8]$/.test(k)) {
      let w = slots[Number(k.slice(5)) - 1]
      if (w === 7) return drink(p)
      if (w !== 2 && !p.bag[w]) return toast('この武器はまだ持っていません')
      d.w = w
      d.k = 0
    }
    if (['KeyQ', 'KeyE', 'KeyF'].includes(k))
      d.k = ['KeyQ', 'KeyE', 'KeyF'].indexOf(k) + 1
  },
})
$('settings').onclick = ctl.settings
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && playing() && !touch && !device?.pad)
    pause()
}
const tracer = new T.MeshBasicMaterial({
  color: 0xffef90,
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
const star = document.createElement('canvas')
star.width = star.height = 128
let ctx = star.getContext('2d'),
  glow = ctx.createRadialGradient(64, 64, 1, 64, 64, 64)
glow.addColorStop(0, 'white')
glow.addColorStop(0.2, '#ffffac')
glow.addColorStop(0.5, '#ff9312ba')
glow.addColorStop(1, '#ff430000')
ctx.fillStyle = glow
ctx.fillRect(0, 0, 128, 128)
ctx.beginPath()
for (let i = 0; i < 18; i++) {
  let r = i % 2 ? 12 : 63
  ctx.lineTo(
    64 + r * Math.cos((i * Math.PI) / 9),
    64 + r * Math.sin((i * Math.PI) / 9),
  )
}
ctx.closePath()
ctx.fillStyle = glow
ctx.fill()
const flashMat = new T.SpriteMaterial({
  map: new T.CanvasTexture(star),
  depthWrite: false,
  blending: T.AdditiveBlending,
})

function effects(events) {
  for (let [id, a, b, v, head, damage, broken, melee] of events) {
    if (melee) {
      fx.harvest(b, damage, v, id === net.id)
      continue
    }
    let model = models.get(id)
    if (model) {
      model.userData.kick = 1.8
      a = model.muzzle().toArray()
      if (!model.flash) {
        model.flash = new T.Sprite(flashMat)
        scene.add(model.flash)
      }
      model.flash.position.set(...a)
    }
    if (id === net.id) burst = 0.095
    fx.shot(
      state.ps.find((q) => q.id === id),
      a,
      b,
      v,
      head,
      damage,
      broken,
      id === net.id,
    )
    let from = new V(...a),
      to = new V(...b),
      length = from.distanceTo(to)
    let line = new T.Mesh(
      new T.CylinderGeometry(0.009, 0.022, length, 5),
      tracer,
    )
    line.position.copy(from).lerp(to, 0.5)
    line.quaternion.setFromUnitVectors(new V(0, 1, 0), to.sub(from).normalize())
    scene.add(line)
    line.life = 0.075
    traces.push(line)
    if (id === net.id) {
      if (v) {
        $('aim').classList.add('hit')
        setTimeout(() => $('aim').classList.remove('hit'), 130)
        tone(head ? 1600 : 930)
      }
    } else if (v === net.id) tone(85, 0.2, 'square')
  }
}
function match(dt, t) {
  let p = self()
  const { held, x, z } = device
  d.dx = +held('KeyD') - held('KeyA') + x
  d.dz = +held('KeyW') - held('KeyS') + z
  d.open = held('KeyG')
  d.j = held('Space')
  if (d.j) d.crouch = false
  d.ads =
    held('Aim') &&
    d.w !== 2 &&
    !d.k &&
    !p.gliding &&
    !p.down &&
    !!p.hp &&
    !p.progress &&
    !p.drinking &&
    !p.revive
  d.run = held('ShiftLeft') || (touch && Math.hypot(x, z) > 0.94)
  d.reload = held('KeyR')
  d.fire = held('Fire') || performance.now() < fireUntil
  if (d.dx || d.dz || d.j || d.fire || d.open || p.drinking) d.e = 0
  if (editing) {
    d.fire = d.ads = d.open = d.j = d.reload = d.run = false
    d.dx = d.dz = 0
  }
  sync -= dt
  if (net.host) {
    sim.inputs.host = d
    sim.step(dt)
    out.push(...sim.events)
    effects(sim.events.splice(0))
    if (sync <= 0 || state.win !== -1) {
      // Static chests only need a full update on a change or periodic resync.
      let snapshot = state
      if (state.drops) {
        if (state.time < dropSync && dropVersion === state.dropVersion) {
          snapshot = { ...state }
          delete snapshot.drops
        } else {
          dropSync = state.time + 1
          dropVersion = state.dropVersion
        }
      }
      net.send({ type: 'state', s: snapshot, events: out.splice(0) })
      sync = 0.05
    }
  } else if (sync <= 0) {
    net.send({ type: 'input', d })
    sync = 0.032
  }
  for (let o of [...traces])
    if ((o.life -= dt) < 0) {
      o.removeFromParent()
      o.geometry.dispose()
      traces.splice(traces.indexOf(o), 1)
    }
  let focus = p.hp
    ? p
    : state.ps.find((q) => q.hp && q.team === p.team) ||
      state.ps.find((q) => q.hp) ||
      p
  for (let q of state.ps) {
    let o = models.get(q.id)
    if (!o) {
      o = avatar(q.skin, q.axe, q.wing, q.id === net.id)
      o.traverse((m) => (m.castShadow = true))
      models.set(q.id, o)
      scene.add(o)
      if (q !== p && p.team === q.team) {
        let mark = mesh(
          o,
          new T.OctahedronGeometry(0.118),
          new T.MeshBasicMaterial({ color: 0x00ffff, depthTest: false }),
          0,
          2.52,
          0,
        )
        mark.renderOrder = 5
      }
    }
    o.visible = !!q.hp
    const pos = new V(q.x, q.y, q.z)
    if (!o.userData.ready || o.position.distanceToSquared(pos) > 16)
      o.position.copy(pos)
    else o.position.lerp(pos, 1 - Math.exp(-dt * (net.host ? 39 : 19)))
    o.userData.ready = true
    o.userData.kick = (o.userData.kick || 0) * Math.exp(-dt * 14)

    o.rotation.y = Math.PI + (q === p ? d.yaw : q.yaw) + (q.e === 3 ? t * 6 : 0)
    o.pose(
      t,
      q.walk,
      q.e,
      false,
      q === p ? d.pitch : q.pitch,
      q,
      dt,
      o.userData.kick,
    )
    if (o.flash) {
      o.flash.position.copy(o.muzzle())
      o.flash.visible = o.userData.kick > 0.22 && o.visible
      o.flash.scale.setScalar((q.w ? 1.05 : 0.77) * o.userData.kick)
    }
  }
  if (isRoyale(mode)) {
    loot.update(state.drops, t, focus)
    if (p.pickup != null && pickup !== p.pickup) {
      pickup = p.pickup
      if (p.pickType === 1 && d.w === 2) d.w = p.pickGun
      toast(
        p.pickType === 0
          ? '宝箱を開けた！　近くのアイテムを拾おう'
          : itemName({
              type: p.pickType,
              gun: p.pickGun,
              amount: guns[p.pickGun]?.capacity * 2,
            }) + ' を入手',
      )
      sound('kill')
    }
  }
  low += ((focus.crouch ? 0.5 : 0) - low) * (1 - Math.exp(-22 * dt))
  zoom += ((d.ads ? 1 : 0) - zoom) * (1 - Math.exp(-19 * dt))
  const optic = d.ads && (focus.w === 4 || focus.w === 6) ? focus.w : 0
  const scoped = optic && zoom > 0.68
  scope(scoped ? optic : 0)
  camera.fov +=
    ((focus.gliding
      ? 79
      : 71 -
        zoom * (focus.w === 4 ? 51 : focus.w === 6 ? 32 : 26) +
        (focus.running ? 4 : 0)) -
      camera.fov) *
    (1 - Math.exp(-10 * dt))
  camera.updateProjectionMatrix()
  let yaw = focus === p ? d.yaw : focus.yaw,
    pitch =
      (focus === p ? d.pitch : focus.pitch) -
      0.445 * clamp(focus.y / 14, 0, 1) * (focus.gliding ? 1 : 0),
    forward = direction(yaw, pitch),
    start = models
      .get(focus.id)
      .position.clone()
      .add(new V(0, 1.43 - low, 0))
  let offset = forward
      .clone()
      .multiplyScalar(focus.gliding ? -6 : -3.35 + zoom * 1.12)
      .add(
        new V(
          Math.cos(yaw) * (1.05 + zoom * 0.23),
          0.63 - zoom * 0.21,
          -Math.sin(yaw) * (1.05 + zoom * 0.23),
        ),
      ),
    len = offset.length()
  offset.normalize()
  // Construction must not move either the camera boom or its look target.
  let limit = arena.ray(start, offset, len, false).dist
  camDistance = Math.min(
    limit,
    camDistance + (limit - camDistance) * (1 - Math.exp(-dt * 12)),
  )
  const building = focus === p && d.k && !p.gliding
  const desiredAim = building
    ? 12
    : Math.max(1.7, arena.ray(start, forward).dist)
  // Smooth inverse distance so a near wall cannot yank the view on a weapon switch.
  aimLength =
    1 /
    (1 / desiredAim +
      (1 / aimLength - 1 / desiredAim) * Math.exp(-dt * (building ? 9 : 15)))
  camera.position
    .copy(start)
    .addScaledVector(offset, Math.max(0.04, camDistance - 0.17))
  camera.lookAt(start.clone().addScaledVector(forward, aimLength))
  if (scoped) {
    const eye = new V(focus.x, focus.y + (focus.crouch ? 0.93 : 1.43), focus.z)
    camera.position.copy(eye)
    camera.lookAt(eye.clone().add(forward))
    models.get(focus.id).visible = false
  }
  arena.clearSight(camera.position, start)
  if (editing) {
    if (
      !p.hp ||
      p.down ||
      state.win !== -1 ||
      !state.bs.some((b) => b.uid === editing.uid && nearPiece(p, b))
    )
      endEdit()
    else {
      models.get(p.id).visible = false
      editing.tick(held)
    }
  }
  if (camDistance < 1.25) models.get(focus.id).visible = false
  arena.storm.scale.set(state.r, 1, state.r)
  arena.storm.visible = mode !== 5
  const allowed = arena.ghostAt(
    { ...p, yaw: d.yaw },
    !editing && p.hp && !p.gliding && !p.down ? d.k : 0,
    state.ps,
  )
  fx.track(state, p, dt)
  burst = Math.max(0, burst - dt)
  $('aim').classList.toggle('burst', burst > 0)
  $('aim').classList.toggle('zoom', zoom > 0.6)
  hud(p, focus)
  if (!allowed)
    $('stance').textContent = p.mats
      ? '✕ この位置には設置できません'
      : '木材が足りません'
  if (state.win !== -1) {
    state.resultShown = true
    fx.finish(state.win === p.team)
    modal(state.win === p.team ? '#1 VICTORY' : 'GAME OVER')
    item(
      '撃破数　' +
        p.kills +
        '　 /　生存時間　' +
        Math.floor(state.time) +
        ' 秒',
    )
    const prize = 100 + 40 * p.kills + (state.win === p.team ? 200 : 0)
    try {
      earn(prize)
      const xp = 60 + p.kills * 20 + (state.win === p.team ? 40 : 0)
      const before = profile.xp1 || 0,
        total = passXP(xp)
      item(
        'バトルパス　LV ' +
          Math.floor(total / 100) +
          '　／　+' +
          (total - before) +
          ' XP',
      )
      refreshWallet()
      item(
        '◈　+' +
          prize +
          ' スカイコイン　／　残高 ' +
          profile.coins.toLocaleString('ja-JP'),
      )
    } catch {
      item('報酬を端末に保存できませんでした')
    }
    item('ロビーへ戻る', leave, 'yellow')
  }
}
let out = [],
  dropVersion = -1,
  dropSync = 0
const pins = new Map()
function clearPins() {
  pins.forEach((el) => el.remove())
  pins.clear()
}
function hud(p, f) {
  $('stance').textContent = [
    p.gliding
      ? '降下中　移動で着地点を選択'
      : p.crouch
        ? '▼ しゃがみ中'
        : p.running
          ? '» ダッシュ'
          : '',
    p.drinking ? 'シールド使用中　' + p.drinking.toFixed(1) + '秒' : '',
  ]
    .filter(Boolean)
    .join('　')
  $('zone').textContent = isRoyale(mode)
    ? 'STORM  ' +
      state.phase +
      '/5\n' +
      (state.wait ? '縮小まで ' + state.wait + ' 秒' : '縮小中')
    : ''

  $('stats').textContent =
    modes[mode] +
    '　 残り ' +
    state.ps.filter((q) => q.hp).length +
    ' 人' +
    (isRoyale(mode) && mode > 0
      ? ' ／ ' +
        new Set(state.ps.filter((q) => q.hp).map((q) => q.team)).size +
        ' 組'
      : '') +
    '　 ✦ ' +
    p.kills
  $('health').innerHTML = [
    ['#39cdff', p.shield, 50],
    ['#75ea61', Math.max(0, p.hp - p.shield), 100],
  ]
    .map(
      ([c, v, m]) =>
        '<div><b style="background:' +
        c +
        ';width:' +
        (v / m) * 100 +
        '%"></b><span>' +
        Math.ceil(v) +
        '</span></div>',
    )
    .join('')
  const battle = isRoyale(mode),
    spec = guns[p.w],
    wood = mode === 5 ? '∞' : p.mats
  const prompt = $('interact'),
    o = battle ? targetItem(p, state.drops, arena) : null
  const friend = rescue(p, state, arena)
  prompt.hidden = !!p.down || !(friend || o)
  if (friend) {
    prompt.dataset.key = 'KeyG'
    prompt.textContent =
      (touch ? '' : device.pad ? padName('KeyG') : keyName('KeyG')) +
      '　長押しで蘇生　' +
      friend.name
    prompt.style.setProperty('--progress', (100 * (p.revive || 0)) / 3 + '%')
  } else if (o) {
    const key = o.type ? 'KeyT' : 'KeyG'
    const label = touch ? '' : device.pad ? padName('KeyG') : keyName(key)
    prompt.dataset.key = key
    prompt.textContent =
      label + '　' + (o.type ? itemName(o) + ' を拾う' : '長押しで宝箱を開く')
    prompt.style.setProperty('--progress', (100 * p.progress) / OPEN_TIME + '%')
  }
  const slot = (key, name, on = false, color = '') =>
    '<b data-slot="' +
    key +
    '" class="' +
    (on ? 'on' : '') +
    '" style="border-bottom-color:' +
    color +
    '">' +
    (touch || device.pad ? '' : keyName(key) + ' ') +
    name +
    '</b>'
  const list = slots
    .map((w, i) =>
      w === 7
        ? battle
          ? slot('Digit' + (i + 1), '盾 ×' + p.pots, !!p.drinking, '#30ecff')
          : ''
        : w !== 2 && !p.bag[w]
          ? ''
          : slot(
              'Digit' + (i + 1),
              w === 2 ? 'ツルハシ' : guns[w].short,
              !d.k && p.w === w,
              w === 2
                ? '#b2deff'
                : '#' + guns[w].color.toString(16).padStart(6, '0'),
            ),
    )
    .join('')
  let equipment =
    (d.k
      ? '木材 ' + wood
      : !spec
        ? axes[p.axe || 0] + '　木材 ' + wood
        : spec.name +
          '　' +
          (battle ? types[spec.kind] + ' ' : '') +
          (p.re
            ? '装填中'
            : p.mag[p.w] + ' / ' + (battle ? p.reserve[spec.kind] : '∞'))) +
    '<br>' +
    list +
    '<span class="buildbar">' +
    ['壁', '床', '階段']
      .map((name, i) => slot(['KeyQ', 'KeyE', 'KeyF'][i], name, d.k === i + 1))
      .join('') +
    '</span>'
  if ($('guns').dataset.current !== equipment) {
    $('guns').dataset.current = equipment
    $('guns').innerHTML = equipment
    for (const b of $('guns').querySelectorAll('b[data-slot^="Digit"]')) {
      let i = slots[Number(b.dataset.slot.slice(5)) - 1]
      if (i === 2 || i === 7) continue
      let img = new Image()
      img.src = weaponPicture(i)
      img.alt = ''
      b.prepend(img)
    }
  }
  $('notice').textContent = p.down
    ? 'ダウン中　救助を待とう　' + Math.ceil(p.hp / 2) + '秒'
    : !p.hp
      ? '観戦中　' + f.name
      : Math.hypot(p.x, p.z) > state.r && mode !== 5
        ? 'ストームから逃げろ！'
        : !touch && !device.pad && !document.pointerLockElement
          ? 'クリックで操作開始'
          : ''
  $('bag').textContent = touch ? '持ち物' : keyName('Tab') + ' 持ち物'
  $('hint').textContent = device.pad
    ? '左右スティック　移動 / 視点　　Menu　設定'
    : keyName('Space') +
      ' ジャンプ　 ' +
      keyName('KeyC') +
      ' しゃがむ　 ' +
      keyName('KeyR') +
      ' 装填　 ' +
      keyName('KeyB') +
      ' エモート　 ' +
      keyName('KeyV') +
      ' 編集　 ' +
      keyName('KeyP') +
      ' ピン　 Esc メニュー'
  $('touch').querySelector('[data-key=Fire]').textContent = d.k
    ? '設置'
    : d.w === 2
      ? '振る'
      : '射撃'
  $('feed').textContent = state.ps
    .filter((q) => p.team === q.team)
    .map((q) => q.name + '　' + (q.down ? '✚ 救助' : Math.ceil(q.hp)))
    .join('　')
  let g = $('map').getContext('2d'),
    scale = 82 / arena.size
  g.fillStyle = '#17254b'
  g.fillRect(0, 0, 180, 180)
  function dot(x, z, r, c) {
    g.fillStyle = c
    g.beginPath()
    g.arc(90 + x * scale, 90 + z * scale, r, 0, 7)
    g.fill()
  }
  dot(0, 0, Math.min(90, state.r * scale), '#357476')
  for (let o of arena.obs) dot(o.x, o.z, o.w * scale, '#1b3849')
  if (isRoyale(mode))
    for (let o of state.drops) dot(o.x, o.z, 1.9, colors[o.type])
  for (let q of state.ps)
    if (q.hp && (!isRoyale(mode) || q.team === p.team))
      dot(
        q.x,
        q.z,
        3,
        q === p ? 'white' : q.team === p.team ? 'cyan' : '#ff6770',
      )
  camera.updateMatrixWorld()
  for (const q of state.ps) {
    let pt = q.ping,
      el = pins.get(q.id)
    if (q.team !== p.team || !pt || pt.until < state.time) {
      if (el) el.hidden = true
      continue
    }
    dot(pt.x, pt.z, 5, '#ffe845')
    if (!el) {
      el = document.createElement('div')
      el.className = 'ping'
      $('hud').append(el)
      pins.set(q.id, el)
    }
    const v = new V(pt.x, pt.y + 0.65, pt.z).project(camera)
    el.hidden = v.z > 1 || v.z < 0
    el.style.left = clamp(50 + 50 * v.x, 8, 92) + '%'
    el.style.top = clamp(50 - 50 * v.y, 15, 90) + '%'
    el.textContent =
      '◆ ' + Math.round(Math.hypot(pt.x - p.x, pt.z - p.z)) + ' m'
  }
  let u = direction(d.yaw)
  dot(f.x + (u.x * 8) / scale, f.z + (u.z * 8) / scale, 2, 'yellow')
}
function frame(ms) {
  requestAnimationFrame(frame)
  let t = ms * 0.001,
    dt = Math.min(0.05, t - last)
  last = t
  if (movie) {
    if (movie(renderer, !!state)) return
    movie = null
  }
  device = ctl.poll(dt)
  if (!state) {
    camera.position.set(0, 1.28, 5.34)
    camera.lookAt(0, 1.16, 0)
    friends.forEach((o) => {
      let e = o.userData.p.e
      o.pose(t, false, e, true)
      o.rotation.y = e === 3 ? t * 6 : -0.19
    })
    hero.pose(t, false, me.e, true)
    hero.rotation.y = me.e === 3 ? t * 6 : 0.08 * Math.sin(t)
  } else if (state.win === -1 || !state.resultShown) match(dt, t)
  fx.draw(dt, t, !!state)
  renderer.render(scene, camera)
}
dress()
update()
if (location.search.includes('room=')) room()
requestAnimationFrame(frame)

if ('serviceWorker' in navigator && location.protocol !== 'file:')
  navigator.serviceWorker
    .register('./sw.js')
    .catch(() => toast('オフライン保存は利用できません'))
