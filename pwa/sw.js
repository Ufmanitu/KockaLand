/* Kockázzunk – service worker (offline használat). A build tölti ki a verzió-jelölőt (a VER konstansban) az oldal tartalmának hash-ével: új kiadásnál megváltozik, így a böngésző újratelepíti.
   Stratégia: a lap (index.html) hálózat-először (3,5 mp után a gyorsítótár), a saját statikus fájlok (ikonok, Three.js) gyorsítótár-először,
   a Google Fonts és a CDN (tartalék Three.js) stale-while-revalidate. A lap egyetlen fájl (a JS/CSS beágyazva), ezért egy SW-csere a futó oldalt nem töri el. */
'use strict';
const VER = '__VERSION__', CORE = 'kockazzunk-core-' + VER, RUN = 'kockazzunk-run-v1';
const ROOT = new URL('./', self.location).href;   // az SW mappája (GitHub Pages: .../KockaLand/)
const STATIC = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'vendor/three.min.js'].map(p => new URL(p, ROOT).href);
const isMain = u => { const h = u.split(/[?#]/)[0]; return h === ROOT || h === ROOT + 'index.html'; };

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);
    const res = await fetch(ROOT, { cache: 'reload' });   // a lap kötelező: ha ez nem megy, a telepítés elbukik és később újrapróbálja
    if (!res.ok) throw new Error('index ' + res.status);
    await c.put(ROOT, res.clone()); await c.put(ROOT + 'index.html', res);
    await Promise.all(STATIC.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { })));   // a többi „legjobb szándékkal”
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^kockazzunk-core-/.test(k) && k !== CORE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function navigate(e) {
  const req = e.request, main = isMain(req.url), c = await caches.open(CORE);
  const net = fetch(req).then(res => { if (main && res.ok && res.type === 'basic') { c.put(ROOT, res.clone()); c.put(ROOT + 'index.html', res.clone()); } return res; }).catch(() => null);
  e.waitUntil(net);
  if (!main) return (await net) || Response.error();
  const res = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 3500))]);
  if (res && res.ok) return res;
  return (await c.match(ROOT)) || res || (await net) || Response.error();
}
async function swr(req, name) {
  const c = await caches.open(name), hit = await c.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await net) || Response.error();
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(navigate(e)); return; }
  if (u.origin === location.origin) { e.respondWith(caches.match(req, { cacheName: CORE }).then(hit => hit || swr(req, RUN))); return; }
  if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) e.respondWith(swr(req, RUN));
});
