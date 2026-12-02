/* ===== 3D díszek: sárkány könyvtámasz (fej-doboz + farok-doboz) =====
   A két doboz a referencia-fotóból kivágott kép (DR_ART): egy-egy textúrás sík a polc síkjában (modell-egység = a fotó px-e; y=0 a doboz alja = a polc;
   a farokcsúcs a polc előlapjára lóg, ahogy a fotón is a kamera felé nyúlik). A kép fényforrás-mentes (MeshBasic): a fotó fénye már benne van, kissé melegített.
   Kis reakciók: a fej szeme felizzik + füst a szájból + enyhe előre dőlés (3 gyors kattintás = dühös); a farokcsúcs külön síkként a zsanérja körül megrándul. */
'use strict';

function bkTex(kind, cb) {   // a kép betöltése egyszer; a Texture a gyorsítótárban marad (l3Clear nem dobja el)
  const T = THREE, ck = L3.kc && L3.kc['bk:' + kind]; if (ck) { cb(ck); return; }
  const img = new Image();
  img.onload = () => { const t = new T.Texture(img); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, L3.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; L3.kc = L3.kc || {}; L3.kc['bk:' + kind] = t; cb(t); };
  img.src = DR_ART[kind].src;
}
/* sík a kép egy ablakával: x0..x1, y0..y1 a kép (0..1, fentről) törtrésze; az origó a (px, py) pont (modell-egységben, a kép bal-felső sarkához képest) */
function bkWin(G, x0, x1, y0, y1, ox, oy) {
  const T = THREE, w = (x1 - x0) * G.W, h = (y1 - y0) * G.H, g = new T.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x0 + uv.getX(i) * (x1 - x0), 1 - y1 + uv.getY(i) * (y1 - y0));   // a textúra v-ja lentről nő
  g.translate(x0 * G.W + w / 2 - ox, -(y0 * G.H + h / 2) + oy, 0);   // bal-felső sarok = (0, 0) a kép síkjában; majd az origóhoz igazítjuk
  return g;
}

/* csak a doboz téglalapja találat (a kilógó pofa/farok csak látvány): a sík metszéspontját a holder helyi (modell-egység) koordinátáiban vizsgáljuk;
   noHit: a mesh sosem találat (a farokcsúcs-sík – az teljesen a dobozon kívül van) */
function bkRay(mesh, holder, G, noHit) {
  const base = THREE.Mesh.prototype.raycast, tmp = [], v = new THREE.Vector3(), x0 = -G.bw / 2, x1 = G.bw / 2, y1 = G.BH - G.bt;
  mesh.raycast = function (rc, out) {
    if (noHit) return;
    tmp.length = 0; base.call(this, rc, tmp); if (!tmp.length) return;
    holder.updateWorldMatrix(true, false);
    for (let i = 0; i < tmp.length; i++) { v.copy(tmp[i].point); holder.worldToLocal(v); if (v.x >= x0 && v.x <= x1 && v.y >= 0 && v.y <= y1) out.push(tmp[i]); }
  };
}

