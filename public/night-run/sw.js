/* Offline copy of Night Run for Quest play. quest.js registers it, so phones and plain desktop browsers never do.
   Its scope is this folder, and it only ever deletes caches it made itself. */
const PREFIX = 'night-run-quest-'
const CACHE = PREFIX + 'v1'
// The build replaces this empty list with every file in ./assets (nightRunOfflineArt in vite.config.ts).
const ART = []
const FILES = [
  './index.html',
  './quest.js',
  './manifest.webmanifest',
  './privacy.html',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  '../fonts/fonts.css',
  '../fonts/fraunces-latin.woff2',
  '../fonts/fraunces-latin-italic.woff2',
  '../fonts/outfit-latin.woff2',
  ...ART,
]

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the HTTP cache, so index.html and quest.js always come from the same release.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

const keep = async (request, response) => {
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
  return response
}

const saved = (request) => caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }))

// Fresh files win while online, so game updates arrive at once. A slow or missing network falls back to the saved copy.
async function networkFirst(event) {
  const { request } = event
  const online = fetch(request).then((response) => keep(request, response))
  event.waitUntil(online.catch(() => {}))
  const copy = await saved(request)
  if (!copy) {
    return online.catch((error) => {
      if (request.mode !== 'navigate') throw error
      return saved('./index.html')
    })
  }
  const slow = new Promise((resolve) => setTimeout(resolve, 3000, copy))
  return Promise.race([online.catch(() => copy), slow])
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(networkFirst(event))
})
