/* ===== Díszek: sárkány könyvtámasz (fej-doboz + farok-doboz) – 2D tartalék + közös adatok =====
   A két doboz a user referencia-fotójának másolata: a nyomat a fotóból átlátszó háttérrel kivágott kép (DR_ART, src/dragon-img.js,
   a tools/make-dragons.py generálja) – ugyanaz a kép a 3D polcon is. A fej a polc elejére, a farok a végére kerül, közéjük állnak a könyvek.
   Kis reakciók (a fotót nem torzítják): fej: a szem felizzik, füst száll fel a szájából, kicsit előrébb dől (3 gyors kattintás = dühös);
   farok: a farokcsúcs megrándul (a fej ilyenkor oldalra kapja a tekintetét). A képméret a polc magasságához igazodik: a doboz alja = a polc. */
'use strict';

/* A díszként csak a DOBOZ számít (hely a polcon, ar, kattintási/húzási terület): a kép doboz-téglalapja = [box]. Ami kilóg belőle (pofa, karmok, farok)
   csak látvány: a szomszédos könyv fölé rajzolódik, de nem foglal helyet és nem kap kattintást/hover-t. A modell-egység a kivágás px-e; y=0 a kép teteje. */
function bkGeom(kind) {
  const A = DR_ART[kind], BH = A.box[3] * A.h, bx0 = A.box[0] * A.w, bw = (A.box[2] - A.box[0]) * A.w;   // BH: a doboz alja (a kép tetejétől); ami alatta van (a farokcsúcs), a polc előlapjára lóg
  return { A: A, W: A.w, H: A.h, BH: BH, bx0: bx0, bw: bw, bxc: bx0 + bw / 2, bt: A.box[1] * A.h, ar: bw / BH };
}
const bkAr = kind => bkGeom(kind).ar;
const bkPrevAr = kind => { const A = DR_ART[kind]; return A.w / A.h; };

function bkSvg(u, kind) {
  const g = bkGeom(kind), A = g.A, W = g.W, H = g.H, BH = g.BH, f = n => n.toFixed(1), pc = n => (n * 100).toFixed(2) + '%';
  // viewBox = csak a doboz (ezt a területet tölti ki a gomb); a kép teljes méretben, y=0-tól rajzolódik, a kilógó rész az overflow:visible miatt látszik
  const pv = u.charAt(0) === 'p', vb = pv ? '0 0 ' + f(W) + ' ' + f(H) : f(g.bx0) + ' 0 ' + f(g.bw) + ' ' + f(BH);   // előnézet (Díszek ablak): a teljes kép látszik, hogy ne lógjon ki a csempéből
  let s = '<svg class="dc-svg bk-svg bk-' + kind + '" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><defs>' +
    '<radialGradient id="be' + u + '"><stop offset="0" stop-color="#fff4c0" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb62e" stop-opacity=".65"/><stop offset="1" stop-color="#ff8a10" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="bs' + u + '"><stop offset="0" stop-color="#c9ccd6" stop-opacity=".7"/><stop offset="1" stop-color="#9aa0b0" stop-opacity="0"/></radialGradient>';
  if (kind === 'farok') {   // a farokcsúcs külön mozog: két ablak ugyanabból a képből (3 px átfedés a varratnál)
    const ty = A.tip[1] * H, tx = A.tip[0] * W;
    s += '<clipPath id="bb' + u + '"><rect x="0" y="0" width="' + f(tx + 3) + '" height="' + f(H) + '"/></clipPath><clipPath id="bt' + u + '"><rect x="' + f(tx - 3) + '" y="' + f(ty) + '" width="' + f(W - tx + 3) + '" height="' + f(H - ty) + '"/></clipPath>';
  }
  s += '</defs><ellipse cx="' + f(g.bxc) + '" cy="' + f(BH + 1) + '" rx="' + f(g.bw * 0.62) + '" ry="5" fill="rgba(0,0,0,.42)"/>';
  if (kind === 'fej') {
    const ex = A.eye[0] * W, ey = A.eye[1] * H, mx = A.mouth[0] * W, my = A.mouth[1] * H;
    s += '<g class="bk-all" style="transform-origin:' + pc(g.bxc / W) + ' ' + pc(BH / H) + '"><image href="' + A.src + '" x="0" y="0" width="' + f(W) + '" height="' + f(H) + '" preserveAspectRatio="none"/>' +
      '<circle class="bk-eye" cx="' + f(ex) + '" cy="' + f(ey) + '" r="26" fill="url(#be' + u + ')"/>';
    for (let i = 0; i < 4; i++) s += '<circle class="bk-puff" cx="' + f(mx + (i - 1.5) * 6) + '" cy="' + f(my - 4) + '" r="' + (9 + (i % 2) * 3) + '" fill="url(#bs' + u + ')" style="--dl:' + (i * 0.28).toFixed(2) + 's;--dx:' + (-10 - i * 7) + 'px"/>';
    s += '</g>';
  } else {
    s += '<g class="bk-all"><image href="' + A.src + '" x="0" y="0" width="' + f(W) + '" height="' + f(H) + '" preserveAspectRatio="none" clip-path="url(#bb' + u + ')"/>' +
      '<g class="bk-tip" style="transform-origin:' + pc(A.hinge[0]) + ' ' + pc(A.hinge[1]) + '"><image href="' + A.src + '" x="0" y="0" width="' + f(W) + '" height="' + f(H) + '" preserveAspectRatio="none" clip-path="url(#bt' + u + ')"/></g></g>';
  }
  return s + '<rect class="d-hit" x="' + f(g.bx0) + '" y="' + f(g.bt) + '" width="' + f(g.bw) + '" height="' + f(BH - g.bt) + '" fill="transparent"/></svg>';
}

