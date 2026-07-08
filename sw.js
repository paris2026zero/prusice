// Service Worker dla Błędy Kurierów PWA
const CACHE_NAME = 'courier-app-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/alpinejs@3.x.x/dist/cdn.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js',
];

// Install: cache wszystkich zasobów
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS).catch(() => {
        // Niektóre assety mogą nie być dostępne (np. CDN niedostępny) - ignoruj
        return Promise.all(
          ASSETS.map((url) =>
            fetch(url, { mode: 'no-cors' }).then((res) => cache.put(url, res)).catch(() => null)
          )
        );
      });
    })
  );
  self.skipWaiting();
});

// Activate: usuń stare cache
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: network-first dla API, cache-first dla reszty
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API sync (Cloudflare Worker KV) - zawsze sieć
  if (url.hostname.includes('workers.dev') || url.hostname.includes('cv-kurier')) {
    return; // nie cache'uj API
  }

  // Nawigacja / index.html: network-first, aby zawsze mieć najnowszą wersję aplikacji
  if (event.request.mode === 'navigate' || url.pathname.endsWith('/index.html') || url.pathname === '/' || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(event.request).then((response) => {
        if (response.ok && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
    );
    return;
  }

  // Reszta: cache-first, fallback network
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        // Cache tylko odpowiedzi 200 z tego samego originu
        if (response.ok && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => {
        // Offline fallback - zwróć index.html dla nawigacji
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        throw new Error('Brak połączenia');
      });
    })
  );
});