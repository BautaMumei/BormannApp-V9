// Permet d'ouvrir l'application sans réseau. Réseau d'abord pour la page, cache d'abord pour le reste.
const CACHE = 'bormann-v9';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const store = (res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(request, copy)); }
    return res;
  };
  e.respondWith(
    request.mode === 'navigate'
      ? fetch(request).then(store).catch(() => caches.open(CACHE).then((c) => c.match(request, { ignoreSearch: true, ignoreVary: true })))
      : caches.open(CACHE).then((c) => c.match(request, { ignoreVary: true })).then((hit) => hit || fetch(request).then(store)),
  );
});
