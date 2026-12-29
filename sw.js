const CACHE='london-walks-v111';
const APP=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png',
  // The libraries live with the app. The part that draws the map is large, so it is stored when it is first used. The map itself is not stored.
  './lib/supabase.js','./lib/leaflet.js','./lib/leaflet.css','./lib/images/marker-icon.png','./lib/images/marker-icon-2x.png','./lib/images/marker-shadow.png','./lib/fonts/overpass-latin.woff2'];
const PAGE_TIMEOUT=4000;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll(APP.map(path => new Request(path, { cache: 'reload' })));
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
  } else if (sameOrigin) {
    event.respondWith(asset(event, url));
  }
});

// Somebody calls, or it is time to go: the message is always shown, and an open app reads the meeting point at once.
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {}
  event.waitUntil(Promise.all([
    self.registration.showNotification(String(data.title || 'Meet here'), {
      body: String(data.body || ''), tag: data.tag === 'leave' ? 'leave' : 'meet', renotify: true, icon: './icon-192.png', badge: './icon-192.png'
    }),
    self.clients.matchAll({ type: 'window' }).then(list => list.forEach(client => client.postMessage('meet')))
  ]));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    const open = list.find(client => client.url.startsWith(self.registration.scope));
    if (open) { open.postMessage('meet'); return open.focus(); }
    return self.clients.openWindow('./');
  }));
});
