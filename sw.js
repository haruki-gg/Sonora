const FILES = ['./', 'index.html', 'app.js', 'offline.js', 'ui.js', 'config.js'];
self.addEventListener('install', e => e.waitUntil(caches.open('sonora-v2').then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !u.search) { const copy = r.clone(); caches.open('sonora-v2').then(c => c.put(e.request, copy)) } return r }).catch(() => caches.match(e.request, { ignoreSearch: true }))) });