function bkBuild3(it, kind) {
  const T = THREE, G = bkGeom(kind), A = G.A, K = kRoot(it, G.BH), root = K.r, parts = [];
  let S = null;
  const M = { img: new T.MeshBasicMaterial({ color: 0x111116, transparent: true, depthWrite: false, toneMapped: false }) };
  bkTex(kind, t => { M.img.map = t; M.img.color.set(0xffffff); M.img.needsUpdate = true; if (S) S.__apply(); l3Inv(); });
  const part = (m, nm) => { m.userData.part = nm; parts.push(m); return m; };
  const X0 = -G.bxc, Y0 = G.BH, ZI = 1.5;   // a kép bal-felső sarka a csoport koordinátáiban (a doboz közepe x=0, alja y=0); a sík a szomszédok/oldalfal elé lóg (ZI)
  const holder = new T.Group(); root.add(holder);   // a doboz alján álló pivot (előre dőlés)
  let tip = null;
  if (kind === 'fej') {
    const p = new T.Mesh(bkWin(G, 0, 1, 0, 1, 0, 0), M.img); p.position.set(X0, Y0, ZI); bkRay(p, holder, G); holder.add(part(p, 'head'));
  } else {
    const tx = A.tip[0], ty = A.tip[1], e = 3 / G.W;
    const base = new T.Mesh(bkWin(G, 0, tx + e, 0, 1, 0, 0), M.img); base.position.set(X0, Y0, ZI); bkRay(base, holder, G); holder.add(part(base, 'tail'));
    const hx = A.hinge[0] * G.W, hy = A.hinge[1] * G.H;   // zsanér (a kép bal-felső sarkához képest)
    tip = new T.Group(); tip.position.set(X0 + hx, Y0 - hy, ZI + 0.6); holder.add(tip);
    const tm = new T.Mesh(bkWin(G, tx - e, 1, ty, 1, hx, hy), M.img); bkRay(tm, holder, G, true); tip.add(part(tm, 'tail'));
  }
  // vetett árnyék a polcon (a doboz alatt) – a kép nem vet árnyékot
  const bx = 0, bw = G.bw;
  const sh = new T.Mesh(new T.PlaneGeometry(bw * 1.3, 46), new T.MeshBasicMaterial({ map: l3Glow(), color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(bx, 0.5, -16); root.add(sh); M.sh = sh.material;
  // a fej szeme (additív fényfolt) + a szájából szálló füst
  let eye = null;
  if (kind === 'fej') { eye = kGlowSprite(0xffb52e, 72, 0); eye.position.set(X0 + A.eye[0] * G.W, Y0 - A.eye[1] * G.H, 3); eye.visible = false; root.add(eye); M.eye = eye.material; }
  S = kState({ eye: 0, lunge: 0, wag: 0 }, S => {
    M.img.color.setScalar(M.img.map ? 0.94 : 0.07); M.img.color.b *= 0.9;   // enyhe melegítés: a fotó hideg-fehér fényét a meleg polchoz igazítja
    if (eye) { eye.visible = S.eye > 0.02; eye.material.opacity = Math.min(1, S.eye) * 0.95; const k = 0.75 + 0.25 * Math.min(1.4, S.eye); eye.scale.set(72 * k, 72 * k, 1); }
    holder.scale.setScalar(1 + 0.03 * S.lunge); holder.position.z = 5 * S.lunge;
    if (tip) tip.rotation.z = S.wag * 0.07;   // pozitív = a farokcsúcs felfelé (óramutatóval ellentétesen)
  });
  S.__apply();
  const mouth = () => new T.Vector3(X0 + (A.mouth ? A.mouth[0] : 0.2) * G.W, Y0 - (A.mouth ? A.mouth[1] : 0.8) * G.H, 3);
  const puff = (n, big) => { for (let i = 0; i < n; i++) setTimeout(() => { if (L3.on) drParticle(root, 'smoke', mouth(), { vx: -8 - Math.random() * 12, vy: 38 + Math.random() * 22, vz: 4, life: 1.8, big: 5 * big }); }, 120 + i * 260); };
  const ctl = {
    S: S, root: root,
    snort(rage) {   // a szem felizzik (lassú, sima felfutás), füst, enyhe előre dőlés
      ctl.stop(); const e = rage ? 1.35 : 1, lg = rage ? 1 : 0.7;
      ctl.seq = l3Seq().quiet().to(S, { eye: e, lunge: lg }, 0.22, 'out').to(S, { lunge: 0 }, 0.4, 'io').wait(rage ? 1.0 : 0.5).to(S, { eye: 0 }, rage ? 0.9 : 0.8, 'io').play();
      puff(rage ? 5 : 3, rage ? 1.3 : 1);
    },
    gleam() { ctl.stop(); ctl.seq = l3Seq().quiet().to(S, { eye: 0.8 }, 0.5, 'io').wait(0.2).to(S, { eye: 0 }, 0.8, 'io').play(); },   // a farokra kattintáskor / idle: oldalra kapja a tekintetét
    wag(amp) {   // a farokcsúcs felemelkedik, visszaesik, kisebbet billen, nyugszik (~1,6 mp, lassú)
      ctl.stopW(); const a = amp || 1;
      ctl.seqW = l3Seq().quiet().to(S, { wag: a }, 0.38, 'out').to(S, { wag: -0.25 * a }, 0.4, 'io').to(S, { wag: 0.7 * a }, 0.36, 'io').to(S, { wag: 0 }, 0.5, 'io').play();
    },
    idle() { if (kind === 'fej') ctl.gleam(); else ctl.wag(0.7); },
    stop() { if (ctl.seq) ctl.seq.stop(); },
    stopW() { if (ctl.seqW) ctl.seqW.stop(); }
  };
  return { grp: K.g, parts: parts, mats: kMatsAll(M), d: 40, ctl: ctl };
}
function bkClick(kind) {
  return (it, A) => {
    const c = it.ctl;
    if (kind === 'fej') {
      const st = A.st, now = Date.now(); st.n = now - (st.last || 0) < 9000 ? st.n + 1 : 1; st.last = now; const rage = st.n >= 3; if (rage) st.n = 0;
      c.snort(rage); A.linked().forEach(x => { if (x.ctl && x.ctl.wag) setTimeout(() => { if (L3.on) x.ctl.wag(rage ? 1.2 : 0.8); }, 320); });
    } else {
      c.wag(1); A.linked().forEach(x => { if (x.ctl && x.ctl.gleam) setTimeout(() => { if (L3.on) x.ctl.gleam(); }, 250); });
    }
  };
}
registerDecor3({ id: 'tamasz-fej', build: it => bkBuild3(it, 'fej'), onClick: bkClick('fej') });
registerDecor3({ id: 'tamasz-farok', build: it => bkBuild3(it, 'farok'), onClick: bkClick('farok') });
