/* Mamai offline: every file the game needs is kept in the browser's cache.
   The page itself is fetched fresh when there is a network (so updates arrive), and
   falls back to the saved copy when there is not. Everything else comes from the cache. */
const VERSION = 'mamai-5b42f6bb8b';
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png", "fonts/dm-mono-400-latin-ext.woff2", "fonts/dm-mono-400-latin.woff2", "fonts/dm-mono-500-latin-ext.woff2", "fonts/dm-mono-500-latin.woff2", "fonts/lilita-one-latin-ext.woff2", "fonts/lilita-one-latin.woff2", "fonts/nunito-latin-ext.woff2", "fonts/nunito-latin.woff2"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('mamai-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // the game page: try the network for a few seconds, otherwise the saved copy
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
        if (res && res.ok) cache.put('./', res.clone());
        return res;
      } catch (err) {
        return (await cache.match('./')) || (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }
  // fonts and icons: from the cache, and saved the first time if they were missed
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});
