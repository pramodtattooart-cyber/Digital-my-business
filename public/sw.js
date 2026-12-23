// Minimal install-ready service worker for Digital My Business PWA.
// Pass-through strategy prevents stale dev/app chunks while enabling native install prompts
// on Android Chrome, Windows PC Chrome/Edge, and Laptops.

const SW_VERSION = 'dmb-pwa-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SW_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Let browser handle all non-GET and cross-origin requests directly.
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first pass-through so app updates, Firestore auth, and catalog sync are always fresh.
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
