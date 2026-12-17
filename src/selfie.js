import * as T from 'three'

// This module never adds photo data to the player profile or network state.
const key = 'skybreak.face.v1'
let stored = {},
  helmet,
  cleanup
try {
  stored = JSON.parse(localStorage.getItem(key)) || {}
} catch {}
export function stopStudio() {
  cleanup?.()
  cleanup = null
}
const shell = new T.SphereGeometry(1, 36, 24)
const rim = new T.TorusGeometry(1, 0.041, 10, 64)
const disk = new T.CircleGeometry(1, 64)
const visor = new T.MeshBasicMaterial({ color: 0xffffff })
const dark = new T.MeshStandardMaterial({
  color: 0x121c39,
  metalness: 0.36,
  roughness: 0.34,
})
const light = new T.MeshBasicMaterial({ color: 0x77faff })
const panel = new T.MeshStandardMaterial({ color: 0xc4deff })
const pad = new T.CylinderGeometry(0.073, 0.073, 0.065, 20)
function load() {
  visor.map?.dispose()
  visor.map = null
  helmet = null
  if (stored.enabled && stored.photo?.startsWith('data:image/jpeg;base64,')) {
    const tex = new T.TextureLoader().load(stored.photo)
    tex.colorSpace = T.SRGBColorSpace
    visor.map = tex
    helmet = new T.Group()
    function add(geo, material, x, y, z, w, h, d) {
      const o = new T.Mesh(geo, material)
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      helmet.add(o)
      return o
    }
    add(shell, dark, 0, 0.015, -0.018, 0.244, 0.267, 0.23)
    add(shell, panel, 0, 0.025, -0.057, 0.248, 0.263, 0.2)
    for (const side of [-1, 1]) {
      add(pad, dark, 0.24 * side, 0.009, 0, 1, 1, 1).rotation.z = Math.PI / 2
      add(pad, light, 0.249 * side, 0.009, 0, 0.71, 1, 0.71).rotation.z =
        Math.PI / 2
    }
    add(shell, dark, 0, 0.012, 0.125, 0.236, 0.258, 0.113)
    add(rim, light, 0, 0.01, 0.235, 0.204, 0.242, 0.16)
    add(disk, visor, 0, 0.01, 0.244, 0.201, 0.239, 1)
  }
  visor.needsUpdate = true
}
load()
export function wearFace(head) {
  if (!helmet) return
  head.clear()
  head.add(helmet.clone())
}
export function studio({ modal, toast, dress, close }) {
  modal('フェイススキン')
  const el = document.createElement('section')
  el.id = 'studio'
  el.innerHTML = `<div class="selfieFrame"><canvas width="320" height="380"></canvas></div>
 <p role="status">顔を枠に合わせて撮影。自分の画面だけに表示され、写真は送信されません。</p>
 <label hidden>拡大<input type="range" min="1" max="4" step=".02" value="1" aria-label="拡大"></label>
 <div class="selfieActions"><button data-a="camera">カメラを起動</button><button data-a="file">写真を選ぶ</button>
 <button data-a="snap" class="yellow" hidden>撮影</button>
 <button data-a="save" class="yellow" hidden>保存して装備</button>
 <button data-a="toggle"></button><button data-a="delete">写真を削除</button></div>
 <input type="file" accept="image/*" hidden>`
  document.getElementById('body').append(el)
  const get = (s) => el.querySelector(s),
    btn = (k) => get('[data-a=' + k + ']'),
    canvas = get('canvas'),
    ctx = canvas.getContext('2d'),
    status = get('p'),
    zoom = get('input[type=range]'),
    file = get('input[type=file]')
  let active = true,
    stream,
    frame,
    source,
    mirror = false,
    x = 0.5,
    y = 0.5,
    drag,
    version = 0
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.autoplay = true
  function stop() {
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    video.srcObject = null
  }
  function leave() {
    active = false
    el.remove()
    version++
    stop()
    source = null
    file.value = ''
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', hide)
  }
  function hide() {
    if (stream || btn('camera').disabled) {
      version++
      stop()
      idle()
      status.textContent = 'カメラを停止しました'
    }
  }
  cleanup = leave
  document.addEventListener('visibilitychange', hide)
  window.addEventListener('pagehide', hide)
  function save(data) {
    try {
      if (data.photo) localStorage.setItem(key, JSON.stringify(data))
      else localStorage.removeItem(key)
    } catch {
      return toast('保存できません。ブラウザの空き容量をご確認ください')
    }
    stored = data
    load()
    dress()
    close()
    toast(
      !data.photo
        ? '写真を削除しました'
        : data.enabled
          ? 'フェイススキンを装備しました'
          : '元の顔に戻しました',
    )
  }
  function idle() {
    source = null
    btn('camera').disabled = false
    btn('camera').hidden = false
    btn('snap').hidden = btn('save').hidden = get('label').hidden = true
    btn('toggle').hidden = btn('delete').hidden = !stored.photo
    btn('toggle').textContent = stored.enabled ? '元の顔に戻す' : '再装備'
    ctx.fillStyle = '#152850'
    ctx.fillRect(0, 0, 320, 380)
    ctx.fillStyle = '#5777a6'
    ctx.beginPath()
    ctx.arc(160, 146, 79, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(160, 389, 146, 0, Math.PI * 2)
    ctx.fill()
    if (stored.photo) {
      const img = new Image()
      img.onload = () => {
        if (active && !source && stored.photo) ctx.drawImage(img, 0, 0)
      }
      img.src = stored.photo
    }
  }
  function draw() {
    if (!source) return
    const w = source.videoWidth || source.width,
      h = source.videoHeight || source.height
    if (!w || !h) return
    const scale = Math.max(320 / w, 380 / h) * Number(zoom.value)
    const sw = 320 / scale,
      sh = 380 / scale
    x = T.MathUtils.clamp(x, sw / (2 * w), 1 - sw / (2 * w))
    y = T.MathUtils.clamp(y, sh / (2 * h), 1 - sh / (2 * h))
    ctx.save()
    ctx.fillStyle = '#152850'
    ctx.fillRect(0, 0, 320, 380)
    ctx.beginPath()
    ctx.ellipse(160, 190, 160, 190, 0, 0, Math.PI * 2)
    ctx.clip()
    if (mirror) {
      ctx.translate(320, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(
      source,
      x * w - sw / 2,
      y * h - sh / 2,
      sw,
      sh,
      0,
      0,
      320,
      380,
    )
    ctx.restore()
  }
  function show(src, flip = false, reset = true) {
    source = src
    mirror = flip
    if (reset) {
      x = y = 0.5
      zoom.value = 1
    }
    btn('camera').disabled = false
    btn('camera').hidden = src === video
    btn('camera').textContent = '撮り直す'
    btn('snap').hidden = src !== video
    btn('save').hidden = src === video
    btn('toggle').hidden = btn('delete').hidden = true
    get('label').hidden = false
    status.textContent =
      src === video
        ? 'ドラッグと拡大で位置を調整して撮影してください。'
        : '位置を調整して保存。枠内の写真だけをこのブラウザに保存します。'
    draw()
  }
  zoom.oninput = draw
  canvas.onpointerdown = (e) => {
    if (source) {
      canvas.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    }
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.onpointermove = (e) => {
    if (!source || drag?.id !== e.pointerId) return
    const w = source.videoWidth || source.width,
      h = source.videoHeight || source.height
    const scale =
      Math.max(canvas.clientWidth / w, canvas.clientHeight / h) *
      Number(zoom.value)
    x += ((mirror ? 1 : -1) * (e.clientX - drag.x)) / (w * scale)
    y -= (e.clientY - drag.y) / (h * scale)
    drag.x = e.clientX
    drag.y = e.clientY
    draw()
  }
  btn('camera').onclick = async () => {
    const id = ++version
    stop()
    idle()
    btn('camera').disabled = true
    status.textContent = 'カメラの使用を許可してください。音声は録音しません。'
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 } },
        audio: false,
      })
      if (!active || id !== version || document.hidden) {
        media.getTracks().forEach((t) => t.stop())
        if (active && id === version) idle()
        return
      }
      stream = media
      video.srcObject = media
      await video.play()
      if (!active || id !== version) return
      show(video, true)
      function tick() {
        if (stream === media) {
          draw()
          frame = requestAnimationFrame(tick)
        }
      }
      tick()
    } catch {
      if (active && id === version) {
        stop()
        idle()
        status.textContent =
          'カメラを開けません。HTTPSでのアクセスとカメラの許可を確認するか、写真を選んでください。'
      }
    }
  }
  btn('snap').onclick = () => {
    if (!video.videoWidth) return
    const still = document.createElement('canvas')
    still.width = video.videoWidth
    still.height = video.videoHeight
    still.getContext('2d').drawImage(video, 0, 0)
    stop()
    show(still, true, false)
  }
  btn('file').onclick = () => {
    if (stream) {
      stop()
      idle()
    }
    file.click()
  }
  file.onchange = async () => {
    const image = file.files[0]
    if (!image) return
    const id = ++version
    stop()
    idle()
    const url = URL.createObjectURL(image)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      if (active && id === version) show(img)
    } catch {
      if (active && id === version)
        status.textContent =
          'この写真は開けません。別の写真を選択してください。'
    } finally {
      URL.revokeObjectURL(url)
      file.value = ''
    }
  }
  btn('save').onclick = () => {
    if (source && source !== video)
      save({ enabled: true, photo: canvas.toDataURL('image/jpeg', 0.92) })
  }
  btn('toggle').onclick = () => save({ ...stored, enabled: !stored.enabled })
  btn('delete').onclick = () => {
    if (confirm('このブラウザに保存した顔写真を削除しますか？')) save({})
  }
  idle()
}
