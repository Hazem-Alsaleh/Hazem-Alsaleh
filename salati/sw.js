// صلاتي: يحفظ ملفات التطبيق ليعمل بلا إنترنت. بياناتك نفسها في localStorage على الجهاز.
const V = 'salati-v1';
const FONTS = 'salati-fonts';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Same-origin files: answer from the cache at once, refresh it in the background.
// Google Fonts: cache on first use so the font also works offline.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    const key = r.mode === 'navigate' ? './index.html' : r;
    e.respondWith(caches.open(V).then(async c => {
      const hit = await c.match(key, {ignoreSearch: true});
      const net = fetch(r).then(res => { if (res.ok) c.put(key, res.clone()); return res; }).catch(() => hit);
      if (hit) { e.waitUntil(net); return hit; }
      return net;
    }));
  } else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') c.put(r, res.clone());
      return res;
    }));
  }
});
