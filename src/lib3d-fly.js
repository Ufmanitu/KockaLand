/* ===== 3D dísz: repülő fekete sárkány + füstoszlop-könyvtámasz (kis-sarkany) – v17, teljes átépítés =====
   Ötlet (a felhasználó leírása): a sárkány a levegőben lebeg, szájából nagy adag füst/tűz tör elő, a füst felhőoszloppá gomolyog, és ez az oszlop TARTJA a könyveket, nehogy eldőljenek.
   v17: az oszlop a könyvsor tényleges eleme: a polcon utána álló valódi könyvek (T.lean, l3Layout) megdőlnek és az oszlop sík hátának támaszkodnak – a dísznek már nincsenek saját könyvei.
   Modell-egységek: a dísz alja a polcon (y = 0), X jobbra, Z a néző felé, az origó a dísz vízszintes közepe; kRoot(it, FY_VH) skáláz. A jobb szél (FY_XR) a talajon az 1. könyv bal alsó éle;
   az oszlop jobb oldala a könyvek ferde síkja (FY_TILT). Rész-nevek: body (sárkány), cloud (oszlop + füstsugár). ===== */
'use strict';

const FY_VH = 150, FY_AR = 1.3, FY_XR = FY_AR * FY_VH / 2, FY_TILT = 0.3, FY_A = Math.atan(FY_TILT), FY_CA = Math.cos(FY_A), FY_SA = Math.sin(FY_A);
const FY_SH = [-20, 84];                                                    // a váll (a szárnyak gyökere)
const FY_NECK = [[-14, 80, 0, 8.2], [-9, 86, 0, 6.8], [-4, 90.5, 0, 5.8], [0.5, 92.5, 0, 5]];
const FY_TORSO = [[-14, 81, 0, 9.2], [-25, 75.5, 0, 10], [-35, 69.5, 0, 9.3], [-42, 63, 0, 7.4]];
const FY_TAIL = [[-42, 63, 0, 7.4], [-49.6, 58, 0, 6.2], [-57.3, 53.5, 0, 5], [-63, 49.5, 0, 4], [-67, 44.5, 0, 3.2], [-67, 39, 0, 2.5], [-63, 36.5, 0, 1.9], [-59.4, 39, 0, 1.3]];
const FY_HP = [6.5, 94, 0], FY_HS = 0.8, FY_HROT = -0.32, FY_DX = -14, FY_DY = -26, FY_DS = 1.2;   // a sárkány helye + mérete (a modell-keret felső széléig nő)                 // a fej helye, mérete, lehajtása
const FY_C = {};
function fyColInit() {
  if (FY_C.back) return;
  Object.assign(FY_C, { back: lc('#06070b'), body: lc('#13151f'), belly: lc('#232a3c'), bellyD: lc('#323a52'), mem0: lc('#12131c'), mem1: lc('#3a4060'), memEdge: lc('#5a6288'), jawIn: lc('#401820'), hornB: lc('#0c0c10'), hornT: lc('#7a7c8c') });
}

