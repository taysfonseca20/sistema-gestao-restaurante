// Cache apenas do shell estático. Dados financeiros ficam no localStorage, nunca em cache.
const CACHE = 'gestao-restaurante-v4';
const ARQUIVOS = [
  './', './index.html', './css/app.css', './js/app.js', './js/store.js', './js/money.js', './js/auth.js', './js/config.js', './js/theme.js', './css/temas.css',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
