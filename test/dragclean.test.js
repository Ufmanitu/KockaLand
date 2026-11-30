// node test/dragclean.test.js  — v20: húzás utáni takarítás. Nem maradhat „árva” (kettős) könyv a jelenetben, újrafogás a lerakás alatt, átméretezés/ablakvesztés húzás közben (2D + 3D)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const THREE = fs.readFileSync(path.join(__dirname, 'vendor/three.min.js'));
  const url = 'file://' + path.resolve('dist/index.html') + '#polc';
  const mk = async (w, h) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage(); page.setDefaultTimeout(60000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: THREE }));
    await page.addInitScript(() => { window.__L3_LOWQ = true; });
    await page.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: { seen: true } })); } } catch (e) { } });
    return { page, errs };
  };
  const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 20000 }).then(() => true, () => false);
  const order = p => p.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids)));
  const settled = p => until(p, () => !DND.s && !DND.fin && L3.anims.length === 0, null, 20000);

  /* ================= 3D ================= */
  let { page, errs } = await mk(960, 760);
  await page.goto(url); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 40000 }); await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400);
  const scr = id => page.evaluate(id => { l3Cam(); const it = L3.items.get(id), v = new THREE.Vector3(); it.grp.getWorldPosition(v); v.y += it.h * 0.5; v.project(L3.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, id);
  // árva = olyan hálóelem a jelenetben, amelyik nem a mostani elemekhez tartozik (régi, eldobott példány)
  const ghosts = () => page.evaluate(() => { let n = 0, stale = 0; L3.scene.traverse(o => { const it = o.userData && o.userData.item; if (it) { n++; if (L3.items.get(it.id) !== it) stale++; } }); const orphanGrp = Array.from(L3.items.values()).filter(it => it.grp.parent === L3.scene).length; return { n, pick: L3.pick.length, stale, orphanGrp }; });
  const ids = await page.evaluate(() => S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 9)); const A = ids[0];
  const lift = async (id, hold) => { const p = await scr(id); await page.mouse.move(p.x, p.y); await page.waitForTimeout(250); await page.mouse.down(); await until(page, () => DND.s && DND.s.on, null, 15000); };
  const dropAt = async (id, dx) => { const t = await scr(id); await page.mouse.move(t.x + (dx || 8), t.y, { steps: 12 }); await page.waitForTimeout(500); await page.mouse.up(); await settled(page); await page.waitForTimeout(250); };

  let g = await ghosts(); ok(g.stale === 0 && g.orphanGrp === 0, '3D: induláskor nincs árva példány (' + JSON.stringify(g) + ')');
  await lift(A); await dropAt(ids[4], 8);
  g = await ghosts(); ok(g.stale === 0 && g.orphanGrp === 0, '3D: egy húzás után nincs árva (kettős) könyv a jelenetben (' + JSON.stringify(g) + ')');
  const o1 = JSON.parse(await order(page))[0]; ok(o1.indexOf(A) >= 3, '3D: a könyv átkerült (hely: ' + o1.indexOf(A) + ')');
  // v20b: lerakás után a könyv nyugodtan áll – nem dől ki magától (az egér nem mozdult; eddig a visszaadott fókusz kidöntötte)
  await page.waitForTimeout(700);
  const rest = await page.evaluate(id => { const it = L3.items.get(id); return { foc: !!L3.foc, ht: it.ht, hv: +it.hv.toFixed(3), rx: +it.grp.rotation.x.toFixed(3), ae: document.activeElement && document.activeElement.className || '' }; }, A);
  ok(!rest.foc && rest.ht === 0 && rest.hv < 0.02 && rest.rx < 0.02, '3D: lerakás után a könyv magától nem dől ki (' + JSON.stringify(rest) + ')');
  // ugyanazt a könyvet újra felemelve a régi helyén nem maradhat másolat
  await lift(A);
  g = await ghosts(); ok(g.stale === 0, '3D: másodszor felemelve sincs másolat a régi helyén (' + JSON.stringify(g) + ')');
  await dropAt(ids[1], 6); g = await ghosts();
  ok(g.stale === 0 && g.orphanGrp === 0, '3D: a második lerakás után sem keletkezik második példány (' + JSON.stringify(g) + ')');
  const cnt = await page.evaluate(() => { const a = {}; S.shelves.forEach(s => s.ids.forEach(i => { a[i] = (a[i] || 0) + 1; })); return Object.values(a).filter(n => n > 1).length; });
  ok(cnt === 0, '3D: a mentett polcokon nincs duplázott azonosító');

  // gyors újrafogás a lerakás animációja alatt
  const ob = await order(page); const B = ids[2], C = ids[5];
  await lift(B); const tc = await scr(ids[6]); await page.mouse.move(tc.x + 8, tc.y, { steps: 10 }); await page.waitForTimeout(400); await page.mouse.up();
  const pc = await scr(C); await page.mouse.move(pc.x, pc.y); await page.mouse.down();   // azonnal újra megfogunk (a lerakás még tart)
  await until(page, () => DND.s && DND.s.on, null, 15000); const tgt = await scr(ids[0]); await page.mouse.move(tgt.x + 6, tgt.y, { steps: 10 }); await page.waitForTimeout(500); await page.mouse.up(); await settled(page); await page.waitForTimeout(300);
  g = await ghosts(); ok(g.stale === 0 && g.orphanGrp === 0, '3D: gyors újrafogás a lerakás alatt sem hagy árva példányt (' + JSON.stringify(g) + ')');
  const tot = o => JSON.parse(o).reduce((n, a) => n + a.length, 0); const oc = await order(page);
  ok(tot(oc) === tot(ob) && new Set(JSON.parse(oc).flat()).size === tot(oc), '3D: újrafogás után sincs elveszett/duplázott azonosító');

  // átméretezés húzás közben: nem épülhet újra a polc a kéz alatt
  await lift(A); const itBefore = await page.evaluate(() => DND.s.it === L3.items.get(DND.s.id));
  await page.setViewportSize({ width: 900, height: 760 }); await page.waitForTimeout(700);
  const mid = await page.evaluate(() => ({ on: !!(DND.s && DND.s.on), same: !!DND.s && DND.s.it === L3.items.get(DND.s.id) }));
  ok(itBefore && mid.on && mid.same, '3D: átméretezés közben a húzás megmarad, a polc nem épül újra a könyv alól (' + JSON.stringify(mid) + ')');
  await dropAt(ids[3], 6); await page.waitForTimeout(500); g = await ghosts();
  ok(g.stale === 0 && g.orphanGrp === 0, '3D: átméretezés + lerakás után nincs árva példány (' + JSON.stringify(g) + ')');
  ok(await page.evaluate(() => !DND.s && !document.documentElement.classList.contains('dragging')), '3D: a húzás állapota letisztult');

  // látszólag „elveszett” felengedés: az egér gombja már fel van engedve, de pointerup nem érkezett
  const oBefore = await order(page);
  await lift(A);
  await page.evaluate(() => { const s = DND.s; window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', pointerId: s.pid, buttons: 0, clientX: s.x + 5, clientY: s.y, bubbles: true })); });
  ok(await until(page, () => !DND.s, null, 8000), '3D: ha a gomb már fel van engedve (elveszett pointerup), a könyv nem marad a kézben');
  await page.mouse.up(); await settled(page); g = await ghosts(); ok(g.stale === 0 && g.orphanGrp === 0, '3D: elveszett pointerup után sincs árva példány (' + JSON.stringify(g) + ')');
  // ablak elvesztése (alt-tab) húzás közben → mégse
  const o2 = await order(page); await lift(B);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  ok(await until(page, () => !DND.s, null, 8000), '3D: az ablak elvesztésekor a húzás véget ér');
  await settled(page); await page.waitForTimeout(300); g = await ghosts();
  ok(g.stale === 0 && await order(page) === o2, '3D: blur után minden a helyén van, nincs árva példány (' + JSON.stringify(g) + ')');
  // második ujj / másik mutató nem szakíthatja félbe a húzást
  await lift(C);
  await page.evaluate(() => { const s = DND.s; window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: (s.pid || 1) + 7, bubbles: true })); });
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => !!(DND.s && DND.s.on)), '3D: másik mutató felengedése nem fejezi be a húzást');
  await page.mouse.up(); await settled(page);
  ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));

  /* ================= 2D ================= */
  ({ page, errs } = await mk(1280, 1800));
  await page.addInitScript(() => { try { const k = 'kockazzunk.v1', v = JSON.parse(localStorage.getItem(k) || '{}'); v.settings = Object.assign({}, v.settings, { view3d: false }); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.lb-sp'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => !document.querySelector('.lb.l3')), '2D: 2D nézet aktív');
  const i2 = await page.evaluate(() => S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 8));
  const box = id => page.$eval('.lb-sp[data-id="' + id + '"]', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const o2d = await order(page);
  let p = await box(i2[0]); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1700);
  let t = await box(i2[4]); await page.mouse.move(t.x + 6, t.y, { steps: 10 }); await page.waitForTimeout(300); await page.mouse.up();
  await page.waitForTimeout(60);   // a lerakás animációja még tart…
  p = await box(i2[2]); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1700);
  t = await box(i2[6]); await page.mouse.move(t.x + 6, t.y, { steps: 10 }); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(600);
  const d2 = await page.evaluate(() => { const l = Array.from(document.querySelectorAll('.lb-sp')).map(e => e.dataset.id); return { dup: l.length - new Set(l).size, ghost: document.querySelectorAll('.lb-ghost').length, gap: document.querySelectorAll('.lb-gap').length, src: document.querySelectorAll('.lb-src').length, press: document.querySelectorAll('.lb-press').length, dnd: !!DND.s, cls: document.documentElement.classList.contains('dragging') }; });
  ok(d2.dup === 0 && d2.ghost === 0 && d2.gap === 0 && d2.src === 0 && d2.press === 0 && !d2.dnd && !d2.cls, '2D: gyors újrafogás a lerakás alatt: nincs kettős/szellem/rés (' + JSON.stringify(d2) + ')');
  const fv = await page.evaluate(() => { const a = document.activeElement; return { lb: !!(a && a.classList && a.classList.contains('lb-sp')), fv: !!(a && a.matches && a.matches(':focus-visible') && a.classList.contains('lb-sp')) }; });
  ok(!fv.fv, '2D: lerakás után a könyv nem kap fókusz-kiemelést (nem dől ki magától) (' + JSON.stringify(fv) + ')');
  const oN = JSON.parse(await order(page)); ok(oN.flat().length === JSON.parse(o2d).flat().length && new Set(oN.flat()).size === oN.flat().length, '2D: nincs elveszett/duplázott azonosító');
  // elveszett pointerup / blur
  p = await box(i2[1]); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1700);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  ok(await until(page, () => !DND.s, null, 8000), '2D: blur → a húzás véget ér');
  await page.mouse.up(); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !document.querySelector('.lb-ghost') && !document.querySelector('.lb-gap') && !document.querySelector('.lb-src')), '2D: blur után nincs szellem/rés');
  p = await box(i2[3]); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.waitForTimeout(1700);
  await page.evaluate(() => { const s = DND.s; window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', pointerId: s.pid, buttons: 0, clientX: s.x + 4, clientY: s.y, bubbles: true })); });
  ok(await until(page, () => !DND.s, null, 8000), '2D: elveszett pointerup (buttons=0) → a könyv nem marad a kézben');
  await page.mouse.up(); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !document.querySelector('.lb-ghost') && !document.querySelector('.lb-gap')), '2D: nincs szellem/rés');
  ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));

  await b.close();
  console.log(fails ? ('\n' + fails + ' HIBA') : '\nMind OK'); process.exit(fails ? 1 : 0);
})();
