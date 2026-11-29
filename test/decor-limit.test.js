// node test/decor-limit.test.js — v18: a díszeknek nincs darabszám-korlátja (MAX_DECOR/decorLeft/trimDecor kikerült): a régi mentés díszei a v12 jelzővel egyszer lekerülnek, utána bármennyi dísz marad és rakható ki (akár ugyanaz többször), a modal „Kirakom” gombokat és a kint lévők számát mutatja; gyenge GPU-n is minden dísz áll
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const mk = async (w, hgt, init) => {
    const ctx = await b.newContext({ viewport: { width: w, height: hgt } }); const page = await ctx.newPage(); page.setDefaultTimeout(120000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor/three.min.js')) }));
    await page.addInitScript(init => { if (init.weak != null) window.__L3_WEAK = init.weak; try { if (!localStorage.getItem('kockazzunk.v1')) { localStorage.setItem('kockazzunk.v1', JSON.stringify(init.save || { v: 1, themes: [], settings: { seen: true, tourDone: true, view3d: !!init.v3 } })); } } catch (e) { } }, init);
    return { page, errs };
  };
  const url = 'file://' + path.resolve('dist/index.html') + '#polc';
  const ready = 'typeof S !== "undefined" && S && Array.isArray(S.decor) && S.shelves && S.shelves.length';

  /* --- 2D nézet --- */
  let { page, errs } = await mk(1280, 1000, { v3: false });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(ready); await page.waitForTimeout(700);
  ok(await page.evaluate(() => typeof MAX_DECOR === 'undefined' && typeof decorLeft === 'undefined' && typeof trimDecor === 'undefined' && S.decor.length === 0), 'induláskor nincs dísz, és nincs darabszám-korlát (MAX_DECOR, decorLeft, trimDecor nincs)');

  await page.context().close();
  // a „mentéseket” az init-script adja a dokumentum indulásakor (nincs írás+újratöltés közti localStorage-verseny)
  const base = decors => ({ v: 1, themes: [{ id: 'randi', name: 'Randi', emoji: '🎲', color: '#9a2f46', dice: [] }], books: [], shelves: [{ id: 's1', name: 'Polc', ids: decors.map(d => d.id) }, { id: 's2', name: 'Polc 2', ids: [] }], decor: decors, settings: { seen: true, tourDone: true, view3d: false, libV: 99, palV: 99 }, ui: { themeId: 'randi', view: 'polc' }, history: [], rolls: {} });
  const mkD = types => types.map((t, i) => ({ id: 'd_t' + i, type: t }));
  // régi mentés (decor12 jelző nélkül) 3 díszszel: egyszer mindet levesszük, a jelző beáll (a v12 törlés megmaradt)
  const legacy3 = base(mkD(['macska', 'bagoly', 'noveny']));
  ({ page, errs } = await mk(1280, 1000, { v3: false, save: legacy3 }));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const toastP = page.waitForFunction(() => Array.from(document.querySelectorAll('.toast')).some(t => /lekerültek/.test(t.textContent) && /bármennyit/.test(t.textContent)), null, { timeout: 15000, polling: 'raf' }).then(() => true, () => false);   // a toast 2,6 s-ig él → már a betöltéstől figyeljük
  await page.waitForFunction(ready); await page.waitForTimeout(1200);
  const w1 = await page.evaluate(() => ({ n: S.decor.length, onShelves: S.shelves.reduce((a, s) => a + s.ids.filter(isDecorId).length, 0), flag: !!S.settings.decor12, saved: JSON.parse(localStorage.getItem(STORE_KEY)).decor.length }));
  ok(w1.n === 0 && w1.onShelves === 0 && w1.flag && w1.saved === 0, 'v12 egyszeri törlés: ' + JSON.stringify(w1));
  ok(await toastP, 'üzenet a levett díszekről („bármennyit felrakhatsz”)');
  await page.context().close();

  // a jelző után 8 dísz a mentésben → betöltéskor mind marad, árva id nincs, nincs levágás-üzenet
  const save8 = base(mkD(['macska', 'bagoly', 'noveny', 'szellem', 'lampas', 'uveg-var', 'uveg-rozsa', 'uveg-kard'])); save8.settings.decor12 = true;
  ({ page, errs } = await mk(1280, 1000, { v3: false, save: save8 }));
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(ready); await page.waitForTimeout(1200);
  const tr = await page.evaluate(() => ({ n: S.decor.length, onShelves: S.shelves.reduce((a, s) => a + s.ids.filter(isDecorId).length, 0), orphan: S.shelves.some(s => s.ids.some(id => isDecorId(id) && !decorById(id))), toast: Array.from(document.querySelectorAll('.toast')).some(t => /Egyszerre csak/.test(t.textContent)) }));
  ok(tr.n === 8 && tr.onShelves === 8 && !tr.orphan && !tr.toast, 'betöltéskor mind a 8 dísz marad: ' + JSON.stringify(tr));
  ok((await page.$$('.lb-deco')).length === 8, 'mind a 8 dísz megjelenik a polcokon');
  ok(await page.evaluate(() => JSON.parse(localStorage.getItem(STORE_KEY)).decor.length === 8), 'a mentés érintetlen (8 dísz)');

  // bármennyi hozzáadható, semmi nem cserélődik; ugyanaz a dísz többször is kitehető
  const many = await page.evaluate(() => {
    S.decor = []; S.shelves.forEach(x => { x.ids = x.ids.filter(id => !isDecorId(id)); });
    const sets = DECOR_SETS.slice(); let n = 0, firstId = null;
    for (let r = 0; r < 3; r++) sets.forEach((st, i) => { addDecorSet(st, (i + r) % S.shelves.length); n += st.parts.length; if (!firstId) firstId = S.decor[0].id; });
    return { want: n, n: S.decor.length, onShelves: S.shelves.reduce((x, s) => x + s.ids.filter(isDecorId).length, 0), keptFirst: !!decorById(firstId), sets: sets.length };
  });
  ok(many.n === many.want && many.onShelves === many.want && many.keptFirst && many.sets >= 9, 'mind a ' + many.sets + ' készlet háromszor is kirakva (' + many.n + ' dísz), a legrégebbi sem cserélődik');
  // mind a három üvegablak-lámpa egyszerre kitehető
  const lamps = await page.evaluate(() => {
    S.decor = []; S.shelves.forEach(x => { x.ids = x.ids.filter(id => !isDecorId(id)); });
    ['uveg-var', 'uveg-rozsa', 'uveg-kard'].forEach((id, i) => { const st = DECOR_SETS.find(s => s.id === id); addDecorSet(st, i % S.shelves.length); });
    return { types: S.decor.map(d => d.type).join(), onShelves: S.shelves.reduce((x, s) => x + s.ids.filter(isDecorId).length, 0) };
  });
  ok(lamps.types === 'uveg-var,uveg-rozsa,uveg-kard' && lamps.onShelves === 3, 'mind a 3 lámpa egyszerre a polcon: ' + JSON.stringify(lamps));

  // modal: a számláló szövege + a gombok felirata mindig „Kirakom”, nincs „x/3”, nincs csere
  await page.evaluate(() => decorModal()); await page.waitForSelector('.dc-count');
  const cnt = await page.$eval('.dc-count', e => e.textContent);
  ok(/Most kint van \(3\)/.test(cnt) && !/\/\s*3/.test(cnt) && !/cserél/.test(cnt), 'a modal a kint lévők számát mondja, korlát nélkül: ' + cnt.slice(0, 90));
  ok(await page.$$eval('.dc-card button', bs => bs.length > 0 && bs.every(x => /Kirakom/.test(x.textContent) && !/Csere/.test(x.textContent))), 'a gombok felirata mindig „Kirakom”');
  await page.evaluate(() => { document.querySelectorAll('.modal-back').forEach(m => m.remove()); S.decor.slice().forEach(d => removeDecor(d.id)); });
  await page.evaluate(() => decorModal()); await page.waitForSelector('.dc-count');
  ok(/bármennyit kirakhatsz/.test(await page.$eval('.dc-count', e => e.textContent)), 'üres polcnál: „bármennyit kirakhatsz”');
  await page.evaluate(() => { document.querySelectorAll('.modal-back').forEach(m => m.remove()); });
  ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await page.context().close();

  /* --- gyenge GPU: alacsonyabb fokozat, MSAA nélkül; díszek 3D-ben és laposan --- */
  ({ page, errs } = await mk(1100, 760, { v3: true, weak: true }));
  await page.addInitScript(() => { window.__STARTER = true; });
  await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 90000 });
  const w = await page.evaluate(() => ({ weak: L3.weak, deg: L3.deg, aa: L3.r.getContextAttributes().antialias, pr: L3.r.getPixelRatio(), sm: L3.key.shadow.mapSize.x, nd: Array.from(L3.items.values()).filter(i => i.kind === 'decor').length }));
  ok(w.weak === true && w.deg >= 1 && w.aa === false && w.pr <= 1 && w.sm <= 1024, 'gyenge GPU: fokozat ' + w.deg + ', MSAA nélkül, felbontás ' + w.pr + '×, árnyék ' + w.sm);
  ok(w.nd === 6, 'a 3D polcon a teljes kezdő készlet áll, gyenge GPU-n is (nincs darabszám-vágás): ' + w.nd);
  const f = await page.evaluate(async () => { const n3 = Array.from(L3.items.values()).filter(i => i.kind === 'decor').length; S.settings.flatDecor = true; drawLibrary(); await new Promise(r => setTimeout(r, 2500)); return { n3, nFlat: Array.from(L3.items.values()).filter(i => i.kind === 'decor').length }; });
  ok(f.nFlat === f.n3, 'lapos díszek: ugyanannyi dísz marad (' + f.nFlat + ')');
  ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' HIBA' : 'minden rendben'); process.exit(fails ? 1 : 0);
})();
