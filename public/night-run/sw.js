/* Night Run offline cache. Scope is this folder only, so Silver City Home is unchanged. */
const CACHE = 'night-run-quest-v1'
const ASSETS = [
  './',
  './index.html',
  './quest.js',
  './sw.js',
  './manifest.webmanifest',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  '../fonts/fonts.css',
  '../fonts/fraunces-latin.woff2',
  '../fonts/fraunces-latin-italic.woff2',
  '../fonts/outfit-latin.woff2',
  './assets/coin-gold.svg',
  './assets/coin-round.svg',
  './assets/coin.svg',
  './assets/creed3-raised.webp',
  './assets/dcreed3-letter.webp',
  './assets/dial-pull.webp',
  './assets/dial-space-grows.webp',
  './assets/dial-tiny-bits-stick.webp',
  './assets/favicon.png',
  './assets/gem.webp',
  './assets/hurt-man.webp',
  './assets/juniper.webp',
  './assets/lamp-idle.webp',
  './assets/lamp-lit.webp',
  './assets/neighbor-shows-mercy.webp',
  './assets/observatory.webp',
  './assets/panel-help.webp',
  './assets/panel-hurt.webp',
  './assets/panel-walk-past.webp',
  './assets/road1-lawyer.webp',
  './assets/road2-robbers.webp',
  './assets/road3-temple.webp',
  './assets/road4-samaritan.webp',
  './assets/road5-inn.webp',
  './assets/robber-masked.webp',
  './assets/star-tower-scene.webp',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req).then((res) => {
        const copy = res.clone()
        if (res.ok && new URL(req.url).origin === self.location.origin) {
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {})
        }
        return res
      }).catch(() => caches.match('./index.html'))
    }),
  )
})