/* ---------- a sárkány teste (torzó + nyak + lábak; a farok külön, hogy csóválható legyen) ---------- */
const fyE = (x, y, z, cx, cy, cz, rx, ry, rz) => sdEll(x - cx, y - cy, z - cz, rx, ry, rz);
function fyBody(x, y, z) {
  const az = Math.abs(z);
  let d = dgChain(x, y, z, FY_TORSO, 7);
  d = smin(d, dgChain(x, y, z, FY_NECK, 4), 4.5);
  d = smin(d, fyE(x, y, z, -15, 80.5, 0, 10.5, 9, 8.6), 4);                               // mellkas
  d = smin(d, dgChain(x, y, az, [[-37, 64, 7, 5.2], [-43, 55.5, 10, 3.9], [-39, 47.5, 10.4, 2.8]], 3), 3);   // hátsó láb
  d = smin(d, fyE(x, y, az, -36.4, 46, 10.8, 3.6, 1.7, 2.6), 1.6);                         // hátsó talp
  d = smin(d, dgChain(x, y, az, [[-21, 77, 6.5, 4.6], [-23, 70.5, 8.4, 3.3], [-18.5, 66.5, 8.8, 2.5]], 3), 3);    // mellső láb
  d = smin(d, fyE(x, y, az, -15.8, 65, 9, 3.4, 1.5, 2.4), 1.6);                         // mellső mancs
  return d;
}
const fyDorsal = (x, y, z, n) => -n[0] * 0.5 + n[1] * 0.85;
function fyBodyGeo() { fyColInit(); return drGeoOnce('fyBody2', () => sdfGeo(fyBody, [-50, 38, -16], [12, 100, 16], 0.78, dgShade(fyBody, FY_C, { dorsal: fyDorsal }))); }
const FY_TP = FY_TAIL[0];
function fyTail(x, y, z) { return dgChain(x + FY_TP[0], y + FY_TP[1], z + FY_TP[2], FY_TAIL, 3.2); }
function fyTailGeo() { fyColInit(); return drGeoOnce('fyTail2', () => sdfGeo(fyTail, [-24, -42, -10], [10, 12, 10], 0.72, dgShade(fyTail, FY_C, { dorsal: fyDorsal }))); }

