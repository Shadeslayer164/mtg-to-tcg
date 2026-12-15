const CACHE_NAME = 'mtg-tcg-v2';
const ASSETS = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Intercept Android Web Share Target POST containing shared file or text
  if (event.request.method === 'POST' && url.searchParams.get('shared') === '1') {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const file = formData.get('cardfile');
        let sharedContent = '';

        if (file && typeof file.text === 'function') {
          sharedContent = await file.text();
        }
        if (!sharedContent) {
          sharedContent = (formData.get('text') || formData.get('url') || formData.get('title') || '').toString();
        }

        const cache = await caches.open('mtg-tcg-share-tmp');
        await cache.put('/shared-payload', new Response(sharedContent, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }));
      } catch (err) {
        console.error('Share target error:', err);
      }
      return Response.redirect('./index.html?loadshare=1', 303);
    })());
    return;
  }

  // Standard cache-first fallback for app files
  if (event.request.method === 'GET') {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request))
    );
  }
});
