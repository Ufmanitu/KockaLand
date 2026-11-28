/* ===== Díszek: repülő sárkány + füstoszlopa (2D rajz; a 3D polcon valódi 3D modell: lib3d-fly.js, v17) =====
   v17: a rajz a 3D modell tartalmát követi: a sárkány a levegőben lebeg (felemelt denevér-szárnnyal), a szájából szürke füstsugár ömlik az oszlopba, az oszlop jobb oldala sík és ferde:
   a polc tényleges könyvei (library.js: leanMap) dőlnek neki – a dísznek nincsenek saját könyvei. A koordinátákat a 3D modell adataiból képezzük le (FLM = sárkány, FLC = oszlop).
   Rétegek (az animációkhoz külön <g>): shadow · cloud (oszlop) · stream (a szájtól az oszlopig) · wisp · wingB · dragon (test + fej + szem) · wingF · puffs
   Kattintás (sárkányra): nagyot fúj (a füstsugár megnő, az oszlop megduzzad). Következő kattintás: csapkod a szárnyával. A füstoszlopra kattintva megpuffan.
   (Az id megmaradt: 'kis-sarkany', hogy a régi mentések díszei is átjöjjenek.) */
'use strict';

/* nézet: 260 × 200; a talaj y = 188; a sárkány balra, a füstoszlop jobbra; az oszlop jobb oldala (a könyvek síkja) ferde: balra dől */
const FLY = { W: 260, H: 200, G: 188, XR: 260, tilt: 0.30 };
const FLM = (x, y) => [112.5 + 1.5 * x, 220.5 - 1.5 * y];     // a 3D sárkány-modell pontja → 2D
const FLC = (x, y) => [130 + 1.25 * x, 188 - 1.25 * y];      // a 3D oszlop-modell pontja → 2D
const flyEdge = y => FLY.XR - FLY.tilt * (FLY.G - y);          // a könyvek síkja (y magasságban)
const fl1 = n => (+n).toFixed(1);
const FLD = {
  neck: [[-14, 80, 8.2], [-9, 86, 6.8], [-4, 90.5, 5.8], [0.5, 92.5, 5]],
  torso: [[-14, 81, 9.2], [-25, 75.5, 10], [-35, 69.5, 9.3], [-42, 63, 7.4]],
  tail: [[-42, 63, 7.4], [-49.6, 58, 6.2], [-57.3, 53.5, 5], [-63, 49.5, 4], [-67, 44.5, 3.2], [-67, 39, 2.5], [-63, 36.5, 1.9], [-59.4, 39, 1.3]],
  hind: [[-37, 64, 5.2], [-43, 55.5, 3.9], [-39, 47.5, 2.8]], front: [[-21, 77, 4.6], [-23, 70.5, 3.3], [-18.5, 66.5, 2.5]],
  shoulder: [-20, 84], head: [6.5, 94]
};
const FLY_BILL = (() => { const SA = Math.sin(Math.atan(0.3)), CA = Math.cos(Math.atan(0.3)), ys = [16, 38, 59, 78, 95, 110], Rs = [20.5, 17.8, 15.2, 12.6, 10.1, 7.6]; return ys.map((y, i) => ({ x: 97.5 - (Rs[i] * 0.74 + y * SA) / CA, y: y, R: Rs[i] })); })();
const FLY_MOUTH = [156.6, 94.4];                                // a száj hegye (2D)

