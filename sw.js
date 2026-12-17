/* Mesai Takip — internetsiz çalışma.
   Uygulama dosyaları telefona kaydedilir; internet olmasa da açılır.
   Yeni sürüm yayınlanınca uygulama "Yeni sürüm hazır" der; veriler silinmez.
   Sürüm değişince aşağıdaki V değerini bir artır. */
var V = 'mesai-takip-v2';
var FILES = [
  './', 'index.html', 'css/app.css', 'js/calc.js', 'js/reports.js', 'js/app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'icons/kisayol-giris.png', 'icons/kisayol-cikis.png',
  'fonts/red-hat-text-latin-400-normal.woff2', 'fonts/red-hat-text-latin-ext-400-normal.woff2',
  'fonts/red-hat-text-latin-500-normal.woff2', 'fonts/red-hat-text-latin-ext-500-normal.woff2',
  'fonts/red-hat-text-latin-700-normal.woff2', 'fonts/red-hat-text-latin-ext-700-normal.woff2',
  'fonts/red-hat-display-latin-800-normal.woff2', 'fonts/red-hat-display-latin-ext-800-normal.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return c.addAll(FILES.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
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
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') { var cp = res.clone(); caches.open(V).then(function (c) { c.put(req, cp); }); }
      return res;
    });
  }));
});
