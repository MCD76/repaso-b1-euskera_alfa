// Funciona sin conexión. Al publicar una versión nueva, cambia VERSION:
// la app se actualiza sola y el progreso NO se pierde (está en el dispositivo y en la nube).
const VERSION = 'repaso-b1-v1';
const FILES = ['./', 'index.html', 'styles.css', 'config.js', 'vocab.js', 'engine.js', 'sync.js', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;            // Firebase va directo a la red
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
