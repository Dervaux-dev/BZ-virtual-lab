const CACHE = 'bz-virtual-lab-v4'
const SCOPE = self.registration.scope
const INDEX = new URL('index.html', SCOPE).href
const ASSETS_PREFIX = new URL('assets/', SCOPE).pathname
const SHELL = [SCOPE, INDEX]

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
  const urls = new Set([SCOPE])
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(precacheShell)
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || data.type !== 'CACHE_ASSETS' || !Array.isArray(data.urls)) return
  const urls = data.urls.filter(
    (url) => typeof url === 'string' && url.startsWith(self.location.origin),
  )
  if (urls.length === 0) return
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.allSettled(urls.map((url) => cache.add(url)))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          if (response.ok) {
            const cache = await caches.open(CACHE)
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

  if (!url.pathname.startsWith(ASSETS_PREFIX) && !SHELL.includes(url.href)) return

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) {
        const cache = await caches.open(CACHE)
        await put(cache, request, response.clone())
      }
      return response
    })(),
  )
})
