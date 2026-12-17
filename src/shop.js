import { weapon } from './weapons'
import { emoteNames } from './emotes'
import * as T from 'three'
import { avatar, skins } from './model'
import { gear, axes, gliders, palettes } from './gear'
const names = {
    skin: 'スキン',
    axe: 'ツルハシ',
    wing: 'グライダー',
    emote: 'エモート',
  },
  sets = {
    skin: skins.map((s) => s[0]),
    axe: axes,
    wing: gliders,
    emote: emoteNames,
  }
const $ = (id) => document.getElementById(id),
  key = 'skybreak.collection.1'
const catalog = Object.keys(names).flatMap((type) =>
  sets[type].map((name, id) => {
    const n = type === 'skin' ? id - 5 : type === 'emote' ? id - 3 : id
    return {
      name,
      id,
      type,
      sku: type + id,
      price:
        n <= 0
          ? 0
          : { skin: 650, axe: 250, wing: 400, emote: 200 }[type] +
            (n % 4) * 100,
      color: n <= 0 ? '63c9ff' : palettes[n][2],
    }
  }),
)
function read() {
  let profile = {
    coins: 2000,
    owned: [],
    skin: Math.max(0, Math.min(5, +localStorage.sbSkin || 0)),
    axe: 0,
    wing: 0,
  }
  try {
    Object.assign(profile, JSON.parse(localStorage.getItem(key) || '{}'))
  } catch {}
  return profile
}
const owned = (p, x) => !x.price || p.owned.includes(x.sku)
export const profile = read()
export function earn(coins) {
  let p = read()
  p.coins += coins
  localStorage.setItem(key, JSON.stringify(p))
  Object.assign(profile, p)
}
const pictures = new Map()
let renderer, previewFrame
function preview(detail, x) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1.2, 0.05, 20)
  scene.add(new T.HemisphereLight(0xfffaff, 0xbcd9ff, 2))
  const sun = new T.DirectionalLight(0xffe9cf, 2.4)
  sun.position.set(3, 4, 4)
  scene.add(sun)
  const obj = avatar(profile.skin)
  scene.add(obj)
  cam.position.set(0.08, 1.13, 4.55)
  cam.lookAt(0.08, 1.13, 0)
  detail.append(renderer.domElement)
  let last = -100
  function tick(ms) {
    if (
      !detail.isConnected ||
      $('modal').hidden ||
      !detail.contains(renderer.domElement)
    )
      return
    if (ms - last > 33) {
      obj.pose(ms * 0.001, false, x.id, true)
      obj.rotation.y = x.id === 3 ? ms * 0.006 : 0
      renderer.render(scene, cam)
      last = ms
    }
    previewFrame = requestAnimationFrame(tick)
  }
  previewFrame = requestAnimationFrame(tick)
}