/* ---------- a füstoszlop: gomolygó, sík hátú (a könyvek oldalán) felhő-torony kunkori szálakkal ---------- */
const FY_BILL = (() => {   // [y, R]: a gomolyok sugara felfelé fogy; a jobb szélük kissé átlóg a síkon (ott lapos folt marad, ahol a könyvek támaszkodnak)
  const ys = [16, 38, 59, 78, 95, 110], Rs = [20.5, 17.8, 15.2, 12.6, 10.1, 7.6];
  return ys.map((y, i) => { const R = Rs[i], cx = FY_XR - (R * 0.74 + y * FY_SA) / FY_CA; return [cx, y, R]; });
})();
/* kunkori szál: archimédeszi spirál a síkban (középpont, kezdő sugár, tekercsek, kezdőszög, irány) → kapszula-lánc pontjai */
function fySpiral(cx, cy, r0, turns, a0, dir, rad0, rad1, z) {
  const n = 14, p = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + dir * t * turns * 6.2832, r = r0 * (1 - 0.8 * t); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, (z || 0), rad0 + (rad1 - rad0) * t]); }
  return p;
}
/* minden gomolyhoz egy „felhő-tekercs”: a gomoly bal oldalából kinyúló, felfelé és vissza kunkorodó farok (mint a hagyományos felhő-motívum), váltakozó forgásirányban */
const FY_CURLS = FY_BILL.map((b, i) => { const R = b[2], dir = i % 2 ? -1 : 1; return fySpiral(b[0] - R * 1.42, b[1] + (i % 2 ? -0.1 : 0.14) * R, R * 0.66, 1.4, dir > 0 ? 0.3 : 2.85, dir, R * 0.34, R * 0.1, R * 0.3); });
function fyCloud(x, y, z) {
  let d = 1e9;
  for (let i = 0; i < FY_BILL.length; i++) {
    const b = FY_BILL[i], R = b[2], s = sdSph(x - b[0], y - b[1], z, R);
    d = i ? smin(d, s, 4.5) : s;
    d = smin(d, dgChain(x, y, z, FY_CURLS[i], 2.2), 2.6);
  }
  d = smin(d, sdEll(x - (FY_XR - 34), y - 2.6, z, 40, 5, 17), 4);                      // a talajon szétterülő köd
  d += 0.3 * Math.sin(x * 0.5 + z * 0.3) * Math.sin(y * 0.45 + x * 0.12) * Math.sin(z * 0.4 + y * 0.2);   // puha gomolyodás
  d = smax(d, (x - FY_XR) * FY_CA + y * FY_SA + 0.5, 1.2);                              // a könyvek sík háta
  d = smax(d, -y + 0.1, 0.8);                                                           // a polc lapja
  return d;
}
function fyCloudGeo() {
  fyColInit();
  return drGeoOnce('fyCloud2', () => sdfGeo(fyCloud, [FY_XR - 112, -2, -24], [FY_XR + 1, 138, 24], 0.95, (x, y, z) => {
    const n = dgNormY(fyCloud, x, y, z), ao = dgAO(fyCloud, x, y, z, n), up = 0.5 + 0.5 * n[1], t = Math.max(0.2, ao), h = Math.min(1, y / 120);
    const k = (0.15 + 0.1 * h) * (0.78 + 0.22 * up), sh = 0.3 + 0.7 * t;   // lent sötétebb hamuszürke (a sárkány felől), fent világosabb, a mélyedésekben árnyék
    return [0.96 * k * Math.pow(sh, 1.0), 0.98 * k * Math.pow(sh, 1.05), 1.04 * k * Math.pow(sh, 1.12)];
  }));
}
/* a füstsugár: a szájból (helyi origó) indul vékonyan, gomolyogva vastagodik, és az oszlop bal oldalába torkollik */
const FY_STR = [[0, 0, 0, 1.3], [6, -0.9, 0, 2.6], [13, -2.6, 0, 4.2], [21, -5.2, 0, 6.1], [29, -8.5, 0, 8]];
function fyStream(x, y, z) {
  let d = dgChain(x, y, z, FY_STR, 3.5);
  [[9, -1.6, 2.6, 2.7], [15, -4.4, -2.6, 4], [20.5, -2.2, 3.4, 3.6], [24.5, -8.6, -3, 5.2], [27, -3, 1.5, 4.4]].forEach(l => { d = smin(d, sdSph(x - l[0], y - l[1], z - l[2], l[3]), 2.4); });
  d += 0.3 * Math.sin(x * 0.7 + y * 0.4) * Math.sin(z * 0.6 + x * 0.3);
  return d;
}
function fyStreamGeo() {
  fyColInit();
  return drGeoOnce('fyStream2', () => sdfGeo(fyStream, [-3, -20, -12], [38, 8, 12], 0.62, (x, y, z) => {
    const n = dgNormY(fyStream, x, y, z), ao = dgAO(fyStream, x, y, z, n), t = Math.max(0.3, ao), f = Math.min(1, x / 24), up = 0.5 + 0.5 * n[1], k = (0.14 + 0.08 * f) * (0.8 + 0.2 * up), e = Math.max(0, 1 - x / 11) * 0.9;   // a szájnál izzó parázs, aztán hamuszürke
    const g = [0.96 * k * t, 0.98 * k * Math.pow(t, 1.1), 1.04 * k * Math.pow(t, 1.25)];
    return [g[0] + (1.0 - g[0]) * e, g[1] + (0.46 - g[1]) * e, g[2] + (0.12 - g[2]) * e];
  }));
}
/* puha, gomolygó füst-textúra a részecskékhez (több egymásra rajzolt lágy folt, nem tökéletes kör) */
function fySmokeTex() {
  return kTex(128, 128, (g, W) => {
    const rng = dcRng(7);
    for (let i = 0; i < 11; i++) { const a = rng() * 6.283, r = rng() * 24, x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r, R = 26 + rng() * 20, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(0.55, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, W); }
  }, 'fySmoke');
}

