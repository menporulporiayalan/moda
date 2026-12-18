// The server fingerprints the complete shell. Existing tabs keep their own
// version until they close, so unsaved outfit edits survive a new deployment.
const prefix = 'moda-shell-'
const version = prefix + '__VERSION__'
const shell = ['/', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png']
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(shell)))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const obsolete = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== version)
    await Promise.all(obsolete.map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.pathname === '/preview.html' ? '/' : url.pathname
  if (!shell.includes(path)) return
  event.respondWith((async () => {
    const hit = await (await caches.open(version)).match(path)
    return hit || fetch(event.request)
  })())
})