export function weaponPicture(id) {
  const key = 'gun' + id
  if (!pictures.has(key)) {
    renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(240, 100)
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-0.91, 0.91, 0.38, -0.38, 0.01, 8)
    const model = weapon(id)
    model.rotation.set(0.09, 1.39, 0.1)
    const box = new T.Box3().setFromObject(model)
    const size = box.getSize(new T.Vector3())
    const scale = Math.min(1.7 / size.x, 0.69 / size.y)
    model.scale.setScalar(scale)
    model.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
    scene.add(model, new T.HemisphereLight(0xffffff, 0x99baff, 2.3))
    const sun = new T.DirectionalLight(0xffffff, 2.6)
    sun.position.set(3, 4, 4)
    scene.add(sun)
    cam.position.z = 3
    renderer.render(scene, cam)
    pictures.set(key, renderer.domElement.toDataURL())
  }
  return pictures.get(key)
}
function portrait(x) {
  const pic = x.type === 'emote' ? x.sku + '-' + profile.skin : x.sku
  if (pictures.has(pic)) return pictures.get(pic)
  renderer ??= new T.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(360, 300)
  let scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1.2, 0.05, 20)
  scene.add(new T.HemisphereLight(0xfffaff, 0xbcd9ff, 2))
  let light = new T.DirectionalLight(0xffe9cf, 2.4)
  light.position.set(3, 4, 4)
  scene.add(light)
  let obj
  if (x.type === 'emote') {
    obj = avatar(profile.skin)
    obj.pose(0.22, false, x.id, true)
    cam.position.set(0.08, 1.13, 4.55)
    cam.lookAt(0.08, 1.13, 0)
  } else if (x.type === 'skin') {
    obj = avatar(x.id)
    obj.pose(0, false, 0, true)
    obj.rotation.y = 0.28
    cam.position.set(0, 1.55, 2.53)
    cam.lookAt(0, 1.52, 0)
  } else {
    obj = gear(x.type, x.id)
    if (x.type === 'axe') {
      obj.rotation.z = -0.62
      obj.rotation.y = -0.32
      cam.position.set(0, 0.14, 3.18)
      cam.lookAt(0, 0.14, 0)
    } else {
      obj.rotation.set(0.4, -0.32, -0.1)
      cam.position.set(0, 0.6, 6.4)
      cam.lookAt(0, 0, 0)
    }
  }
  scene.add(obj)
  renderer.render(scene, cam)
  let url = renderer.domElement.toDataURL()
  pictures.set(pic, url)
  return url
}
export function shop({ modal, me, update, dress, sound, toast }) {
  let category = 'skin',
    locker = false,
    chosen
  const coins = () => '◈ ' + profile.coins.toLocaleString('ja-JP')
  function refresh() {
    Object.assign(profile, read())
    $('coins').textContent = coins()
  }
  function button(parent, text, fn, cls = '') {
    let b = document.createElement('button')
    b.className = cls
    b.textContent = text
    b.onclick = fn
    parent.append(b)
    return b
  }
  function open(isLocker = false) {
    locker = isLocker
    refresh()
    modal(locker ? 'ロッカー' : 'アイテムショップ')
    document.querySelector('article').classList.add('boutique')
    let body = $('body'),
      bar = document.createElement('div')
    bar.className = 'shopbar'
    body.append(bar)
    for (let type in names)
      button(
        bar,
        names[type],
        () => {
          category = type
          chosen = null
          open(locker)
        },
        type === category ? 'current' : '',
      )
    let wallet = document.createElement('strong')
    wallet.textContent = coins()
    bar.append(wallet)
    let grid = document.createElement('div')
    grid.className = 'products'
    let detail = document.createElement('section')
    detail.className = 'showcase'
    let split = document.createElement('div')
    split.className = 'split'
    split.append(grid, detail)
    body.append(split)
    let info = document.createElement('p')
    info.textContent =
      'スカイコイン　試合完了 +100　／　撃破 +40　／　勝利 +200　　練習は対象外。残高と装備はこのブラウザに保存されます。'
    body.append(info)
    let products = catalog.filter(
      (x) =>
        x.type === category &&
        !(x.type === 'emote' && !x.id) &&
        (locker ? owned(profile, x) : x.price),
    )
    function select(x) {
      cancelAnimationFrame(previewFrame)
      const dance = x.type === 'emote'
      chosen = x
      for (let b of grid.children)
        b.classList.toggle('chosen', b.dataset.item === x.sku)
      detail.replaceChildren()
      detail.style.setProperty('--accent', '#' + x.color)
      let img = new Image()
      img.src = portrait(x)
      img.alt = x.name
      if (dance) preview(detail, x)
      else detail.append(img)
      let name = document.createElement('h3')
      name.textContent = x.name
      detail.append(name)
      const have = owned(profile, x),
        using = !dance && profile[category] === x.id
      let action = button(
        detail,
        using
          ? '装備中'
          : have
            ? dance
              ? 'ロビーで使う'
              : '装備する'
            : profile.coins < x.price
              ? '残高不足　◈ ' + x.price
              : (dance ? '購入して使う　◈ ' : '購入して装備　◈ ') + x.price,
        () => {
          let p = read()
          if (!owned(p, x)) {
            if (p.coins < x.price) return toast('スカイコインが足りません')
            p.coins -= x.price
            p.owned.push(x.sku)
          }
          if (!dance) p[category] = x.id
          try {
            localStorage.setItem(key, JSON.stringify(p))
          } catch {
            return toast('保存できませんでした')
          }
          Object.assign(profile, p)
          if (dance) {
            me.e = x.id
            update()
            sound('kill')
            $('close').click()
            toast(x.name + '　／　エモート一覧から使えます')
            return
          }
          me[category] = x.id
          dress()
          update()
          sound('kill')
          toast(x.name + ' を装備しました')
          let scroll = grid.scrollTop
          open(locker)
          document.querySelector('.products').scrollTop = scroll
        },
        'yellow',
      )
      action.disabled = using || (!have && profile.coins < x.price)
      button(
        detail,
        locker ? 'ショップを見る' : 'ロッカーを見る',
        () => {
          chosen = null
          open(!locker)
        },
        'swap',
      )
    }
    for (let x of products) {
      let b = button(grid, '', () => select(x), 'product')
      b.dataset.item = x.sku
      b.style.setProperty('--accent', '#' + x.color)
      let img = new Image()
      img.src = portrait(x)
      img.alt = ''
      let title = document.createElement('span')
      title.textContent = x.name
      let amount = document.createElement('small')
      amount.textContent =
        profile[category] === x.id
          ? '装備中'
          : owned(profile, x)
            ? '所有済み'
            : '◈ ' + x.price
      b.append(img, title, amount)
    }
    select(
      products.includes(chosen)
        ? chosen
        : products.find((x) => x.id === profile[category]) || products[0],
    )
  }
  $('coins').onclick = $('shop').onclick = () => {
    category = 'skin'
    chosen = null
    open()
  }
  $('locker').onclick = () => {
    category = 'skin'
    chosen = null
    open(true)
  }
  window.addEventListener('storage', refresh)
  refresh()
  return refresh
}
