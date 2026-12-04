# KockaLand (Kockázzunk) — átadó (HANDOFF)

Egyoldalas HTML játék (vanilla JS/CSS, magyar felület): fa dobókockás sorsoló témákkal, szerkeszthető könyvtárral és animált polcdíszekkel. Barátnőnek készül ajándékba.

## Gyors indulás
```
cd /home/claude/kockazzunk
NODE_PATH=/opt/npm-tools/node_modules node build.js     # src/* → dist/index.html (CSS+JS beágyazva)
```
Publikálás: Artifact eszköz, `file_path` = `dist/index.html`, **`url` = https://claude.ai/artifact/NrfUS3HYq9NG5ietvtecjL** (új munkamenetben előbb `action:read`). A MjaWwfEnKYSitkmHXx4pKj artifact duplikátum, a user kérésére törölhető.
Tesztek (Playwright, Chromium; a 3D-sek szoftveres GL-en lassúak, sorban futtasd őket — `decor3d`, `lib3d`, `nookzoom`): `NODE_PATH=/opt/npm-tools/node_modules node test/<név>.test.js <kimenet-előtag>`; a teljes csomag: engine, lint, faces, editor, shelf, misc, mobile, nostorage, library, decor, decor2, decor3 — mind zöld legyen publikálás előtt. 3D-hez még: `decor3d` (11 típus modellje + kattintás-sorozat + szivárgás + lassúság-őr + beállítás-kapcsoló; ~5 perc), `lib3d` (3D Könyvtár: hover, kattintás, húzás, 2D tartalék, mobil; ~5 perc). Szoftveres GL-ben (nincs GPU) egy képkocka 150–450 ms, ezért a 3D tesztek lassúak; a `window.__L3_LOWQ=true` seed kell, a three-t a `test/vendor/three.min.js`-ből szolgáljuk (route). Gyors rész: `ONLY=macska node test/decor3d.test.js`.

## GitHub és projekt-név
- A projekt neve **KockaLand** (az oldal címe: Kockázzunk). Repo: **Ufmanitu/KockaLand** (`main`), oldal: https://ufmanitu.github.io/KockaLand/ (GitHub Pages a repó gyökeréből).
- A repó gyökerében lévő `index.html` a user élő oldala: **felülírni csak a user kérésére**. Az aktuális fejlesztői build a `latest/index.html` (`dist/standalone.html` másolata; elérhető: .../KockaLand/latest/).
- Munkamenetben: `add_repo` (access: push) → `git clone --depth 1 https://github.com/Ufmanitu/kockaland /home/claude/kockaland` → forrás szinkron (src/, test/ [vendor nélkül], build.js, *.md) → commit → push. A `dist/` és `test/vendor/` nincs a repóban: a tesztekhez `test/vendor/three.min.js` kell (három r128: `npm pack three@0.128.0`, a csomagból `build/three.min.js`).
- Az Artifact (privát előnézet): https://claude.ai/artifact/NrfUS3HYq9NG5ietvtecjL — ugyanabból a `dist/index.html`-ből.

