/* ===== Könyvtár (v2): részletek-ablak, megjelenés-szerkesztés, húzás (pointer events) és billentyű-mozgatás ===== */
'use strict';

/* ---------- gerinc-részletek + megjelenés ---------- */
function bookPopup(b) {
  const prev = h('div', { class: 'lb-prev', 'aria-hidden': 'true' });
  const syncs = [], lhP = libLH();
  const paint = () => {   // nagy, pontos előnézet: ugyanaz a rajzoló, mint a 3D polcon (cím, minta, fólia)
    clear(prev);
    const L = spineLook(b), F = titleFit(b, L, lhP), hh = Math.round(L.k * (lhP - 40)), sc = Math.min(1.7, 300 / hh);
    let cv = null; try { cv = spineDraw(b, L, F, L.w, hh, 3, true).cv; } catch (e) { cv = null; }
    if (cv) { cv.className = 'lb-bigspine'; cv.style.width = Math.round(L.w * sc) + 'px'; cv.style.height = Math.round(hh * sc) + 'px'; prev.appendChild(cv); }
    else { const sl = slotEl(b, false); sl.classList.add('static'); prev.appendChild(sl); }
  };
  const changed = () => { delete b.example; persist(); paint(); syncs.forEach(f => f()); };
  function chipRow(label, items, cur, set) {
    const chips = items.map(x => h('button', { type: 'button', class: 'chip sm', onclick: () => { set(x[1]); changed(); } }, x[0]));
    syncs.push(() => chips.forEach((c, i) => { const on = cur() === items[i][1]; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }));
    return h('div', { class: 'lb-opt' }, h('span', { class: 'lbl' }, label), h('div', { class: 'row wrap' }, chips));
  }
  /* miniatűr-választó: minden lehetőség a könyv SAJÁT színeivel, kicsiben megrajzolva */
  function thumbRow(label, items, cur, setv, field) {
    const btns = items.map(it => h('button', { type: 'button', class: 'lb-th', title: it[0], 'aria-label': label + ': ' + it[0], onclick: () => { setv(it[1]); changed(); } }, h('span', { class: 'lb-th-n' }, it[0])));
    syncs.push(() => btns.forEach((bt, k) => {
      const on = cur() === items[k][1]; bt.classList.toggle('on', on); bt.setAttribute('aria-pressed', on);
      const old = bt.querySelector('canvas'); if (old) old.remove();
      const vb = Object.assign({}, b); if (items[k][1] == null) delete vb[field]; else vb[field] = items[k][1];
      try { const c = spineDraw(vb, spineLook(vb), null, 30, 84, 2, false).cv; c.style.width = '30px'; c.style.height = '84px'; bt.insertBefore(c, bt.firstChild); } catch (e) { }
    }));
    return h('div', { class: 'lb-opt' }, h('span', { class: 'lbl' }, label), h('div', { class: 'lb-ths' }, btns));
  }
  const look = () => spineLook(b);
  const swatches = PALETTE.map(c => h('button', { type: 'button', class: 'lb-sw', style: { background: c }, title: c, 'aria-label': 'Szín: ' + c, onclick: () => { b.color = c; changed(); } }));
  const custom = h('input', { type: 'color', class: 'lb-color', 'aria-label': 'Saját szín', value: look().color, oninput: e => { b.color = e.target.value; changed(); } });
  syncs.push(() => { const cur = look().color.toLowerCase(); swatches.forEach((s, i) => s.classList.toggle('on', PALETTE[i] === cur)); custom.value = cur; });
  const colorRow = h('div', { class: 'lb-opt' }, h('span', { class: 'lbl' }, 'Borító színe'), h('div', { class: 'lb-sws' }, swatches, h('label', { class: 'lb-sw custom', title: 'Saját szín választása' }, custom, ic('plus', 14))));
  const foils = FOILS.map(f => h('button', { type: 'button', class: 'lb-sw foil' + (f[2] ? ' metal' : ''), style: { background: f[1] }, title: f[0], 'aria-label': 'Díszítés: ' + f[0], onclick: () => { b.acc = f[1]; changed(); } }));
  syncs.push(() => { const cur = look().acc.toLowerCase(); foils.forEach((s, i) => s.classList.toggle('on', FOILS[i][1] === cur)); });
  const foilRow = h('div', { class: 'lb-opt' }, h('span', { class: 'lbl' }, 'Díszítés (fólia / festék)'), h('div', { class: 'lb-sws' }, foils, btn('Auto', { kind: 'ghost sm', onclick: () => { delete b.acc; changed(); } })));

  const rnd = () => { const r = Math.random; b.color = PALETTE[Math.floor(r() * PALETTE.length)]; b.style = Math.floor(r() * SPINE_STYLES.length); b.pat = Math.floor(r() * SPINE_PATS.length); b.acc = FOILS[Math.floor(r() * FOILS.length)][1]; changed(); };
  const shelfOf = () => S.shelves.find(s => s.ids.indexOf(b.id) >= 0);
  const applyShelf = () => { const sh = shelfOf(); if (!sh) return; let n = 0; sh.ids.forEach(id => { const o = bookById(id); if (o && o !== b) { ['style', 'pat', 'acc'].forEach(k => { if (b[k] == null) delete o[k]; else o[k] = b[k]; }); n++; } }); persist(); toast(n ? 'A stílus átvéve a polc többi könyvén (' + n + ' db)' : 'Nincs másik könyv ezen a polcon'); };

  const sel = h('select', { id: 'lb-shelf', 'aria-label': 'Polc', onchange: e => moveToShelf(b.id, e.target.value) }, S.shelves.map(s => h('option', { value: s.id, selected: s.ids.indexOf(b.id) >= 0 }, s.name)));
  const info = h('div', { class: 'lb-info' },
    h('h3', null, b.title), b.author ? h('div', { class: 'bk-author' }, b.author) : null,
    h('div', { class: 'bk-tags' }, Engine.splitList(b.genre).map(g => h('span', { class: 'pill' }, g)), Engine.splitList(b.mood).map(g => h('span', { class: 'pill mood' }, g)), +b.pages ? h('span', { class: 'bk-pages' }, b.pages + ' oldal') : null),
    b.note ? h('div', { class: 'bk-note' }, b.note) : null,
    h('div', { class: 'row wrap lb-quick' }, btn('Véletlen kinézet', { kind: 'sm', icon: 'shuffle', onclick: rnd }), btn('Stílus a polc többi könyvére', { kind: 'ghost sm', onclick: applyShelf }), btn('Alaphelyzet', { kind: 'ghost sm', onclick: () => { ['color', 'style', 'h', 'th', 'pat', 'acc'].forEach(k => delete b[k]); changed(); } })));

  paint();
  const m = openModal({
    title: 'Könyv', wide: true, cls: 'lb-modal',
    body: [
      h('div', { class: 'lb-top' }, prev, info),
      chipRow('Státusz', STATUSES.map(s => [s[1], s[0]]), () => b.status, v => { b.status = v; }),
      h('div', { class: 'lb-sec' }, h('h4', null, 'Megjelenés a polcon'),
        colorRow,
        thumbRow('Kötés', SPINE_STYLES.map((n, i) => [n, i]).concat([['Auto', null]]), () => (b.style == null ? null : b.style), v => { if (v == null) delete b.style; else b.style = v; }, 'style'),
        thumbRow('Minta', SPINE_PATS.map((n, i) => [n, i]).concat([['Auto', null]]), () => (b.pat == null ? null : b.pat), v => { if (v == null) delete b.pat; else b.pat = v; }, 'pat'),
        foilRow,
        chipRow('Magasság', SPINE_H.map(x => [x[0], x[1]]).concat([['Auto', null]]), () => (b.h == null ? null : b.h), v => { if (v == null) delete b.h; else b.h = v; }),
        chipRow('Vastagság', SPINE_TH.map(x => [x[0], x[1]]), () => b.th || 0, v => { if (v) b.th = v; else delete b.th; })),
      h('div', { class: 'field lb-shelfsel' }, h('label', { for: 'lb-shelf' }, 'Melyik polcon áll'), sel)
    ],
    actions: [
      { label: 'Törlés', kind: 'danger', icon: 'trash', onClick: () => { setTimeout(() => deleteBook(b), 0); } },
      { label: 'Szerkesztés', icon: 'edit', onClick: () => { setTimeout(() => bookModal(b), 0); } },
      { label: 'Kész', kind: 'primary' }
    ],
    onClose: () => { if ($('.lb')) drawLibrary(); }, focus: '.btn.primary'
  });
  syncs.forEach(f => f());
  return m;
}

