// Service worker: guarda la app en el móvil para que abra sin conexión.
// Cada vez que se cambie algún archivo de la app, hay que subir el número de VERSION:
// los móviles detectan la versión nueva y muestran el aviso "Actualizar".
const VERSION = 'a-medias-v6';
const ARCHIVOS = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const ANTIGUAS = ['a-medias-v1', 'a-medias-v2', 'a-medias-v3'];   // (no añadir nuevas aquí)   // versiones sin botón de actualizar

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // cache: 'reload' = saltarse la caché HTTP del navegador y bajar siempre lo último
    await cache.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })));
    // Las versiones antiguas no saben mostrar el aviso: a esas se las sustituye directamente
    const claves = await caches.keys();
    if (claves.some(k => ANTIGUAS.includes(k))) self.skipWaiting();
  })());
});

// La app manda este mensaje cuando el usuario pulsa "Actualizar"
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Los archivos de la app salen de la copia de esta versión (rápido y sin conexión).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION)
      .then(c => c.match(req, { ignoreSearch: true }))
      .then(r => r || fetch(req))
  );
});
