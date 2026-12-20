// Service worker de Veredicto.
// Solo guarda los archivos de la propia web (código, fuentes, íconos).
// NUNCA toca las consultas a Firebase: los picks, y sobre todo los Premium, no se guardan aquí.
const CACHE = 'veredicto-web-v1';

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.json', '/iconos/icono-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys().then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);
  // Otro dominio (Firebase, Google) o algo que no sea leer: no se toca.
  if (pedido.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/__/')) return;

  // Páginas: primero internet (para tener siempre la versión nueva); sin internet, la guardada.
  if (pedido.mode === 'navigate') {
    evento.respondWith(
      fetch(pedido)
        .then((r) => {
          const copia = r.clone();
          caches.open(CACHE).then((c) => c.put('/', copia));
          return r;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Código, fuentes e íconos: tienen nombre único por versión, se pueden guardar.
  if (url.pathname.startsWith('/_expo/') || url.pathname.startsWith('/assets/') || url.pathname.startsWith('/iconos/')) {
    evento.respondWith(
      caches.match(pedido).then(
        (guardado) =>
          guardado ||
          fetch(pedido).then((r) => {
            if (r.ok) {
              const copia = r.clone();
              caches.open(CACHE).then((c) => c.put(pedido, copia));
            }
            return r;
          }),
      ),
    );
  }
});
