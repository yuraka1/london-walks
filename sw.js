const CACHE='london-walks-v56';
const APP=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
// Libraries the app cannot start without. Map tiles are not stored.
const LIBRARIES=[
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js'
];
const PAGE_TIMEOUT=4000;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(APP.map(path => new Request(path, { cache: 'reload' })));
    // A library that fails now is stored the next time the page loads it.
    await Promise.allSettled(LIBRARIES.map(url => cache.add(url)));
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Newest page first; the stored copy is used when the network fails or is too slow.
async function appPage(event) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(async response => {
    // Stored under one address, so invitation links never end up in the cache.
    if (response.ok) await cache.put('./index.html', response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const stored = await cache.match('./index.html');
  if (!stored) return network;
  const slow = new Promise(resolve => setTimeout(() => resolve(stored), PAGE_TIMEOUT));
  return Promise.race([network.then(response => response.ok ? response : stored, () => stored), slow]);
}

async function asset(event, url) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(event.request);
  if (stored) return stored;
  if (LIBRARIES.includes(url.href)) {
    const response = await fetch(url.href, { mode: 'cors', credentials: 'omit' });
    if (response.ok) event.waitUntil(cache.put(url.href, response.clone()));
    return response;
  }
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(cache.put(event.request, response.clone()));
  return response;
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && (event.request.mode === 'navigate' ||
      url.pathname.endsWith('/index.html') || url.pathname.endsWith('/london-walks/'))) {
    event.respondWith(appPage(event));
  } else if (sameOrigin || LIBRARIES.includes(url.href)) {
    event.respondWith(asset(event, url));
  }
});
