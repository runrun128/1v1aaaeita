const cacheId = 'skybreak-v12'
const assets = [
  './',
  'index.html',
  'game.js',
  'style.css',
  'sky.jpg',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheId)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('skybreak-') && k !== cacheId)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (e) => {
  let url = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    !url.href.startsWith(self.registration.scope)
  )
    return
  let name =
    url.pathname.slice(new URL(self.registration.scope).pathname.length) || './'
  if (!assets.includes(name)) return
  e.respondWith(
    caches.open(cacheId).then(async (c) => {
      try {
        let response = await fetch(e.request)
        if (response.ok) await c.put(name, response.clone())
        return response
      } catch {
        return (await c.match(name)) || Response.error()
      }
    }),
  )
})
