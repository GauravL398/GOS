// Service worker: makes GOS open with no internet.
// When you change any app file, bump VERSION so every device picks up the update.
const VERSION = 'gos-v1.0.0';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './js/main.js', './js/app.js', './js/util.js', './js/config.js', './js/db.js', './js/store.js', './js/progress.js',
  './js/domain.js', './js/achievements.js', './js/ui.js', './js/sync.js', './js/media.js',
  './js/features/index.js', './js/features/status.js', './js/features/quests.js', './js/features/projects.js',
  './js/features/time.js', './js/features/dungeons.js', './js/features/challenges.js', './js/features/notes.js',
  './js/features/titles.js', './js/features/settings.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/maskable-512.png'
];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache GitHub API calls (your encrypted data) — always go to the network.
  if (url.hostname === 'api.github.com') return;
  const sameOrigin = url.origin === self.location.origin, font = FONT_HOSTS.includes(url.hostname);
  if (!sameOrigin && !font) return;
  // App files: served from the cache of this VERSION (all files always match each other).
  // Fonts and anything not precached: cache first, filled from the network.
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: sameOrigin });
    if (hit) {
      if (font) e.waitUntil(fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) return cache.put(req, res); }).catch(() => { }));
      return hit;
    }
    try { const res = await fetch(req); if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }
    catch (err) { if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error(); return Response.error(); }
  }));
});
