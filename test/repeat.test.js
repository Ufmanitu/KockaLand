// node test/repeat.test.js — ismétlés-védelem (motor-súlyozás) + „Megcsináltuk” a naplóban + beállítás
const fs = require('fs'), vm = require('vm'), path = require('path');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  ✗', m); } else console.log('  ✓', m); };

/* ---------- 1) motor (Node, böngésző nélkül) ---------- */
{
  const ctx = vm.createContext({ console, Math });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'engine.js'), 'utf8') + '\nthis.Engine=Engine;', ctx);
  const E = ctx.Engine;
  let seed = 4242; const rng = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const mk = n => ({ id: 'd1', name: 'Kocka', icon: 'dice', enabled: true, role: null, options: E.parseLines(['A', 'B', 'C', 'D'].slice(0, n).join('\n')) });
  const freq = (die, avoid, N) => {
    const c = {}; let nul = 0;
    for (let i = 0; i < N; i++) { const p = E.rollAll([die], {}, {}, { rng, avoid: avoid }); const pk = p[die.id]; if (!pk) { nul++; continue; } c[pk.opt.t] = (c[pk.opt.t] || 0) + 1; }
    const o = { nul }; Object.keys(c).forEach(k => { o[k] = c[k] / N; }); return o;
  };
  const it = t => ({ d: 'd1', n: 'Kocka', i: 'dice', t, f: '' });
  const ent = (t, extra) => Object.assign({ id: Math.random() + '', ts: 1, tid: 'x', items: [it(t)] }, extra || {});
  const die = mk(4), N = 3000;

  const m0 = E.avoidMap([]);
  ok(m0.size === 0 && m0.get('d1', 'A') === 1 && m0.text('A') === 1, 'üres napló: minden szorzó 1');
  const m1 = E.avoidMap([ent('A'), ent('B'), ent('C'), ent('D'), ent('E'), ent('F'), ent('G'), ent('H'), ent('I'), ent('J'), ent('K'), ent('L'), ent('M'), ent('N'), ent('O'), ent('P')]);
  ok(m1.get('d1', 'A') === 0.3 && m1.get('d1', 'C') === 0.3 && m1.get('d1', 'D') === 0.55 && m1.get('d1', 'H') === 0.55 && m1.get('d1', 'I') === 0.8 && m1.get('d1', 'O') === 0.8 && m1.get('d1', 'P') === 1, 'szorzók a dobás korával: 3× 0,3 · 5× 0,55 · 7× 0,8 · utána 1');
  ok(m1.get('d2', 'A') === 1 && m1.text('A') === 0.3, 'a kulcs kocka+szöveg; a könyv-ág csak szöveg szerint keres');
  const m2 = E.avoidMap([ent('A', { done: 5 }), ent('B')]);
  ok(m2.get('d1', 'A') === 0.12 && m2.get('d1', 'B') === 0.3, 'a „megcsináltuk” bejegyzés ×0,12, és nem számít bele a „nemrég” sorrendbe');
  const m3 = E.avoidMap([ent('A'), ent('A'), ent('A'), ent('A', { done: 1 })]);
  ok(m3.get('d1', 'A') === 0.06, 'a szorzó alja 0,06 (nincs kizárás)');

  const f0 = freq(die, null, N);
  ok(f0.nul === 0 && ['A', 'B', 'C', 'D'].every(k => f0[k] > 0.2 && f0[k] < 0.3), 'védelem nélkül egyenletes (A ' + f0.A.toFixed(3) + ')');
  const f1 = freq(die, E.avoidMap([ent('A'), ent('A'), ent('A')]), N);
  ok(f1.A < 0.06 && f1.A > 0.004 && ['B', 'C', 'D'].every(k => f1[k] > 0.28), 'a legutóbbi 3 dobásban szereplő „A” ritka, de nem kizárt (A ' + f1.A.toFixed(3) + ')');
  const f2 = freq(die, E.avoidMap([ent('A', { done: 1 })]), N);
  ok(f2.A < 0.07 && f2.A > 0.005, 'a megcsinált „A” ≈ 4% (A ' + f2.A.toFixed(3) + ')');
  const f3 = freq(die, E.avoidMap([ent('x1'), ent('x2'), ent('x3'), ent('x4'), ent('A')]), N);
  ok(f3.A > 0.1 && f3.A < 0.2, 'az 5. legutóbbi ×0,55 → közepesen ritka (A ' + f3.A.toFixed(3) + ')');
  const all = E.avoidMap(['A', 'B', 'C', 'D'].map(t => ent(t, { done: 1 })));
  const f4 = freq(die, all, N);
  ok(f4.nul === 0 && ['A', 'B', 'C', 'D'].every(k => f4[k] > 0.15 && f4[k] < 0.35), 'ha minden opció „nemrég volt”, marad választék, nincs üres dobás');
  const one = mk(1), f5 = freq(one, E.avoidMap([ent('A'), ent('A'), ent('A')]), 100);
  ok(f5.nul === 0 && f5.A === 1, 'egyetlen opciós kockánál is mindig kijön');

  // könyv-ág
  const bks = [{ id: '1', title: 'X', author: 'a', status: 'olvasatlan' }, { id: '2', title: 'Y', author: 'b', status: 'olvasatlan' }, { id: '3', title: 'Z', author: 'c', status: 'olvasatlan' }];
  const cnt = {}, avoidB = E.avoidMap([ent('X – a'), ent('X – a')]);
  for (let i = 0; i < 2000; i++) { const r = E.pickBook([], {}, { books: bks, rng, avoid: avoidB }, rng); const k = r.opt.book.title; cnt[k] = (cnt[k] || 0) + 1; }
  ok(cnt.X / 2000 < 0.1 && cnt.Y / 2000 > 0.4 && cnt.Z / 2000 > 0.4, 'a nemrég kihúzott könyv is ritkább (X ' + (cnt.X / 2000).toFixed(3) + ')');
  const cnt2 = {}; for (let i = 0; i < 1500; i++) { const k = E.pickBook([], {}, { books: bks, rng }, rng).opt.book.title; cnt2[k] = (cnt2[k] || 0) + 1; }
  ok(['X', 'Y', 'Z'].every(k => cnt2[k] / 1500 > 0.28), 'védelem nélkül a könyvválasztás egyenletes');
}