/* kapszula-lánc (vastagodó/fogyó vonalszakaszok): pts = [[x, y, r]] a 3D sárkány-koordinátában */
function flyChain(pts, col, grow, op) {
  let s = '';
  for (let i = 0; i < pts.length - 1; i++) { const a = FLM(pts[i][0], pts[i][1]), b = FLM(pts[i + 1][0], pts[i + 1][1]); s += '<line x1="' + fl1(a[0]) + '" y1="' + fl1(a[1]) + '" x2="' + fl1(b[0]) + '" y2="' + fl1(b[1]) + '" stroke="' + col + '" stroke-width="' + fl1((pts[i][2] + pts[i + 1][2]) * 1.5 + grow) + '" stroke-linecap="round"' + (op ? ' opacity="' + op + '"' : '') + '/>'; }
  return s;
}
/* a lánc egyik oldalán futó vonal (fénypászma / has): k a sugár többszöröse, + felfelé, − lefelé */
function flyRail(pts, k, col, w, op) {
  const q = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, sg = (ny > 0 || (ny === 0 && nx < 0)) ? 1 : -1; return FLM(p[0] + sg * nx * p[2] * k, p[1] + sg * ny * p[2] * k); });
  return '<path d="M' + q.map(p => fl1(p[0]) + ' ' + fl1(p[1])).join('L') + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (op || 1) + '"/>';
}
function flySpiral(cx, cy, r0, turns, a0, dir, rad0, rad1) {   // a 3D „felhő-tekercs” (archimédeszi spirál) → 2D szakaszok, fogyó vastagsággal
  const n = 14, q = []; for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + dir * t * turns * Math.PI * 2, r = r0 * (1 - 0.8 * t), p = FLC(cx + Math.cos(a) * r, cy + Math.sin(a) * r); q.push([p[0], p[1], (rad0 + (rad1 - rad0) * t) * 1.25]); }
  return q;
}
function flyWingPts(side) {   // a felemelt szárny pontjai (2D): váll, könyök, csukló, ujjhegyek, testhez rögzített pont
  const S = FLD.shoulder, P = (x, y) => FLM(S[0] + x, S[1] + y);
  return { S: P(0, 0), E: P(-8, 21), W: P(-12, 42), tips: [[-44, 56], [-46, 44], [-42, 32], [-36, 20]].map(t => P(t[0], t[1])), B: P(-22, -17) };
}
function flyWing(cls, u, k, dx, dy, dark) {
  const w = flyWingPts(), S = w.S, tr = p => [S[0] + (p[0] - S[0]) * k + dx, S[1] + (p[1] - S[1]) * k + dy], E = tr(w.E), W = tr(w.W), T = w.tips.map(tr), B = tr(w.B), S2 = tr(S);
  const mid = (a, b, sg) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = [m[0] + (W[0] - m[0]) * 0.26, m[1] + (W[1] - m[1]) * 0.26]; return c; };
  let d = 'M' + fl1(W[0]) + ' ' + fl1(W[1]) + 'L' + fl1(T[0][0]) + ' ' + fl1(T[0][1]);
  for (let i = 0; i < 3; i++) { const c = mid(T[i], T[i + 1]); d += 'Q' + fl1(c[0]) + ' ' + fl1(c[1]) + ' ' + fl1(T[i + 1][0]) + ' ' + fl1(T[i + 1][1]); }
  const cB = mid(T[3], B); d += 'Q' + fl1(cB[0]) + ' ' + fl1(cB[1]) + ' ' + fl1(B[0]) + ' ' + fl1(B[1]) + 'L' + fl1(S2[0]) + ' ' + fl1(S2[1]) + 'L' + fl1(E[0]) + ' ' + fl1(E[1]) + 'Z';
  const f = p => fl1(p[0]) + ' ' + fl1(p[1]);
  let s = '<g class="' + cls + ' d-wing"><path d="' + d + '" fill="url(#fwm' + u + ')" stroke="' + (dark ? '#3a3e50' : '#6a7298') + '" stroke-width=".9" stroke-linejoin="round"/>';
  s += '<path d="' + T.map(t => 'M' + f(W) + 'L' + f(t)).join('') + '" stroke="' + (dark ? '#14151c' : '#0b0c11') + '" stroke-width="2" stroke-linecap="round" fill="none"/>';
  s += '<path d="' + T.map(t => 'M' + f(W) + 'L' + f(t)).join('') + '" stroke="#6a7298" stroke-width=".45" stroke-linecap="round" fill="none" opacity="' + (dark ? .3 : .55) + '"/>';
  s += '<path d="M' + f(S2) + 'L' + f(E) + 'L' + f(W) + '" fill="none" stroke="' + (dark ? '#14151c' : '#0b0c11') + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M' + f(S2) + 'L' + f(E) + 'L' + f(W) + '" fill="none" stroke="#4a5170" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>';
  [S2, E, W].forEach((p, i) => { s += '<circle cx="' + fl1(p[0]) + '" cy="' + fl1(p[1]) + '" r="' + [3.6, 3, 3.3][i] + '" fill="#0d0e13" stroke="#3a3f55" stroke-width=".6"/>'; });
  const t0 = T[0], dx0 = t0[0] - W[0], dy0 = t0[1] - W[1], l0 = Math.hypot(dx0, dy0) || 1;
  s += '<path d="M' + fl1(t0[0]) + ' ' + fl1(t0[1]) + 'l' + fl1(dx0 / l0 * 5) + ' ' + fl1(dy0 / l0 * 5) + '" stroke="#d9c58a" stroke-width="1.6" stroke-linecap="round"/>';
  s += '<path d="M' + fl1(W[0]) + ' ' + fl1(W[1]) + 'l' + fl1(-7 * k) + ' ' + fl1(5 * k) + '" stroke="#d9c58a" stroke-width="1.8" stroke-linecap="round"/>';
  return s + '</g>';
}
function flyDefs(u) {
  const w = flyWingPts();
  return '<defs>' +
    '<radialGradient id="fcl' + u + '" cx=".34" cy=".28" r=".95"><stop offset="0" stop-color="#e2ddd5"/><stop offset=".5" stop-color="#b9b3ab"/><stop offset="1" stop-color="#7f7a74"/></radialGradient>' +
    '<linearGradient id="fdr' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4e5e"/><stop offset=".4" stop-color="#232634"/><stop offset="1" stop-color="#0d0e14"/></linearGradient>' +
    '<radialGradient id="fwm' + u + '" gradientUnits="userSpaceOnUse" cx="' + fl1(w.W[0]) + '" cy="' + fl1(w.W[1]) + '" r="62"><stop offset="0" stop-color="#12131b"/><stop offset=".6" stop-color="#2c3150"/><stop offset="1" stop-color="#4a5280"/></radialGradient>' +
    '<radialGradient id="fsm' + u + '" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#ffc57a"/><stop offset=".6" stop-color="#e98a3e"/><stop offset="1" stop-color="#8d6a50"/></radialGradient>' +
    '<radialGradient id="fgl' + u + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd089" stop-opacity=".7"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>' +
    '<filter id="fbl' + u + '" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>' +
    '<clipPath id="fpl' + u + '"><path d="M-20 -20L' + fl1(flyEdge(-20)) + ' -20L' + fl1(FLY.XR) + ' ' + FLY.G + 'L-20 ' + FLY.G + 'Z"/></clipPath>' +
    '<clipPath id="fce' + u + '"><ellipse cx="17" cy="-4.2" rx="2.9" ry="3"/></clipPath>' +
    '</defs>';
}
const FLY_LAYERS = {
  shadow: u => '<g class="fd-shadow"><ellipse cx="212" cy="190.4" rx="54" ry="4" fill="rgba(0,0,0,.34)"/><ellipse cx="70" cy="190" rx="36" ry="3" fill="rgba(0,0,0,.14)"/></g>',
  /* a füstoszlop: gomolyok (a 3D modell gömbjei) + kunkori „felhő-tekercsek”, szürke, sík hátú (a síkot a clipPath vágja) */
  cloud: u => {
    let s = '<g class="fd-cloud d-pillar" clip-path="url(#fpl' + u + ')">';
    const B = FLY_BILL.map(b => { const c = FLC(b.x, b.y); return [c[0], c[1], b.R * 1.25]; });
    const curls = FLY_BILL.map((b, i) => { const dir = i % 2 ? -1 : 1; return flySpiral(b.x - b.R * 1.42, b.y + (i % 2 ? -0.1 : 0.14) * b.R, b.R * 0.66, 1.4, dir > 0 ? 0.3 : 2.85, dir, b.R * 0.34, b.R * 0.1); });
    const fog = FLC(FLY.XR / 1.25 - 0, 0);
    const base = [209, 184.8, 50, 6.4];
    s += '<ellipse cx="' + base[0] + '" cy="' + base[1] + '" rx="' + (base[2] + 1.2) + '" ry="' + (base[3] + 1.2) + '" fill="#4d4945"/>';
    B.forEach(c => { s += '<circle cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" r="' + fl1(c[2] + 1.3) + '" fill="#4d4945"/>'; });
    curls.forEach(q => { for (let i = 0; i < q.length - 1; i++) s += '<line x1="' + fl1(q[i][0]) + '" y1="' + fl1(q[i][1]) + '" x2="' + fl1(q[i + 1][0]) + '" y2="' + fl1(q[i + 1][1]) + '" stroke="#4d4945" stroke-width="' + fl1(q[i][2] * 2 + 2.6) + '" stroke-linecap="round"/>'; });
    s += '<ellipse cx="' + base[0] + '" cy="' + base[1] + '" rx="' + base[2] + '" ry="' + base[3] + '" fill="url(#fcl' + u + ')"/>';
    B.forEach(c => { s += '<circle cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" r="' + fl1(c[2]) + '" fill="url(#fcl' + u + ')"/>'; });
    curls.forEach(q => { for (let i = 0; i < q.length - 1; i++) s += '<line x1="' + fl1(q[i][0]) + '" y1="' + fl1(q[i][1]) + '" x2="' + fl1(q[i + 1][0]) + '" y2="' + fl1(q[i + 1][1]) + '" stroke="#b9b3ab" stroke-width="' + fl1(q[i][2] * 2) + '" stroke-linecap="round"/>'; });
    /* belső árnyék-ívek: minden gomoly alsó-bal pereme sötétebb, a teteje világos */
    B.forEach(c => { s += '<path d="M' + fl1(c[0] - c[2] * 0.82) + ' ' + fl1(c[1] + c[2] * 0.3) + 'A' + fl1(c[2] * 0.86) + ' ' + fl1(c[2] * 0.86) + ' 0 0 0 ' + fl1(c[0] + c[2] * 0.2) + ' ' + fl1(c[1] + c[2] * 0.84) + '" fill="none" stroke="#6f6a64" stroke-width="1.5" stroke-linecap="round" opacity=".55"/><path d="M' + fl1(c[0] - c[2] * 0.6) + ' ' + fl1(c[1] - c[2] * 0.5) + 'A' + fl1(c[2] * 0.8) + ' ' + fl1(c[2] * 0.8) + ' 0 0 1 ' + fl1(c[0] + c[2] * 0.15) + ' ' + fl1(c[1] - c[2] * 0.8) + '" fill="none" stroke="#efeae3" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>'; });
    curls.forEach(q => { s += '<path d="M' + q.map(p => fl1(p[0]) + ' ' + fl1(p[1])).join('L') + '" fill="none" stroke="#7b766f" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>'; });
    return s + '</g>';
  },
  /* a szájból kiömlő füstsugár: parázsló hegy, vékonyan indul, az oszlop bal oldalába torkollik */
  stream: u => {
    const m = FLY_MOUTH, C = [[m[0] + 3, m[1] + 1.4, 3], [m[0] + 9.5, m[1] + 3.2, 4.8], [m[0] + 17, m[1] + 6, 6.6], [m[0] + 25, m[1] + 10, 8.8]];
    let s = '<g class="fd-stream d-flame">';
    C.forEach(c => { s += '<circle cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" r="' + fl1(c[2] + 1.2) + '" fill="#4d4945"/>'; });
    C.forEach(c => { s += '<circle cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" r="' + fl1(c[2]) + '" fill="url(#' + (c === C[0] ? 'fsm' : 'fcl') + u + ')"/>'; });
    C.forEach(c => { s += '<path d="M' + fl1(c[0] - c[2] * 0.5) + ' ' + fl1(c[1] - c[2] * 0.55) + 'A' + fl1(c[2] * 0.7) + ' ' + fl1(c[2] * 0.7) + ' 0 0 1 ' + fl1(c[0] + c[2] * 0.2) + ' ' + fl1(c[1] - c[2] * 0.7) + '" fill="none" stroke="#efeae3" stroke-width=".9" stroke-linecap="round" opacity=".7"/>'; });
    return s + '<ellipse cx="' + fl1(m[0] + 1) + '" cy="' + fl1(m[1] + 1) + '" rx="9" ry="7" fill="url(#fgl' + u + ')"/></g>';
  },
  /* halvány füstfoszlányok a száj és az oszlop körül */
  wisp: u => '<g class="fd-wisp" filter="url(#fbl' + u + ')" fill="#cfc9c0"><ellipse cx="170" cy="86" rx="9" ry="4" opacity=".3"/><ellipse cx="176" cy="116" rx="8" ry="3.4" opacity=".22"/><ellipse cx="196" cy="40" rx="8" ry="3.4" opacity=".2"/></g>',
  wingB: u => flyWing('fd-wingB', u, 0.92, -7, 3, true),
  /* a sárkány: farok, test, lábak, hátgerinc (a fej külön réteg) */
  dragon: u => {
    const all = [FLD.tail, FLD.torso, FLD.neck, FLD.hind, FLD.front];
    let s = '<g class="fd-dragon d-body">';
    all.forEach(c => { s += flyChain(c, '#05060a', 2.6); });
    { const c = FLM(-15, 80.5); s += '<ellipse cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" rx="' + fl1(10.5 * 1.5 + 1.3) + '" ry="' + fl1(9 * 1.5 + 1.3) + '" fill="#05060a"/>'; }
    all.forEach(c => { s += flyChain(c, '#1d202c', 0); });
    { const c = FLM(-15, 80.5); s += '<ellipse cx="' + fl1(c[0]) + '" cy="' + fl1(c[1]) + '" rx="' + fl1(10.5 * 1.5) + '" ry="' + fl1(9 * 1.5) + '" fill="#1d202c"/>'; }
    /* has: világosabb sáv a törzs és a nyak alsó oldalán */
    s += flyRail(FLD.torso, 0.62, '#4b536e', 3.2, 0.7) + flyRail(FLD.neck, 0.55, '#4b536e', 2.2, 0.7) + flyRail(FLD.tail.slice(0, 5), 0.5, '#3f465e', 1.6, 0.6);
    /* hát: fénypászma */
    s += flyRail(FLD.torso, -0.62, '#7d86a6', 1.1, 0.55) + flyRail(FLD.neck, -0.6, '#7d86a6', 1, 0.5) + flyRail(FLD.tail.slice(0, 6), -0.6, '#7d86a6', .9, 0.45);
    /* pikkelyívek a törzsön */
    for (let i = 0; i < 16; i++) { const t = (i % 8) / 8, p = FLM(-14 - t * 26, 80 - t * 15 - (i < 8 ? 2.5 : -2.8)); s += '<path d="M' + fl1(p[0] - 2.4) + ' ' + fl1(p[1]) + 'q2.4 2.6 4.8 0" fill="none" stroke="#3a3f52" stroke-width=".8" stroke-linecap="round" opacity=".8"/>'; }
    /* hátgerinc-tüskék */
    const spk = (pts, n, h0) => { for (let i = 0; i < n; i++) { const q = (i + 0.5) / n * (pts.length - 1), a = Math.floor(q), f = q - a, p0 = pts[a], p1 = pts[Math.min(pts.length - 1, a + 1)], x = p0[0] + (p1[0] - p0[0]) * f, y = p0[1] + (p1[1] - p0[1]) * f, r = p0[2] + (p1[2] - p0[2]) * f, tx = p1[0] - p0[0], ty = p1[1] - p0[1], l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, sg = ny > 0 ? 1 : -1, b = FLM(x + sg * nx * r * 0.9, y + sg * ny * r * 0.9), h = Math.max(3.4, h0 - i * 0.5), dx = sg * nx * h * 1.5, dy = -Math.abs(ny) * h * 1.5 - 1; s += '<path d="M' + fl1(b[0] - 2.2) + ' ' + fl1(b[1] + 1) + 'L' + fl1(b[0] + dx * 0.4) + ' ' + fl1(b[1] + dy) + 'L' + fl1(b[0] + 2.2) + ' ' + fl1(b[1] - 0.4) + 'Z" fill="#12131a" stroke="#4a4f63" stroke-width=".6" stroke-linejoin="round"/>'; } };
    spk(FLD.neck, 3, 3.6); spk(FLD.torso, 4, 4.2); spk(FLD.tail.slice(0, 5), 4, 3.8);
    /* a farok végén levél alakú hegy */
    { const e = FLM(-59.4, 39); s += '<path d="M' + fl1(e[0] + 1.4) + ' ' + fl1(e[1] + 1) + 'C' + fl1(e[0] + 4) + ' ' + fl1(e[1] - 6) + ' ' + fl1(e[0] - 2) + ' ' + fl1(e[1] - 11) + ' ' + fl1(e[0] - 5) + ' ' + fl1(e[1] - 8) + 'C' + fl1(e[0] - 2) + ' ' + fl1(e[1] - 4.5) + ' ' + fl1(e[0] - 1) + ' ' + fl1(e[1] - 1) + ' ' + fl1(e[0] + 1.4) + ' ' + fl1(e[1] + 1) + 'Z" fill="#12131a" stroke="#4a4f63" stroke-width=".7" stroke-linejoin="round"/>'; }
    /* mancsok + karmok */
    [[FLD.hind[2], -1], [FLD.front[2], 1]].forEach(q => { const p = FLM(q[0][0] + (q[1] > 0 ? 1.5 : -0.5), q[0][1] - 1.2); s += '<ellipse cx="' + fl1(p[0]) + '" cy="' + fl1(p[1]) + '" rx="6" ry="3" fill="#161821" stroke="#05060a" stroke-width=".8" transform="rotate(8 ' + fl1(p[0]) + ' ' + fl1(p[1]) + ')"/><path d="M' + fl1(p[0] + 3) + ' ' + fl1(p[1] + 1.8) + 'l2.6 2M' + fl1(p[0] + 0.6) + ' ' + fl1(p[1] + 2.6) + 'l1.6 2.6M' + fl1(p[0] - 2) + ' ' + fl1(p[1] + 2.8) + 'l.6 2.8" stroke="#d9d2bf" stroke-width="1.4" stroke-linecap="round"/>'; });
    return s + FLY_LAYERS.head(u) + '</g>';
  },
  /* fej (az eredeti koordináta-rendszerben: orr +x felé; a csoportot a nyak végére tesszük és lehajtjuk), a szem külön csoport: a pupilla követ, pislog */
  head: u => {
    const h = FLM(FLD.head[0], FLD.head[1]);
    let s = '<g class="fd-head" transform="translate(' + fl1(h[0]) + ' ' + fl1(h[1]) + ') rotate(18)">';
    s += '<path d="M6 -10C-1 -17 -11 -21 -21 -19C-13 -15 -9 -11 -4 -4Z" fill="#0f1016" stroke="#555b72" stroke-width=".7" stroke-linejoin="round"/><path d="M10 -9.4C6 -14.6 1 -17.4 -5 -17.8C0 -14.4 2.4 -10.6 4.4 -6Z" fill="#161720" stroke="#555b72" stroke-width=".6" stroke-linejoin="round"/>';
    s += '<path d="M-4 4C-4 -6 4 -12 14 -11.4C22 -10.8 29 -7.2 35.4 -4.4C39 -3 40 -.4 38 1.2L20 4.2L-2 7.4Z" fill="url(#fdr' + u + ')" stroke="#05060a" stroke-width=".9" stroke-linejoin="round"/>';
    s += '<path d="M-2 -3C2 -9 10 -11 17 -10.2C24 -9.4 29 -6.6 34 -4.4" fill="none" stroke="#8d96b4" stroke-width=".8" stroke-linecap="round" opacity=".55"/>';
    s += '<g class="d-jaw"><path d="M-1 7.6L20 4.6L37 2.2L32.6 6.4C24 9.8 10 11.2 0 10.2Z" fill="#171923" stroke="#05060a" stroke-width=".8" stroke-linejoin="round"/><path d="M33 3.2l-.8 2.2l2 -.9zM27 4l-.8 2.1l1.9 -.8zM21 4.8l-.6 1.8l1.7 -.7z" fill="#efe9dc"/></g>';
    s += '<path d="M38 1.4L20 4.2L2 7" fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round"/><ellipse cx="36.2" cy="-2.6" rx="1" ry=".7" fill="#000"/><path d="M34 -2.8l-1.2 -1.6M35.6 -4.4l-.4 -1.2" stroke="#05060a" stroke-width=".6" stroke-linecap="round" opacity=".6"/>';
    s += '<path d="M12.6 -7.4C15 -9.2 19.6 -9 21.4 -6C19 -3.6 14.6 -3.6 12.6 -5.4Z" fill="#08080b"/><path d="M12 -8.4C15 -10.4 19.6 -10.2 22 -7.4" fill="none" stroke="#5c6174" stroke-width=".9" stroke-linecap="round"/>';
    s += '<g class="d-eye"><ellipse cx="17" cy="-4.2" rx="3.3" ry="3.4" fill="#4a2208"/><g clip-path="url(#fce' + u + ')"><ellipse cx="17" cy="-4.2" rx="2.9" ry="3" fill="#ffb02a"/><g class="d-look"><ellipse cx="17.4" cy="-4.2" rx=".9" ry="2.5" fill="#0a0604"/><circle cx="18.2" cy="-5.2" r=".75" fill="#fff"/></g><path class="d-lid" d="M13.6 -8H20.6V-3.6H13.6Z" fill="#1d202c"/></g></g>';
    return s + '</g>';
  },
  wingF: u => flyWing('fd-wingF', u, 1, 0, 0, false),
  puffs: u => '<g class="d-puffs"><circle class="pf1" cx="198" cy="44" r="5"/><circle class="pf2" cx="207" cy="50" r="4.2"/><circle class="pf3" cx="190" cy="56" r="5.4"/></g>'
};
const FLY_ORDER = ['shadow', 'cloud', 'stream', 'wisp', 'wingB', 'dragon', 'wingF', 'puffs'];
function flySvg(u, cls) {
  return '<svg class="' + cls + '" viewBox="0 0 ' + FLY.W + ' ' + FLY.H + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' + flyDefs(u) + FLY_ORDER.map(k => FLY_LAYERS[k](u)).join('') + '<ellipse class="d-hit d-cl" cx="216" cy="118" rx="42" ry="72" fill="transparent"/><ellipse class="d-hit d-dr" cx="80" cy="70" rx="78" ry="62" fill="transparent"/></svg>';
}