## Szerkezet
- `src/engine.js` — DSL-parser + kényszer-megoldó (OFF módban 0 szabálysértés), rollOne kaszkád, címke-szótár, `*N` súly
- `src/data-*.js` — témák (randi, utazás, kaja, főzés, mozi + data-films, kézműves, könyv, meghitt); `data-base.js` = migráció (LEGACY aláírások, NEW_IN_V2)
- `src/core.js` — segédek (h(), ikonok, modal, toast, hang, tárolás `kockazzunk.v1`, KZ1 export/import)
- `src/play.js` — Dobás nézet (3D kockák, zár, eredmények); `editor.js` — Szerkesztő; `shelf.js` — Könyvtár/Szerkesztés fül + import/export
- `src/spine.js` — gerinc-rajzoló (v12): `Dual` kettős vászon (A=szín S3-as, B=maszk 0,67×: R dombormű, G érdesség, B fémesség), `SPINE_PATS`, `FOILS`, `SP_PAT[]` minta-rajzolók, `spineDraw(b,L,F,w,h,S3,full)`; könyv-mezők: `color, style(0–7), pat(0–8), acc(hex a FOILS-ból), h, th` (hiányzónál az id-hash adja). A 2D háttér `--bgimg` data-URL (`SP_BG` gyorsítótár), a 3D `l3SpineTex` → {t,m} (map + roughness/metalness/bump egy maszk-textúrán).
- `src/library.js` + `library-ui.js` — polcok (S.shelves), gerincek, megjelenés-szerkesztő, pointer-alapú húzás, Shift+nyíl
- `src/decor.js` — díszek keretrendszere; `decor-*.js` — az egyes díszek; `css/decor.css`, `css/decor2.css`
- **3D Könyvtár** (Three.js r128, lusta betöltés jsdelivr-ről; 2D a tartalék: nincs WebGL / Kímélő mód / `S.settings.view3d===false` / script-hiba / context lost):
  `src/lib3d.js` (központ: színtér, szekrény, könyvek, fény-árnyék, fix viewport-canvas `#l3` scissorral, hover/kattintás/húzás raycast-tal, `.lb-sp` láthatatlan gombréteg billentyűzethez, `l3Anim`/`l3Seq` tween, `l3Idle`, lassúság-őr `l3Perf`/`l3PerfEval`), `lib3d-sdf.js` (SDF-szobrászat: `sdSph/sdEll/sdCone/smin/smax`, `sdfGeo` Surface Nets + csúcsszín, `l3Skin` pikkely/szemcse bump, `l3TubeGeo/Set`), `lib3d-kit.js` (kTex/kSvgPlane/kLight/kBead/kVinyl/kRoot/kLookVec…), díszek: `lib3d-dragon.js` (v18: a sárkányok kikerültek, a fájl csak közös segédeket ad: `drGeoOnce/drMerge/drCone/drMesh/drParticle/drMix`), `lib3d-lamps.js` (lámpás, 2 üvegablak), `lib3d-nook.js` (**book nook**: `nkRoom(mode)` = berendezett mini szoba: deszkapadló, csíkos tapéta, ívelt ablak holddal, beépített könyvespolc + földgömb, kandalló, fotel, alvó cica SDF-ből, lámpa/függőlámpa, fényfüzér; `nkAssemble` = keret + szoba, a polcon és a zoomban is ez), `lib3d-nookzoom.js` (**ráközelítés**: saját átlátszó WebGL-vászon, FLIP + dolly-zoom, körbenézés, tárgy-kattintások, bezáráskor teljes takarítás; a fő színtér közben `L3.hold`), `lib3d-pets.js` (szellem: `ghBodyGeo/ghArmGeo/ghHemGeo/ghBuild`, fehér harang + ovális szemlyuk-decal + fekete könyv, olvasó szem-pásztázás `turn`), `lib3d-pets2.js` (macska, bagoly, pozsgás).
