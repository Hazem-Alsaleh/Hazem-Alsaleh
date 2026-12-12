// صلاتي: يحفظ ملفات التطبيق ليعمل بلا إنترنت. بياناتك نفسها في localStorage على الجهاز.
const V = 'salati-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './capacitor.js', './privacy.html',
  './i18n.js', './qibla.js', './tt.js', './sky.js', './places.js', './app.js',
  './fonts/plex-arabic-400.woff2', './fonts/plex-arabic-500.woff2', './fonts/plex-arabic-700.woff2',
  './fonts/plex-latin-400.woff2', './fonts/plex-latin-500.woff2', './fonts/plex-latin-700.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Same-origin files: answer from the cache at once, refresh it in the background.
// Opening the folder itself loads index.html; any other page (privacy.html) is its own entry.
// The text-recognition and PDF files (vendor/, about 8 MB) and the list of places (data/, about 3 MB)
// are cached the first time they are used and never refreshed in the background: they only change
// with a new cache version.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  const key = r.mode === 'navigate' && u.pathname.endsWith('/') ? './index.html' : r;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(key, {ignoreSearch: true});
    if (hit && /\/(vendor|data)\//.test(u.pathname)) return hit;
    const net = fetch(r).then(res => { if (res.ok) c.put(key, res.clone()); return res; }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  }));
});
