/* Vektora service worker: halaman dan tools lokal tetap bisa dibuka offline.
   Strategi: halaman (navigasi) ambil dari jaringan dulu, cache hanya cadangan saat offline, supaya perubahan langsung terlihat; file lain stale-while-revalidate; permintaan lintas situs (API, unduhan) tidak disentuh. */
var CACHE = 'vektora-v2';
var CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(function (res) {
      if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (c) { return c.match(r, { ignoreSearch: true }).then(function (hit) { return hit || c.match('./'); }); });
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(r, { ignoreSearch: r.mode === 'navigate' }).then(function (hit) {
      var net = fetch(r).then(function (res) {
        if (res && res.ok) c.put(r, res.clone());
        return res;
      }).catch(function () { return hit || (r.mode === 'navigate' ? c.match('./') : undefined); });
      return hit || net;
    });
  }));
});
