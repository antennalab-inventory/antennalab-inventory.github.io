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

/* Notifications.  The server sends { u: whose, r: conversation, s: the sender's name, locked }.  The page keeps here, for each person of this
   phone, the keys that open only those names; the text of a message is never in a notification. */
const store = f => new Promise((ok, no) => { const q = indexedDB.open('bell', 1); q.onupgradeneeded = () => q.result.createObjectStore('s'); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction('s', 'readwrite'), r = f(t.objectStore('s')); t.oncomplete = () => { d.close(); ok(r && r.result); }; t.onerror = () => { d.close(); no(t.error); }; }; });
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
self.addEventListener('push', e => e.waitUntil((async () => {
  let d = {}, me = null, who = '', grp = ''; try { d = e.data.json(); me = await store(s => s.get(d.u)); const b = unb(d.s); [who, grp] = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: new TextEncoder().encode('bell|' + d.r) }, me.k[d.r], b.subarray(12)))); } catch (x) { /* a new conversation, or signed out: without the name */ }
  const en = me ? me.en : !/^es/i.test(navigator.language || 'es');
  /* the red number on the icon: cleared by the page when it opens */
  if (navigator.setAppBadge) await store(s => { const q = s.get('num'); q.onsuccess = () => s.put((q.result || 0) + 1, 'num'); return q; }).then(n => navigator.setAppBadge((n || 0) + 1)).catch(() => { });
  await self.registration.showNotification(en ? 'Antenna Laboratory PUCV' : 'Laboratorio de Antenas PUCV', { body: d.r === 'late' ? (en ? 'There are overdue loans. Tap to see them.' : 'Hay préstamos atrasados. Toque para verlos.') : (en ? 'New message' : 'Mensaje nuevo') + (who ? (en ? ' from ' : ' de ') + who : '') + (grp ? ' · ' + grp : ''), icon: 'icon.png', tag: String(d.r || 'new'), renotify: true, lang: en ? 'en' : 'es', data: { u: d.u, r: d.r } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const d = e.notification.data || {}; e.waitUntil((async () => {
  await store(s => s.put({ ...d, t: Date.now() }, 'go')).catch(() => { });
  const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]; if (w) { w.postMessage(d); return w.focus(); } return self.clients.openWindow('login');
})()); });
