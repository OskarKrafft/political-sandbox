/* global build */
// The route prepends the production build's public file list.
const prefix = 'mehrheiten-shell-';
const cacheName = prefix + build.revision;
const assets = new Set([
  ...build.assets, '/manifest/de', '/manifest/en',
  '/icons/chamber-180.png', '/icons/chamber-192.png', '/icons/chamber-512.png',
]);
const starts = ['/de', '/en'];

async function prepare() {
  const cache = await caches.open(cacheName);
  try {
    // The clean launch documents contain no seed, saved state or private query.
    // Avoid installing a login page or a document from a different deployment.
    for (const path of starts) {
      const response = await fetch(path, { cache: 'reload', credentials: 'omit' });
      const html = await response.clone().text();
      const chunks = html.match(/\/_next\/static\/chunks\/[\w.-]+\.(?:js|css)/g);
      if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')
        || !chunks?.length || !chunks.every(path => assets.has(path))) {
        throw new Error('Invalid offline launch document');
      }
      await cache.put(path, response);
    }
    await cache.addAll([...assets].map(path => new Request(path, { cache: 'reload' })));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

self.addEventListener('install', event => event.waitUntil(prepare()));

// Let open games finish on their current build. No forced reload on an update.
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
  await self.clients.claim();
})()));

async function cached(path) {
  return (await caches.open(cacheName)).match(path);
}

// Photos are optional. Keep the ones seen in play instead of fetching the
// entire portrait library over mobile data before the first turn.
async function imageFor(path) {
  const hit = await cached(path);
  if (hit) return hit;
  try {
    const response = await fetch(path);
    if (response.ok && !response.redirected && response.headers.get('content-type')?.startsWith('image/')) {
      const cache = await caches.open(cacheName);
      await cache.put(path, response.clone()).catch(() => undefined);
    }
    return response;
  } catch {
    // A neutral placeholder for an unseen photo. Never imply a different person.
    return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>', {
      headers: { 'Content-Type': 'image/svg+xml' },
    });
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && starts.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async error => {
      const fallback = await cached(url.pathname);
      if (!fallback) throw error;
      return fallback;
    }));
  } else if (assets.has(url.pathname)) {
    // Vercel may append a deployment query to a content-hashed chunk.
    event.respondWith(cached(url.pathname).then(hit => hit || fetch(request)));
  } else if (request.destination === 'image' && !url.search && /^\/(portraits|events|scenes|atlas)\/[\w-]+\.(webp|jpg)$/.test(url.pathname)) {
    event.respondWith(imageFor(url.pathname));
  }
});
