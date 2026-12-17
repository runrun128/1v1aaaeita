import pub from './verify.json'
import { gift } from './shop'
import { eclipse } from './live'
const encode = (s) => new TextEncoder().encode(s)
const algo = { name: 'ECDSA', hash: 'SHA-256' },
  curve = { name: 'ECDSA', namedCurve: 'P-256' }
const verify = async (data, sig) =>
  crypto.subtle.verify(
    algo,
    await crypto.subtle.importKey('jwk', pub, curve, false, ['verify']),
    sig,
    encode(data),
  )
export function operations({
  net,
  modal,
  close,
  item,
  toast,
  refresh,
  tone,
  players,
  canPlayFinale,
  startFinale,
}) {
  const $ = (id) => document.getElementById(id)
  let last = 0,
    taps = 0
  const eventKey = () => 'sb.eclipse.1.' + (net.code || 'solo')
  const finaleKey = () => 'sb.garden.1.' + (net.code || 'solo')
  async function receive(m) {
    if (
      typeof m.data !== 'string' ||
      m.data.length > 2048 ||
      typeof m.sig !== 'string' ||
      m.sig.length !== 88
    )
      return false
    try {
      const sig = Uint8Array.from(atob(m.sig), (c) => c.charCodeAt(0))
      if (!(await verify(m.data, sig))) return false
      const { room, id, at, kind, amount, target } = JSON.parse(m.data)
      if (
        room !== net.code ||
        Math.abs(Date.now() - at) > 30000 ||
        (target !== 'all' && target !== net.id)
      )
        return false
      if (kind === 'garden') {
        if (!canPlayFinale() || $('eclipse') || localStorage[finaleKey()])
          return false
        startFinale(at)
        localStorage[finaleKey()] = id
      } else if (kind === 'eclipse') {
        if (localStorage[eventKey()] || Date.now() > at + 17000 || $('eclipse'))
          return false
        localStorage[eventKey()] = id
        eclipse(tone, at)
      } else if (
        kind === 'gift' &&
        Number.isInteger(amount) &&
        amount > 0 &&
        amount <= 100000
      ) {
        if (!gift(id, amount)) return false
        refresh()
        toast('運営ギフト　◈ +' + amount.toLocaleString())
      } else return false
      return true
    } catch {
      return false
    }
  }
  function unlock() {
    if (!net.host || !$('modal').hidden) return
    modal('運営認証')
    item('このルームの操作には鍵ファイルが必要です。鍵は送信・保存されません。')
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = '.jwk,application/json'
    $('body').append(file)
    file.onchange = async () => {
      try {
        const f = file.files[0]
        if (!f || f.size > 2048) throw Error()
        const key = await crypto.subtle.importKey(
          'jwk',
          JSON.parse(await f.text()),
          curve,
          false,
          ['sign'],
        )
        const challenge = crypto.randomUUID()
        if (
          !(await verify(
            challenge,
            await crypto.subtle.sign(algo, key, encode(challenge)),
          ))
        )
          throw Error()
        if (file.isConnected && !$('modal').hidden && net.host) panel(key)
      } catch {
        toast('鍵を確認できませんでした')
      }
    }
  }
  function panel(key) {
    const room = net.code
    modal('運営　／　' + (room || 'ローカル'))
    async function send(kind, amount, target) {
      if (room !== net.code || !net.host) return close()
      const data = JSON.stringify({
        kind,
        id: crypto.randomUUID(),
        room,
        amount,
        target,
        at: Date.now() + (kind === 'gift' ? 0 : 5000),
      })
      const bytes = await crypto.subtle.sign(algo, key, encode(data))
      const msg = {
        type: 'ops',
        data,
        sig: btoa(String.fromCharCode(...new Uint8Array(bytes))),
      }
      if (room !== net.code || !net.host) return close()
      if (target === 'all' || target === net.id) {
        if (!(await receive(msg))) return toast('実行できませんでした')
      }
      if (target !== net.id)
        net.send(msg, target === 'all' ? undefined : target)
      close()
      if (target !== 'all' && target !== net.id) toast('ギフトを送信しました')
    }
    item(
      'LIVE　／　星の裂け目　　このルームの参加者に5秒後から17秒間の天体ショーを表示します。',
    )
    const live = item(
      localStorage[eventKey()]
        ? 'このルームでは開催済み'
        : 'ワンタイムイベントを発動',
      () => send('eclipse', 0, 'all'),
      'yellow',
    )
    live.disabled = !!localStorage[eventKey()]
    item(
      'FINALE　／　天翔の庭　　ロビー限定・5秒後に開始。36秒の物語をルーム全員で観賞できます。',
    )
    const watched = !!localStorage[finaleKey()]
    const garden = item(
      watched ? '天翔の庭　開催済み' : '天翔の庭を発動',
      () => send('garden', 0, 'all'),
      'yellow',
    )
    garden.disabled = watched || !canPlayFinale() || !!$('eclipse')
    item('スカイコイン配布　／　1〜100,000')
    const select = document.createElement('select'),
      count = document.createElement('input')
    select.add(new Option('全員', 'all'))
    players().forEach((p, i) =>
      select.add(new Option(i + 1 + '　' + p.name, p.id)),
    )
    count.type = 'number'
    count.min = 1
    count.max = 100000
    count.value = 500
    $('body').append(select, count)
    item('配布を確認', () => {
      const n = Number(count.value),
        id = select.value
      if (!Number.isInteger(n) || n < 1 || n > 100000)
        return toast('配布数を確認してください')
      modal('ギフトの確認')
      item(
        select.selectedOptions[0].text +
          ' に ' +
          n.toLocaleString() +
          ' コインを配布します。',
      )
      item('配布する', () => send('gift', n, id), 'yellow')
      item('戻る', () => panel(key))
    })
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyY' && !e.repeat) {
        e.preventDefault()
        e.stopImmediatePropagation()
        unlock()
      }
    },
    true,
  )
  $('brand').addEventListener('pointerdown', () => {
    if (Date.now() - last > 700) taps = 0
    last = Date.now()
    if (++taps === 7) {
      taps = 0
      unlock()
    }
  })
  return receive
}
