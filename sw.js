/* Maaş ve Mesai: internetsiz çalışma.
   Uygulama dosyaları telefona kaydedilir; internet olmasa da açılır.
   Yeni sürüm yayınlanınca uygulama "Yeni sürüm hazır" der; kayıtlar silinmez.
   Dosya değişince aşağıdaki V değerini bir artır.
   Aynı adreste başka uygulamalar da var: yalnız kendi önbelleğine dokun. */
var V = 'mesai-takip-v5';
var FILES = [
  './', 'index.html', 'css/app.css', 'js/calc.js', 'js/reports.js', 'js/app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'icons/kisayol-giris.png', 'icons/kisayol-cikis.png',
  'fonts/sofia-sans-latin.woff2', 'fonts/sofia-sans-tr.woff2', 'fonts/sofia-sans-condensed-latin.woff2', 'fonts/sofia-sans-condensed-tr.woff2'
];
function yeni(u) { return new Request(u, { cache: 'reload' }); }
// Önbellek başka bir uygulama ya da telefon tarafından silinmişse eksikleri yeniden indirir
function tamamla() {
  return caches.open(V).then(function (c) {
    return Promise.all(FILES.map(function (u) { return c.match(u).then(function (h) { return h ? null : u; }); })).then(function (l) {
      l = l.filter(Boolean); return l.length ? c.addAll(l.map(yeni)) : null;
    });
  }).catch(function () {});
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES.map(yeni)); }));
});
self.addEventListener('message', function (e) { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('mesai-takip-') === 0 && k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  var scope = new URL(self.registration.scope);
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.open(V).then(function (c) {
      return c.match('index.html').then(function (hit) { return hit || fetch(req); });
    }));
    e.waitUntil(tamamla());
    return;
  }
  e.respondWith(caches.open(V).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      });
    });
  }));
});
