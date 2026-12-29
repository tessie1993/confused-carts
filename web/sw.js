// Keeps the whole game on the device, so it opens and plays without internet. A new build has a new name here: it is fetched in the background and used the next time the game opens.
const NAME = 'confused-carts-/*V*/', FILES = [/*FILES*/];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('confused-carts-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then((c) => c.match(q.mode === 'navigate' ? './' : q, { ignoreSearch: true })).then((hit) => hit || fetch(q)));
});
