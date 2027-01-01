const SHELL_CACHE = 'bz-virtual-lab-shell-v6'
const MODELS_CACHE = 'bz-virtual-lab-models-v1'
const PACK_CACHE_PREFIX = 'bz-pack-'
const VALID_SUBJECTS = new Set(['chemistry', 'biology', 'physics'])

const SCOPE = self.registration.scope
const INDEX = new URL('index.html', SCOPE).href
const MANIFEST = new URL('manifest.webmanifest', SCOPE).href
const ASSETS_PREFIX = new URL('assets/', SCOPE).pathname
const MODELS_PREFIX = new URL('models/', SCOPE).pathname
const DECODERS_PREFIX = new URL('decoders/', SCOPE).pathname
const MODEL_EXT_RE = /\.(?:glb|gltf|bin|ktx2|basis|wasm|png|webp|jpg|jpeg)(?:$|\?)/i

// Everything the browser needs to install the app and start it offline.
const PRECACHE = [
  MANIFEST,
  'decoders/meshopt_decoder.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon-180.png',
].map((path) => new URL(path, SCOPE).href)
const SHELL = [SCOPE, INDEX, MANIFEST]

function isKnownCache(name) {
  return (
    name === SHELL_CACHE ||
    name === MODELS_CACHE ||
    name.startsWith(PACK_CACHE_PREFIX)
  )
}

async function put(cache, request, response) {
  try {
    await cache.put(request, response)
  } catch {
    // Quota or opaque-response failures must never break the live request.
  }
}

/**
 * Cache the HTML shell plus the JS/CSS it references. The page also messages
 * the full list of asset chunks it loaded (see main.tsx), because vendor
 * chunks are imported by the entry file rather than listed in index.html.
 */
async function precacheShell(cache) {
  let response
  try {
    response = await fetch(INDEX, { cache: 'reload' })
  } catch {
    return
  }
  if (!response.ok) return
  await put(cache, INDEX, response.clone())

  let html = ''
  try {
    html = await response.text()
  } catch {
    return
  }
  const urls = new Set([SCOPE, ...PRECACHE])
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const value = match[1]
    if (!/\.(?:js|css)(?:$|\?)/.test(value)) continue
    try {
      urls.add(new URL(value, SCOPE).href)
    } catch {
      // Ignore malformed URLs in the shell.
    }
  }
  await Promise.allSettled([...urls].map((url) => cache.add(url)))
}

async function cacheUrls(cacheName, urls) {
  const safeUrls = urls.filter(
    (url) => typeof url === 'string' && url.startsWith(self.location.origin),
  )
  if (safeUrls.length === 0) return { cached: 0, failed: 0 }
  const cache = await caches.open(cacheName)
  const results = await Promise.allSettled(safeUrls.map((url) => cache.add(url)))
  let cached = 0
  let failed = 0
  for (const result of results) {
    if (result.status === 'fulfilled') cached += 1
    else failed += 1
  }
  return { cached, failed }
}

async function matchAnyAssetCache(request) {
  const names = await caches.keys()
  const candidates = names.filter(
    (name) => name === MODELS_CACHE || name.startsWith(PACK_CACHE_PREFIX),
  )
  for (const name of candidates) {
    const cache = await caches.open(name)
    const hit = await cache.match(request)
    if (hit) return hit
  }
  return null
}

function reply(event, payload) {
  const port = event.ports && event.ports[0]
  if (port) port.postMessage(payload)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then(precacheShell)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || typeof data.type !== 'string') return

  if (data.type === 'CACHE_ASSETS' && Array.isArray(data.urls)) {
    event.waitUntil(
      cacheUrls(SHELL_CACHE, data.urls).then((summary) =>
        reply(event, { type: 'CACHE_ASSETS_DONE', ...summary }),
      ),
    )
    return
  }

  if (data.type === 'CACHE_PACK' && VALID_SUBJECTS.has(data.subject) && Array.isArray(data.urls)) {
    const packCacheName = `${PACK_CACHE_PREFIX}${data.subject}`
    event.waitUntil(
      cacheUrls(packCacheName, data.urls).then((summary) =>
        reply(event, { type: 'CACHE_PACK_DONE', subject: data.subject, ...summary }),
      ),
    )
    return
  }

  if (data.type === 'DELETE_PACK' && VALID_SUBJECTS.has(data.subject)) {
    const packCacheName = `${PACK_CACHE_PREFIX}${data.subject}`
    event.waitUntil(
      caches.delete(packCacheName).then((deleted) =>
        reply(event, { type: 'DELETE_PACK_DONE', subject: data.subject, deleted }),
      ),
    )
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !isKnownCache(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // Skip API requests so live auth/billing/sync never serve stale responses.
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          if (response.ok) {
            const cache = await caches.open(SHELL_CACHE)
            await put(cache, INDEX, response.clone())
          }
          return response
        } catch {
          return (
            (await caches.match(INDEX)) ??
            (await caches.match(SCOPE)) ??
            new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
          )
        }
      })(),
    )
    return
  }

  // Runtime cache-first for 3D models, decoders & subject pack media (GLB/GLTF/KTX2/WASM).
  if (
    url.pathname.startsWith(MODELS_PREFIX) ||
    url.pathname.startsWith(DECODERS_PREFIX) ||
    (url.pathname.startsWith(ASSETS_PREFIX) && MODEL_EXT_RE.test(url.pathname))
  ) {
    event.respondWith(
      (async () => {
        const cached = await matchAnyAssetCache(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(MODELS_CACHE)
          await put(cache, request, response.clone())
        }
        return response
      })(),
    )
    return
  }

  if (!url.pathname.startsWith(ASSETS_PREFIX) && !SHELL.includes(url.href)) return

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) {
        const cache = await caches.open(SHELL_CACHE)
        await put(cache, request, response.clone())
      }
      return response
    })(),
  )
})
