// node test/nookcalm.test.js — v23: a 3D mini szoba fotószenzitív-biztos: semmi sem villog (fény/láng/fényfüzér ≤ ±~10% / 0,33 mp), a kattintás-reakciók szelídek (nincs szikra/csillám), az idő-alapú animáció képkockasebességtől független,
// a tapéta puha (nincs éles, kis, nagy kontrasztú minta), a macska helyett kutya van, az óra valós időt mutat és kattintásra körbefut (ugyanoda ér vissza)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let fails = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'HIBA ') + m); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 900, height: 720 } }); const page = await ctx.newPage(); page.setDefaultTimeout(120000); const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(m.text())) errs.push(m.text()); }); page.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/build\/three\.min\.js/, r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'vendor/three.min.js')) }));
  await page.addInitScript(() => { window.__MAX_DECOR = 99; window.__STARTER = true; window.__L3_LOWQ = true; try { localStorage.setItem('kockazzunk.v1', JSON.stringify({ v: 1, themes: [], settings: { seen: true } })); } catch (e) { } });
  await page.goto('file://' + path.resolve('dist/index.html') + '#polc'); await page.waitForFunction('typeof L3 !== "undefined" && L3.on && L3.items.size > 0', null, { timeout: 60000 });

  const R = await page.evaluate(() => {
    const out = {}, kinds = [], orig = drParticle; drParticle = (p, k, pos, o) => { kinds.push(k); };   // a részecskéket nem rajzoljuk, csak számoljuk
    const rm = nkRoom('zoom', { d: {} }), ctl = rm.ctl, S = rm.S, L = rm.L;
    out.parts = {}; rm.parts.forEach(m => { const p = m.userData.part; out.parts[p] = (out.parts[p] || 0) + 1; });
    const flick = []; rm.g.traverse(o => { if (o.isSprite && o.userData.base) flick.push(o); }); const bulbs = []; rm.g.traverse(o => { if (o.isSprite && !o.userData.base && o.material.blending === THREE.AdditiveBlending) bulbs.push(o); });
    out.n = { flick: flick.length, bulbs: bulbs.length, lights: Object.keys(L).length };
    const sample = () => ({ fire: L.fire ? L.fire.intensity : 1, fl: flick.reduce((a, s) => a + s.material.opacity * s.scale.x * s.scale.x, 0), bu: bulbs.reduce((a, s) => a + (s.visible ? s.material.opacity : 0), 0), sh: rm.M.shade.emissiveIntensity, lamp: L.lamp ? L.lamp.intensity : 1 });
    const DT = 1 / 60, W = 20;   // 20 képkocka = 0,33 mp
    const worst = ser => { let w = 0; for (const k in ser[0]) { const v = ser.map(s => s[k]); for (let i = 0; i + W < v.length; i++) { const win = v.slice(i, i + W + 1), mx = Math.max.apply(null, win), mn = Math.min.apply(null, win); w = Math.max(w, (mx - mn) / (mx || 1)); } } return w; };
    const run = (act, secs) => {   // a képkockákat kézzel léptetjük (zoom: tick minden képkockán, mint a valós ciklus)
      const ser = []; let t = 5, mine = L3.anims.splice(0); if (act) act();
      mine = mine.concat(L3.anims.splice(0)); let n = 0;
      while ((n < secs * 60) || mine.length) {
        t += DT; ctl.tick(t); for (let i = mine.length - 1; i >= 0; i--) { const a = mine[i]; a.t += DT; const u = Math.min(1, a.t / a.d); a.fn(u, DT); if (u >= 1) { mine.splice(i, 1); if (a.done) a.done(); } }
        mine = mine.concat(L3.anims.splice(0)); ser.push(sample()); if (++n > 3000) break;
      }
      return { w: worst(ser), n: n };
    };
    out.idle = run(null, 40);
    out.blaze = run(() => ctl.blaze(), 4); out.chime = run(() => ctl.chime(), 4); out.pet = run(() => ctl.pet(), 8); out.shoot = run(() => ctl.shoot(), 4); out.spin = run(() => ctl.spin(), 5);
    out.rustle = run(() => ctl.rustle(), 4); out.fluff = run(() => ctl.fluff(), 3); out.zz = run(() => ctl.sleepZ(), 4);
    out.kinds = kinds.slice(); drParticle = orig;
    // lámpa: egyetlen sima átmenet ≥ 0,6 mp
    { const lo = []; const mine = []; ctl.lit(false); mine.push.apply(mine, L3.anims.splice(0)); let n = 0; while (mine.length && n < 600) { for (let i = mine.length - 1; i >= 0; i--) { const a = mine[i]; a.t += DT; const u = Math.min(1, a.t / a.d); a.fn(u, DT); if (u >= 1) { mine.splice(i, 1); if (a.done) a.done(); } } mine.push.apply(mine, L3.anims.splice(0)); lo.push(S.lit); n++; }
      let mono = true; for (let i = 1; i < lo.length; i++) if (lo[i] > lo[i - 1] + 1e-9) mono = false; out.lit = { secs: n * DT, mono: mono, end: lo[lo.length - 1] }; }
    // tapéta: a legnagyobb szomszédos-képpont különbség és a szórás
    { const im = rm.M.paper.map.image, c = im.getContext('2d'), d = c.getImageData(0, 0, im.width, im.height).data, w = im.width, h = im.height, lum = i => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      let mx = 0, mn = 255, md = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, l = lum(i); mx = Math.max(mx, l); mn = Math.min(mn, l); const j = (y * w + ((x + 2) % w)) * 4, k = (((y + 2) % h) * w + x) * 4; md = Math.max(md, Math.abs(l - lum(j)), Math.abs(l - lum(k))); }
      out.paper = { range: (mx - mn) / 255, step2: md / 255, w: w }; }
    // óra: valós idő, a mutatók körbefutás után ugyanott
    { const mg = ctl.hands.min; out.clock = 1; ctl.tick(1); const a0 = mg.rotation.z; run(() => ctl.chime(), 4); ctl.tick(1); const a1 = mg.rotation.z; const nm = nkNow(); out.clockAng = { d: Math.abs(((a0 - a1) % 6.2832 + 6.2832) % 6.2832), want: -((nm % 60) / 60) * 6.2832, got: a1 }; }
    out.src = { room: nkRoom.toString() + nkZoomOpen.toString() };
    return out;
  });
  console.log(JSON.stringify(R));
  ok(R.parts.dog > 3 && !R.parts.cat, 'kutya van, macska nincs a szobában (dog=' + R.parts.dog + ')');
  ok(R.parts.clock >= 5, 'az óra: lap + keret + mutatók + közép (' + R.parts.clock + ')');
  ok(R.n.flick >= 7 && R.n.bulbs >= 20, 'láng/gyertya/fényfüzér elemek (' + R.n.flick + '/' + R.n.bulbs + ')');
  const LIM = 0.13;   // ≤ 13% változás bármely 0,33 mp-es ablakban (a lassú, szelíd tartomány; régen ~ ±30% 2–4 Hz-en)
  ['idle', 'blaze', 'chime', 'pet', 'shoot', 'spin', 'rustle', 'fluff', 'zz'].forEach(k => ok(R[k].w <= LIM, k + ': a legnagyobb fényváltozás 0,33 mp alatt ' + (R[k].w * 100).toFixed(1) + '% (≤ ' + LIM * 100 + '%)'));
  ok(R.kinds.every(k => k === 'heart') && R.kinds.length <= 3, 'a kattintás-reakciók nem szikráznak/füstölnek: ' + (R.kinds.join(',') || 'nincs részecske'));
  ok(!/'spark'|'smoke'/.test(R.src.room), 'a szoba és a zoom kódjában nincs szikra/füst részecske');
  ok(Math.abs(R.clockAng.got - R.clockAng.want) < 0.2, 'óra: a percmutató a valós percet mutatja (' + R.clockAng.got.toFixed(2) + ' ~ ' + R.clockAng.want.toFixed(2) + ')');
  ok(R.lit.secs >= 0.6 && R.lit.mono && R.lit.end === 0, 'a lámpa egyetlen sima átmenettel kapcsol (' + R.lit.secs.toFixed(2) + ' mp, monoton)');
  ok(R.paper.range <= 0.34 && R.paper.step2 <= 0.07, 'tapéta: puha minta (tartomány ' + (R.paper.range * 100).toFixed(0) + '%, 2 képpontos ugrás ' + (R.paper.step2 * 100).toFixed(1) + '%)');
  ok(R.clock === 1 && R.clockAng.d < 0.02, 'óra: a percmutató körbefut és ugyanoda ér vissza (' + R.clockAng.d.toFixed(4) + ')');
  ok(errs.length === 0, 'nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' HIBA' : 'minden OK'); process.exit(fails ? 1 : 0);
})();
