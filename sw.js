'use strict';
/* Lets the page open without internet.  It keeps only the page itself and its icon; the inventory is kept by the page, encrypted.
   With internet the newest page always wins (4 seconds), so an update is never held back. */
const BOX = 'page-1', FILES = ['./', 'icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const key = e.request.mode === 'navigate' ? './' : /\/icon\.png$/.test(u.pathname) ? 'icon.png' : ''; if (!key) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), have = await box.match(key), net = fetch(e.request).then(r => { if (r.ok) box.put(key, r.clone()); return r; });
    if (!have) return net; e.waitUntil(net.catch(() => { })); return Promise.race([net.then(r => r.ok ? r : have, () => have), new Promise(r => setTimeout(r, 4000, have))]);
  })());
});
