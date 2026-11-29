// node test/lean.test.js — v17/v18: a „támasztó” dísz (DECOR[típus].lean = {n, ang}) után álló valódi könyvek megdőlnek és nekitámaszkodnak (2D: .lb-slot.lean, 3D: item.ln). v18: jelenleg egy dísz sem használja, a gépezet kikapcsolva is él – a teszt futásidőben a macskára állítja be
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const mk = async (view3d) => {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 800 } }); const page = await ctx.newPage(); page.setDefaultTimeout(120000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor/three.min.js')) }));
    await page.addInitScript(v3 => { window.__MAX_DECOR = 99; window.__STARTER = true; window.__L3_LOWQ = true; try { localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: Object.assign({ seen: true }, v3 ? {} : { view3d: false }) })); } catch (e) { } }, view3d);
    return { page, errs };
  };
  const url = 'file://' + path.resolve('dist/index.html') + '#polc';
  const ANG = Math.atan(0.3);

  /* --- 2D --- */
  { const { page, errs } = await mk(false);
    await page.goto(url); await page.waitForTimeout(900);
    await page.evaluate(() => { S.decor = []; S.shelves.forEach(s => { s.ids = s.ids.filter(i => !isDecorId(i)); }); DECOR['macska'].lean = { n: 4, ang: Math.atan(0.3) }; addDecorSet(DECOR_SETS.find(s => s.parts.some(p => p.type === 'macska')), 0); persist(); drawLibrary(); });
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const row = document.querySelector('.lb-row'); const kids = Array.from(row.children).map(e => ({ deco: e.classList.contains('deco'), lean: e.classList.contains('lean'), ln: e.style.getPropertyValue('--ln') })); return kids; });
    const di = r.findIndex(k => k.deco), leans = r.map((k, i) => k.lean ? i : -1).filter(i => i >= 0);
    ok(di === 0, '2D: a támasztó dísz (macska) a sor elején áll');
    ok(leans.length === 4 && leans[0] === di + 1 && leans[3] === di + 4, '2D: pontosan a dísz utáni 4 könyv dől (' + leans.join(',') + ')');
    ok(leans.every(i => Math.abs(parseFloat(r[i].ln) - ANG * 180 / Math.PI) < 0.2), '2D: a dőlésszög ≈ ' + (ANG * 180 / Math.PI).toFixed(1) + '°');
    ok(!r.slice(di + 5).some(k => k.lean), '2D: az 5. és a további könyvek egyenesen állnak');
    const m = await page.evaluate(() => {
      addDecorSet(DECOR_SETS.find(s => s.parts.some(p => p.type === 'bagoly')), 1);   // leanMap éles esetei: dísz a sor végén / kevés könyv / másik dísz megszakítja a sort
      const bk = S.books.slice(0, 6).map(x => x.id), d = S.decor.find(x => x.type === 'macska').id, d2 = S.decor.find(x => x.type === 'bagoly').id;
      return { end: leanMap([...bk, d]).size, few: leanMap([d, bk[0], bk[1]]).size, interrupted: leanMap([d, bk[0], d2, bk[1], bk[2]]).size };
    });
    ok(m.end === 0, '2D/leanMap: a sor végén álló dísz nem dönt meg semmit');
    ok(m.few === 2, '2D/leanMap: 2 könyv → 2 dől');
    ok(m.interrupted === 1, '2D/leanMap: a következő dísz megszakítja a dőlő sort');
    ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ' → ' + errs[0] : ''));
    await page.context().close(); }

  /* --- 3D --- */
  { const { page, errs } = await mk(true);
    await page.goto(url); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 90000 });
    await page.evaluate(() => { S.decor = []; S.shelves.forEach(s => { s.ids = s.ids.filter(i => !isDecorId(i)); }); DECOR['macska'].lean = { n: 4, ang: Math.atan(0.3) }; addDecorSet(DECOR_SETS.find(s => s.parts.some(p => p.type === 'macska')), 0); persist(); drawLibrary(); });
    await page.waitForFunction('Array.from(L3.items.values()).some(i => i.kind !== "book")', null, { timeout: 90000 }); await page.waitForTimeout(1800);
    const r = await page.evaluate(() => { const sh = S.shelves[0], out = []; sh.ids.forEach(id => { const it = L3.items.get(id); if (it) out.push({ deco: it.kind !== 'book', ln: it.ln || 0, bx: it.bx, w: it.w, tri: 0 }); }); return out; });
    const di = r.findIndex(k => k.deco), lean = r.map((k, i) => !k.deco && Math.abs(k.ln) > 0.05 ? i : -1).filter(i => i >= 0);
    ok(di === 0 && Math.abs(r[0].ln) < 1e-6, '3D: a dísz egyenes, a sor elején');
    ok(lean.length === 4 && lean[0] === 1 && lean[3] === 4, '3D: a dísz utáni 4 könyv dől (' + lean.join(',') + ')');
    ok(lean.every(i => Math.abs(r[i].ln - ANG) < 0.01), '3D: a dőlésszög ≈ ' + ANG.toFixed(3) + ' rad');
    ok(r.slice(5).every(k => Math.abs(k.ln) < 0.01), '3D: az 5. és a további könyvek egyenesen állnak');
    /* a dőlő könyvek egymásra nem hatolnak át: a bal alsó sarkok lépése ≥ szélesség (a lépcső: (w+1)/cos) */
    const gaps = lean.slice(1).map((i, k) => r[i].bx - r[lean[k]].bx - r[lean[k]].w);
    ok(gaps.every(g => g > -0.5), '3D: a dőlő könyvek nem metszik egymást (rések: ' + gaps.map(g => g.toFixed(1)).join(', ') + ')');
    /* a dísznek nincs saját „books” része (a könyvek a polc valódi könyvei) */
    const parts = await page.evaluate(() => { const it = Array.from(L3.items.values()).find(i => i.kind !== 'book'); return it.parts.map(p => p.userData && p.userData.part).filter(Boolean); });
    ok(parts.length > 0 && !parts.includes('books'), '3D: a dísz kattintható részei: ' + Array.from(new Set(parts)).join(','));
    ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ' → ' + errs[0] : ''));
    await page.context().close(); }
  await b.close(); console.log(fails ? fails + ' hiba' : 'minden rendben'); process.exit(fails ? 1 : 0);
})();
