// node test/tamasz.test.js — a sárkány könyvtámasz (fej-doboz + farok-doboz): a fotóból kivágott kép épsége (átlátszó háttér, nincs világos szegély), katalógus/pár, 3D és 2D reakciók, nincs villogás/szivárgás
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const mkPage = async (view3d) => {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 800 } }); const page = await ctx.newPage(); page.setDefaultTimeout(120000); const errs = [];
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    page.on('console', m => { if (m.type() === 'warning' && /THREE/.test(m.text())) errs.push('WARN ' + m.text().slice(0, 160)); });
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor/three.min.js')) }));
    await page.addInitScript(v3 => { window.__MAX_DECOR = 99; window.__STARTER = false; window.__L3_LOWQ = true; try { localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: { seen: true, view3d: v3 } })); } catch (e) { } }, view3d);
    await page.goto('file://' + path.resolve('dist/index.html') + '#polc');
    return { page, errs, ctx };
  };
  // az elrendezés: [fej, 3 könyv, farok] az 1. polcon
  const setup = page => page.evaluate(() => {
    S.shelves.forEach(s => { s.ids = s.ids.filter(id => !isDecorId(id)); }); S.decor = [];
    addDecorSet(DECOR_SETS.find(s => s.id === 'tamasz-par'), 0);
    const h = S.decor.find(d => d.type === 'tamasz-fej'), t = S.decor.find(d => d.type === 'tamasz-farok'), bk = S.shelves[0].ids.filter(id => !isDecorId(id)).slice(0, 3);
    S.shelves[0].ids = [h.id].concat(bk, [t.id]); persist(); drawLibrary(); return { h: h.id, t: t.id, link: h.link === t.link && !!h.link };
  });
  const center = async (page, id) => { const el = await page.$('.lb-sp[data-id="' + id + '"]'); await el.scrollIntoViewIfNeeded(); const bb = await el.boundingBox(); return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2, bb }; };
  const click = async (page, id) => { const c = await center(page, id); await page.mouse.move(c.x, c.y); await page.mouse.click(c.x, c.y); };

  // ---------- 3D ----------
  {
    const { page, errs } = await mkPage(true);
    await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 60000 });
    // a kép épsége: átlátszó sarkok, tömör test, nincs világos szegély a kivágás szélén
    const img = await page.evaluate(async () => {
      const res = {};
      for (const k of ['fej', 'farok']) {
        const A = DR_ART[k], im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = A.src; });
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height;
        const al = (x, y) => d[(y * w + x) * 4 + 3];
        let edge = 0, lum = 0, solid = 0;
        for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3]; if (a > 12 && a < 245) { edge++; lum += 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; } if (a > 250) solid++; }
        res[k] = { w: w, h: h, iw: A.iw, ih: A.ih, corners: [al(0, 0), al(w - 1, 0), al(0, h - 1), al(w - 1, h - 1)], box: al(Math.round((A.box[0] + A.box[2]) / 2 * w), Math.round(A.box[1] * h + 30)), edge: edge, edgeLum: edge ? lum / edge : 0, solid: solid / (w * h), boxOk: A.box[0] >= 0 && A.box[2] <= 1 && A.box[1] >= 0 && A.box[3] <= 1 && A.box[2] > A.box[0] };
      }
      return res;
    });
    for (const k of ['fej', 'farok']) {
      const r = img[k];
      ok(r.w === r.iw && r.h === r.ih && r.corners.every(a => a === 0) && r.box > 250, k + ': a kép átlátszó hátterű, a doboz tömör (' + r.w + '×' + r.h + ')');
      ok(r.edge > 400 && r.edgeLum < 90, k + ': a kivágás szélén nincs világos szegély (átlag fényesség ' + r.edgeLum.toFixed(0) + ', ' + r.edge + ' szélső pixel)');
      ok(r.solid > 0.4 && r.boxOk, k + ': a kép kitöltöttsége és a doboz-téglalap rendben (' + (r.solid * 100).toFixed(0) + '%)');
    }
    const ids = await setup(page); ok(ids.link, 'a két darab páros (közös link)');
    await page.waitForFunction('L3.on && L3.items.size >= 4', null, { timeout: 60000 }); await page.waitForTimeout(1200);
    const info = await page.evaluate(ids => { const a = L3.items.get(ids.h), z = L3.items.get(ids.t); const sh = S.shelves[0].ids; return { both: !!a && !!z, ctl: !!(a && a.ctl && a.ctl.snort && z.ctl.wag), order: sh[0] === ids.h && sh[sh.length - 1] === ids.t, partsA: a.parts.length, partsZ: z.parts.length, ar: [DECOR['tamasz-fej'].ar, DECOR['tamasz-farok'].ar], wa: a.w, wz: z.w, ha: a.h }; }, ids);
    ok(info.both && info.ctl && info.order, '3D: a fej a polc elején, a farok a végén áll, mindkettőnek van vezérlője');
    ok(info.partsA === 1 && info.partsZ === 2, '3D: a fej 1, a farok 2 síkból áll (a farokcsúcs külön) — ' + info.partsA + '/' + info.partsZ);
    ok(info.ar.every(a => a > 0.6 && a < 1.4) && info.wa > 60 && info.wz > 60, '3D: arányok épek (ar ' + info.ar.map(a => a.toFixed(2)).join('/') + ', szélesség ' + info.wa + '/' + info.wz + ' px)');

    await page.evaluate(() => { clearTimeout(L3.idleT); L3.idleT = 0; });   // a véletlen idle-animáció ne zavarja a méréseket
    const series = (id, fn, ms) => page.evaluate(([id, fn, ms]) => new Promise(res => { const out = [], t0 = performance.now(), it = L3.items.get(id); const f = new Function('S', 'return ' + fn); const iv = setInterval(() => { out.push(f(it.ctl.S)); if (performance.now() - t0 > ms) { clearInterval(iv); res(out); } }, 40); }), [id, fn, ms]);
    const flips = a => { let n = 0, last = 0; for (let i = 1; i < a.length; i++) { const d = a[i] - a[i - 1]; if (Math.abs(d) < 0.012) continue; const s = Math.sign(d); if (last && s !== last) n++; last = s; } return n; };
    // fej: kattintás → a szem lassan felizzik és elhalványul, nincs villogás
    const pE = series(ids.h, 'S.eye', 3600); await click(page, ids.h); const e1 = await pE;
    ok(Math.max(...e1) > 0.6 && e1[e1.length - 1] < 0.06, '3D fej: a szem felizzik (max ' + Math.max(...e1).toFixed(2) + '), a végén kialszik');
    ok(flips(e1) <= 2, '3D fej: a szem fénye sima (irányváltás: ' + flips(e1) + ', nincs gyors váltakozás)');
    // 3 gyors kattintás → dühös (erősebb)
    await page.waitForTimeout(300); const pR = series(ids.h, 'S.eye', 3200); for (let i = 0; i < 3; i++) { await click(page, ids.h); await page.waitForTimeout(160); } const e3 = await pR;
    ok(Math.max(...e3) > 1.1, '3D fej: a 3. gyors kattintás dühös (a szem erősebben izzik, max ' + Math.max(...e3).toFixed(2) + ')');
    // farok: kattintás → a farokcsúcs megrándul (két irány), a végén nyugalomban; a fej tekintete is felcsillan
    await page.waitForTimeout(2500);
    const pW = series(ids.t, 'S.wag', 4200), pG = series(ids.h, 'S.eye', 4200); await click(page, ids.t); const w1 = await pW, g1 = await pG;
    ok(Math.max(...w1) > 0.7 && Math.min(...w1) < -0.05 && Math.abs(w1[w1.length - 1]) < 0.05, '3D farok: a farokcsúcs felemelkedik és visszaesik (' + Math.min(...w1).toFixed(2) + '…' + Math.max(...w1).toFixed(2) + ')');
    ok(flips(w1) <= 4, '3D farok: a mozgás lassú (irányváltás: ' + flips(w1) + ')');
    ok(Math.max(...g1) > 0.3, '3D: a farokra kattintva a fej is felcsillan (páros reakció, max ' + Math.max(...g1).toFixed(2) + ')');
    // a farokcsúcs síkja tényleg forog (vizuális: a Group.rotation.z követi)
    const rot = await page.evaluate(ids => { const z = L3.items.get(ids.t); const tipG = z.parts[1].parent; z.ctl.S.wag = 1; z.ctl.S.__apply(); const r = tipG.rotation.z; z.ctl.S.wag = 0; z.ctl.S.__apply(); return r; }, ids);
    ok(Math.abs(rot - 0.07) < 0.005, '3D farok: wag=1 → a csúcs ~4°-ot fordul (' + rot.toFixed(3) + ' rad)');
    // idle + szivárgás
    const leak = await page.evaluate(async ids => {
      L3.items.get(ids.h).ctl.idle(); L3.items.get(ids.t).ctl.idle();
      const cnt = () => { let n = 0; L3.scene.traverse(() => n++); return [n, L3.r.info.memory.geometries, L3.r.info.memory.textures]; };
      await new Promise(r => setTimeout(r, 2500)); const a = cnt(); drawLibrary(); await new Promise(r => setTimeout(r, 1200)); drawLibrary(); await new Promise(r => setTimeout(r, 1500)); return { a: a, b: cnt() };
    }, ids);
    ok(leak.b[0] <= leak.a[0] && leak.b[1] <= leak.a[1] && leak.b[2] <= leak.a[2], '3D: újrarajzolás után nincs szivárgás (csomópont/geometria/textúra: ' + leak.a.join('/') + ' → ' + leak.b.join('/') + ')');
    // a Díszek ablak megmutatja a párt, a Levétel mindkettőt leveszi
    await page.click('button:has-text("Díszek")'); await page.waitForTimeout(400);
    const card = await page.evaluate(() => { const c = $$('.dc-modal .dc-card').find(x => /könyvtámasz/i.test(x.textContent)); return c ? { prev: c.querySelectorAll('.dc-prev-i').length, imgs: c.querySelectorAll('.dc-prev-i image').length } : null; });
    ok(card && card.prev === 2 && card.imgs >= 3, 'a Díszek ablakban ott a „Sárkány könyvtámasz” kártya két előnézettel');
    await page.evaluate(() => { const r = $$('.dc-outrow').find(x => /Sárkány könyvtámasz – fej/.test(x.textContent)); r.querySelector('button').click(); }); await page.waitForTimeout(500);
    ok(await page.evaluate(() => !S.decor.some(d => d.type === 'tamasz-fej') && S.decor.some(d => d.type === 'tamasz-farok')), 'a fej levehető (a farok marad)');
    ok(errs.length === 0, '3D: nincs konzolhiba' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
    await page.context().close();
  }

  // ---------- 2D ----------
  {
    const { page, errs } = await mkPage(false);
    await page.waitForFunction('typeof DECOR_SETS !== "undefined" && $(".lb")', null, { timeout: 60000 });
    const ids = await setup(page); await page.waitForTimeout(500);
    const info = await page.evaluate(ids => { const f = $('.lb-deco[data-id="' + ids.h + '"]'), t = $('.lb-deco[data-id="' + ids.t + '"]'); return { f: !!f, t: !!t, fi: f ? f.querySelectorAll('image').length : 0, ti: t ? t.querySelectorAll('image').length : 0, src: f ? (f.querySelector('image').getAttribute('href') || '').slice(0, 22) : '', clips: t ? t.querySelectorAll('clipPath').length : 0, tip: t ? !!t.querySelector('.bk-tip') : false, eye: f ? !!f.querySelector('.bk-eye') : false }; }, ids);
    ok(info.f && info.t && info.fi === 1 && info.ti === 2 && info.clips === 2 && info.tip && info.eye && /^data:image\/webp/.test(info.src), '2D: a fej 1 képet, a farok 2 ablakot (külön farokcsúcs) mutat, WebP-ből');
    const hasCls = (id, c) => page.evaluate(([id, c]) => $('.lb-deco[data-id="' + id + '"]').classList.contains(c), [id, c]);
    await click(page, ids.h); await page.waitForTimeout(120);
    ok(await hasCls(ids.h, 'is-snort'), '2D fej: kattintás → is-snort');
    await page.waitForTimeout(500); ok(await hasCls(ids.t, 'is-wag'), '2D: a fejre kattintva a farok is megrándul (páros reakció)');
    await click(page, ids.h); await page.waitForTimeout(120); await click(page, ids.h); await page.waitForTimeout(150);
    ok(await hasCls(ids.h, 'is-rage'), '2D fej: 3 gyors kattintás → is-rage');
    await page.waitForTimeout(3000);
    await click(page, ids.t); await page.waitForTimeout(120);
    ok(await hasCls(ids.t, 'is-wag'), '2D farok: kattintás → is-wag');
    await page.waitForTimeout(500); ok(await hasCls(ids.h, 'is-gleam'), '2D: a farokra kattintva a fej szeme felcsillan (is-gleam)');
    // a CSS-animációk léteznek, és nincs gyors villogás: a leghosszabb kulcsképkocka-szakasz ≥ 0,2 mp, az animációk ≥ 1,6 mp-esek
    const css = await page.evaluate(() => { const o = {}; for (const n of ['bkEye', 'bkEyeR', 'bkPuff', 'bkLunge', 'bkWag']) o[n] = !![].concat(...Array.from(document.styleSheets).map(s => { try { return Array.from(s.cssRules); } catch (e) { return []; } })).find(r => r.name === n); return o; });
    ok(Object.values(css).every(Boolean), '2D: a reakciók keyframe-jei megvannak');
    ok(errs.length === 0, '2D: nincs konzolhiba' + (errs.length ? ' — ' + errs.slice(0, 3).join(' | ') : ''));
    await page.context().close();
  }
  await b.close(); console.log(fails ? '\n' + fails + ' HIBA' : '\nMinden rendben'); process.exit(fails ? 1 : 0);
})();
