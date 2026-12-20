// Offline play: every file the game needs is kept in the browser after the first visit.
// A new version of the site gets a new cache name, so players pick up updates on their next visit.
const CACHE = 'llh-042f31241904';
const FILES = ["./", "account.js", "assets.js", "casino.js", "favicon.png", "fonts/fonts.css", "fonts/latin-ext.woff2", "fonts/latin.woff2", "game.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "index.html", "manifest.webmanifest", "music.js", "peerjs.min.js", "racer.js", "sprites/chicken_peck_sheet.png", "sprites/chicken_walk_sheet.png", "sprites/elder_idle_sheet.png", "sprites/elder_walk_sheet.png", "sprites/hero_idle_sheet.png", "sprites/hero_walk_sheet.png", "sprites/stalker_float_sheet.png", "sprites/stalker_lunge_sheet.png", "style.css", "thumb.jpg"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('llh-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // the page itself: try the network first so updates show up, fall back to the saved copy offline
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(k => k.put('./', c)); return res; }).catch(() => caches.match('./'))); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r)));
});
