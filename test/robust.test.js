// node test/robust.test.js  — v22: (1) a lassúság-őr nem számolja a húzást, a régi „megtanult” fokozat eldobódik; (2) elveszett felengedés után nem ragad be a húzás-állapot (2D + 3D, érintés);
//   (3) remegés-tűrés; (4) a polcokon nincs szövegkijelölés / helyi menü; (5) díszek eltávolítása: Díszek ablak lista + Átrendezés mód kattintás
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const THREE = fs.readFileSync(path.join(__dirname, 'vendor/three.min.js'));
  const url = 'file://' + path.resolve('dist/index.html') + '#polc';
  const mk = async (w, h, st) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const page = await ctx.newPage(); page.setDefaultTimeout(60000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: THREE }));
    await page.addInitScript(() => { window.__L3_LOWQ = true; window.__STARTER = true; });
    await page.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: Object.assign({ seen: true }, s || {}) })); } } catch (e) { } }, st || null);
    return { page, errs };
  };
  const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 20000 }).then(() => true, () => false);
  // szintetikus mutató-esemény: a valódi ujj/egér kiesését (elveszett pointerup) is ki tudjuk váltani
  const pe = (page, type, o) => page.evaluate(([type, o]) => { const tgt = type === 'pointerdown' ? document.elementFromPoint(o.x, o.y) : window; if (!tgt) return false; tgt.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: o.x, clientY: o.y, pointerId: o.id, pointerType: o.type || 'touch', isPrimary: o.primary !== false, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 })); return true; }, [type, o]);

  /* ================= 3D ================= */
  let { page, errs } = await mk(960, 760);
  await page.goto(url); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 40000 }); await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400);
  const scr = id => page.evaluate(id => { l3Cam(); const it = L3.items.get(id), v = new THREE.Vector3(); it.grp.getWorldPosition(v); v.y += it.h * 0.5; v.project(L3.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, id);
  const ids = await page.evaluate(() => S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 8)); const [A, B] = ids;

  // (1) lassúság-őr
  await page.evaluate(() => { L3.lowq = false; L3.deg = 0; L3.slow = 0; L3.pf = null; });   // a teszt maga hajtja a képkocka-időket (nem a lassú szoftveres GL)
  const feed = (n, dtms) => page.evaluate(([n, dtms]) => { let t = 1000; for (let i = 0; i < n; i++) { t += dtms; l3Perf(t); } return { deg: L3.deg, slow: L3.slow || 0 }; }, [n, dtms]);
  let pA = await scr(A); await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 3, type: 'mouse' });
  ok(await page.evaluate(() => !!DND.s), '3D: a nyomás él (DND.s)');
  let r = await feed(120, 55); ok(r.deg === 0 && r.slow === 0, '3D: nyomva tartás közben a lassú képkockák nem vesznek vissza a minőségből (deg ' + r.deg + ', slow ' + r.slow + ')');
  await pe(page, 'pointerup', { x: pA.x, y: pA.y, id: 3, type: 'mouse' }); await until(page, () => !DND.s && !DND.fin, null, 8000);
  r = await feed(120, 55); ok(r.deg >= 1, '3D: húzás nélkül a lassúság-őr továbbra is működik (deg ' + r.deg + ')');
  await page.evaluate(() => { L3.deg = 0; L3.slow = 0; L3.pf = null; L3.lowq = true; });
  const dg = await page.evaluate(() => { l3SaveDeg(0); localStorage.setItem('kockazzunk.l3deg', JSON.stringify({ d: 1, t: Date.now() })); const a = l3LoadDeg(), old = localStorage.getItem('kockazzunk.l3deg'); l3SaveDeg(1); const b2 = l3LoadDeg(); l3SaveDeg(0); return { a, old, b2, now: localStorage.getItem('kockazzunk.l3deg2') }; });
  ok(dg.a === 0 && dg.old === null && dg.b2 === 1 && dg.now === null, '3D: a régi (v19–v21) megtanult fokozat eldobódik, az újé működik (' + JSON.stringify(dg) + ')');

  // (2) elveszett felengedés: érintés, első ujj lenyomva, nincs pointerup
  pA = await scr(A); const pB = await scr(B);
  await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 5 });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A), '3D érintés: az első lenyomás él');
  await pe(page, 'pointerdown', { x: pB.x, y: pB.y, id: 6, primary: false });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A), '3D érintés: a második ujj nem fog meg újat (nem elsődleges)');
  await pe(page, 'pointerdown', { x: pB.x, y: pB.y, id: 7 });
  ok(await page.evaluate(id => DND.s && DND.s.id === id && DND.s.pid === 7, B), '3D érintés: új elsődleges lenyomás a beragadt régi helyett új nyomást indít');
  await pe(page, 'pointerup', { x: pB.x, y: pB.y, id: 7 }); await until(page, () => !DND.s && !DND.fin, null, 8000);
  // húzás közben veszett el a felengedés
  pA = await scr(A); await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 8 });
  ok(await until(page, () => DND.s && DND.s.on, null, 15000), '3D érintés: 1,5 mp nyomva tartás után a könyv húzható');
  const sp = await page.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids)));
  await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 9 });   // az előző ujj felengedése elveszett
  ok(await until(page, () => !DND.s, null, 8000), '3D érintés: új elsődleges lenyomásra a beragadt húzás lezárul');
  ok(await until(page, () => !DND.fin && L3.anims.length === 0, null, 15000), '3D érintés: a lezárás befejeződik (nem ragad be a lerakás)');
  ok(await page.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids))) === sp, '3D érintés: a beragadt húzás a régi helyre tér vissza (a sorrend nem változott)');
  ok(await page.evaluate(() => !document.documentElement.classList.contains('dragging') && !DND.dragged), '3D érintés: nem marad „dragging” állapot');
  pA = await scr(A); await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 10 });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A), '3D érintés: a következő nyomás újra működik');
  await pe(page, 'pointerup', { x: pA.x, y: pA.y, id: 10 }); await until(page, () => !DND.s && !DND.fin, null, 8000);

  // (3) remegés-tűrés: egér 12 px (régen 9 px-nél megszakadt), érintés 15 px
  pA = await scr(A); await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 11, type: 'mouse' }); await pe(page, 'pointermove', { x: pA.x + 12, y: pA.y, id: 11, type: 'mouse' });
  ok(await page.evaluate(() => !!DND.s), '3D egér: 12 px elmozdulás még belefér a nyomva tartásba');
  ok(await until(page, () => DND.s && DND.s.on, null, 15000), '3D egér: remegés mellett is kiugrik és húzható');
  await pe(page, 'pointerup', { x: pA.x + 12, y: pA.y, id: 11, type: 'mouse' }); await until(page, () => !DND.s && !DND.fin && L3.anims.length === 0, null, 15000);
  pA = await scr(A); await pe(page, 'pointerdown', { x: pA.x, y: pA.y, id: 12 }); await pe(page, 'pointermove', { x: pA.x + 15, y: pA.y, id: 12 });
  ok(await page.evaluate(() => !!DND.s), '3D érintés: 15 px elmozdulás még belefér');
  await pe(page, 'pointermove', { x: pA.x + 30, y: pA.y, id: 12 });
  ok(await page.evaluate(() => !DND.s), '3D érintés: 30 px elmozdulás megszakítja a nyomást (görgetés)');

  // (4) nincs szövegkijelölés / helyi menü a polcokon, a beviteli mezők épek
  const cm = await page.evaluate(() => { const f = document.querySelector('.lb-frame'), q = document.querySelector('#lb-q'); const a = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); f.dispatchEvent(a); const c = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); q.dispatchEvent(c); const cs = getComputedStyle(document.querySelector('.lb-shelves')); return { shelf: a.defaultPrevented, input: c.defaultPrevented, us: cs.userSelect || cs.webkitUserSelect, tc: cs.webkitTouchCallout }; });
  ok(cm.shelf && !cm.input && cm.us === 'none', '3D: helyi menü és szövegkijelölés letiltva a polcokon, a keresőmezőn nem (' + JSON.stringify(cm) + ')');

  // (5) díszek eltávolítása – Díszek ablak lista
  const nDec = await page.evaluate(() => S.decor.length);
  await page.click('button:has-text("Díszek")'); await page.waitForTimeout(400);
  ok((await page.$$('.dc-modal .dc-outrow')).length === nDec && nDec > 0, 'Díszek ablak: minden kint lévő dísz sorban, „Levétel” gombbal (' + nDec + ')');
  await page.click('.dc-modal .dc-outrow >> nth=0 >> button:has-text("Levétel")'); await page.waitForTimeout(600);
  ok(await page.evaluate(() => S.decor.length) === nDec - 1 && (await page.$$('.dc-modal .dc-outrow')).length === nDec - 1, 'Díszek ablak: a Levétel leveszi a díszt, a lista frissül');
  ok(await page.evaluate(() => S.shelves.every(s => s.ids.every(i => !isDecorId(i) || !!decorById(i)))), 'Díszek ablak: a polcokon nem marad árva dísz-azonosító');
  await page.click('.toast button:has-text("Visszavonás")'); await page.waitForTimeout(600);
  ok(await page.evaluate(() => S.decor.length) === nDec && (await page.$$('.dc-modal .dc-outrow')).length === nDec, 'Díszek ablak: a Visszavonás visszateszi, a lista frissül');
  await page.click('.dc-modal .btn.primary:has-text("Kész")'); await page.waitForTimeout(400);

  // Átrendezés mód: dísz megkattintása → ablak → Eltávolítás (egérrel, 3D)
  await page.evaluate(() => { SH.edit = true; drawLibrary(); }); await page.waitForTimeout(900); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  const did = await page.evaluate(() => S.shelves.map(s => s.ids.filter(isDecorId)).flat()[0]); const pD = await scr(did);
  await page.mouse.move(pD.x, pD.y); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(500);
  ok(!!(await page.$('.modal button:has-text("Eltávolítás")')), 'Átrendezés mód (3D): a díszre kattintva megnyílik az ablak az Eltávolítás gombbal');
  await page.click('.modal button:has-text("Eltávolítás")'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => S.decor.length) === nDec - 1, 'Átrendezés mód (3D): az Eltávolítás leveszi a díszt');
  ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await page.context().close();

  /* ================= 2D ================= */
  ({ page, errs } = await mk(960, 900, { view3d: false }));
  await page.goto(url); await page.waitForSelector('.lb-sp', { timeout: 20000 }); await page.waitForTimeout(600);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  const c2 = id => page.evaluate(id => { const e = document.querySelector('.lb-sp[data-id="' + id + '"]'); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, id);
  const ids2 = await page.evaluate(() => S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 6)); const [A2, B2] = ids2;
  let q = await c2(A2); const qb = await c2(B2); q = await c2(A2);
  await pe(page, 'pointerdown', { x: q.x, y: q.y, id: 5 });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A2), '2D érintés: az első lenyomás él');
  const qb2 = await c2(B2); const qa = await c2(A2);
  await pe(page, 'pointerdown', { x: qb2.x, y: qb2.y, id: 6, primary: false });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A2), '2D érintés: a második ujj nem fog meg újat');
  await pe(page, 'pointerup', { x: qa.x, y: qa.y, id: 5 }); await page.waitForTimeout(200);
  q = await c2(A2); await pe(page, 'pointerdown', { x: q.x, y: q.y, id: 8 });
  ok(await until(page, () => DND.s && DND.s.on, null, 8000), '2D érintés: 1,5 mp nyomva tartás után húzható');
  const sp2 = await page.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids)));
  await pe(page, 'pointerdown', { x: q.x, y: q.y, id: 9 });   // az előző ujj felengedése elveszett
  ok(await until(page, () => !DND.s, null, 5000), '2D érintés: új elsődleges lenyomásra a beragadt húzás lezárul');
  await until(page, () => !DND.fin && !document.querySelector('.lb-ghost'), null, 8000);
  ok(await page.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids))) === sp2 && await page.evaluate(() => !document.querySelector('.lb-ghost') && !document.querySelector('.lb-gap') && !document.documentElement.classList.contains('dragging')), '2D érintés: sorrend változatlan, nincs szellem/rés/„dragging”');
  q = await c2(A2); await pe(page, 'pointerdown', { x: q.x, y: q.y, id: 10 });
  ok(await page.evaluate(id => DND.s && DND.s.id === id, A2), '2D érintés: a következő nyomás újra működik');
  await pe(page, 'pointerup', { x: q.x, y: q.y, id: 10 }); await page.waitForTimeout(300);
  q = await c2(A2); await pe(page, 'pointerdown', { x: q.x, y: q.y, id: 11, type: 'mouse' }); await pe(page, 'pointermove', { x: q.x + 12, y: q.y, id: 11, type: 'mouse' });
  ok(await page.evaluate(() => !!DND.s), '2D egér: 12 px elmozdulás még belefér a nyomva tartásba');
  await pe(page, 'pointerup', { x: q.x + 12, y: q.y, id: 11, type: 'mouse' }); await page.waitForTimeout(300);
  ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await page.context().close();
  await b.close();
  console.log(fails ? fails + ' HIBA' : 'minden rendben'); process.exitCode = fails ? 1 : 0;
})();
