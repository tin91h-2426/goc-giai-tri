// Có mạng thì lấy bản mới, mất mạng thì dùng bản đã lưu để vẫn chơi một máy được.
const BOX = 'giaitri';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  e.respondWith(fetch(e.request, e.request.url.startsWith(self.location.origin) ? { cache: 'no-cache' } : {}).then(r => {
    if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(BOX).then(b => b.put(e.request, c))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) || (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
