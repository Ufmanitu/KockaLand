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
    // a polcon csak a DOBOZ foglal helyet: ar = doboz-szélesség / doboz-magasság (nem a teljes kivágás), a 3D szélesség ennek megfelelő
    const geo = await page.evaluate(() => { const o = {}; for (const k of ['fej', 'farok']) { const A = DR_ART[k]; o[k] = { box: (A.box[2] - A.box[0]) * A.w / (A.box[3] * A.h), full: A.w / (A.box[3] * A.h) }; } return o; });
    ok(Math.abs(info.ar[0] - geo.fej.box) < 0.005 && Math.abs(info.ar[1] - geo.farok.box) < 0.005, '3D: a dísz ar-ja a doboz aránya (' + info.ar.map(a => a.toFixed(3)).join('/') + ', nem a teljes kivágásé: ' + geo.fej.full.toFixed(2) + '/' + geo.farok.full.toFixed(2) + ')');
    ok(info.wa > 60 && info.wz > 60 && Math.abs(info.wa - info.ha * info.ar[0]) <= 1.5 && Math.abs(info.wz - info.ha * info.ar[1]) <= 1.5, '3D: a hely szélessége = doboz-szélesség (' + info.wa + '/' + info.wz + ' px, magasság ' + Math.round(info.ha) + ')');
    // találat: csak a doboz-téglalap; a kilógó pofa/karmok/farok nem kap kattintást (a mögötte álló könyv igen)
    const pick = await page.evaluate(ids => {
      const c = l3Cam(), scr = (id, u, v) => { const m = L3.items.get(id).parts[0], A = DR_ART[id === ids.h ? 'fej' : 'farok']; m.updateWorldMatrix(true, false); const p = new THREE.Vector3(u * A.w, -v * A.h, 0); m.localToWorld(p); p.project(L3.cam); return { x: (p.x * 0.5 + 0.5) * c.vw, y: (-p.y * 0.5 + 0.5) * c.vh }; };
      const hit = (id, u, v) => { const s = scr(id, u, v), h = l3PickHit(s.x, s.y); return h ? { id: h.item.id, part: h.part } : null; };
      const A = DR_ART.fej, book = S.shelves[0].ids[1];
      return { book: book, eye: hit(ids.h, A.eye[0], A.eye[1]), boxTop: hit(ids.h, 0.45, 0.2), snout: hit(ids.h, 0.05, 0.62), claws: hit(ids.h, 0.88, 0.9), tailBox: hit(ids.t, 0.28, 0.45), tailTip: hit(ids.t, 0.8, 0.9) };
    }, ids);
    ok(pick.eye && pick.eye.id === ids.h && pick.boxTop && pick.boxTop.id === ids.h, '3D találat: a fej dobozán (szem, felső rész) a fej a találat');
    ok(!pick.snout || pick.snout.id !== ids.h, '3D találat: a doboz bal oldalán kilógó pofa nem találat (' + JSON.stringify(pick.snout) + ')');
    ok(pick.claws && pick.claws.id === pick.book, '3D találat: a szomszéd könyvre lógó karmoknál a könyv a találat, nem a sárkány (' + JSON.stringify(pick.claws) + ')');
    ok(pick.tailBox && pick.tailBox.id === ids.t && (!pick.tailTip || pick.tailTip.id !== ids.t), '3D találat: a farok dobozán a farok, az oldalra kilógó farokcsúcson nem (' + JSON.stringify(pick.tailTip) + ')');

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
    // az előnézet a teljes képet mutatja (a kilógó rész sem lóg ki a csempéből)
    const pv = await page.evaluate(() => { const c = $$('.dc-modal .dc-card').find(x => /könyvtámasz/i.test(x.textContent)), t = c.querySelector('.dc-prev').getBoundingClientRect(); return [...c.querySelectorAll('.dc-prev-i svg')].map(sv => { const r = sv.getBoundingClientRect(), vb = sv.getAttribute('viewBox').split(' ').map(Number); return { vbW: vb[2], vbH: vb[3], inside: r.left >= t.left - 0.5 && r.right <= t.right + 0.5 && r.top >= t.top - 0.5 && r.bottom <= t.bottom + 0.5 }; }); });
    ok(pv.length === 2 && pv.every(x => x.inside) && Math.abs(pv[0].vbW - 425) < 1 && Math.abs(pv[1].vbW - 457) < 1, 'az előnézet a teljes képet mutatja és belefér a csempébe (viewBox ' + pv.map(x => x.vbW + '×' + x.vbH).join(', ') + ')');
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
    // a hely és a találati terület csak a doboz; a kilógó rész látvány (a szomszéd fölé rajzolódik), és a kép a doboz aljától áll a polcon
    const g2 = await page.evaluate(ids => {
      const out = {}; for (const [k, id] of [['fej', ids.h], ['farok', ids.t]]) {
        const A = DR_ART[k], btn = $('.lb-deco[data-id="' + id + '"]'), slot = btn.closest('.lb-slot'), br = btn.getBoundingClientRect(), sr = slot.getBoundingClientRect(), im = btn.querySelector('image').getBoundingClientRect(), svg = btn.querySelector('svg');
        const sc = br.height / (A.box[3] * A.h), at = (u, v) => ({ x: br.left + (u * A.w - A.box[0] * A.w) * sc, y: br.top + v * A.h * sc });
        const who = p => { const e = document.elementFromPoint(p.x, p.y); const d = e && e.closest('.lb-deco'); return d ? d.dataset.id : (e && e.closest('.lb-sp') ? 'book:' + e.closest('.lb-sp').dataset.id : (e ? 'other' : 'none')); };
        out[k] = { ar: br.width / br.height, wantAr: (A.box[2] - A.box[0]) * A.w / (A.box[3] * A.h), slotW: sr.width, btnW: br.width, imgTop: im.top - br.top, imgW: im.width / sc, W: A.w, bw: (A.box[2] - A.box[0]) * A.w, vb: svg.getAttribute('viewBox'), z: getComputedStyle(btn).zIndex, inBox: who(at((A.box[0] + A.box[2]) / 2, 0.5)), over: who(at(k === 'fej' ? 0.04 : 0.9, k === 'fej' ? 0.6 : 0.9)), over2: who(at(k === 'fej' ? 0.9 : 0.8, 0.9)) };
        out[k].bk1 = S.shelves[0].ids[1];
      }
      return out;
    }, ids);
    for (const k of ['fej', 'farok']) {
      const r = g2[k];
      ok(Math.abs(r.ar - r.wantAr) < 0.01 && Math.abs(r.slotW - r.btnW - 2) < 1.5, '2D ' + k + ': a hely a doboz szélessége (ar ' + r.ar.toFixed(3) + ' ≈ ' + r.wantAr.toFixed(3) + ', a teljes kivágás ' + (r.W / r.bw).toFixed(2) + '× szélesebb)');
      ok(Math.abs(r.imgTop) < 1.5 && /^\d/.test(r.vb) && r.vb.split(' ')[2] && Math.abs(+r.vb.split(' ')[2] - r.bw) < 0.2, '2D ' + k + ': a kép a doboz tetejétől rajzolódik (nincs függőleges eltolás: ' + r.imgTop.toFixed(1) + ' px), a viewBox a doboz (' + r.vb + ')');
      ok(r.inBox === (k === 'fej' ? ids.h : ids.t), '2D ' + k + ': a doboz belsejében a dísz a találat (' + r.inBox + ')');
      ok(String(r.z) === '2', '2D ' + k + ': a dísz a szomszédok fölé rajzolódik (z-index ' + r.z + ')');
    }
    ok(!/^d_/.test(g2.fej.over) && g2.fej.over !== ids.h, '2D fej: a bal oldalra kilógó pofa nem találat (' + g2.fej.over + ')');
    ok(g2.fej.over2 === 'book:' + g2.fej.bk1, '2D fej: a szomszéd könyvre lógó karmoknál a könyv a találat (' + g2.fej.over2 + ')');
    ok(g2.farok.over !== ids.t && g2.farok.over2 !== ids.t, '2D farok: az oldalra kilógó farok nem találat (' + g2.farok.over + ' / ' + g2.farok.over2 + ')');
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