/* ---------- 2) felület ---------- */
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED/.test(m.text())) errs.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.addInitScript(() => { window.__STARTER = false; window.__L3_LOWQ = true; try { localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, settings: { seen: true, view3d: false } })); } catch (e) { } });
  await page.goto('file://' + path.resolve('dist/index.html') + '#dobas'); await page.waitForTimeout(1200);

  // a valódi téma kockáján: a legutóbbi 3 dobásban szereplő opció ritkább
  const r = await page.evaluate(() => {
    const t = S.themes.find(x => x.id === 'randi'), die = t.dice.find(d => d.enabled && d.options.length > 3), opt = die.options[0];
    const mkEntry = (o, extra) => Object.assign({ id: Engine.uid(), ts: Date.now(), tid: t.id, tn: t.name, te: t.emoji, items: [{ d: die.id, n: die.name, i: die.icon, t: o.t, f: '' }], p: {}, fav: false }, extra || {});
    const dice = t.dice.filter(d => d.enabled);
    const run = n => { let c = 0; for (let i = 0; i < n; i++) { const p = Engine.rollAll(dice, {}, {}, engineCtx()); if (p[die.id] && p[die.id].opt.t === opt.t) c++; } return c / n; };
    S.settings.avoidRepeat = false; S.history = [mkEntry(opt), mkEntry(opt), mkEntry(opt)]; const off = run(500), ctxOff = engineCtx().avoid;
    delete S.settings.avoidRepeat; const on = run(500), ctxOn = engineCtx().avoid;
    S.history = [mkEntry(opt, { done: Date.now() })]; const done = run(500);
    return { off, on, done, ctxOff: ctxOff, ctxOnOk: !!ctxOn && ctxOn.size > 0, n: die.options.length, base: 1 / die.options.length };
  });
  ok(r.ctxOff === null && r.ctxOnOk, 'engineCtx: a védelem alapból be van kapcsolva, a beállítással kikapcsolható');
  ok(r.off > r.base * 0.5 && r.on < r.off * 0.5 && r.on < 0.1, 'randi kocka: védelem nélkül ' + r.off.toFixed(3) + ', védelemmel ' + r.on.toFixed(3));
  ok(r.done < r.off * 0.5, 'megcsinált opció: ' + r.done.toFixed(3));

  // napló: Megcsináltuk
  await page.evaluate(() => { S.history = []; persist(); });
  await page.keyboard.press('Space'); await page.waitForTimeout(2300);
  await page.evaluate(() => go('naplo')); await page.waitForTimeout(500);
  await page.click('.log-tabs .chip:has-text("Előzmények")'); await page.waitForTimeout(300);
  ok(await page.$$eval('.log-card', e => e.length) >= 1 && await page.$('.log-card .btn:has-text("Megcsináltuk")') !== null, 'napló: minden kártyán ott a „Megcsináltuk” gomb');
  await page.click('.log-card .btn:has-text("Megcsináltuk")'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!S.history[0].done) && await page.$('.log-card.done .lc-done') !== null, 'jelölés után: done időbélyeg + zöld jelvény');
  ok(await page.$eval('.log-tabs .chip:has-text("Megcsináltuk")', e => /\(1\)/.test(e.textContent)), 'a „Megcsináltuk (1)” fül számol');
  await page.click('.log-tabs .chip:has-text("Megcsináltuk")'); await page.waitForTimeout(300);
  ok(await page.$$eval('.log-card', e => e.length) === 1, 'a Megcsináltuk fülön 1 kártya');
  // megmarad a törlés és az 80-as vágás után
  await page.evaluate(() => { const d = S.history[0]; S.history = []; for (let i = 0; i < 90; i++) S.history.push({ id: 'h' + i, ts: i, tid: 'randi', tn: 'Randi', te: '💞', items: [{ d: 'x', n: 'x', i: 'dice', t: 't' + i, f: '' }], p: {}, fav: false }); d.ts = 0; S.history.push(d); });
  await page.evaluate(() => { P.entry = null; const t = curTheme(); recordHistory(t, true); });
  ok(await page.evaluate(() => S.history.some(e => e.done) && S.history.filter(e => !e.fav && !e.done).length <= 81), 'a megcsinált bejegyzés nem kopik ki az 80-as limitből');
  await page.evaluate(() => { clearHistory(); });
  ok(await page.evaluate(() => S.history.length > 0 && S.history.every(e => e.fav || e.done)), 'az előzmények törlése megtartja a megcsináltakat');
  await page.evaluate(() => { go('naplo'); }); await page.waitForTimeout(300); await page.click('.log-tabs .chip:has-text("Megcsináltuk")'); await page.waitForTimeout(200);
  await page.click('.log-card .btn:has-text("Mégsem csináltuk")'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !S.history.some(e => e.done)), 'a „Mégsem csináltuk” visszavonja a jelölést');

  // beállítás + súgó
  await page.evaluate(() => settingsModal()); await page.waitForTimeout(400);
  const cb = await page.$('.set-row:has-text("Ismétlés-védelem") input');
  ok(cb && await cb.isChecked(), 'Beállítások › Dobás › Ismétlés-védelem alapból be van kapcsolva');
  await cb.click({ force: true }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => S.settings.avoidRepeat === false && engineCtx().avoid === null), 'kikapcsolva: avoidRepeat=false, nincs védelem');
  await cb.click({ force: true }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => S.settings.avoidRepeat === undefined && !!engineCtx().avoid), 'visszakapcsolva: az alapérték (nincs külön mentett kulcs)');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { go('sugo'); }); await page.waitForTimeout(500);
  ok((await page.textContent('#view')).includes('Ne ismétlődjön'), 'a Súgó leírja az ismétlés-védelmet');
  ok(errs.length === 0, 'nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(fail ? 'HIBA: ' + fail : 'Minden OK'); process.exit(fail ? 1 : 0);
})();
