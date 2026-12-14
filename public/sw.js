/*
 * The station's service worker: the app opens and works without internet.
 * - The page: network first, the saved copy when there is no network.
 * - The built files (/assets, fonts, icons): saved the first time, served from the cache.
 * - The face models (Human, from its CDN): saved the first time too, so the camera recognizes
 *   faces after a restart without internet. Their address carries the pinned version.
 * - The API is never cached: offline, the station keeps its own queue of punches.
 */
const CACHE = 'station-app-v2';
const MODELS_ORIGIN = 'https://cdn.jsdelivr.net';
const SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const own = url.origin === self.location.origin;
  if (
    request.method !== 'GET' ||
    (!own && url.origin !== MODELS_ORIGIN) ||
    (own && url.pathname.startsWith('/api'))
  )
    return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