- `src/misc.js` — napló, súgó, beállítások, túra; `src/app.js` — boot, router (#dobas|#szerkeszto|#polc|#naplo|#sugo)

## Díszek (S.decor)
- `S.decor=[{id:'d_…',type,link?,off?}]`; az id a polc `ids` tömbjében él a könyvekkel együtt (húzható, Shift+nyíl).
- `registerDecor({id,name,hint,ar,k,look?,svg(u),onClick(el,ev,A),idle?(el,A)})`; `registerSet({id,name,desc,tip,parts:[{type,at:'start'|'end'}]})`.
- `A = dcApi(el)`: `play(el,cls,ms)`, `linked`, `at`, `st` (bökés-számláló: `st.n = now-st.last<9000 ? st.n+1 : 1`), `toggle` (tartós `off`), `on`.
- Animáció: csak transform/opacity, egyszeri osztály-váltás (`dcPlay`), nincs blur/végtelen animáció; idle-tick `decorLifeStart` (Kímélő módban, rejtett fülön, szerkesztéskor, húzáskor nem fut; csak látható díszekre); szemkövetés `--ex/--ey` + `.d-look` (kell `data-look`).
- Könyvtár-adat (v13): `Seed.library()` → `{books, shelves}` (a valódi polc, 33 könyv); `Seed.adoptReal(S)` egyszeri áttérés (`settings.libV`), `S.adopted` jelzi a toastot (library.js syncShelves). Könyv-segédek: `K(szín,stílus,minta,fólia,vastagság,magasság)`, `MAFI`, `KEN`.
- Katalógus (9 halmaz; v18: **nincsenek sárkányok** – a régi `sarkany-fekvo`/`kis-sarkany`/`sarkany-fej`/`-farok` díszek a mentésből is eltűnnek, `syncShelves` + egyszeri toast, `settings.dragonsGone`): olvasó szellem, gyertyás lámpás, üvegablak-lámpák (v14: rózsák, csillagos vár, lángoló kard – a felhasználó fotóiból kivágott nyomat, `GL_ART` a `src/glass-img.js`-ben; újragyártás: `python3 tools/make-glass.py <night.jpg> <rose.jpg> <sword.jpg>`, a kivágás-koordináták a szkript elején; 3D: `glBuild3` a `lib3d-lamps.js`-ben, 2D: `decor-glass.js`), alvó macska, bagoly, pozsgás, book-nook (3D: mini szoba + zoom; 2D tartalék: éjszakai sikátor). Kezdő készlet: `starterDecor()` (decor.js) — 6 dísz szétosztva a polcokon, csak első betöltéskor.
- Új dísz: új `src/decor-<név>.js` (+ build.js JS-lista), CSS `decor2.css`-ben (`.dc-<típus>` előtaggal), teszt `test/decor3.test.js` mintájára; közeli kép: `node test/decor-shot.js <előtag> <halmaz> <osztály>@<típus>@<ms>`.

## 3D díszek (registerDecor3)
- `registerDecor3({id, build(it)→{grp,parts,mats,d,ctl}, onClick(it,A,e,part)})`, az `id` megegyezik a 2D dísz típusával. `kRoot(it, vh)` skálázza a modell-egységeket (a 2D viewBox magassága `vh`) a polc-pixelekre; origó = a dísz alja középen, X jobbra, Y fel, Z a néző felé.
- Kattintható rész: a mesh `userData.part` (pl. 'nose','head','box','book','cloud'); láthatatlan találat-gömb: `kHit`. A `parts` tömb a raycast célpontja.
- `ctl`: `look(p)` (egér-követés, l3Hover hívja), `idle()` (l3Idle hívja), + saját animációk; állapot: `kState(init, apply)` + `l3Seq().to(S,{…},idő,ease).wait().call().play()`.
- Megosztott geometria: `drGeoOnce(kulcs, fn)` (L3.geo, `l3Clear` nem dobja el); textúra: `kTex(w,h,draw,kulcs)` / `kSvgPlane(…,{key})` gyorsítótárral — kulcs nélkül szivárog (decor3d.test.js ellenőrzi).
- Sárkányok (v13–v17): **v18-ban kivettük mindet** (a felhasználó szerint rosszul néztek ki). A forrásaik (`lib3d-dragons2.js`, `lib3d-fly.js`, `lib3d-wing.js`, `decor-dragon.js`, `decor-baby.js`) törölve; a közös segédek (`drMix/drGeoOnce/drMerge/drCone/drMesh/drParticle`) a `lib3d-dragon.js`-ben maradtak, a `dgMix/dgSm/dgChain` a `lib3d-nook.js` elején él. Az SDF-es szárny/fej-szerelvény ötletek a git-előzményekben (v17, f4312e5) megvannak.
- Anyag: `kVinyl`, `l3Mat` (clear→Physical), `l3Skin` (bump). Csúcsszínes SDF-hez `vertexColors:true` és az SDF-nek colFn kell, különben fekete (szellem-karok tanulsága).
- Képsor: `node test/lib3d-gallery.js <png> <típusok|all>` (CLIP=x,y,w,h, DSF=2), `node test/lib3d-anim.js <előtag> <típus> <ms,ms> "<js: it=elem>" [x,y,w,h]`.
- Lassúság-őr (`l3Perf`/`l3PerfEval`/`l3Quality`): minden folytonos képkockát lát (görgetést is), 20 képkockánként medián/p90; med > 20 ms vagy p90 > 42 ms kétszer → `L3.deg` 1 (1× felbontás, 512-es árnyék; az 1. fokozat **elmentődik** `localStorage['kockazzunk.l3deg']`, 7 napig), majd 2 (0,75×, 512, a díszek lapos SVG-síkra cserélve: `l3DecorBill`), harmadszor egyszeri toast a 2D-re (`S.settings.perf3dAsked`). Alap (v15): felbontás ≤ 1,25× (telefonon 1,5×), 1024-es árnyék. Kézi: `S.settings.q3d` = `auto`/`high`/`fast` (Beállítások › 3D minőség, `l3Pref()`). Animációs képkockák: ~60 fps korlát (`L3.tr`), az árnyék-térkép animáció közben ≤ ~20 Hz (`l3Render(anim)`), `l3Anim(..., quiet)` / `l3Seq().quiet()` = nincs árnyék-újrarajzolás (fény/csillogás/láng). GPU-osztály (`l3GpuClass()`, v14: `mobile` = érintőképernyő vagy Mali/Adreno/PowerVR → éles felbontás: `l3PixelRatio()` ≤ 1,5× (v15; „Éles” választással keskeny nézetben ≤ 2×), MSAA be, `L3.mobile`; `weak` = Intel/szoftveres renderer → `L3.weak`, `L3.deg` ≥ 1 már indulásnál, MSAA és egér-parallax nélkül; `window.__L3_WEAK` / `__L3_MOBILE` felülírja, webdriver alatt `ok`). Az 1. fokozaton telefonon 1,25×. `S.settings.flatDecor` (Beállítások › „Díszek 3D modellként”) örökre lapos díszeket ad.
- Díszlimit: **nincs** (v18-tól; a v12–v16 közti `MAX_DECOR`/`decorLeft`/`trimDecor` törölve). `addDecorSet(set, shelfIdx)` csak hozzáad, a Díszek ablak gombja mindig „Kirakom”, ugyanaz a dísz többször is kitehető. A gyenge gép ellen a lassúság-őr védi a polcot (kisebb felbontás, majd lapos díszek), nem a darabszám. `window.__STARTER` kezdő díszeket kér a tesztekhez (`window.__MAX_DECOR` már hatástalan). `settings.decor12` = a v12-es egyszeri díszlevétel jelzője; `settings.palV` = a paletta-átszínezés jelzője (`Seed.recolor`). A dísz mögötti fényfolt: `l3Sync` (additív sík `-DEPTH+7`-en, L3.glowTex). Teszt: `test/decor-limit.test.js` (nincs korlát, v12 törlés, 8+ dísz betöltése).

## Sárkány könyvtámasz (v24)
- Két típus (`tamasz-fej`, `tamasz-farok`) egy `tamasz-par` készletben (`parts` at:'start'/'end', közös `link`). NE használd a `sarkany-*` azonosítókat: a `syncShelves` (library.js) a v18-ban kivett `sarkany-fekvo|kis-sarkany|sarkany-fej|sarkany-farok` típusokat a mentésből törli.
- Kép: `tools/make-dragons.py <foto.jpg>` → `src/dragon-img.js` (`DR_ART.fej/.farok`: w,h = 1×-es px = a 3D modell egysége; iw,ih; `box` = a doboz téglalapja 0..1; fej: `eye`/`mouth`; farok: `hinge`/`tip` – a farokcsúcs külön sík). A fotó-útvonal paraméter; a kivágás a fájlban él (a fotó nincs a repóban). A bal körvonal (SIL) kézzel követett pontsor a scriptben.
- Méret (v25): `bkGeom` – `ar = doboz-szélesség / doboz-alja` (`box` a 0..1 törtekben), `k = 0.8`. CSAK a doboz számít helynek és találatnak; a kilógó pofa/karmok/farok csak látvány: 2D `viewBox = bx0 0 bw BH` + `overflow: visible` + `pointer-events: none` a képeken + `.lb-sp.dc-tamasz-*{z-index:2}`; 3D a képsík `raycast`-ját a `bkRay` szűri a doboz-téglalapra (holder helyi koord.; a farokcsúcs-sík mindig no-hit), a sík z=+1,5 (a szomszédok és az oldalfa elé). A kép y=0 (teteje) → a doboz alja = BH. A Díszek ablak előnézete (`u` 'p…' azonosítójú svg, `prevAr`) a teljes képet mutatja. Új dísz, aminek kilógó része van, ugyanígy: ar a doboztól, találat a dobozra.
- 3D: `src/lib3d-tamasz.js` (`bkBuild3`; `bkWin` = ablak a textúrából UV-vel; a fejnek 1, a farok-nak 2 síkja; `ctl.snort/gleam/wag/idle`); 2D: `src/decor-tamasz.js`.
- Tanulság: a fotó a megszokott módszerrel (lámpák) készül, ezért „pontosan olyan, mint a kép”; a sík lapos, ezért a reakciók finomak. Ha a user más fotóról/másik darabról kér hasonlót: a script SPEC-je (box, szem, száj, zsanér) + a maszk-függvény igazítandó.

## Húzás / áthelyezés (v19)
- Hosszú nyomásra (kb. 340 ms: `L3LP` a lib3d.js-ben, `DND_LP` a library-ui.js-ben) bármikor, normál nézetben is; „Átrendezés” módban egérrel azonnal (6–7 px mozgásra). Nyomva tartás előtti elmozdulás (7 px egér / 9 px érintés) = nem húzás.
- 3D: `l3Down` (it.pt=1 → `it.pr` követi a frame-ciklusban; `l3Pose` kijjebb húzza) → `l3DndBegin` (felemelés, `s.mk` „hová esik” jelzés, 1,07× méret) → `l3DndStep` (követés, auto-görgetés, jelzés-csúszás) → `l3DndTarget` (polc/szint/hely) → `l3Preview` (szomszédok `tx/ty` + `tln` ±0,085 rad a rés felé, `s.nudge`) → `l3DndEnd` (helyre-ülés; abort: `s.si0/s.idx0`-ra visszatér). 2D: `dndStart/dndBegin/dndTick/dndTarget/dndFlip/dndEnd` (library-ui.js), `.lb-press/.lb-gap/.lb-ghost` (shelf.css).
- Érintés: globális non-passive `touchmove` preventDefault húzás közben; `contextmenu` tiltva húzás alatt; `-webkit-touch-callout:none`.
- **v21 – két lépcső**: normál nézetben 0,75 mp (`L3T1`/`DND_T1`) → kidől (3D `l3Tip`: `s.tip`, `s.t1`, `it.ht=1`, `it.pt` 1→1,4 a frame-ciklusban, `it.wg` remegés az utolsó 22%-ban; 2D `dndTip`/`.lb-tip`, `.lb-wig`), 1,5 mp (`L3T2`/`DND_T2`) → `l3DndBegin`/`dndBegin` (3D `hop` felpattanás; `s.bx/by/bz` a simított alap-pozíció). „Átrendezés” módban egy lépcső, 340 ms (`L3LP`/`DND_LP`). Takarítás: `l3PressEnd(s)` / `dndPressClear(s)` (időzítők `lp`, `lp1`, `lp2`, osztályok). `s.td` = a lenyomás időbélyege (tesztekhez).
- Teszt: `test/longpress.test.js` (2D egér, 2D érintés CDP-vel, 3D).
- **v20 – takarítás/állapotgép**: `DND = {s, dragged, fin, late}`. `DND.fin` = a folyamatban lévő lerakás lezárója (idempotens; `l3Down`/`dndStart` azonnal lefuttatja újrafogáskor). `drawLibrary()` első dolga `dndAbort()` (félbehagyott húzás + `fin` lezárása, szellem/jelzés törlése). Háttér-újraépítések (`l3Resize` időzítő, `fonts.ready`, `l3PerfEval`) húzás alatt `DND.late = true`-t állítanak, a `dndFlush()` pótolja a húzás után. `l3Clear` az elemek csoportját leveszi a szülőjéről (a húzott könyv csoportja a jelenet gyökerében lóg!). Csak a megfogó `pointerId` számít; `buttons===0` mozgás = elveszett felengedés; `blur`/`visibilitychange` = mégse. Teszt: `test/dragclean.test.js` (árva hálók: `L3.scene.traverse` userData.item vs. `L3.items`).

## Lassúság-őr és húzás (v22)
- `l3Perf` nem mér, amíg `DND.s || DND.fin` (húzás/nyomva tartás/lerakás); a megtanult fokozat kulcsa `kockazzunk.l3deg2` (a régi `…l3deg` törlődik). Új húzás-jellegű animációnál is: ne számítson az őrbe.
- `dndStale(e)` (library-ui.js): új elsődleges lenyomásnál a beragadt `DND.s` takarítása; `lbText` + `contextmenu`/`selectstart` tiltás a polcokon.
- Díszek levétele: Díszek ablak lista (`.dc-out`, `removeDecor(id, after)`).
- Tesztkeret-tanulság: minden húzás-teszt `__L3_LOWQ`-val fut → az őr sosem látszott; az őr-viselkedést közvetlen `l3Perf(t)` hívásokkal kell tesztelni (`L3.lowq = false` után).

## Nyugodt szoba (v23)
- Fotószenzitív-biztos szabály a book nook szobájára: a fény/láng csak az idő (mp) függvénye (`nkFl`, `nkNow`), kis amplitúdó (≤ ±9,5%), lassú (< 1 Hz); kattintás-reakció egyszeri, sima (`l3Anim`), szikra/füst nincs. Új animációnál futtasd a `test/nookcalm.test.js`-t.
- Kutya: `nkDogBodyF/HeadF/TailF` (SDF) + `nkDogCol`; csoport `dogG` (fej/farok pivot: `headG`, `tailG`), `ctl.pet()`; zoom-gomb 'dog'. Óra mutatók: `ctl.hands` (`hour`, `min`).
- **Z-fighting (v23b)**: a keret (`nkAssemble`) belső lapjai nem eshetnek egy síkba a szoba héjával (fal/padló/mennyezet); új dobozt/lapot a falra/padlóra legalább 0,05-tel arrébb tegyél, és futtasd a `test/nookcalm.test.js` `zfPairs` érzékelőjét. Hibakeresés: `NKZ.o.scene/cam` + minden hálóra egyedi `MeshBasicMaterial` szín (azonosító-festés), kamera-lépésenkénti képkocka-különbség.
- A teszt `nkRoom('zoom', …)`-ot épít és a `L3.anims`-t kézzel léptet (nincs valós renderelés, gyors és determinisztikus).

## Dőlő (támasztott) könyvek (v17; v18-tól egy dísz sem használja, a gépezet él)
- `DECOR[típus].lean = {n, ang}` (v17-ben a repülő sárkány használta: n=4, ang=atan 0,3; v18-ban nincs ilyen dísz, de új dísznek elég megadni): a dísz után álló legfeljebb n *valódi* könyv megdől. 3D: `l3Layout` (lib3d.js) csoportot számol (a könyv a bal alsó sarkán fordul, a teteje a dísz felé; lépcső `(w+1)/cos a`; `it.ox/oy` a könyv aljának közepe, `it.lean`/`it.ln`, animált `tln`), `l3Fit`/`l3Sync`/`l3Pose`/`l3Preview`. 2D: `leanMap(ids)` + `slotEl(b,picked,lh,lean)` (library.js), `.lb-slot.lean` (shelf.css, `--ln`, `--sw`).
- Teszt: `test/lean.test.js` (2D + 3D; futásidőben `DECOR['macska'].lean`-t állít be). Képsor dőlő könyvekkel: `DFIRST=1 BOOKS=5 node test/lib3d-gallery.js <png> <típus>`.

## Ismétlés-védelem és PWA (v26)
- Ismétlés-védelem: `Engine.avoidMap(S.history)` → `{size,get,text}`; `prefWeight` × `avoidOf(ctx,die,o)`; csak súly, kényszert nem érint. Kikapcsolás: `S.settings.avoidRepeat===false`. A napló bejegyzés `done` mezője (Megcsináltuk ✓) is bemegy (0,12). `recordHistory` vágás: `x.fav || x.done` megmarad.
- PWA: forrás `pwa/` (manifest, sw.js, three.min.js, icons), `src/pwa.js` (állapot, regisztráció, telepítés-gomb). A `build.js` három kimenetet ad: `dist/index.html` (Artifact, NINCS PWA), `dist/standalone.html` = `dist/site/index.html` (PWA-fej, `window.__PWA`), `dist/site/` (+ manifest, sw.js, icons/, vendor/). A sw verziója = az index.html hash-e → **az index.html-t és az sw.js-t mindig együtt másold a repóba**, különben a régi gyorsítótár ragad. Ikonok újragenerálása: `node tools/make-icons.js`.
- Kiadás (repo gyökér): src, test, tools, build.js, *.md + `dist/site/{index.html, manifest.webmanifest, sw.js, icons/, vendor/}` a gyökérbe; `cp index.html latest/index.html`.
- Tesztek: `repeat`, `pwa` (a futtató listán a `tamasz` után).
- Nyitott: valódi oldalszámok a példakönyvekhez (a vastagságot a `th` adja, az `auto` csak `th` nélkül használ oldalszámot).

## Buktatók (tanulságok)
- 3D teljesítmény: az árnyék-térkép NEM automatikus (`shadowMap.autoUpdate=false`); `l3Inv()` (alapértelmezés) és `l3Pose`/`l3Anim` jelzi (`L3.sd`), hogy újra kell rajzolni; görgetéshez/parallaxhoz `l3Inv('v')` (csak nézet). Új, a jelenetet mozgató kódnak `l3Inv()`-t kell hívnia, különben elavult árnyék marad. Árnyék: `VSMShadowMap` (radius ∝ térkép-méret, `blurSamples` 12/8; a szűrés csak árnyék-frissítéskor fut, képkockánként 1 mintavétel). A szekrény hátlapja fülkénként csúcspont-színezett (`L3Geo.shade`, olcsó AO). Clearcoat helyett `l3Phys` (MeshStandard); új dísz anyagai ne használjanak MeshPhysicalMaterialt. Mérés: szoftveres GL-ben a képkocka-idő a felbontással skálázik (`DPR 2 ≈ 2,9×`), a sárkány geometriája a vertex-költség nagy része.
- Three r128: nincs `CapsuleGeometry`; az `onBeforeCompile`-os anyag (l3Skin) csak `clear`-nél kapjon clearcoat-ot (figyelmeztetés).
- A színes-csúcsú anyag minden hozzá tartozó geometriához kér `color` attribútumot (primitíveknek külön, nem-vertexColors anyag kell, különben feketék: macska-fül, sárkány-ujj).
- Az `Object3D.position` csak olvasható property: `Object.assign(mesh, {position})` strict módban hibát dob; `mesh.position.set()` kell.
- Két WebGL-renderer között textúra/geometria megosztható, a PMREM környezet-térkép nem (a zoom saját `nkEnv`-et gyárt).
- Teszt-keret: a `sessionStorage` újratöltéskor néha elvész (file://), ezért a tesztek seed-jelzője `window.name`.
- A díszek `ar`/`k` értéke közös a 2D és 3D nézetre; a 2D SVG viewBox arányát igazítsd hozzá (book nook: `-24 0 178 170`, ar 1.04).
- `localStorage` mindig try/catch; a teszt-seed `themes: []` újraindítja az állapotot → tartós állapothoz `persistNow()` + reload.
- DnD-összeg = könyvek + díszek (különben a drop elbukik). Polc-fejléc darabszám nem számolja a díszeket.
- `transform-box: view-box` az alap a díszeken; `fill-box` csak ahol kell; `<g transform>` gyerekein `transform-origin: 0 0`.
- Véletlen idle-animáció elrontja a képernyőképet → a teszt `clearTimeout(DecorLife.t)`.
- Gyors tesztek egymás után futtatandók (szoftveres GL, párhuzamosan időtúllépés); a szellem képsorban a pislogást `it.ctl.S.blink=0`-val kell kényszeríteni.
- Az artifact-publikálás új munkamenetben külön artifactot hoz létre, ha nincs `url`.

## Nyitott
Lásd ROADMAP.md. A GitHub-repó (Ufmanitu/KockaLand) csatolva; push: `git -c push.negotiate=true push origin main`.
