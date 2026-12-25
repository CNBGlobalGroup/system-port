/* Keeps the app on the phone.
   Opening answers from the phone at once; a newer app is fetched in the background and used from the next opening.
   Figures are never kept here: requests to the sheet pass straight through. */
var CACHE = 'cnb-joint-f49db61325';
var CORE = ['./', 'cnb-mark.webp', 'f/anuphan-thai-400.woff2', 'f/anuphan-thai-500.woff2', 'f/anuphan-thai-600.woff2', 'f/anuphan-latin-400.woff2', 'f/anuphan-latin-500.woff2', 'f/anuphan-latin-600.woff2',
  'f/inter-latin-400.woff2', 'f/inter-latin-500.woff2', 'f/inter-latin-600.woff2', 'f/inter-baht-400.woff2', 'f/inter-baht-500.woff2', 'f/inter-baht-600.woff2', 'silk-day.webp', 'silk-night.webp', 'silk-modern.webp'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('cnb-joint-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  var page = q.mode === 'navigate', key = page ? './' : q;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(key, { ignoreSearch: true }).then(function (hit) {
      var fresh = function () { return fetch(q).then(function (r) { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }); };
      if (!hit) return fresh();
      if (page) e.waitUntil(fresh().catch(function () {}));
      return hit;
    });
  }));
});
