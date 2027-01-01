const CACHE='london-walks-v131',OURS=CACHE.replace(/\d+$/,''),V='?v='+CACHE.split('-v')[1];
const APP=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png',
  './child.html','./assets/js/features/child.js','./assets/js/app/config.js', // the page of a child with a link, for when there is no connection on the way
  // The libraries live with the app. The part that draws the map is large, so it is stored when it is first used. The map itself is not stored.
  './lib/supabase.js','./lib/leaflet.js','./lib/leaflet.css','./lib/images/marker-icon.png','./lib/images/marker-icon-2x.png','./lib/images/marker-shadow.png','./lib/fonts/overpass-latin.woff2'];
// The parts of the app, with the number of the version in the address, so a page never gets the parts of another version.
const PARTS=['css/base.css','css/screens.css','css/trips.css','css/plan.css','css/walk.css','css/walks.css','css/planner.css','css/home.css','css/dark.css','js/app/config.js','js/services/count.js','js/core/time.js','js/core/places.js','js/core/tickets.js','js/core/answers.js','js/services/ask-ai.js','js/app/start.js','js/features/days.js','js/features/getting-there.js','js/features/new-walk.js','js/features/guides.js','js/features/doors.js','js/features/tickets.js','js/features/guide-screen.js','js/features/audio.js','js/features/tours.js','js/features/discover.js','js/features/home.js','js/features/planner.js','js/services/walk-server.js','js/features/order.js','js/features/on-the-way.js','js/services/updates.js','js/features/walk-day.js','js/features/again.js','js/features/ready.js','js/features/legs.js','js/features/kinds.js','js/features/weather.js','js/features/food.js','js/features/panels.js','js/features/sheets.js','js/features/steps.js','js/core/qr.js','js/features/children.js','js/features/invites.js','js/app/run.js','js/services/supabase.js','js/services/cloud.js','js/features/screens.js','js/features/day-planner.js'].map(path=>'./assets/'+path+V);
const PAGE_TIMEOUT=4000;

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(async cache => {
    await cache.addAll([...APP,...PARTS].map(path => new Request(path, { cache: 'reload' })));
    // Right after a release the server may still give the page before. Then this version is not installed yet, the phone tries again later.
    for (const path of ['./', './index.html']) if (!(await (await cache.match(path)).text()).includes('APP_VERSION=' + V.slice(3) + ';')) throw Error('The page is not of this version yet');
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key.startsWith(OURS)).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Newest page first; the stored copy is used when the network fails or is too slow. The stored one is only the page of this version:
// a newer page needs newer parts, and those come with the next service worker. Links with invitations are never stored.
async function appPage(event, page) {
  const network = fetch(event.request);
  const stored = await (await caches.open(CACHE)).match(page);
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
  // Only the address of the app itself gets its page. Under any other one its files are not found, and other pages of the site are not ours.
  const home = new URL('./', self.location).pathname;
  if (sameOrigin && [home, home + 'index.html'].includes(url.pathname)) {
    event.respondWith(appPage(event, './index.html'));
  } else if (sameOrigin && url.pathname === home + 'child.html') {
    event.respondWith(appPage(event, './child.html'));
  } else if (sameOrigin && event.request.mode !== 'navigate') {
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