/* ---------- építés ---------- */
function fyBuild(it) {
  fyColInit(); const T = THREE, K = kRoot(it, FY_VH), root = K.r, parts = [], mats = [];
  const M = dgMats(true), P = m => { m.userData.part = 'body'; parts.push(m); return m; };
  M.body.dispose(); M.body = l3Skin({ color: '#ffffff', kind: 'scale', cell: 2.9, amt: 0.5, rough: 0.42, env: 1.0, vcol: true });
  M.mem.dispose(); M.mem = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.52, metalness: 0.35, side: T.DoubleSide, envMapIntensity: 0.9 });
  M.resin = l3Skin({ color: '#ffffff', kind: 'grain', cell: 3.5, amt: 0.2, rough: 0.62, env: 0.5, vcol: true });
  const piece = (geo, mat, part, parent) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.part = part; parts.push(m); (parent || root).add(m); return m; };
  /* a füstoszlop (a talaj-pontján billen/nyúlik) */
  const cloud = new T.Group(); cloud.position.set(FY_XR, 0, 0); root.add(cloud); const cm = piece(fyCloudGeo(), M.resin, 'cloud', cloud); cm.position.x = -FY_XR;
  /* a sárkány (lebeg: bob; a váll körül forog) */
  const dg = new T.Group(); dg.position.set(FY_DX, FY_DY, 0); dg.scale.setScalar(FY_DS); root.add(dg);
  piece(fyBodyGeo(), M.body, 'body', dg);
  const tailG = new T.Group(); tailG.position.set(FY_TP[0], FY_TP[1], FY_TP[2]); dg.add(tailG); piece(fyTailGeo(), M.body, 'body', tailG);
  { const e = FY_TAIL[FY_TAIL.length - 1], lf = new T.Mesh(new T.SphereGeometry(1, 14, 8), M.skin); lf.scale.set(5.6, 1.7, 3.2); lf.position.set(e[0] - FY_TP[0] + 1.4, e[1] - FY_TP[1] + 2.3, 0); lf.rotation.z = 1.05; lf.castShadow = true; tailG.add(P(lf)); }
  /* hátgerinc: kúp-tüskék a nyak, a törzs és a farok hátoldalán */
  const spk = (p, nrm, h, r, par) => { const c = new T.Mesh(new T.ConeGeometry(r, h, 6), M.spike); c.position.set(p[0] + nrm[0] * h * 0.3, p[1] + nrm[1] * h * 0.3, p[2]); dgOrient(c, [nrm[0], nrm[1], 0]); c.castShadow = true; par.add(P(c)); };
  const along = (pts, sgn, n, h0, par, off) => { for (let i = 0; i < n; i++) { const q = (i + 0.5) / n * (pts.length - 1), a = Math.floor(q), f = q - a, p0 = pts[a], p1 = pts[Math.min(pts.length - 1, a + 1)], x = p0[0] + (p1[0] - p0[0]) * f, y = p0[1] + (p1[1] - p0[1]) * f, r = p0[3] + (p1[3] - p0[3]) * f, tx = p1[0] - p0[0], ty = p1[1] - p0[1], l = Math.hypot(tx, ty) || 1, nx = -sgn * ty / l, ny = sgn * tx / l; spk([x + nx * r * 0.92 - (off ? off[0] : 0), y + ny * r * 0.92 - (off ? off[1] : 0), 0], [nx + 0.0, ny + 0.2, 0], Math.max(1.5, h0 - i * 0.28), Math.max(0.6, 1.5 - i * 0.07), par); } };
  along(FY_NECK, -1, 3, 3.4, dg); along(FY_TORSO, 1, 4, 3.8, dg); along(FY_TAIL, 1, 6, 3.4, tailG, FY_TP);
  /* lábujjak + karmok: begörbülve */
  const toe = (px, py, pz, rz, len) => { const g = new T.Group(); g.position.set(px, py, pz); g.rotation.z = rz; const t = new T.Mesh(new T.SphereGeometry(1, 8, 6), M.skin); t.scale.set(len, 0.8, 0.8); t.castShadow = true; g.add(P(t)); const c = new T.Mesh(new T.ConeGeometry(0.5, 2.2, 6), M.claw); c.rotation.z = -Math.PI / 2 - 0.9; c.position.set(len * 0.95, -0.5, 0); c.castShadow = true; g.add(c); dg.add(g); };
  [-1, 1].forEach(sx => { [-1, 0, 1].forEach(k => { toe(-34.2, 45.2, sx * (10.8 + k * 1.5), -0.35, 2.4); toe(-13.8, 64.2, sx * (9 + k * 1.4), -0.5, 2.2); }); });
  /* szárnyak: két póz között (0 = felemelve, 1 = lenyomva) – a távolabbi kisebb és kissé hátrébb */
  const wings = [1, -1].map(side => {
    const rig = dgWingRig(M, FY_C, fyWingSpec(side)); if (side < 0) rig.g.scale.setScalar(0.92);
    rig.g.traverse(o => { if (o.isMesh) { o.userData.part = 'body'; parts.push(o); } }); dg.add(rig.g); return rig;
  });
  /* fej: a közös, részletes fej-szerelvény, lehajtva a füstsugár felé */
  const hp = new T.Group(); hp.position.set(FY_HP[0], FY_HP[1], FY_HP[2]); hp.rotation.z = FY_HROT; dg.add(hp);
  const hj = new T.Group(); hj.rotation.y = Math.PI / 2; hj.scale.setScalar(FY_HS); hp.add(hj);
  const head = new T.Group(); hj.add(head);
  const HR = dgHeadRig(M, FY_C, P, 'fyHead2', head), jaw = HR.jaw, mo = HR.mo, tg = HR.tg, eyes = HR.eyes, brows = HR.brows;
  root.updateMatrixWorld(true);
  const mouth = root.worldToLocal(jaw.localToWorld(new T.Vector3(0, 0.5, 23)));      // a száj hegye (modell-koordinátában)
  /* a füstsugár a szájból indul */
  const stream = new T.Group(); stream.position.copy(mouth); stream.position.z = 0; root.add(stream); piece(fyStreamGeo(), M.resin, 'cloud', stream);
  let hitX = mouth.x + 24; for (let xx = mouth.x + 6; xx < FY_XR; xx += 0.5) { if (fyCloud(xx, mouth.y - 6, 0) < 0) { hitX = xx; break; } }
  const sx0 = Math.max(0.55, Math.min(2.2, (hitX + 3 - mouth.x) / 29)), mx0 = mouth.x, my0 = mouth.y;
  /* kattintási zóna a sárkány köré (vékony szárnyak/lábak miatt) */
  const zone = new T.Mesh(new T.BoxGeometry(94, 96, 42), new T.MeshBasicMaterial({ visible: false })); zone.visible = false; zone.position.set(-34 * FY_DS + FY_DX, 82 * FY_DS + FY_DY, 6); zone.userData.part = 'body'; root.add(zone); parts.push(zone); mats.push(zone.material);
  const glow = kGlowSprite(0xffb560, 20, 0, true); glow.position.set(mouth.x + 2, mouth.y - 1, 12); root.add(glow); const gx0 = glow.position.x, gy0 = glow.position.y;

  const S = kState({ bob: 0, recoil: 0, blast: 0, wing: 0, swell: 0, squash: 0, tail: 0, lid: 0.25, lx: 0, ly: 0, jaw: 0.12, rear: 0 }, S => {
    dg.position.set(FY_DX - S.recoil * 2.2, FY_DY + S.bob * 2.6, 0); dg.rotation.z = S.recoil * 0.03 + S.bob * 0.008;
    wings.forEach(w => w.pose(S.wing)); tailG.rotation.z = S.tail;
    stream.position.set(mx0 - S.recoil * 2.2, my0 + S.bob * 2.6, 0); stream.scale.set(sx0 * (1 + S.blast * 0.3), 1 + S.blast * 0.5, 1 + S.blast * 0.5); glow.material.opacity = Math.min(1, S.blast) * 0.9; glow.scale.set(18 + S.blast * 16, 18 + S.blast * 16, 1);
    cloud.scale.set(1 + S.swell * 0.05 + S.squash * 0.09, 1 + S.swell * 0.045 - S.squash * 0.06, 1 + S.swell * 0.05); cloud.rotation.z = 0;
    jaw.rotation.x = S.jaw * 0.5 + S.blast * 0.3; mo.visible = tg.visible = jaw.rotation.x > 0.06; mo.scale.y = 1.2 + S.jaw * 2.2; tg.position.y = 3.0 - S.jaw * 1.2;
    hp.rotation.z = FY_HROT + S.rear * 0.5 + S.blast * 0.1; head.rotation.y = S.lx * 0.12; head.rotation.x = -S.ly * 0.08;
    eyes.forEach(e => { const c = Math.min(1, Math.max(0, S.lid)); e.lid.rotation.x = -0.35 + c * (Math.PI / 2 + 0.35); e.arc.visible = c > 0.93; e.pg.position.x = S.lx * 0.5; e.pg.position.y = -S.ly * 0.4; });
    brows.forEach(b => { b.rotation.z = b.userData.sx * (-0.28 - S.blast * 0.35); });
  });
  S.__apply();
  /* gomolygó füst: nagy, puha foltok, amik felszállnak és szétterülnek (normál keverés, nem additív) */
  const smoke = (x, y, n, big, vx, vy, spread, lfk) => {
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!L3.on) return;
      const sp2 = l3Sprite(fySmokeTex(), 0xc9c4bc, 9, 0); sp2.material.rotation = Math.random() * 6.28; sp2.renderOrder = 14; sp2.position.set(x + (Math.random() - 0.5) * (spread || 9), y, 18); root.add(sp2);
      const life = (1.7 + Math.random() * 0.8) * (lfk || 1), ax = (vx || 0) + (Math.random() - 0.5) * 6, ay = (vy == null ? 10 : vy) + Math.random() * 5, x0 = sp2.position.x, rr = (Math.random() - 0.5) * 0.8;
      l3Anim(life, u => { const t = u * life; sp2.position.set(x0 + ax * t, y + ay * t, 18); sp2.material.opacity = Math.sin(Math.min(1, u * 1.1) * Math.PI) * 0.62; sp2.material.rotation += rr * 0.01; const k = (9 + u * 20) * (big || 1); sp2.scale.set(k, k, 1); }, () => { root.remove(sp2); sp2.material.dispose(); });
    }, i * 130);
  };
  const bl = i => FY_BILL[i], bx = (i, o) => bl(i)[0] - bl(i)[2] * (o == null ? 0.5 : o);   // gomoly-pont (az oszlop bal oldala felé tolva)
  const ctl = {
    S: S, root: root, busy: false,
    look(p) { if (ctl.busy) return; const v = kLookVec(eyes[0].g, p, 220); if (Math.abs(v.x - S.lx) + Math.abs(v.y - S.ly) > 0.06) { S.lx = v.x; S.ly = v.y; S.__apply(); l3Inv('v'); } },
    blast() {   // nagy adag: a sárkány hátrahúzza a fejét, a szárnyak felcsapnak, majd a száj kinyílik: tűz + füst ömlik az oszlopba
      crStop(ctl); ctl.busy = true;
      ctl.seq = l3Seq().to(S, { rear: 1, wing: 0.55, jaw: 0.05, lid: 0.5, bob: 1 }, 0.3, 'io')
        .to(S, { rear: 0, blast: 1, recoil: 1, swell: 1, jaw: 0.7, wing: 0 }, 0.18, 'out')
        .call(() => { const m = jaw.getWorldPosition(new T.Vector3()), lp = root.worldToLocal(m); dgJet(root, new T.Vector3(mouth.x, mouth.y - 0.5, 14), new T.Vector3(1, -0.28, 0), 32, 1.2); smoke(mx0 + 4, my0 - 1, 7, 0.5, 34, -5, 2, 0.75); smoke(hitX + 3, my0 - 8, 6, 1.1, -1.5, 8, 9); smoke(bx(4), bl(4)[1], 5, 1.2, -2, 9, 8); smoke(bx(2), bl(2)[1], 4, 1.2, -3, 7, 12); })
        .wait(0.9).to(S, { blast: 0, recoil: 0, swell: 0, jaw: 0.12, lid: 0.25, bob: 0 }, 0.8, 'io').call(() => { ctl.busy = false; }).play();
    },
    flap() {   // három erőteljes szárnycsapás, a sárkány közben emelkedik-süllyed
      crStop(ctl); ctl.busy = true;
      l3Anim(1.9, u => { const e = Math.min(1, u * 5, (1 - u) * 4); S.wing = (0.5 - 0.5 * Math.cos(u * Math.PI * 6)) * e; S.bob = (Math.sin(u * Math.PI * 6 - 0.8) * 0.5 + 0.5) * e; S.tail = Math.sin(u * Math.PI * 6) * 0.07 * e; S.__apply(); }, () => { S.wing = 0; S.bob = 0; S.tail = 0; S.__apply(); ctl.busy = false; });
    },
    puff() {
      crStop(ctl);
      l3Anim(1.3, u => { S.squash = Math.sin(u * Math.PI * 8) * 0.5 * (1 - u); S.__apply(); }, () => { S.squash = 0; S.__apply(); });
      smoke(bx(4), bl(4)[1], 5, 1.2, -2, 9, 8); smoke(bx(2), bl(2)[1], 4, 1.2, -3, 7, 12); smoke(bx(0), bl(0)[1] + 4, 3, 1.1, -2, 6, 14);
    },
    blink() { l3Seq().to(S, { lid: 1 }, 0.08, 'out').to(S, { lid: 0.25 }, 0.14, 'io').play(); },
    idle() {
      if (ctl.busy) return; const r = Math.random();
      if (r < 0.34) ctl.blink();
      else if (r < 0.6) smoke(bx(4), bl(4)[1] + 4, 2, 1, -1, 8);
      else if (r < 0.8) l3Anim(1.5, u => { S.wing = (0.5 - 0.5 * Math.cos(u * Math.PI * 4)) * 0.55 * Math.min(1, (1 - u) * 4); S.bob = Math.sin(u * Math.PI) * 0.7; S.__apply(); }, () => { S.wing = 0; S.bob = 0; S.__apply(); });
      else l3Anim(1.6, u => { S.tail = Math.sin(u * Math.PI * 4) * 0.12 * (1 - u); S.__apply(); }, () => { S.tail = 0; S.__apply(); });
    }
  };
  S.__apply();
  return { grp: K.g, parts: parts, mats: kMatsAll(M).concat(mats), d: 50, ctl: ctl };
}
/* a repülő sárkány szárnya: A = felemelve (a kép pillanata), B = lenyomva; a váll a törzs felső oldalán */
function fyWingSpec(side) {
  const R = p => [p[0], p[1], p[2] * side];
  const A = { E: R([-8, 21, 7]), W: R([-12, 42, 13]), tips: [[-44, 56, 20], [-46, 44, 24], [-42, 32, 24], [-36, 20, 19]].map(R), B: R([-22, -17, 1]), n: [0, 0.25, side], bend: [[0, 6, 3 * side], [0, 5, 3 * side], [0, 4, 3 * side], [0, 3, 2 * side]], hb: 1.5, ub: 1.5 };
  const B = { E: R([-8, 12, 14]), W: R([-8, 14, 28]), tips: [[-30, 0, 40], [-28, -12, 41], [-23, -20, 39], [-16, -22, 36]].map(R), B: R([-22, -17, 1]), n: [0, 0.55, side] };
  return { S: [FY_SH[0], FY_SH[1], 6.5 * side], fwd: [1, 0, 0], A: A, B: B, amp: 3.2, sag: 0.3 };
}
registerDecor3({
  id: 'kis-sarkany', build: fyBuild,
  onClick(it, A, e, part) {
    const c = it.ctl, st = A.st, now = Date.now();
    if (part === 'cloud') { c.puff(); st.n = 0; return; }
    st.n = now - st.last < 9000 ? st.n + 1 : 1; st.last = now;
    if (st.n % 2 === 1) c.blast(); else c.flap();
  }
});
