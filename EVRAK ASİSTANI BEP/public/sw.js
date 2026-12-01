// Çevrimdışı çalışma: önce ağ, ağ yoksa önbellek. Önbellek adı js/surum.js'deki sürümden gelir;
// yeni sürüm yayınlarken yalnızca orayı artırmak yeterli (uygulama "yeni sürüm yüklendi" bandını gösterir).
importScripts('js/surum.js');
const CACHE = 'bep-asistani-' + self.SURUM;
// Çerçeve plan dosyaları (data/cerceve/*.json) ve gizlilik/koşullar sayfaları ilk açıldıklarında önbelleğe alınır.
// .html adları burada yok: Cloudflare /gizlilik.html -> /gizlilik yönlendirir; yönlendirilmiş yanıt önbellekten
// sayfa olarak sunulamaz.
const DOSYALAR = [
  './', 'css/style.css',
  'js/surum.js', 'js/store.js', 'js/cikti.js', 'js/app.js',
  'js/planlar.js', 'js/yillik-plan.js', 'js/ders-plani.js', 'js/okul-temelli.js', 'js/evrak-merkezi.js',
  'js/evrak/tutanaklar.js', 'js/evrak/olcme.js', 'js/evrak/oturma-plani.js', 'js/evrak/nobet.js',
  'js/hazirla.js', 'js/ana-sayfa.js',
  'fonts/ahn-latin-400-normal.woff2', 'fonts/ahn-latin-ext-400-normal.woff2', 'fonts/ahn-latin-700-normal.woff2', 'fonts/ahn-latin-ext-700-normal.woff2',
  'lib/pdfmake/pdfmake.min.js', 'lib/pdfmake/vfs_fonts.js', 'lib/html-to-pdfmake/browser.js',
  'data/kazanimlar.json', 'data/cerceve/index.json', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DOSYALAR)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const kopya = r.clone(); caches.open(CACHE).then(c => c.put(e.request, kopya)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
