// node test/pwa.test.js — PWA: manifest, ikonok, service worker (offline, frissítés), helyi Three.js, telepítés a Beállításokban
const fs = require('fs'), path = require('path'), http = require('http'), cp = require('child_process');
const SITE = path.join(__dirname, '..', 'dist', 'site'), ART = path.join(__dirname, '..', 'dist', 'index.html');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗', m); } else console.log('  ✓', m); };
const png = f => { const b = fs.readFileSync(f); return b.slice(0, 8).toString('hex') === '89504e470d0a1a0a' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };

/* ---------- 1) statikus csomag ---------- */
const man = JSON.parse(fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8'));
ok(man.name && man.short_name === 'Kockázzunk' && man.display === 'standalone' && man.start_url === './' && man.scope === './' && man.lang === 'hu', 'manifest: név, standalone, start_url/scope, nyelv');
ok(/^#[0-9a-f]{6}$/i.test(man.theme_color) && /^#[0-9a-f]{6}$/i.test(man.background_color), 'manifest: téma- és háttérszín');
const sizes = man.icons.map(i => { const d = png(path.join(SITE, i.src)); return d && i.sizes === d[0] + 'x' + d[1] ? i.purpose : null; });
ok(sizes.length === 3 && sizes.indexOf(null) < 0 && sizes.includes('maskable') && man.icons.some(i => i.sizes === '192x192') && man.icons.some(i => i.sizes === '512x512'), 'manifest: 192/512 ikon + maszkolható, a fájlok megvannak és a méretük egyezik');
ok(png(path.join(SITE, 'icons', 'apple-touch-icon.png')) + '' === '180,180', 'apple-touch-icon 180×180');
ok(man.shortcuts.every(s => /^\.\/#(dobas|polc)$/.test(s.url)), 'parancsikonok: Dobás, Könyvtár');
const swSrc = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
ok(!/__VERSION__/.test(swSrc) && /const VER = '[0-9a-f]{10}'/.test(swSrc), 'sw.js: a verzió-hash ki van töltve');
ok(cp.spawnSync('node', ['--check', path.join(SITE, 'sw.js')]).status === 0, 'sw.js: szintaktikailag helyes');
const three = fs.readFileSync(path.join(SITE, 'vendor', 'three.min.js'), 'utf8');
ok(/Three\.js Authors/.test(three.slice(0, 400)) && three.length > 500000, 'vendor/three.min.js: helyi Three.js');
const idx = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'), art = fs.readFileSync(ART, 'utf8');
ok(/<html lang="hu">/.test(idx) && /rel="manifest" href="manifest.webmanifest"/.test(idx) && /window\.__PWA=1/.test(idx) && /rel="apple-touch-icon"/.test(idx) && (idx.match(/<meta name="theme-color"/g) || []).length === 2, 'önálló oldal: manifest, theme-color (világos/sötét), apple-touch-icon, __PWA jelző');
ok(!/window\.__PWA=1/.test(art) && !/rel="manifest"/.test(art), 'az Artifact-változat (dist/index.html) nem kap PWA-t');

/* ---------- 2) böngésző: SW, offline, frissítés ---------- */
(async () => {
  const { chromium } = require('playwright');
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
  const over = {};   // átírt tartalmak (frissítés-teszt)
  let hits = 0;
  const srv = http.createServer((q, r) => {
    hits++;
    let p = decodeURIComponent(q.url.split(/[?#]/)[0]); if (p === '/') p = '/index.html';
    if (over[p]) { r.writeHead(200, { 'content-type': types[path.extname(p)] || 'text/plain', 'cache-control': 'no-store' }); r.end(over[p]); return; }
    const f = path.join(SITE, p);
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('nincs'); return; }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(fs.readFileSync(f));
  });
  await new Promise(res => srv.listen(0, '127.0.0.1', res));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|ERR_INTERNET_DISCONNECTED|net::/.test(m.text())) errs.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/, r => r.abort());
  await page.addInitScript(() => { window.__STARTER = false; try { if (!localStorage.getItem('kockazzunk.v1')) localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, settings: { seen: true } })); } catch (e) { } });
  await page.goto(base + '#dobas'); await page.waitForSelector('#top .brand', { timeout: 15000 });
  await page.waitForFunction(() => PWA.ready, null, { timeout: 15000 }).catch(() => { });
  ok(await page.evaluate(() => PWA.on && PWA.ready), 'a service worker regisztrált és aktív (PWA.ready)');
  const cacheInfo = await page.evaluate(async () => { const ks = (await caches.keys()).filter(k => /^kockazzunk-core-/.test(k)); const c = ks.length ? await caches.open(ks[0]) : null; return { ks: ks, urls: c ? (await c.keys()).map(r => new URL(r.url).pathname) : [] }; });
  ok(cacheInfo.ks.length === 1 && ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/vendor/three.min.js'].every(u => cacheInfo.urls.includes(u)), 'előgyorsítótár: lap, manifest, ikonok, Three.js (' + cacheInfo.urls.length + ' elem)');
  ok(await page.evaluate(async () => { const m = await (await fetch('manifest.webmanifest')).json(); return m.short_name === 'Kockázzunk'; }), 'a manifest elérhető a lapról');

  // offline újratöltés
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const off = await page.waitForSelector('#top .brand', { timeout: 10000 }).then(() => true).catch(() => false);
  ok(off && await page.evaluate(() => typeof S === 'object' && S.themes.length >= 8), 'offline újratöltés: az alkalmazás működik (nyolc téma)');
  await page.keyboard.press('Space'); await page.waitForTimeout(2200);
  ok(await page.$$eval('.rrow', e => e.length) > 0, 'offline dobás: az eredmény megjelenik');
  // 3D: a helyi Three.js a gyorsítótárból jön, CDN nélkül
  const t3 = await page.evaluate(async () => { if (!l3GL()) return { skip: true }; await new Promise(r => l3Load(r)); const rs = performance.getEntriesByType('resource').map(e => e.name); return { ready: L3.st === 'ready' && !!window.THREE, local: rs.some(n => /\/vendor\/three\.min\.js/.test(n)), cdn: rs.some(n => /cdn\.jsdelivr/.test(n)) }; });
  ok(t3.skip || (t3.ready && t3.local && !t3.cdn), 'offline 3D: a Three.js a helyi másolatból töltődik be, CDN nélkül' + (t3.skip ? ' (nincs WebGL – kihagyva)' : ''));
  await ctx.setOffline(false);

  // telepítés + offline állapot a Beállításokban
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('#top .brand'); await page.waitForFunction(() => PWA.ready, null, { timeout: 10000 }).catch(() => { });
  await page.evaluate(() => settingsModal()); await page.waitForTimeout(500);
  const sec = await page.$('.set-sec:has(h3:has-text("Telepítés és offline"))');
  ok(!!sec && /Offline használatra kész/.test(await sec.textContent()) && await sec.$('button:has-text("Telepítés a kezdőképernyőre")') !== null, 'Beállítások › Telepítés és offline: gomb + „Offline használatra kész”');
  ok(await sec.$eval('button', b => b.disabled), 'a telepítő gomb inaktív, amíg a böngésző nem kínálja fel');
  await page.evaluate(() => { PWA.dp = { prompt() { }, userChoice: Promise.resolve({ outcome: 'accepted' }) }; });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.evaluate(() => settingsModal()); await page.waitForTimeout(400);
  const btnOn = await page.$('.set-sec:has(h3:has-text("Telepítés és offline")) button:has-text("Telepítés a kezdőképernyőre")');
  ok(btnOn && !(await btnOn.isDisabled()), 'beforeinstallprompt után a gomb aktív');
  await btnOn.click(); await page.waitForTimeout(500);
  ok(await page.evaluate(() => PWA.dp === null) && (await page.textContent('.toast, #toasts, body')).includes('Telepítve'), 'a gomb lefuttatja a telepítést (prompt → elfogadva)');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // állapotsor-szín a kiválasztott megjelenéshez
  await page.evaluate(() => { S.settings.appearance = 'dark'; applyAppearance(); });
  const tc = await page.$$eval('meta[name="theme-color"]', ms => ms.map(m => m.content));
  ok(tc.length === 2 && tc.every(c => c === '#0f0a0c'), 'Sötét megjelenésnél a theme-color sötét (' + tc.join(',') + ')');
  await page.evaluate(() => { S.settings.appearance = 'auto'; applyAppearance(); });
  const tc2 = await page.$$eval('meta[name="theme-color"]', ms => ms.map(m => m.media + '=' + m.content));
  ok(tc2.some(x => /light.*#eee4d6/.test(x)) && tc2.some(x => /dark.*#0f0a0c/.test(x)), 'Automatikus megjelenésnél vissza a világos/sötét pár');

  // frissítés: új lap + új SW → a következő (online) betöltés az újat hozza, a régi gyorsítótár törlődik
  const oldKey = cacheInfo.ks[0];
  over['/index.html'] = idx.replace('</body>', '<!--PWA-V2--></body>');
  over['/sw.js'] = swSrc.replace(/const VER = '[0-9a-f]{10}'/, "const VER = 'v2test0001'");
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForSelector('#top .brand');
  ok(await page.evaluate(() => document.documentElement.outerHTML.includes('PWA-V2')), 'online: a hálózat az első (az új kiadás azonnal látszik)');
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await page.waitForTimeout(2500);
  const ks2 = await page.evaluate(async () => (await caches.keys()).filter(k => /^kockazzunk-core-/.test(k)));
  ok(ks2.length === 1 && ks2[0] === 'kockazzunk-core-v2test0001' && ks2[0] !== oldKey, 'az új SW átvette a helyét, a régi gyorsítótár törölve (' + oldKey + ' → ' + ks2.join(',') + ')');
  await ctx.setOffline(true); await page.reload({ waitUntil: 'domcontentloaded' });
  ok(await page.waitForSelector('#top .brand', { timeout: 8000 }).then(() => true).catch(() => false) && await page.evaluate(() => document.documentElement.outerHTML.includes('PWA-V2')), 'offline az új kiadás van a gyorsítótárban');
  await ctx.setOffline(false);

  // az Artifact-változat (file://, __PWA nélkül): nincs telepítés-szakasz, nincs regisztráció
  const p2 = await ctx.newPage(); await p2.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p2.addInitScript(() => { window.__STARTER = false; try { localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, settings: { seen: true } })); } catch (e) { } });
  await p2.goto('file://' + ART + '#dobas'); await p2.waitForSelector('#top .brand');
  await p2.evaluate(() => settingsModal()); await p2.waitForTimeout(400);
  ok(await p2.evaluate(() => !PWA.on && !document.body.innerText.includes('Telepítés és offline')), 'Artifact-változat: nincs PWA-szakasz a Beállításokban');

  ok(errs.length === 0, 'nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close();
  console.log(fail ? 'HIBA: ' + fail : 'Minden OK'); process.exit(fail ? 1 : 0);
})();