registerDecor({
  id: 'kis-sarkany', name: 'Repülő sárkány és füstje', hint: 'Bökd meg: nagyot fúj. Még egyszer: csapkod. A füstoszlopra kattintva megpuffan.', ar: 1.3, k: 1.1, look: true, lean: { n: 4, ang: Math.atan(0.3) },
  svg: u => flySvg(u, 'dc-svg fd-svg'),
  onClick(el, ev, A) {
    const all = ['is-blast', 'is-flap', 'is-puff'];
    if (ev.detail !== 0 && ev.target.closest && ev.target.closest('.d-cl')) { all.forEach(c => el.classList.remove(c)); A.play(el, 'is-puff', 1500); return; }
    const st = A.st, now = Date.now();
    st.n = now - st.last < 9000 ? st.n + 1 : 1; st.last = now;
    all.forEach(c => el.classList.remove(c));
    if (st.n % 2 === 1) A.play(el, 'is-blast', 1700); else A.play(el, 'is-flap', 1600);
  },
  idle(el) {
    const s = dcSt(el); if (Date.now() - s.last < 5000) return;
    if (Math.random() < 0.65) dcPlay(el, 'is-blink', 300); else dcPlay(el, 'is-flap', 1200);
  }
});

registerSet({ id: 'kis-sarkany', name: 'Repülő sárkány és füstje', desc: 'Apró fekete sárkány fújja a füstöt a ferdén dőlő könyvekre: a szájából kiömlő füst krémszínű, tekergő felhőoszloppá dagad, ami nekitámaszkodik a könyveknek és nem hagyja őket eldőlni. Nagyot fúj, csapkod – és a füst is megpuffan.', tip: 'Egymás után kétszer: nagyot fúj, aztán csapkod!', parts: [{ type: 'kis-sarkany', at: 'start' }] });
