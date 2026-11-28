/* ===== 3D szárny (v17): csontos, ráncolt hártyájú sárkányszárny két póz között animálható (összehajtott ↔ kitárt / felfelé ↔ lefelé) =====
   Anatómia: váll (S) → felkarcsont → könyök (E) → alkar → csukló (W); a csuklóból 4 megnyúlt ujjcsont (a hártya feszítői) és egy hüvelykkarom. A hártya a csuklótól legyezőszerűen fut a
   perem pontjaihoz (ujjhegyek + íves, befelé hajló szegély két ujj között + a testhez rögzített él); két ujj között „harmonika-redő” (váltakozó irányú kidudorodás), ami kitáráskor kisimul.
   spec = { S:[x,y,z] (a csoport helye), fwd:[x,y,z] (előre), A:{E,W,tips[4],B,n,bend?[4]}, B?:{…} (második póz), amp, sag }; a koordináták a vállhoz (S) képest, a csoport helyén.
   Visszaad: {g, pose(u)} – u = 0 → A póz, u = 1 → B póz; közte a csontok hossza állandó marad (az ujjak irányát interpoláljuk). ===== */
'use strict';

const wgV = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  len: a => Math.hypot(a[0], a[1], a[2]), lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
/* csont-cső: a→b, a közepe a bend-del (vektor) kihajlítva; (re)generálás helyben */
function wgBoneSet(geo, a, b, r0, r1, bend) {
  const bd = bend || [0, 0, 0], mid = [(a[0] + b[0]) / 2 + bd[0], (a[1] + b[1]) / 2 + bd[1], (a[2] + b[2]) / 2 + bd[2]];
  l3TubeSet(geo, t => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * mid[0] + t * t * b[0], u * u * a[1] + 2 * u * t * mid[1] + t * t * b[1], u * u * a[2] + 2 * u * t * mid[2] + t * t * b[2]]; }, t => r0 + (r1 - r0) * t, (t, an) => 1 + 0.05 * Math.sin(t * 14), [0, 0, 1]);
}
function dgWingRig(M, cs, sp) {
  const T = THREE, g = new T.Group(); g.position.set(sp.S[0], sp.S[1], sp.S[2]);
  const A = sp.A, B2 = sp.B || null, nF = A.tips.length, NS = 4, RING = [0.28, 0.54, 0.78, 1], amp0 = sp.amp != null ? sp.amp : 3, sag = sp.sag != null ? sp.sag : 0.3;
  /* a hártya két legyezőből áll: (1) a csuklóból az ujjak közti mezők (ujjhegyek + íves szegélyek + a testhez rögzített B pont), (2) a könyökből a belső mező (W–B–test-vonal–S) */
  const bdA = [], bdB = [{ k: 'W', rib: 1 }, { k: 'B', rib: 1 }];
  for (let i = 0; i < nF; i++) { bdA.push({ k: 'tip', i: i, rib: 1 }); for (let q = 1; q <= NS; q++) bdA.push({ k: 'sc', i: i, u: q / (NS + 1), s: i % 2 ? -1 : 1, rib: 0 }); }   // az utolsó ujj után a B-be futó szegély
  bdA.push({ k: 'B', rib: 1 });
  [0.2, 0.4, 0.6, 0.8].forEach((t, q) => bdB.push({ k: 'bl', t: t, s: q % 2 ? 1 : -1, rib: 0.3 })); bdB.push({ k: 'S', rib: 1 });
  const fans = [{ c: 'W', bd: bdA, ring: RING }, { c: 'E', bd: bdB, ring: [0.5, 1] }];
  let nv = 0; fans.forEach(f => { f.v0 = nv; nv += 1 + f.ring.length * f.bd.length; });
  const pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = [];
  /* színek: a csukló környékén sötétebb (vastagabb hártya), kifelé világosabb; a csontok mentén (rib) mélyebb tónus */
  const c0 = cs.mem0, c1 = cs.mem1, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  fans.forEach(f => {
    const NB = f.bd.length, NR = f.ring.length, v0 = f.v0;
    for (let i = 0; i < NB - 1; i++) idx.push(v0, v0 + 1 + i, v0 + 2 + i);
    for (let r = 0; r < NR - 1; r++) for (let i = 0; i < NB - 1; i++) { const a = v0 + 1 + r * NB + i, b = a + 1, c = a + NB, d = c + 1; idx.push(a, c, b, b, c, d); }
    col.set(mix(c0, c1, 0.1), v0 * 3);
    for (let r = 0; r < NR; r++) for (let i = 0; i < NB; i++) { const k = f.ring[r], c = mix(c0, c1, Math.pow(k, 1.3) * (0.6 + 0.4 * (1 - f.bd[i].rib * 0.9))), sh = 0.8 + 0.2 * (1 - f.bd[i].rib), o = (v0 + 1 + r * NB + i) * 3; col[o] = c[0] * sh; col[o + 1] = c[1] * sh; col[o + 2] = c[2] * sh; }
  });
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mem = new T.Mesh(geo, M.mem); mem.castShadow = true; mem.receiveShadow = true; mem.frustumCulled = false; g.add(mem);
  /* csontok */
  const bones = [], mkBone = () => { const gg = l3TubeGeo(10, 6), m = new T.Mesh(gg, M.bone); m.castShadow = true; m.frustumCulled = false; g.add(m); return { g: gg, m: m }; };
  const hum = mkBone(), ulna = mkBone(); for (let i = 0; i < nF; i++) bones.push(mkBone());
  const ball = r => { const m = new T.Mesh(new T.SphereGeometry(r, 10, 8), M.bone); m.castShadow = true; g.add(m); return m; };
  const jS = ball(3.0), jE = ball(2.5), jW = ball(2.7);
  const thumb = new T.Mesh(new T.ConeGeometry(1.7, 8.5, 7), M.claw); thumb.castShadow = true; g.add(thumb);
  const tipClaw = new T.Mesh(new T.ConeGeometry(0.9, 4, 6), M.claw); tipClaw.castShadow = true; g.add(tipClaw);
  const up = new T.Vector3(0, 1, 0), orient = (m, from, dir) => { m.position.set(from[0], from[1], from[2]); m.quaternion.setFromUnitVectors(up, new T.Vector3(dir[0], dir[1], dir[2]).normalize()); };

  function pose(u) {
    const t = B2 ? Math.min(1, Math.max(0, u)) : 0, Bp = B2 || A, lerp = wgV.lerp;
    const E = lerp(A.E, Bp.E, t), W = lerp(A.W, Bp.W, t), Bb = lerp(A.B, Bp.B, t), n = wgV.norm(lerp(A.n, Bp.n, t)), amp = amp0 * (1 - t) + amp0 * 0.18 * t;
    const tips = A.tips.map((a, i) => {
      const b = Bp.tips[i], da = wgV.norm(wgV.sub(a, A.W)), db = wgV.norm(wgV.sub(b, Bp.W)), L = wgV.len(wgV.sub(a, A.W)) * (1 - t) + wgV.len(wgV.sub(b, Bp.W)) * t;
      return wgV.add(W, wgV.mul(wgV.norm(lerp(da, db, t)), L));
    });
    const S0 = [0, 0, 0], bp = q => {   // a perem egy pontja: [pozíció, redő-amplitúdó]
      if (q.k === 'tip') return [tips[q.i], 0];
      if (q.k === 'sc') {
        const p0 = tips[q.i], p1 = q.i < nF - 1 ? tips[q.i + 1] : Bb, m = lerp(p0, p1, q.u), sg = sag * (q.i < nF - 1 ? 1 : 1.5) * 4 * q.u * (1 - q.u);
        return [wgV.add(m, wgV.mul(wgV.sub(W, m), sg)), amp * q.s * Math.sin(q.u * Math.PI)];
      }
      if (q.k === 'B') return [Bb, 0]; if (q.k === 'W') return [W, 0]; if (q.k === 'S') return [S0, 0];
      return [lerp(Bb, S0, q.t), amp * 0.5 * q.s];
    };
    fans.forEach(f => {
      const C = f.c === 'W' ? W : E, NB = f.bd.length, NR = f.ring.length, pts = f.bd.map(bp), o0 = f.v0 * 3;
      pos[o0] = C[0]; pos[o0 + 1] = C[1]; pos[o0 + 2] = C[2];
      for (let r = 0; r < NR; r++) {
        const k = f.ring[r], kd = Math.pow(k, 1.25);
        for (let i = 0; i < NB; i++) {
          const p = pts[i][0], a = pts[i][1] * kd, o = (f.v0 + 1 + r * NB + i) * 3;
          pos[o] = C[0] + (p[0] - C[0]) * k + n[0] * a; pos[o + 1] = C[1] + (p[1] - C[1]) * k + n[1] * a; pos[o + 2] = C[2] + (p[2] - C[2]) * k + n[2] * a;
        }
      }
    });
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    wgBoneSet(hum.g, S0, E, 3.5, 2.8, A.hb ? wgV.mul(n, A.hb * (1 - t)) : null);
    wgBoneSet(ulna.g, E, W, 2.8, 2.3, A.ub ? wgV.mul(n, A.ub * (1 - t)) : null);
    tips.forEach((tp, i) => { const bnd = A.bend && A.bend[i] ? wgV.mul(A.bend[i], 1 - t) : null; wgBoneSet(bones[i].g, W, tp, i === 0 ? 2.5 : 2.0, i === 0 ? 0.8 : 0.55, bnd); });
    jS.position.set(0, 0, 0); jE.position.set(E[0], E[1], E[2]); jW.position.set(W[0], W[1], W[2]);
    const fw = wgV.norm(sp.fwd || [-1, 0, 0]), fo = wgV.norm(wgV.add(wgV.sub(W, E), wgV.mul(fw, 9)));
    orient(thumb, wgV.add(W, wgV.mul(fo, 3)), fo);
    const d0 = wgV.norm(wgV.sub(tips[0], W)); orient(tipClaw, wgV.add(tips[0], wgV.mul(d0, 0.8)), d0);
  }
  pose(0);
  const api = { g: g, pose: pose, mem: mem };
  g.traverse(o => { if (o.isMesh) o.userData.wing = true; });
  return api;
}