registerDecor({
  id: 'tamasz-fej', name: 'Sárkány könyvtámasz – fej', hint: 'A polc elején tartja a könyveket. Kattints rá: felvillan a szeme, füst száll fel. Három gyors kattintásra dühös lesz.', ar: bkAr('fej'), prevAr: bkPrevAr('fej'), k: 0.8,
  svg: u => bkSvg(u, 'fej'),
  onClick(el, ev, A) {
    const st = A.st, now = Date.now(); st.n = now - st.last < 9000 ? st.n + 1 : 1; st.last = now;
    if (st.n >= 3) { st.n = 0; A.play(el, 'is-rage', 2600); A.play(el, 'is-snort', 2000); } else A.play(el, 'is-snort', 1900);
    A.linked(el).forEach(x => A.at(() => dcPlay(x, 'is-wag', 1800), 320));
  },
  idle(el) { dcPlay(el, 'is-gleam', 1700); }
});
registerDecor({
  id: 'tamasz-farok', name: 'Sárkány könyvtámasz – farok', hint: 'A sor végén tartja a könyveket. Kattints rá: a farokcsúcs megrándul, a fej oldalra kapja a tekintetét.', ar: bkAr('farok'), prevAr: bkPrevAr('farok'), k: 0.8,
  svg: u => bkSvg(u, 'farok'),
  onClick(el, ev, A) { A.play(el, 'is-wag', 1800); A.linked(el).forEach(x => A.at(() => dcPlay(x, 'is-gleam', 1700), 250)); },
  idle(el) { dcPlay(el, 'is-wag', 1800); }
});
registerSet({ id: 'tamasz-par', name: 'Sárkány könyvtámasz (fej + farok)', desc: 'Két fekete doboz: az egyikből egy sárkány feje, a másikból a farka nyúlik ki. A fej a polc elejére, a farok a végére kerül, közéjük állnak a könyvek. A képük a referencia-fotóról van kivágva.', tip: 'Kattints a fejre vagy a farokra!', parts: [{ type: 'tamasz-fej', at: 'start' }, { type: 'tamasz-farok', at: 'end' }] });