/* ---------- billentyűk ---------- */
function libKey(e) {
  const sp = e.target.closest && e.target.closest('.lb-sp'); if (!sp) return;
  const k = e.key, id = sp.dataset.id;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (SH.edit && e.shiftKey) {
    if (k === 'ArrowLeft') { e.preventDefault(); moveBook(id, -1, 0); }
    else if (k === 'ArrowRight') { e.preventDefault(); moveBook(id, 1, 0); }
    else if (k === 'ArrowUp') { e.preventDefault(); moveBook(id, 0, -1); }
    else if (k === 'ArrowDown') { e.preventDefault(); moveBook(id, 0, 1); }
    return;
  }
  if (!e.shiftKey && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    const all = $$('.lb-sp'), n = all[all.indexOf(sp) + (k === 'ArrowLeft' ? -1 : 1)];
    if (n) { e.preventDefault(); n.focus(); }
  }
}

/* ---------- húzás (egér + érintés): v19 – hosszú nyomásra bármikor, „Átrendezés” módban azonnal ---------- */
const DND = { s: null, dragged: false, fin: null, late: false };   // fin: a lerakás animációjának lezárója; late: húzás közben elhalasztott újraépítés
const dndBusy = () => !!DND.s || !!DND.fin;
function dndFlush() { if (DND.late && !dndBusy() && $('.shelf-body')) drawLibrary(); }   // a húzás alatt elhalasztott újraépítés most pótolható
function dndBlur() { const s = DND.s; if (!s) return; s.cancel = true; (s.l3 ? l3DndEnd : dndEnd)({ type: 'blur' }); }   // az ablak elvesztése (alt-tab, felugró) = mégse
window.addEventListener('blur', dndBlur); document.addEventListener('visibilitychange', () => { if (document.hidden) dndBlur(); });
/* újraépítés előtt: a félbehagyott húzást és a lerakás animációját tisztán lezárjuk (különben árva szellem-példány maradna) */
function dndAbort() {
  if (DND.fin) DND.fin();
  const s = DND.s; if (!s) return; DND.s = null;
  dndPressClear(s); cancelAnimationFrame(s.raf); dndOff(); if (typeof l3DndOff === 'function') l3DndOff();
  if (s.ghost) s.ghost.remove();
  if (typeof l3MkFree === 'function') l3MkFree(s);
  document.documentElement.classList.remove('dragging'); DND.dragged = false;
}
const dndOwn = e => { const s = DND.s; return !s || !e || !/^pointer/.test(e.type) || s.pid == null || e.pointerId == null || e.pointerId === s.pid; };   // csak a megfogó mutató számít (második ujj / toll nem szakítja meg)
const dndLost = e => e.type === 'pointermove' && e.pointerType === 'mouse' && e.buttons === 0;   // az egérgomb már fel van engedve, de a pointerup nem érkezett meg
const DND_LP = 340;   // „Átrendezés” módban: ennyi ms nyomva tartás után kiemelkedik (rövid, nem kell várni)
const DND_T1 = 750, DND_T2 = 1500;   // normál módban (v21): 0,75 mp → a könyv kidől; 1,5 mp → kiugrik és húzható
function dndPressClear(s) { clearTimeout(s.lp); clearTimeout(s.lp1); clearTimeout(s.lp2); if (s.slot && s.slot.classList) s.slot.classList.remove('lb-press', 'lb-tip', 'lb-wig'); }
function dndTip(s) { if (s.slot && s.slot.classList) s.slot.classList.add('lb-tip'); try { if (navigator.vibrate && s.touch) navigator.vibrate(8); } catch (e) { } }
document.addEventListener('touchmove', e => { if (DND.s && DND.s.on && e.cancelable) e.preventDefault(); }, { passive: false });   // húzás közben az érintés nem görgeti az oldalt
const lbText = t => { const el = t && (t.nodeType === 1 ? t : t.parentElement); return !!(el && el.closest && el.closest('.lb-shelves') && !el.closest('input, textarea, select')); };   // a polcok felülete (a beviteli mezők nélkül)
document.addEventListener('contextmenu', e => { if (lbText(e.target)) e.preventDefault(); });   // v22: a hosszú nyomás (0,75–1,5 mp) közben a böngésző/rendszer menüje (Android/iOS) ne vegye el az érintést
document.addEventListener('selectstart', e => { if (lbText(e.target)) e.preventDefault(); });   // …és ne indítson szövegkijelölést
function dndStale(e) {   // v22: új elsődleges lenyomás érkezik, de még él egy régi állapot → az előző mozdulat vége (pointerup/cancel) elveszett: takarítunk, hogy ne ragadjon be
  const s = DND.s; if (!s) return false;
  if (e.isPrimary === false || s.touch !== (e.pointerType === 'touch')) return false;   // második ujj / más típusú mutató: nem a régi vége
  if (s.on) { (s.l3 ? l3DndEnd : dndEnd)({ type: 'pointercancel', pointerId: s.pid }); return true; }   // húzás közben veszett el a felengedés: visszamegy a helyére, az új lenyomást most nem kezdjük el
  DND.s = null; if (s.l3) { l3PressEnd(s); l3DndOff(); } else { dndPressClear(s); dndOff(); }   // csak nyomva tartás volt: egyszerűen lezárjuk, az új lenyomás mehet
  return false;
}
function dndStart(e) {
  if (e.button !== 0) return;
  if (dndStale(e) || DND.s) return;
  let sp = e.target.closest && e.target.closest('.lb-sp'); if (!sp) return;
  if (DND.fin) { const id0 = sp.dataset.id; DND.fin(); sp = $('.lb-sp[data-id="' + id0 + '"]'); if (!sp) return; }   // újrafogás a lerakás alatt: az előző lerakás azonnal befejeződik (a polc újraépül, ezért újra megkeressük a könyvet)
  const s = DND.s = { id: sp.dataset.id, sp: sp, slot: sp.parentNode, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, on: false, gap: null, ghost: null, raf: 0, last: '', touch: e.pointerType === 'touch', lp: 0, pid: e.pointerId };
  const q = SH.edit;   // „Átrendezés” módban rövid várakozás, egyébként két lépcső: kidől (DND_T1), majd kiugrik (DND_T2)
  s.lp = setTimeout(() => { if (DND.s === s && !s.on) dndBegin(); }, q ? DND_LP : DND_T2);
  if (q) { if (s.slot && s.slot.classList) s.slot.classList.add('lb-press'); }   // „megfogtad”: a könyv kijjebb jön
  else {
    s.lp1 = setTimeout(() => { if (DND.s === s && !s.on) dndTip(s); }, DND_T1);
    s.lp2 = setTimeout(() => { if (DND.s === s && !s.on && s.slot && s.slot.classList) s.slot.classList.add('lb-wig'); }, DND_T2 - 300);   // az utolsó 0,3 mp-ben remeg: mindjárt kiugrik
  }
  window.addEventListener('pointermove', dndMove);
  window.addEventListener('pointerup', dndEnd);
  window.addEventListener('pointercancel', dndEnd);
  window.addEventListener('keydown', dndKey, true);
}
function dndOff() {
  window.removeEventListener('pointermove', dndMove); window.removeEventListener('pointerup', dndEnd); window.removeEventListener('pointercancel', dndEnd); window.removeEventListener('keydown', dndKey, true);
}
function dndMove(e) {
  const s = DND.s; if (!s || s.l3 || !dndOwn(e)) return;
  if (dndLost(e)) { dndEnd({ type: 'pointerup', pointerId: e.pointerId }); return; }
  s.x = e.clientX; s.y = e.clientY;
  if (s.on) { e.preventDefault(); return; }
  if (Math.hypot(s.x - s.x0, s.y - s.y0) < (SH.edit ? (s.touch ? 9 : 6) : (s.touch ? 16 : 14))) return;   // a hosszabb tartásnál nagyobb remegés-tűrés (v22)
  if (SH.edit) { dndBegin(); return; }   // „Átrendezés” módban nem kell várni
  dndPressClear(s); dndOff(); DND.s = null; dndFlush();   // a nyomva tartás előtt elmozdult: nem húzás (görgetés)
}
function dndBegin() {
  const s = DND.s; if (!s || s.on) return; dndPressClear(s);
  s.on = true; DND.dragged = true;
  const r = s.slot.getBoundingClientRect(), br = s.sp.getBoundingClientRect();
  s.w = r.width; s.hh = br.height; s.bw = br.width;
  const css = s.slot.getAttribute('style') || '';
  s.ghost = h('div', { class: 'lb-ghost', style: { width: br.width + 'px', height: br.height + 'px' } }, s.sp.cloneNode(true));
  s.ghost.style.cssText += ';' + css;
  document.body.appendChild(s.ghost);
  s.gap = h('div', { class: 'lb-slot lb-gap' }); s.gap.style.cssText = css; s.gap.style.width = r.width + 'px';
  s.slot.parentNode.insertBefore(s.gap, s.slot);
  s.slot.classList.add('lb-src');
  document.documentElement.classList.add('dragging');
  try { if (navigator.vibrate && s.touch) navigator.vibrate(22); } catch (e) { }
  s.raf = requestAnimationFrame(dndTick);
}
function dndTick() {
  const s = DND.s; if (!s || !s.on) return;
  s.ghost.style.transform = 'translate(' + Math.round(s.x - s.w / 2) + 'px,' + Math.round(s.y - s.hh * 0.6) + 'px) rotate(4deg)';
  const vh = window.innerHeight;
  if (s.y < 80) window.scrollBy(0, -Math.ceil((80 - s.y) / 4)); else if (s.y > vh - 80) window.scrollBy(0, Math.ceil((s.y - (vh - 80)) / 4));
  const key = s.x + ',' + s.y + ',' + window.scrollY;
  if (key !== s.last) { s.last = key; dndTarget(s); }
  s.raf = requestAnimationFrame(dndTick);
}
/* a rés beszúrása: a szomszédok finoman odacsúsznak (FLIP: csak transform) */
function dndFlip(s, move) {
  const rows = $$('.lb-row'), before = new Map();
  rows.forEach(r => Array.from(r.children).forEach(c => { if (c.classList.contains('lb-slot') && c !== s.gap && c !== s.slot) before.set(c, c.getBoundingClientRect()); }));
  move();
  const moved = [];
  before.forEach((r0, c) => { const r1 = c.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top; if (Math.abs(dx) + Math.abs(dy) > 1) { c.style.transition = 'none'; c.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; moved.push(c); } });
  if (!moved.length) return;
  moved[0].getBoundingClientRect();
  moved.forEach(c => { c.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)'; c.style.transform = ''; });
  setTimeout(() => moved.forEach(c => { c.style.transition = ''; }), 260);
}
function dndTarget(s) {
  const el = document.elementFromPoint(s.x, s.y); if (!el || (el.closest && el.closest('.lb-gap'))) return;
  let row = el.closest('.lb-row');
  if (!row) { const cs = el.closest('.lb-case'); if (cs) row = cs.querySelector('.lb-row'); }
  if (!row) return;
  const hit = el.closest('.lb-slot');
  let ref = null;
  if (hit && hit !== s.slot && row.contains(hit)) {
    const r = hit.getBoundingClientRect(); ref = s.x < r.left + r.width / 2 ? hit : hit.nextElementSibling;
  } else {
    let sameLine = null, before = null;
    for (const sl of row.children) {
      if (!sl.classList.contains('lb-slot') || sl === s.gap || sl === s.slot) continue;
      const r = sl.getBoundingClientRect();
      if (s.y >= r.top && s.y <= r.bottom) { sameLine = sl; if (s.x < r.left + r.width / 2) { before = sl; break; } }
    }
    ref = before || (sameLine ? sameLine.nextElementSibling : null);
  }
  if (ref === s.gap) return;
  if (s.gap.parentNode === row && s.gap.nextElementSibling === ref) return;
  const empty = row.querySelector('.lb-empty'); if (empty) empty.style.display = 'none';
  dndFlip(s, () => row.insertBefore(s.gap, ref));
}
function dndKey(e) { if (e.key === 'Escape' && DND.s && DND.s.on) { e.preventDefault(); e.stopPropagation(); DND.s.cancel = true; dndEnd(e); } }
function dndEnd(e) {
  const s = DND.s; if (!s || s.l3 || !dndOwn(e)) return;
  DND.s = null; dndOff();
  dndPressClear(s); cancelAnimationFrame(s.raf);
  if (!s.on) { dndFlush(); return; }
  document.documentElement.classList.remove('dragging');
  const abort = s.cancel || (e && e.type === 'pointercancel');
  let tm = 0, fired = false;
  const finish = () => {
    if (fired) return; fired = true; clearTimeout(tm); if (DND.fin === finish) DND.fin = null;
    if (s.ghost) s.ghost.remove();
    setTimeout(() => { DND.dragged = false; }, 0);
    if (!abort) {
      const rows = $$('.lb-row'), lists = rows.map(r => Array.from(r.children).map(c => c === s.gap ? s.id : c === s.slot ? null : c.dataset && c.dataset.id).filter(Boolean));
      const total = lists.reduce((n, a) => n + a.length, 0);
      if (rows.length === S.shelves.length && total === S.books.length + (S.decor || []).length) { lists.forEach((a, i) => { S.shelves[i].ids = a; }); persist(); }
    }
    drawLibrary();   // v20b: nincs fókusz-visszaadás lerakás után (a fókusz-kiemelés kidöntené a könyvet)
  };
  if (!abort && s.ghost && s.gap && s.gap.isConnected && motionOK()) {   // a könyv a résbe „ül”
    const gr = s.gap.getBoundingClientRect();
    s.ghost.style.transition = 'transform .16s cubic-bezier(.2,.8,.2,1)';
    s.ghost.style.transform = 'translate(' + Math.round(gr.left + (gr.width - s.bw) / 2) + 'px,' + Math.round(gr.bottom - 14 - s.hh) + 'px) rotate(0deg)';
    DND.dragged = true; DND.fin = finish; tm = setTimeout(finish, 170); return;
  }
  finish();
}
