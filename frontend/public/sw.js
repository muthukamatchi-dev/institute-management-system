const CACHE_NAME = 'learnnexa-pwa-v1';

self.addEventListener('install', (event) => {
  console.log('[PWA Service Worker] Installed');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[PWA Service Worker] Activated');
  event.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Pass through fetch to enable PWA installability in Chromium browsers
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
