// node test/nookcalm.test.js — v23: a 3D mini szoba fotószenzitív-biztos: semmi sem villog (fény/láng/fényfüzér ≤ ±~10% / 0,33 mp), a kattintás-reakciók szelídek (nincs szikra/csillám), az idő-alapú animáció képkockasebességtől független,
// a tapéta puha (nincs éles, kis, nagy kontrasztú minta), a macska helyett kutya van, az óra valós időt mutat és kattintásra körbefut (ugyanoda ér vissza)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');

// z-fighting kereső: egy síkban fekvő, azonos irányba néző, a szoba belseje felé néző (tehát látható), átfedő lapok különböző anyaggal (v23b: a keret belső lapjai egy síkban voltak a fallal/padlóval/mennyezettel → a fa és a tapéta váltakozva villódzott)
function zfPairs(root, center) {
  const T = THREE, faces = [], V = (x, y, z) => new T.Vector3(x, y, z); root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || o.userData.hit || (o.material && o.material.visible === false)) return;
    const g = o.geometry, ty = g.type, m = o.matrixWorld, mat = o.material, two = mat && mat.side === T.DoubleSide;
    if (ty === 'BoxGeometry') {
      const p = g.parameters, h = [p.width / 2, p.height / 2, p.depth / 2], sc = V().setFromMatrixScale(m);
      [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(n => {
        const c = V(n[0] * h[0], n[1] * h[1], n[2] * h[2]).applyMatrix4(m), nw = V(n[0], n[1], n[2]).transformDirection(m), ax = [0, 1, 2].find(i => Math.abs(Math.abs(nw.getComponent(i)) - 1) < 1e-3); if (ax === undefined) return;
        const R = new T.Matrix4().extractRotation(m), e = [0, 1, 2].map(i => { const v = V(0, 0, 0); v.setComponent(i, h[i] * [sc.x, sc.y, sc.z][i]); return v.applyMatrix4(R); }), half = [0, 1, 2].map(k => Math.abs(e[0].getComponent(k)) + Math.abs(e[1].getComponent(k)) + Math.abs(e[2].getComponent(k)));
        faces.push({ o: o, mat: mat, ax: ax, sg: Math.sign(nw.getComponent(ax)), pl: c.getComponent(ax), c: c, lo: [0, 1, 2].map(k => c.getComponent(k) - half[k]), hi: [0, 1, 2].map(k => c.getComponent(k) + half[k]) });
      });
    } else if (ty === 'ShapeGeometry' || ty === 'PlaneGeometry' || ty === 'CircleGeometry') {
      g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(m), nw = V(0, 0, 1).transformDirection(m), ax = [0, 1, 2].find(i => Math.abs(Math.abs(nw.getComponent(i)) - 1) < 1e-3); if (ax === undefined) return;
      [1, -1].forEach(s => { if (s < 0 && !two) return; faces.push({ o: o, mat: mat, ax: ax, sg: s * Math.sign(nw.getComponent(ax)), pl: (bb.min.getComponent(ax) + bb.max.getComponent(ax)) / 2, c: bb.getCenter(V(0, 0, 0)), lo: bb.min.toArray(), hi: bb.max.toArray() }); });
    }
  });
  const out = [];
  for (let i = 0; i < faces.length; i++) for (let j = i + 1; j < faces.length; j++) {
    const a = faces[i], b = faces[j]; if (a.o === b.o || a.ax !== b.ax || a.sg !== b.sg || Math.abs(a.pl - b.pl) > 0.03 || a.mat === b.mat) continue;
    if ((center.getComponent(a.ax) - a.pl) * a.sg <= 0) continue;   // a szoba belsejétől elfelé néz → sosem látszik
    let area = 1; [0, 1, 2].forEach(k => { if (k !== a.ax) area *= Math.max(0, Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k])); });
    if (area > 1) out.push('xyz'[a.ax] + (a.sg > 0 ? '+' : '-') + '@' + a.pl.toFixed(1) + ' ' + a.o.geometry.type + '/' + b.o.geometry.type + ' ' + (a.o.userData.part || '') + '/' + (b.o.userData.part || '') + ' terület ' + area.toFixed(0));
  }
  return out;
}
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

  // z-fighting: a szoba+keret szerelvényben (polc és zoom) nincs egy síkban fekvő, látható, különböző anyagú lap-pár; az érzékelő a szándékosan egy síkba tett párt megtalálja
  const ZF = await page.evaluate(src => { const f = new Function('return ' + src)(), c = new THREE.Vector3(0, 56, -42), out = {}; ['zoom', 'shelf'].forEach(m => { const root = new THREE.Group(); nkAssemble(root, { d: {} }, m); out[m] = f(root, c); }); const t = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial()), b = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial()); a.position.set(-30, 56, -42); b.position.copy(a.position); t.add(a, b); out.syn = f(t, c); return out; }, zfPairs.toString());
  ok(ZF.zoom.length === 0, 'z-fighting nincs (zoom szerelvény)' + (ZF.zoom.length ? ': ' + ZF.zoom.join(' | ') : ''));
  ok(ZF.shelf.length === 0, 'z-fighting nincs (polcon álló szerelvény)' + (ZF.shelf.length ? ': ' + ZF.shelf.join(' | ') : ''));
  ok(ZF.syn.length >= 1, 'az érzékelő megtalálja a szándékosan egy síkba tett lapokat (' + ZF.syn.length + ')');
  const PO = await page.evaluate(() => { const r = nkRoom('zoom', { d: {} }); return ['paper', 'floor', 'ceil'].map(k => r.M[k].polygonOffset && r.M[k].polygonOffsetFactor < 0); });
  ok(PO.every(Boolean), 'a fal/padló/mennyezet anyaga polygonOffsettel a keret elé kerül (biztonsági háló)');
  ok(errs.length === 0, 'nincs konzolhiba' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); console.log(fails ? fails + ' HIBA' : 'minden OK'); process.exit(fails ? 1 : 0);
})();
