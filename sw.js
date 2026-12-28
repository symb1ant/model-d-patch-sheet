/* Keeps a copy of the app on the device so it opens with no connection.
   When online, the newest files are used and the copy is refreshed. */
const CACHE = 'model-d-patch-sheet';
const FILES = ['./', 'index.html', 'style.css', 'controls.js', 'panel.js', 'library.js', 'picture.js', 'app.js', 'manifest.webmanifest',
  'fonts/inter.woff2', 'fonts/space-grotesk.woff2', 'fonts/jetbrains-mono.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) e.waitUntil(cache.put(e.request, fresh.clone()));
      return fresh;
    } catch {
      return await cache.match(e.request, { ignoreSearch: true }) ?? Response.error();
    }
  })());
});
