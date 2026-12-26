// Service worker for the income tracker PWA.
// - App shell is cached so the app opens instantly and offline.
// - /api/* is NEVER cached: backups must always hit the network.
// - Bump CACHE_VERSION to force clients to pick up a new index.html.
const CACHE_VERSION = 'v7';
const CACHE = 'income-tracker-' + CACHE_VERSION;
// All paths are relative to the folder the app is installed in, so the app
// works at the site root or under any sub-path (e.g. /income/).
const BASE = self.registration.scope;
const SHELL = [
  BASE,
  BASE + 'manifest.webmanifest',
  BASE + './icon-192.png',
  BASE + './icon-512.png',
  BASE + './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // fonts etc. go straight to network
  if (url.pathname.indexOf('/api/') !== -1) return;      // never cache backups

  // Pages: network first (so updates arrive), fall back to cache when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(BASE, copy));
          return res;
        })
        .catch(() => caches.match(BASE))
    );
    return;
  }

  // Static assets: cache first.
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
