// node test/longpress.test.js <out-prefix>  — v19/v21: hosszú nyomásra (normál nézetben is) két lépcsőben: 0,75 mp → kidől, 1,5 mp → kiugrik és áthelyezhető; a polc reagál (2D + 3D)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const out = process.argv[2] || '/tmp/lp';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const THREE = fs.readFileSync(path.join(__dirname, 'vendor/three.min.js'));
  const url = 'file://' + path.resolve('dist/index.html') + '#polc';
  const mk = async (w, h, o) => {
    o = o || {}; const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!o.touch, isMobile: !!o.touch }); const page = await ctx.newPage(); page.setDefaultTimeout(60000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|ERR_TUNNEL|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: THREE }));
    await page.addInitScript(() => { window.__L3_LOWQ = true; });
    await page.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: Object.assign({ seen: true }, s) })); } } catch (e) { } }, o.settings || {});
    return { page, errs, ctx };
  };
  const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 20000 }).then(() => true, () => false);
  const order = p => p.evaluate(() => JSON.stringify(S.shelves.map(s => s.ids)));

  /* ================= 2D ================= */
  let { page, errs } = await mk(1280, 1800, { settings: { view3d: false } });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.lb-sp'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => !SH.edit), '2D: normál nézet (nem Átrendezés mód)');
  const info = await page.evaluate(() => ({ ids: S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 8), n1: S.shelves[1] ? S.shelves[1].ids.length : 0 }));
  const box = id => page.$eval('.lb-sp[data-id="' + id + '"]', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const A = info.ids[0];

  // gyors kattintás: továbbra is megnyitja a részleteket
  let bb = await box(A); await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up(); await page.waitForTimeout(350);
  ok(await page.$('.lb-modal') != null && !(await page.$('.lb-ghost')), '2D: rövid kattintás → részletek ablak (nincs húzás)');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); await page.waitForTimeout(300);

  // hosszú nyomás → megfogás-jelzés, majd felemelés
  const o0 = await order(page); bb = await box(A);
  await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(300);
  ok(!(await page.$('.lb-slot.lb-tip')) && !(await page.$('.lb-ghost')), '2D: 0,3 mp-nél még nem történik semmi (se kidőlés, se szellem)');
  await page.waitForTimeout(650);
  ok(await page.$('.lb-slot.lb-tip') != null && !(await page.$('.lb-ghost')), '2D: ~0,75 mp után a könyv kidől (lb-tip), még nincs szellem');
  const tipT = await page.evaluate(() => getComputedStyle(document.querySelector('.lb-slot.lb-tip .lb-bk')).transform);
  ok(tipT && tipT !== 'none', '2D: a kidőlt könyv el van döntve: ' + String(tipT).slice(0, 60));
  await page.waitForTimeout(800);
  ok(await page.$('.lb-ghost') != null && await page.$('.lb-gap') != null && !(await page.$('.lb-slot.lb-tip')), '2D: ~1,5 mp után kiugrik és húzható (szellem + rés), normál nézetben is');
  // mozgatás ugyanazon a soron belül egy másik könyv mögé
  const tb = await box(info.ids[4]);
  await page.mouse.move(tb.x + tb.w * 0.75, tb.y + tb.h / 2, { steps: 12 }); await page.waitForTimeout(350);
  const gi = await page.evaluate(() => { const row = document.querySelector('.lb-row'), c = Array.from(row.children); return c.indexOf(row.querySelector('.lb-gap')); });
  ok(gi >= 4, '2D: a rés követi az egeret (hely: ' + gi + ')');
  const lean = await page.evaluate(() => { const g = document.querySelector('.lb-gap'), p = g.previousElementSibling, n = g.nextElementSibling, t = e => e && e.querySelector('.lb-bk') ? getComputedStyle(e.querySelector('.lb-bk')).transform : 'none'; return [t(p), t(n)]; });
  ok(lean.some(t => t && t !== 'none'), '2D: a rés melletti könyvek a rés felé dőlnek: ' + lean.join(' | ').slice(0, 80));
  await page.screenshot({ path: out + '-2d-lift.png', clip: { x: 0, y: 0, width: 1280, height: 700 } });
  await page.mouse.up(); await page.waitForTimeout(500);
  const o1 = await order(page), ix = JSON.parse(o1)[0].indexOf(A);
  ok(o1 !== o0 && ix >= 3, '2D: elengedéskor a helyére ül, átrendeződött (új hely: ' + ix + ')');
  ok(!(await page.$('.lb-modal')) && !(await page.$('.lb-ghost')) && !(await page.$('.lb-gap')), '2D: elengedés után nem nyílik ablak, nincs szellem/rés');
  ok(await page.evaluate(id => { persistNow(); return JSON.parse(localStorage.getItem('kockazzunk.v1')).shelves[0].ids.indexOf(id) >= 0; }, A), '2D: mentve');

  // másik polcra
  const B = JSON.parse(o1)[0][0]; const o2 = o1; bb = await box(B);
  await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(1700);
  const rows = await page.$$('.lb-row'); const r2 = await rows[1].boundingBox();
  await page.mouse.move(r2.x + 80, r2.y + r2.height / 2, { steps: 14 }); await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(500);
  const o3 = JSON.parse(await order(page));
  ok(o3[1].indexOf(B) >= 0 && o3[0].indexOf(B) < 0, '2D: polcok között is áthúzható');
  ok(o3.reduce((n, a) => n + a.length, 0) === JSON.parse(o2).reduce((n, a) => n + a.length, 0), '2D: nincs elveszett/duplázott könyv');

  // korai elmozdulás = nem húzás (görgetés / simán mozgatás)
  const o4 = await order(page); const C = JSON.parse(o4)[0][0]; bb = await box(C);
  await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.move(bb.x + bb.w / 2 + 60, bb.y + bb.h / 2 + 40, { steps: 4 }); await page.waitForTimeout(1900);
  ok(!(await page.$('.lb-ghost')) && !(await page.$('.lb-slot.lb-tip')) && !(await page.$('.lb-slot.lb-press')), '2D: ha a nyomva tartás előtt elmozdulsz, nem indul húzás (és később sem dől ki)');
  await page.mouse.up(); await page.waitForTimeout(300); if (await page.$('.lb-modal')) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); }
  ok(await order(page) === o4, '2D: a korai elmozdulás nem rendezett át semmit');

  // kidőlés után (0,75 mp) elmozdulás: megszakad, a könyv visszaáll, nincs húzás
  bb = await box(C); await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(1000);
  ok(await page.$('.lb-slot.lb-tip') != null, '2D: 1 mp-nél a könyv ki van dőlve');
  await page.mouse.move(bb.x + bb.w / 2 + 50, bb.y + bb.h / 2 + 30, { steps: 4 }); await page.waitForTimeout(1200);
  ok(!(await page.$('.lb-slot.lb-tip')) && !(await page.$('.lb-ghost')), '2D: kidőlés után elmozdulva megszakad (visszaáll, nincs húzás)');
  await page.mouse.up(); await page.waitForTimeout(300); if (await page.$('.lb-modal')) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); }
  ok(await order(page) === o4, '2D: a megszakított hosszú nyomás nem rendezett át semmit');

  // felemelés után Esc → mégse
  bb = await box(C); await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(1700);
  await page.mouse.move(bb.x + 220, bb.y + 20, { steps: 6 }); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(300);
  ok(await order(page) === o4 && !(await page.$('.lb-ghost')), '2D: Esc a felemelés után: semmi sem változik');

  // felemelés mozgatás nélkül, elengedés → a helyén marad, nincs ablak
  bb = await box(C); await page.mouse.move(bb.x + bb.w / 2, bb.y + bb.h / 2); await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up(); await page.waitForTimeout(450);
  ok(await order(page) === o4 && !(await page.$('.lb-modal')), '2D: felemelés + elengedés mozgatás nélkül: marad a helyén, nem nyílik ablak');
  ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await page.context().close();

  /* ================= 2D, érintés ================= */
  ({ page, errs } = await mk(390, 1700, { settings: { view3d: false }, touch: true }));
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.lb-sp'); await page.waitForTimeout(800);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type: type, touchPoints: type === 'touchEnd' ? [] : [{ x: x, y: y, id: 1 }] });
  const t0 = await order(page); const T1 = JSON.parse(t0)[0][0]; const tb1 = await box(T1);
  await touch('touchStart', tb1.x + tb1.w / 2, tb1.y + tb1.h / 2); await page.waitForTimeout(1000);
  ok(await page.$('.lb-slot.lb-tip') != null && !(await page.$('.lb-ghost')), 'érintés: ~0,75 mp után kidől');
  await page.waitForTimeout(800);
  ok(await page.$('.lb-ghost') != null, 'érintés: ~1,5 mp után kiugrik és húzható');
  const rows2 = await page.$$('.lb-row'); const rr = await rows2[1].boundingBox();
  for (let i = 1; i <= 8; i++) { await touch('touchMove', tb1.x + tb1.w / 2 + (rr.x + 100 - tb1.x - tb1.w / 2) * i / 8, tb1.y + tb1.h / 2 + (rr.y + rr.height / 2 - tb1.y - tb1.h / 2) * i / 8); await page.waitForTimeout(40); }
  await page.waitForTimeout(250); const sy = await page.evaluate(() => scrollY); await touch('touchEnd'); await page.waitForTimeout(500);
  const t1 = JSON.parse(await order(page));
  ok(t1[1].indexOf(T1) >= 0, 'érintés: a könyv átkerült a második polcra');
  ok(errs.length === 0, 'érintés: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await page.context().close();

  /* ================= 3D ================= */
  ({ page, errs } = await mk(960, 760));
  await page.goto(url); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 40000 }); await page.waitForTimeout(600);
  const scr = id => page.evaluate(id => { l3Cam(); const it = L3.items.get(id), v = new THREE.Vector3(); it.grp.getWorldPosition(v); v.y += it.h * 0.5; v.project(L3.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, id);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !SH.edit), '3D: normál nézet (nem Átrendezés mód)');
  const ids3 = await page.evaluate(() => S.shelves[0].ids.filter(i => !isDecorId(i)).slice(0, 8)); const P0 = await order(page);
  const a3 = ids3[0];

  // rövid kattintás → ablak
  let pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up(); await page.waitForTimeout(500);
  ok(await page.$('.lb-modal') != null, '3D: rövid kattintás → részletek ablak');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); await page.waitForTimeout(400);

  // hosszú nyomás: megfogás (kijjebb jön), majd felemelés
  pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__ts = { maxScale: 0, prTip: 0 }; const t0 = performance.now(), iv = setInterval(() => { const s = DND.s, T = window.__ts; if (!s) return; if (s.tip && T.tip == null) { T.tip = s.t1 - s.td; T.ht = s.it.ht; } if (!s.on && s.tip) T.prTip = Math.max(T.prTip, s.it.pr || 0); if (s.on) { if (T.on == null) T.on = s.t0 - s.td; T.maxScale = Math.max(T.maxScale, s.it.grp.scale.x); if (performance.now() - t0 > 2600) clearInterval(iv); } }, 15); });
  await page.mouse.down();
  await page.waitForTimeout(350);
  ok(await page.evaluate(() => !!DND.s && !DND.s.tip && !DND.s.on && (L3.items.get(DND.s.id).pr || 0) < 0.05), '3D: 0,35 mp-nél még nem történik semmi (se kidőlés, se felemelés)');
  ok(await until(page, () => DND.s && DND.s.on, null, 15000) && await page.evaluate(() => !SH.edit), '3D: ~1,5 mp után kiugrik és húzható, normál nézetben is');
  await page.waitForTimeout(500);
  const T3 = await page.evaluate(() => window.__ts);
  ok(T3.tip != null && T3.ht === 1, '3D: ~0,75 mp után a könyv kidől (tip jelző, ht = 1) – szoftveres GL-ben lassú képkockák miatt az időzítőkből mérjük');
  ok(T3.tip >= 650 && T3.tip <= 1150, '3D: a kidőlés ideje ≈ 0,75 mp (' + Math.round(T3.tip) + ' ms)');
  ok(T3.on >= 1400 && T3.on <= 2000, '3D: a kiugrás ideje ≈ 1,5 mp (' + Math.round(T3.on) + ' ms)');
  ok(T3.prTip > 1.05, '3D: a kidőlt könyv a kiugrásig egyre feszültebb (pr max ' + T3.prTip.toFixed(2) + ')');
  ok(T3.maxScale > 1.11, '3D: kiugráskor a könyv „felpattan” (legnagyobb méret ' + T3.maxScale.toFixed(2) + '×)');
  const tb3 = await scr(ids3[4]);
  await page.mouse.move(tb3.x + 8, tb3.y, { steps: 14 });
  ok(await until(page, () => DND.s && DND.s.idx >= 3, null, 20000), '3D: a cél-hely követi az egeret (idx ≥ 3)');
  await page.waitForTimeout(700);
  const st = await page.evaluate(() => { const s = DND.s; let lean = 0, moved = 0; L3.items.forEach(it => { if (it.id !== s.id) { lean = Math.max(lean, Math.abs(it.ln || 0)); if (false) moved++; } }); return { lean: lean, mk: !!(s.mk && s.mk.visible), scale: s.it.grp.scale.x, bad: !!s.bad }; });
  ok(st.lean > 0.05, '3D: a rés melletti könyvek a rés felé dőlnek (max dőlés ' + st.lean.toFixed(3) + ' rad)');
  ok(st.mk, '3D: a „hová esik” jelzés látszik a polcon');
  ok(st.scale > 1.03, '3D: a felemelt könyv megnő a kezedben (' + st.scale.toFixed(2) + '×)');
  await page.screenshot({ path: out + '-3d-lift.png' });
  await page.mouse.up(); await until(page, () => !DND.s && L3.anims.length === 0, null, 20000); await page.waitForTimeout(500);
  const P1 = await order(page), ix3 = JSON.parse(P1)[0].indexOf(a3);
  ok(P1 !== P0 && ix3 >= 3, '3D: elengedéskor a helyére ül, átrendeződött (új hely: ' + ix3 + ')');
  ok(!(await page.$('.lb-modal')), '3D: elengedés után nem nyílik ablak');
  ok(await page.evaluate(() => Array.from(L3.items.values()).every(it => Math.abs(it.ln || 0) < 0.02)), '3D: a szomszédok újra egyenesen állnak');
  ok(await page.evaluate(() => { persistNow(); return JSON.parse(localStorage.getItem('kockazzunk.v1')).shelves[0].ids.length > 0; }), '3D: mentve');

  // korai elmozdulás: nem húzás
  pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.waitForTimeout(250); await page.mouse.down(); await page.mouse.move(pa.x + 40, pa.y + 30, { steps: 3 }); await page.waitForTimeout(1900);
  ok(await page.evaluate(() => !DND.s), '3D: ha a nyomva tartás előtt elmozdulsz, nem indul húzás (később sem)');
  await page.mouse.up(); await page.waitForTimeout(400); if (await page.$('.lb-modal')) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); }
  ok(await order(page) === P1, '3D: a korai elmozdulás nem rendezett át semmit');

  // kidőlés után elmozdulva: megszakad, a könyv visszaáll
  pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.waitForTimeout(250); await page.mouse.down();
  ok(await until(page, () => DND.s && DND.s.tip, null, 8000), '3D: a megszakítási próba előtt a könyv kidőlt');
  await page.mouse.move(pa.x + 60, pa.y + 40, { steps: 4 }); await page.waitForTimeout(900);
  ok(await page.evaluate(id => !DND.s && (L3.items.get(id).pr || 0) < 0.05 && !L3.items.get(id).wg, a3), '3D: kidőlés után elmozdulva megszakad (nincs húzás, pr → 0)');
  await page.mouse.up(); await page.waitForTimeout(400); if (await page.$('.lb-modal')) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('.lb-modal')) await page.click('.lb-modal .btn.primary').catch(() => { }); }
  ok(await order(page) === P1, '3D: a megszakított hosszú nyomás nem rendezett át semmit');

  // Esc → a könyv visszatér, a szomszédok kiegyenesednek
  pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.waitForTimeout(250); await page.mouse.down(); await until(page, () => DND.s && DND.s.on, null, 15000);
  const tb4 = await scr(ids3[1]); await page.mouse.move(tb4.x - 40, tb4.y - 20, { steps: 10 }); await page.waitForTimeout(600); await page.keyboard.press('Escape'); await page.mouse.up();
  await until(page, () => !DND.s && L3.anims.length === 0, null, 20000); await page.waitForTimeout(500);
  ok(await order(page) === P1, '3D: Esc a felemelés után: semmi sem változik');
  ok(await page.evaluate(() => Array.from(L3.items.values()).every(it => Math.abs(it.ln || 0) < 0.02 && !it.drag)), '3D: Esc után minden könyv a helyén, egyenesen');

  // másik polcra
  const lastShelfBook = await page.evaluate(() => { const s = S.shelves[S.shelves.length - 1]; return s.ids.filter(i => !isDecorId(i)).slice(-1)[0]; }); const ob = await order(page);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  pa = await scr(a3); await page.mouse.move(pa.x, pa.y); await page.waitForTimeout(250); await page.mouse.down(); await until(page, () => DND.s && DND.s.on, null, 15000);
  const lt = await scr(lastShelfBook); await page.mouse.move(lt.x + 20, lt.y, { steps: 18 });
  ok(await until(page, () => DND.s && DND.s.slot && DND.s.si === S.shelves.length - 1, null, 20000), '3D: másik polcra is vihető');
  await page.waitForTimeout(400); await page.mouse.up(); await until(page, () => !DND.s && L3.anims.length === 0, null, 20000); await page.waitForTimeout(500);
  const ob2 = JSON.parse(await order(page));
  ok(ob2[ob2.length - 1].indexOf(a3) >= 0 && JSON.parse(ob).reduce((n, a) => n + a.length, 0) === ob2.reduce((n, a) => n + a.length, 0), '3D: a könyv a másik polcon van, nincs elveszett/duplázott');
  ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await page.context().close();

  await b.close();
  console.log(fails ? fails + ' HIBA' : 'minden rendben'); process.exit(fails ? 1 : 0);
})();
