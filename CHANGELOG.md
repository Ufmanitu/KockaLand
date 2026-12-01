# Változásnapló

## v23b — A tapéta villódzásának valódi oka: z-fighting (2026-12-01)
Visszajelzés a v23-ra: „A tapéta még mindig villódzik”.
- **Gyökérok**: `nkAssemble` a polc fa keretét úgy rakta a szoba köré, hogy a keret belső lapjai (bal/jobb oldal x=±52, alsó y=6, felső y=106) pontosan egy síkban voltak a szoba falával, padlójával és mennyezetével → a két felület mélysége egyenlő, a GPU képpontonként más-más nyertest választott (z-fighting): a fa és a tapéta/padló kereszt-csíkosan váltakozott, és kamera-mozgásnál (körbenézés, hover-parallax, ráközelítés) táncolt. Ez a 3D szoba megjelenése (v8) óta megvolt; a tapéta-minta és a fény szelídítése (v23) ettől független volt. Nem látszott a szemből készült képeken, csak mozgásban/oldalról.
- **Javítás**: a keret belső lapjai 0,2 egységgel kijjebb (nincs közös sík) + `polygonOffset` a fal/padló/mennyezet anyagán (biztonsági háló, a héj mindig nyer). Mérés (kamera-lépésenkénti képkocka-különbség a falsávokon, ugyanaz a jelenet): bal sáv 15,2 → 0,7, jobb fal 15,1 → 1,8, padló eleje 8,7 → 0,7 (átlagos |különbség|, 0–255); a hátsó fal (egyértelműen sima) 1,0 maradt.
- Teszt: `test/nookcalm.test.js` bővítve – **z-fighting érzékelő** (`zfPairs`): a szoba+keret szerelvényben (polc és zoom) a látható, azonos irányba néző, egy síkban fekvő, különböző anyagú, átfedő lapok párjait keresi; a régi keret-pozícióval pontosan a 4 hibás párt találja (padló, mennyezet, bal és jobb fal; mind ~8500 területű), az új szerelvényben 0 pár. Plusz: `polygonOffset` ellenőrzés.
- `NKZ.o` most `scene` és `cam` mezőt is tartalmaz (hibakereséshez: raycast / azonosító-festés).
- Tanulság (HANDOFF): a „villódzik” oka lehet a fény időbeli változása ÉS a mélység-egyenlőség is; előbb mozgó kamerával, képkocka-különbséggel mérj, mielőtt a textúrát/fényt gyanúsítod.

## v23 — Nyugodt mini szoba: kutya, szelíd reakciók, puha tapéta (2026-12-01)
Visszajelzés: „a 3D-s miniszoba valamiért nagyon durván villódzik … a macska nagyon szét van esve, az óra és a tárgyak sem úgy reagálnak … legyen egy kutya a kandalló előtt … ne okozzon nagy csillámlást vagy szikrázást … a tapéta olyan módon villódzik, ami epilepsziás rohamot idézhet elő”.
- **Villódzás – gyökérok** (`lib3d-nook.js`): a láng/fény a `S.fl` számlálóból, *képkockánként léptetve* és 13–23 rad/mp-es szinuszokkal ingadozott (kb. 2–3,7 Hz, ±26% a kandalló-fényen, ±25% a fényfüzéren, a gyertya-/lánglapokon ±16%), plusz minden kattintás szikrát/füstöt és fényimpulzust adott. Most: `nkFl(t)` – 3 lassú szinusz (0,37 / 0,59 / 0,81 Hz), együtt ≤ ±9,5%, a fény ±5,7%; a fényfüzér ±8% 0,25 Hz-en; minden **idő-alapú** (mp), nem képkocka-alapú (`idle` is `dt`-vel megy). Szabály a jövőre: környezeti fény nem változhat ~±10%-nál többet 0,33 mp alatt, és nincs 3 Hz feletti váltakozás.
- **Tapéta**: új, puha minta (`nkTexPaper`, kulcs `nkPaper2`): sötét bordó alap, nagyon halvány csíkok, lágy medalion-pontok (tartomány ~14%, 2 képpontos ugrás ~5%; a régi éles, nagy kontrasztú minta mozgáskor „csillogott” / moaréztt). Anizotrop szűrés + mipmap.
- **Kutya a macska helyett** (`nkDogBodyF/HeadF/TailF`, SDF + `nkDogCol`): alvó, a szőnyegen a kandalló előtt (3/4-es nézet), lehunyt szemmel, lassú légzéssel. Kattintásra (`ctl.pet()`, gomb: Kutya; a szőnyeg is) felemeli a fejét, kinyitja a szemét, csóválja a farkát, 2 szív. A régi macska SDF törölve (a polcon álló „macska” dísz marad).
- **Óra**: a mutatók külön hálók, a **valós időt** mutatják; kattintásra a percmutató szépen körbefut egyet (ugyanoda ér vissza), nincs szikra/pulzálás.
- **Kandalló** kattintás: a láng szelíden magasabb lesz 3 mp alatt (nincs szikra); **hullócsillag** lassabb (1,8 mp, 0,8); **földgömb** 1,5 fordulat/3,2 mp (volt 3 fordulat/2,2 mp); **lámpa** egyetlen sima átmenet 0,9/0,7 mp; a fotel/növény/polc reakciói lassabbak; a kő és a lámpaernyő visszafogottabb (nem ég ki).
- Rendezés: a szőnyeg és a kutya a kandalló előtt, a zoom-sáv 8 gombja: Lámpa, Kandalló, Ablak, Kutya, Földgömb, Növény, Fotel, Óra.
- Teszt: `test/nookcalm.test.js` (új): a fény-/láng-/fényfüzér-mérőszámok legnagyobb változása 0,33 mp alatt ≤ 13% minden akció alatt (alap: ~6%, kandalló-kattintás ~11%), nincs szikra/füst, a lámpa monoton és ≥ 0,6 mp, tapéta-kontraszt, óra valós idő + körbefutás; `nookzoom` átírva (kutya).
- Őszinte korlát: a fényerő-változást a mérőszámokból (a jelenet fényei/lapjai) mérem, nem valós kijelzőn; a valós GPU-s megjelenés eltérhet.

## v22 — Homály, beragadó hosszú nyomás, díszek levétele (2026-11-30)
Visszajelzés: „Jelenleg egyáltalán nem tudok hosszan rányomni se a díszekre se a könyvekre. Ráadásul a díszeket nem tudom eltávolítani. Homályos lett egy csomó minden ami eddig jól látszódott.”
- **Homály – gyökérok (3D)**: a lassúság-őr (`l3Perf`) minden „elfoglalt” képkockát mér, így a húzás/hosszú nyomás képkockáit is (közben az árnyék-térkép folyamatosan frissül → a kockák természetesen nehezebbek). Két „lassú” ablak után csendben visszavett (1. fok: kisebb felbontás + 2× gerinc-textúra; 2. fok: 0,75× felbontás + lapos díszek), és 7 napra meg is jegyezte (`kockazzunk.l3deg`). **Javítás**: nyomva tartás / húzás / lerakás közben (`DND.s || DND.fin`) nem mér, a mintát eldobja; a megtanult fokozat új kulcsot kapott (`kockazzunk.l3deg2`), a régit az első indításkor törli – így a v19–v21 alatt tévesen megtanult „lassú” állapot nem marad meg. Aki akarja: Beállítások → 3D minőség → Éles.
- **Hosszú nyomás beragadása**: új `dndStale(e)` – ha új elsődleges lenyomás (`isPrimary`, azonos mutatótípus) érkezik, miközben még él egy régi állapot, az előző mozdulat vége elveszett (pointerup/cancel nem jött): húzás közben lezárjuk (a könyv visszamegy a helyére), egyszerű nyomva tartásnál eldobjuk, és az új nyomás indulhat. Második ujj / más mutató továbbra sem fog meg újat. (Eddig a `DND.s` beragadása után minden további nyomás némán elmaradt.)
- **A rendszer ne vegye el az érintést**: a 0,75–1,5 mp-es tartás alatt a böngésző/rendszer szövegkijelölést vagy helyi menüt indíthat (Android/iOS), ez `pointercancel`-t okoz. Most a polcok (`.lb-shelves`) `user-select: none`, `contextmenu` és `selectstart` letiltva (a beviteli mezők kivételével). Korábban csak a húzás megkezdése után (`.dragging`) volt tiltva, a tartás alatt nem – 340 ms-nál ez nem számított, 1,5 mp-nél igen.
- **Remegés-tűrés** normál módban: 14 px egér / 16 px érintés (volt 9/12): érintőpadon, remegő kéznél a másfél másodperc is kibírja. Átrendezés mód változatlan.
- **Díszek eltávolítása**: a Díszek ablakban lista a kint lévő díszekről, soronként „Levétel” gombbal (visszavonással, a lista frissül) – mindig működő út, nem függ a kattintástól/húzástól. Az Átrendezés módbeli kattintás → ablak → Eltávolítás is megmaradt.
- Teszt: `test/robust.test.js` (új): őr + nyomva tartás, régi kulcs eldobása, elveszett pointerup 2D/3D (nyomva tartás és húzás közben), második ujj, remegés-tűrés, helyi menü/kijelölés, díszlista és Átrendezés-mód eltávolítás.
- Őszinte korlát: a valódi telefonos OS-viselkedést (hosszú nyomás menü/kijelölés) és a valós GPU-s képkocka-időket nem tudom mérni; a javítás a lehetséges okokat zárja ki, nem egyetlen mért hibát. Ha továbbra sem működik: kell az eszköz + böngésző + 2D/3D + Átrendezés be/ki.

## v21 — Hosszú nyomás két lépcsőben (2026-11-29)
Kérés: „azért még szeretném ha a hosszú nyomásra kidőlne, de mondjuk 0,75 mp után kidől, 1,5 mp után kiugrik és tudod mozgatni is”.
- **Normál nézetben**: 0,75 mp nyomva tartás után a könyv kidől (3D: `l3Tip` → `ht = 1`, `pr` = 1; 2D: `.lb-tip`), utána egyre feszültebb (3D: `pt` 1 → 1,4), az utolsó ~0,3 mp-ben remeg (3D `it.wg` rotation.z, 2D `.lb-wig` `rotate` animáció); 1,5 mp-nél kiugrik a polcról: rövid felpattanás (3D: `hop` +26 y/z és +9% méret 0,34 mp-ig, a kidőlt dőlésből simul a kézben tartott állásba; 2D: `lbpop` keyframes) és húzható. Rezgés (érintés): 8 ms a kidőlésnél, 22 ms a kiugrásnál.
- Állítható: `L3T1`/`L3T2` (lib3d.js), `DND_T1`/`DND_T2` (library-ui.js). „Átrendezés” módban változatlanul gyors a felvétel (`L3LP`/`DND_LP` = 340 ms; egérrel 6–7 px mozgásra azonnal).
- Elmozdulás-tűrés a hosszabb tartás miatt nagyobb: 9 px egér / 12 px érintés (átrendezés módban 7/9). Ha a kidőlés után megmozdítod a könyvet, a hosszú nyomás megszakad: a könyv visszaáll (nincs húzás). Elengedés a kidőlt állapotban = sima kattintás (részletek).
- 3D: a nyomva tartás alatt a megnyomott könyv egérrel „rávitt” marad (`l3Hover` press-ág), érintésnél csak a kidőlés lépcsőtől döl.
- Teszt: `test/longpress.test.js` átírva (lépcsők időzítése `s.t1 - s.td` / `s.t0 - s.td`, kidőlés utáni megszakítás, 2D érintés); `dragclean` 2D tartási idők 1,7 mp.

## v20 — Húzás-javítás: nincs több „szellem-könyv” (2026-11-29)
Visszajelzés: „Kissé bugos, időnként a kiemelt könyv ottmarad a helyén is és a kezemben is, plusz lesz hogy le tudok tenni 2-t abból.”
- **Gyökérok (3D)**: a felemelt könyv csoportját a húzás a polc-csoportból a jelenet gyökerébe teszi át; a lerakás után az újraépítés (`l3Clear`) csak a szekrény-csoportokat törölte, így a könyv régi modellje (3 háló: gerinc, borító, orr) **árván a jelenetben maradt** – minden húzás után eggyel több szellem-példány, a lerakott helyen és (a következő húzáskor) a régi helyen is látszott. Reprodukálva: 13 hiba a régi buildben, egy húzás után már 3 árva háló.
- **Javítás**: `l3Clear` minden elem csoportját leveszi a szüleiről; a húzás alatt a „háttér”-újraépítések (átméretezés/görgősáv-változás, betűtípus betöltődés, lassúság-őr) elhalasztódnak (`DND.late`, `dndFlush`), `drawLibrary` az elején lezárja a félbehagyott húzást/lerakást (`dndAbort`), így nem épülhet újra a polc a kézben lévő könyv alatt.
- **Újrafogás a lerakás alatt** (2D és 3D): az előző lerakás azonnal befejeződik (`DND.fin`), utána indul az új megfogás – eddig a késő `drawLibrary()` az új húzás alól építette újra a polcot (ez adta a „kézben is, helyen is” esetet).
- **Elszabadult húzás**: a mutató azonosítója (`pointerId`) számít (másik ujj/toll felengedése nem szakít meg); ha az egérgomb már fel van engedve, de a `pointerup` nem érkezett (`buttons===0`), a könyv lerakódik; az ablak elvesztése/elrejtése (`blur`, `visibilitychange`) mégse-ként lezárja a húzást.
- **Lerakás után nem dől ki magától** (v20b): a lerakás végén a kód `focus()`-t adott vissza a könyv rejtett gombjának, a 3D-ben az `l3Focus` ezt fókusz-kiemelésnek vette (`ht=1`) → a könyv visszaült a helyére, majd magától kidőlt (az egér nem is mozdult). A fókusz-visszaadás kikerült (3D `done()`, 2D `finish`); billentyűs mozgatásnál (Shift+nyíl) marad.
- Teszt: `test/dragclean.test.js` (új, 2D + 3D; árva hálók számlálása a jelenetben, többszöri húzás, gyors újrafogás, átméretezés húzás közben, elveszett pointerup, blur, másik mutató).

## v19 — Hosszú nyomásra felemelhető, áthelyezhető könyvek, a polc reagál (2026-11-29)
Kérés: „legyen egy drag and move rész: ha hosszan rányomunk és nem engedjük el a könyvet, lehessen ide-oda pakolni a könyvek között, és erre reagáljon a polc is.”
- **Eddig**: a húzás csak az „Átrendezés” módban ment, egérrel mozgatásra indult, hosszú nyomásra csak érintésen. **Most**: bármikor (normál nézetben is) ~340 ms nyomva tartás után a könyv felemelkedik; az „Átrendezés” módban egérrel továbbra is azonnal húzható. Ha a nyomva tartás előtt elmozdulsz (>7–9 px), nem húzás indul (görgetés / sima egérmozgás); rövid kattintás továbbra is a részleteket nyitja; felemelés után elengedve nem nyílik ablak.
- **3D (`lib3d.js`)**: *megfogás-jelzés* (a könyv a nyomva tartás alatt fokozatosan kijjebb jön és megdől, `it.pt/it.pr`), felemelés „felpattanással” (1,07× méret, érintésen kis rezgés), a szomszédok félrecsúsznak ÉS a rés felé dőlnek (±0,085 rad, mint a valódi könyvek), a cél-helyen meleg „hová esik” jelzés (finoman csúszik; piros, ha oda nem fér), elengedéskor a helyére ül (0,2 s), **Esc / mégse**: a könyv visszatér az eredeti helyére, a szomszédok kiegyenesednek (eddig egyből újrarajzolt). Polcok közt, szintek közt is, szélnél automatikus görgetés.
- **2D (`library-ui.js`, `shelf.css`)**: ugyanaz a kapcsoló (`DND_LP`), `lb-press` megfogás-jelzés, a szomszédok finoman odacsúsznak (FLIP, csak transform), a rés melletti könyvek a rés felé dőlnek, pislákoló rés-jelölő, a felemelt könyv „felpattan”, elengedéskor a résbe ül (0,16 s). Érintésen a húzás közben nem görgeti az oldalt (globális non-passive `touchmove`), a hosszú nyomás helyi menüjét letiltjuk.
- Súgó + a polc fölötti tipp átírva („Tartsd lenyomva egy könyvet…”).
- Teszt: `test/longpress.test.js` (új; 2D egér + 2D érintés (CDP touch) + 3D): rövid kattintás, megfogás-jelzés, felemelés, rés követi az egeret, dőlés, „hová esik”, helyre-ülés, mentés, polcok között, korai elmozdulás = nem húzás, Esc, felemelés mozgatás nélkül.
- Őszinte korlát: szoftveres 3D-ben, egérrel és emulált érintéssel teszteltem; valódi telefonon a hosszú nyomás időzítése (340 ms) és a rezgés érzete nem mérhető – ha túl gyors/lassú, az `L3LP` (lib3d.js) / `DND_LP` (library-ui.js) állítható.

## v18 — Sárkányok ki, díszlimit ki, megcsiszolt szellem (2026-11-29)
Visszajelzés: „A két sárkány borzasztóan rosszul néz ki sajnos, vegyük ki mindkettőt. Fókuszáljunk inkább a többi díszre, nyilván akkor azok legyenek a lehető legjobbak, azok közül bármennyit lehessen kirakni, mert most már nagyon simán fut a 3D-s könyvespolc.”
- **Sárkányok kivéve**: a fekvő (`sarkany-fekvo`) és a repülő (`kis-sarkany`) dísz, a régi fej/farok pár, a hozzájuk tartozó 3D modellek, 2D rajzok, CSS-ek és a v17-es csontos szárny (`lib3d-wing.js`) törölve (`lib3d-dragons2.js`, `lib3d-fly.js`, `decor-dragon.js`, `decor-baby.js`). Régi mentésből a sárkányok és a polc-bejegyzéseik is eltűnnek (egyszeri toast, `settings.dragonsGone`), a többi dísz marad.
- **Nincs díszlimit**: `MAX_DECOR`/`decorLeft`/`trimDecor` törölve; bármennyi dísz kirakható (akár ugyanaz többször is, pl. mind a három üvegablak-lámpa), a Díszek ablak gombja mindig „Kirakom”, a számláló csak a kint lévőket sorolja. A gyenge gép ellen a meglévő lassúság-őr véd (felbontás, majd lapos díszek).
- **Szellem (3D) szegélye**: a ruha alja eddig 30 modell-egységet lógott le (a polc deszkája alá, a lenti polc fölé is); most három lekerekített hullám a deszka előlapján ér véget, a teteje a testbe olvad (nincs téglalapos „szoknya”).
- Marad (általános gépezet, jelenleg nincs használója): a dőlő polc-könyvek (`DECOR[típus].lean`).
- Súgó: a Díszek leírása átírva (nincs sárkány, nincs korlát).
- Tesztek: `decor.test.js` a szellemre építve (megijed / elbújik / kísértet-ijesztés / lapozás, billentyű, szemkövetés, mobil, a régi sárkányos mentés migrációja nyers localStorage-ból), `decor3` (sárkány nélkül, a katalógus-ellenőrzés: nincs sárkány a `DECOR`/`DECOR3`/`DECOR_SETS`-ben), `decor-limit` (új tartalom: nincs korlát, 8 dísz betöltése, 3× kirakott katalógus, gyenge GPU-n is minden dísz áll), `lean` (a macskára futásidőben állítja a `lean`-t); `fly-preview.js` törölve.
- Őszinte korlát: a szellemen kívül (lámpás, 3 üvegablak, macska, bagoly, pozsgás, book nook) a közeli képek alapján nem találtam javítandó hibát, de a lámpás/macska/bagoly/pozsgás/szellem eredeti referenciaképét nem láttam; ha valamelyik kinézete eltér az elképzeltől, küldd el a képet. Valódi eszközön (telefon GPU) nem mértem teljesítményt, csak szoftveres GL-lel.

## v17 — Valódi dőlő könyvek a füstoszlopnál, újraépített repülő sárkány és élethű szárnyak (2026-11-28)
Visszajelzés: „a felvő sárkány nem elég élethű, például a szárnya nem elég élethű és rosszul áll. A könyv fújó sárkány nagyon messze áll az általam kérttől, egyrészt ha tart valami könyvet az a polcon fentlévő könyvek közül legyen, és része legyen a könyvek sorának ténylegesen. Mind a sárkány mind az animációja és a füstje … bénán néz ki”.
- **Valódi, dőlő polc-könyvek** (`DECOR[típus].lean = {n, ang}`): a támasztó dísz (kis-sarkany: n = 4, szög = atan 0,3) után álló legfeljebb 4 *valódi* könyv megdől és nekitámaszkodik a füstoszlop sík hátának; a dísznek már nincsenek saját, rajzolt könyvei. A dőlő könyv a sor tagja marad: kattintható, nyitható, húzható, rendezhető, kiválasztható, a 3D-ben kihajlik (a forgáspont a bal alsó sarok). 3D: `l3Layout` dőlő csoportokat számol (lépcső `(w+1)/cos a`, csoportszélesség = dísz + lépcsők), `l3Fit` / `l3Sync` (`it.ox/oy/ln`) / `l3Pose` (`rotation.z`) / `l3Preview`; 2D: `leanMap(ids)` + `slotEl(…, lean)` + `.lb-slot.lean` (`--ln`, `--sw`). Ha a dísz a sor végén áll, vagy másik dísz követi, kevesebb (vagy nulla) könyv dől. Húzáskor az elrendezés animálva igazodik (`tln`).
- **Repülő sárkány újra** (`lib3d-fly.js`, teljes újraírás): lebegő, S-nyakú, mély mellkasú sárkány (SDF test + fej-szerelvény `dgHeadRig`, szem követ, pislog, szájat nyit), felemelt denevér-szárnnyal (új `dgWingRig`), lábak behúzva, farok kunkori levélheggyel; a szájból **izzó parázzsal induló, szürke füstsugár** ömlik a füstoszlopba (a sugár hossza az oszlop tényleges szélét követi); az oszlop 6 nagy gomolyból + kunkori tekercsekből áll, hamuszürke (nem krémhab), sík háttal a könyvek felé; hátul talaj-köd.
- **Animáció**: *nagyot fúj* – a száj kinyílik és kigyúl, a sugár megnő, az oszlop megduzzad és a gomolyokból füst-pamacsok gomolyognak fel; *csapkod* – a szárny két pózt vált (felemelt ↔ lecsapott, csontok hossza állandó), a test emelkedik/süllyed; *puffan* – az oszlop összenyomódik és füstöt lehel; idle: pislog / ritkán csapkod / füstöl.
- **Szárnyak (`lib3d-wing.js`, új)**: csontos 3D denevér-szárny: váll → felkar → könyök → alkar → csukló, a csuklóból 4 megnyúlt ujj + hüvelykkarom, a hártya két legyezőből (ujjak közti mezők íves, befelé hajló szegéllyel és váltakozó „harmonika”-redőkkel + a könyökből a belső mező), csukló-sötétebb színátmenet, ujjhegy-karmok. **A fekvő sárkány szárnya** is erre épül (összehajtva a háton, a csukló felül, az ujjak a farok felé, nyitott póz a „dühös” jelenethez); a régi `dgWing` megmaradt (nem használt).
- **2D tartalék újrarajzolva**: a repülő sárkány a 3D adataiból leképezve (lebegő test, szárny, fej + szem, szürke füstoszlop sík háttal, gomolyos füstsugár; `FLM/FLC` leképezés), saját könyvek nélkül; a fekvő sárkány 2D szárnya ugyanazzal a csont-anatómiával (könyök, ráncolt, íves élű hártya, karmok).
- Segédek: `test/lib3d-gallery.js` `DFIRST=1` (dísz a könyvek előtt → dőlő könyvek), `test/fly-preview.js` 260×200-ra.
- Tesztek: `lean.test.js` (új: 2D + 3D dőlés, leanMap élesetek, nincs 'books' rész), `decor3` (új kattintási pontok a 2D rajzhoz). Súgó: a repülő sárkány leírása és a díszlimit mondata (3) frissítve.
- Őszinte korlát: a repülő sárkány eredeti referenciaképét nem láttam (csak a szöveges leírást); ha a kinézet eltér az elképzeltől, kérlek küldd el újra a képet. Valódi eszközön (telefon GPU) nem mértem teljesítményt, csak szoftveres GL-en.

## v16 — Bronz sárkány-szobor, a 3 lámpa együtt kitehető (2026-11-28)
Visszajelzés: „a sárkány díszek borzasztóan élethűtlenek … csak az a 3 lámpa néz ki úgy, ahogy kértem … rakd vissza, hogy ezekből 3-at is ki lehessen tenni egyszerre”.
- **Díszlimit: egyszerre legfeljebb 3** (`MAX_DECOR` 1 → 3; a tesztek `__MAX_DECOR`-rel emelik). A Díszek ablak számlálója: „Most kint van (n/3): …”; tele polcnál „Csere erre” (a legrégebbi dísz cserélődik), különben „Kirakom”. A régi mentések 1 dísze érintetlen. Súgó- és toast-szövegek frissítve.
- **Fekvő sárkány = antik bronz-szobor** (`lib3d-dragons2.js`): a játékszerű, fényes vörös pikkelyek helyett fém anyag (`metal 0,88`, `rough 0,5`, erős környezet-visszaverődés), bronz paletta (`dgC`), zöldes patina-sötét a zugokban (AO), fém szárnyhártya, bronz szarvak/tüskék/karmok/fogak; a tűzokádás és a mozgás változatlan. A 2D tartalék (`decor-dragon.js`) ugyanezt a palettát kapta (a könyvek színe marad).
- A repülő fekete sárkány + krémszínű füstoszlop (referencia alapján készült) és a többi dísz (lámpás, nook, macska, bagoly, szellem, növény) változatlan.
- Tesztek: `decor-limit` átírva 3-ra (3 dísz együtt, a 4. a legrégebbit cseréli, mind a 3 lámpa együtt, modal számláló/gombfeliratok).

## v15 — Gyorsabb 3D polc: ritkább árnyék, 60 fps korlát, megjegyzett minőség, kézi választó (2026-11-27)
Visszajelzés: „szürreálisan lassú az oldal 3D része”. Mérés (`SwiftShader`, szinkron `readPixels`): a főpassz ~ a pixelszámmal arányos (kitöltés-korlátos), az árnyék-térkép újrarajzolása (2048² VSM-elmosás) ugyanannyi, mint a teljes főpassz, és **minden animációs képkockán lefutott** (a lámpák/lángok csillogásánál is, ahol semmi nem mozgat árnyékot vető geometriát); 120/144 Hz-en a képkockaszám is korlátlan volt.
- **Árnyék**: alap térkép 1024² (2048² helyett; a sugár világ-egységben változatlan, szemre azonos), gyors/vészfokozaton 512². Animáció közben a térkép legfeljebb ~20 Hz-en frissül (`l3Render(anim)`, `L3.sdT/sdF`), a záró frissítés mindig lefut (`l3Frame`: függő `L3.sd` → még egy képkocka); a kamera-rács ugrásakor azonnal frissül (különben elcsúszna).
- **Csendes animációk**: `l3Anim(d, fn, done, quiet)` és `l3Seq().quiet()` – nem rajzoltatnak árnyékot. A lámpák (lámpás + 3 üvegablak) minden animációja csendes (fény, csillogás, láng, hullócsillag).
- **~60 fps korlát** (`l3Frame` elején `now - L3.tr < 12` → kihagy): 120/144 Hz-es kijelzőn a GPU-terhelés fele-harmada.
- **Felbontás**: telefonon alap 1,5× (volt 2×; MSAA marad, így a v13-nál jóval élesebb), 1. fokozat 1,25×; asztalin ≤ 1,25×. **„Éles” választással** telefonon 2×, asztalin 1,5× + 2048-as árnyék.
- **Megtanult fokozat** (`l3LoadDeg/l3SaveDeg`, `localStorage['kockazzunk.l3deg']`, eszközönként, nem része a mentésnek, 7 nap): ha a lassúság-őr visszavett, a következő látogatás már az 1. fokozaton indul. 20 képkockás mérési ablak (volt 30). A Beállítások kapcsolói/választója nullázzák.
- **Beállítások › 3D minőség** (`S.settings.q3d`: `auto` | `high` | `fast`; `l3Pref()`): Automatikus (alap), Éles, Gyors (1. fokozat, 1×, 512-es árnyék, parallax nélkül, MSAA nélkül újratöltés után).
- A szekrény `renderOrder = 20`: az utolsó átlátszatlan rajzolás, a könyvek mögötti részére a mélységteszt kiszűri a drága árnyalást (valós GPU-n számít; szoftveres GL-en nem mérhető).
- Mérés-eszközök (scratch, nem a repóban): szinkron képkocka-idő változatonként; díszenként: építés, program-szám, fények, draw call.
- Tesztek: `lib3d-perf` (1024-es árnyék, árnyék-szám animáció közben, csendes animáció = 0, 60 fps korlát, fokozat-táblázat, megtanult fokozat, Beállítások-választó).

## v14 — Hűséges üvegablak-lámpák a termékfotókból, éles könyvek telefonon (2026-11-26)
- **Üvegablak-lámpák: a fotók mása.** A három lámpa (`uveg-var` Csillagos vár, `uveg-rozsa` Rózsák és fekete pillangó, új: `uveg-kard` Lángoló kard) nyomata a felhasználó termékfotóiból van kivágva (`tools/make-glass.py` → `src/glass-img.js`, `GL_ART`): a panel külső kontúrjára (két körív) maszkolva, 1,5× felskálázva + enyhe élesítéssel, JPEG q88 (~740 KB összesen). Nem rajzolt közelítés többé. A kivágás a fotók pixeleiben adott panel-méreteket használja (`GL_SPEC`/`glGeom`: panel, talp, ív-emelkedés); a csillagos vár fényes pontjai (csillagok, hullócsillag-fejek) is a képből vannak kinyerve (`stars`).
- **3D** (`src/lib3d-lamps.js`, `glBuild3`): ívelt, vastagított panel (`glShape`: 2 körív; test + a nyomat lapja UV-val + fényes fedő), a fotón látható talp lámpánként: sötét fa lap levágott élekkel + meleg visszfény-vonal és fényfolt; fekete lekerekített lap; füstös akril lap recés sávval. A nyomat fényforrás-mentes (a fotón már „kész” a hátulról világított kép), kikapcsolva elsötétül, a háttérfény/pont-fény/effektek elmaradnak. Jelenetek: vár = hullócsillagok + megcsillanó csillagok; rózsák = ferde fényfoltsáv fut végig; kard = fellobbanó láng + felszálló szikrák. A talpra kattintva kapcsol a fény, az üvegre kattintva jelenet (sötét üvegre kattintva előbb felkapcsol).
- **2D tartalék** (`src/decor-glass.js`): ugyanaz SVG-ben (`<image>` ívre vágva + talp + CSS-jelenetek `.is-wish`/`.is-glint`/`.is-blaze`); a régi mozaik-rajzok kikerültek (a Book nook számára `glPt`, `glStar` megmaradt).
- **Éles könyvek telefonon/táblán**: a 3D eddig minden érintőkijelzőn „gyenge GPU”-ként 1× felbontásra és MSAA nélkül indult → a gerincek elmosódtak. Új `l3GpuClass()`: `mobile` (érintőkijelző / Mali·Adreno·PowerVR) = a kijelző szerinti felbontás (keskeny nézetben legfeljebb 2×, szélesen 1,5×), MSAA bekapcsolva; csak a valóban gyenge (integrált Intel, szoftveres) GPU indul az 1. fokozaton. A lassúság-őr változatlanul visszavesz (1. fokozat: telefonon 1,5×, 2.: 0,75× + lapos díszek). `l3PixelRatio()`.
- Tesztek: `decor2` (3 lámpa, jelenet-osztályok), `lib3d-perf` (telefon-felbontás fokozatok).

## v13 — A valódi könyvespolc, újraépített sárkányok és díszek (2026-11-25)
- **A barátnő valódi könyvei az alapértelmezett könyvtár** (`Seed.library()` az `src/data-base.js`-ben): 5 polc a fotók szerint – „Tahereh Mafi – Ne érints! sorozat” (10), „Kennedy és Garber” (7), „Sötét romantika” (9), „Romantikus kedvencek” (5), „Egyéb” (2) = 33 könyv; a gerinc színe/stílusa/mintája/fóliája/vastagsága a fotókról közelítve, oldalszám ismeretlen (0), mind „olvasatlan”. Bizonytalan címek (a Riley Baker „…szerencse”, Hideghábori) a könyv-szerkesztőben javíthatók.
- **Egyszeri áttérés** (`Seed.adoptReal`, `settings.libV = 13`): ha a mentésben még csak a régi példakönyvek (`example:true`) vannak, lecserélődnek a valódiakra (üzenet: „Felkerült a valódi könyvespolc…”); a saját könyvekhez nem nyúl. Üres polcon „A valódi polc betöltése” gomb. Friss telepítés eleve a valódi polccal indul.
- **Fekvő sárkány teljes újraépítés** (`src/lib3d-dragons2.js`): felemelt nyak, ék alakú fej szunyókáló réspupillás szemmel, szarvak, fogak, sütött (AO) pikkelyek, hasi lemezek, összehajtott, ívelt szélű szárnyak (4 ujj, hártya-függöny), három sötét bőrkötéses könyv címmel (A SÁRKÁNY KÖNYVE, ÉJFÉLI MESÉK, SÖTÉT LÁNGOK). A 2D tartalék rajza (`decor-dragon.js`) ehhez igazítva újrarajzolva (ar 1,71, viewBox `0 -23 210 123`).
- **A repülő/fújó sárkány valódi 3D modell** (`src/lib3d-fly.js`, a régi `lib3d-flyimg.js` rétegelt 2D képe helyett): fényes fekete SDF-sárkány a fekvő sárkány részletes fejével (közös `dgHeadRig`), kunkori farok, összehajtott szárnyak; a füst spirálokkal bevésett krémszínű gyantafelhő-oszlop (a bevésés a háló része), amely a 4 ferdén dőlő, aranypántos, címes sötét könyvet tartja. Animációk: fújás (visszarúgás, száj, füstpamacsok), szárnycsapás, oszlop-puff, könyv-ringás, pislogás, idle.
- **Szellem**: hosszabb, három csúcsú szegély függőleges redő-bumppal (nem lapos doboz); `dgMats(bk)`, `dgWing(M, far, cs)`, `dgHeadGeo/JawGeo(cs, key)` paraméterezhető (fekete sárkány palettája).
- Tesztek: `decor3d` (nincs többé „2D kép” dísz), `shelf`/`library` a valódi polchoz igazítva.

## v12 — Szebb, mintás könyvek, dark romance színvilág, egyetlen dísz (2026-11-24)
- **Könyvek nagyobbak** (magasabb/szélesebb gerinc, `SPINE_H`, `TH_W`), és **jobban kihajolnak** hoverre (0,3 rad billenés, kiemelkedés előre és fel).
- **Új gerinc-motor `src/spine.js`**: a gerincet egy kettős vászon (`Dual`) rajzolja – szín + „maszk” (R=dombormű, G=érdesség, B=fémesség) – ugyanaz a kép adja a 2D hátteret, a 3D textúrát (map + roughness/metalness/bump) és a szerkesztő előnézetét.
- **8 stílus** (Sima, Csíkos, Díszes, Modern, Kopott, Bőrkötés, Keretes, Kéttónusú) × **9 minta** (Nincs, Damaszt, Rács, Inda és tüske, Csillagos ég, Pikkely, Marmor, Hullám, Gótikus ív) × **6 fólia** (arany/ezüst/réz fém; vérvörös/éjfekete/krém tinta) – fejléc-szalagok, dombornyomott cím, kopásnyomok, lapszélek, vászon-/papír-textúra a 3D-ben. Az alapértelmezett megjelenés a könyv azonosítójából adódik (kb. 80%-uk mintás).
- **Könyv-szerkesztő újraírva** (`bookPopup`): élő előnézet, stílus/minta/szín/fólia/magasság/vastagság választó, 24 színű dark romance paletta, „Véletlen” gomb, gyors gombok.
- **Dark romance színek** az egész oldalon: bordó, vérvörös, éjkék, mélyzöld, arany; nincs rózsaszín/barbie. A témák régi színei egyszeri átszínezéssel (`palV`, `Seed.recolor`) a az új palettára kerülnek; sötétebb dió szekrény, szűkebb expozíció.
- **Díszek: egyszerre egy** (`MAX_DECOR = 1`). Az új dísz kirakása a régit lecseréli („Csere erre”). A régi mentések díszei egyszer lekerülnek (`settings.decor12`), az oldal díszek nélkül indul.
- **Díszek szebben**: nagyobb méret, meleg háttér-fényfolt (additív „spotlámpa” a hátlapon), mélyvörös sárkány és fekete-bordó szárny, a book nook, a növény, a macska füle, az üvegablak-lámpa és a bunting színei átszínezve; a 2D alternatívák is.
- Súgó és Beállítások frissítve; `test/decor-limit.test.js` újraírva (egy dísz, csere, egyszeri törlés, levágás, gyenge GPU). A régi tesztek `window.__STARTER = true`-val kérnek kezdő díszeket.

## v11 — Díszlimit, gyenge-GPU mód, szebb árnyék (2026-11-23)
- **Díszlimit**: egyszerre legfeljebb 8 dísz lehet kint (`MAX_DECOR`). A Díszek ablak számol („Kint van: n / 8”), a limitnél a Hozzáadás üzenetet ad; régi mentésből a felesleg betöltéskor lekerül (a polcok sorrendjében az első 8 marad) és egy üzenet szól róla.
- **Gyenge GPU felismerése** (érintőképernyő, Mali/Adreno/Intel/szoftveres renderer): eleve a 2. minőségi fokozaton indul, MSAA és egér-parallax nélkül.
- **Díszek lapos módban**: a lassúság-őr 2. fokozatán a díszek 3D modellje lapos képre cserélődik; a Beállítások › „Díszek 3D modellként” kapcsolóval ez végleg is kérhető. A könyvek és a polc ekkor is 3D.
- **Gyorsabb szemkövetés/hover**: a „nézés” csak nézet-újrarajzolást kér, az árnyék-térképet nem frissíti; ritkább küszöb.
- **Kinézet**: lágy VSM árnyék a kemény PCF-élek helyett (képkockánként egyetlen mintavétel, a szűrés csak árnyék-frissítéskor fut); a szekrény hátlapja fülkénként árnyalt (sötétebb a deszka alatt, a sarkokban és a polc mentén).
- Súgó és Beállítások frissítve; új teszt: `test/decor-limit.test.js` (limit, levágás, modal-számláló, gyenge GPU, lapos díszek).

## v10 — 3D teljesítmény (2026-11-21)
- **Árnyék-térkép állandó**: csak akkor rajzolódik újra, ha valami mozog (hover, animáció, húzás); görgetéskor és az egér-parallaxnál nem (az árnyék-kamera 96 px-es rácson ugrik). Egy állandósult képkocka ~160 draw call / ~50 e háromszög a korábbi ~420 / ~180 e helyett.
- **Olcsóbb árnyék-szűrés**: PCFShadowMap (9 minta) a PCFSoft (36 minta) helyett, `shadow.radius` a lágysághoz.
- **Alap felbontás ≤ 1,25×** (retina-n a korábbi 2× helyett: ~2,5× kevesebb képpont); a book nook zoom ≤ 1,5×.
- **Clearcoat helyett olcsó fényes anyag** (`l3Phys`: MeshStandard, csökkentett érdesség).
- **Lassúság-őr**: minden folytonos képkockát lát (görgetést is), 30 képkockás ablak, szigorúbb küszöb (med > 24 ms), két csendes minőségi fokozat (`l3Quality`: 1× / 1024-es árnyék, majd 0,75× / 512), végül a 2D-ajánlat.
- Új teszt: `test/lib3d-perf.test.js`; `decor3d` őr-ellenőrzése bővítve.

## v9 — Sárkányok és szellem finomítása (2026-11-21)
- **Fekvő sárkány**: vörös-fekete (fekete hát/szárny, vörös test, narancsos has), hosszabb könyvhalom alatta (már nem lóg le), a farka a halmon pihen. 3D és 2D egyaránt.
- **Repülő sárkány = 2D kép**: a referencia-rajz szerint – kis fekete sárkány, füstcsík, ami krémszínű kunkorodó felhőoszloppá nő és tartja a dőlő sötét könyveket. Egyetlen SVG-forrás (`decor-baby.js`) szolgál a 2D nézetnek és – rétegenként textúrázott síkokként (`lib3d-flyimg.js`) – a 3D polcnak is; kattintás: fúj → csapkod, a füstre: megpuffan, a könyvekre: rezegnek, szemvillogás, idle.
- **Szellem újratervezve**: sima fehér harang-test, ovális szemlyukak, kis fekete könyv, a hullámos szegély átlóg a polc élén (3D: új test/kar/szegély-geometria, 2D: új SVG); könyvkattintásra „olvasó” szemmozgás.
- Súgó frissítve; új segédeszköz: `test/fly-preview.js`; `decor3d` kivétel a képalapú `kis-sarkany`-ra.

## v8 — Új sárkányok + book nook mini világ (2026-11-19)
- **Fekvő sárkány**: egyetlen, teljes sárkány szunyókál három könyv tetején (pikkelyes test, hasi lemezek, hátgerinc-tüskék, összehajtott szárnyak, szarvak, szemhéjas szem). Orrbökés: füstöl, háromszor egymás után tüzet okád; máshova kattintva dorombol. A régi sárkány-pár (fej + farok) mentései automatikusan egy fekvő sárkánnyá alakulnak.
- **Repülő sárkány + füstje**: pillanatkép, ahogy épp nagyot fúj a könyvekre; a füstoszlop nekitámaszkodik a könyveknek és „tartja” őket. Kattintásra nagyot fúj (a láng és a füst megduzzad), aztán csapkod; a füstre kattintva megpuffan.
- **Book nook = berendezett 3D mini szoba**: ívelt ablak holddal és háztetőkkel, csíkos tapéta, deszkapadló, beépített könyvespolc földgömbbel, kandalló párkánnyal és gyertyákkal, fotel párnával, alvó cica, kisasztal lámpával, szőnyeg, növény, függőlámpa, fényfüzér. A lámpa kapcsol (mentődik) és a szoba besötétedik.
- **Ráközelítés**: a szobára kattintva a kis világ felnagyul a polcról (a kamera belép a szobába), egérrel körbe lehet nézni; kattintható a lámpa, a kandalló (fellobban), az ablak (hullócsillag, függöny), a cica (ébred, szívek), a földgömb (pörög), a növény, a fotel, az óra; gombsor billentyűzetre/érintésre; Esc/×/háttér zár. Bezáráskor a saját vászon és minden GPU-erőforrás felszabadul.
- Súgó frissítve; új teszt: `nookzoom`; a decor-tesztek seed-jelzője stabilabb; `decor3d` kezeli a zoom megnyitását.
- A projekt neve KockaLand (repo: Ufmanitu/KockaLand).

## v6 — 3D Könyvtár (2026-11-18)
- A Könyvtár valódi 3D-ben (Three.js): fa szekrények, könyvek, fény + árnyék, hover-kihúzás, kattintás, húzás, billentyűzet; 2D tartalék (nincs WebGL / Kímélő mód / kapcsoló)
- Mind a 11 dísz valódi, procedurális 3D modell egyéni animációkkal: sárkány-fej + farok (doboz, szemöldök, füst, farok-legyintés), lámpás (valódi fény), két üvegablak-lámpa, book-nook, olvasó szellem, kis sárkány + felhő, alvó macska, bagoly, cserepes pozsgás
- Lassúság-őr (csendes visszavétel, majd 2D-ajánlat), „3D könyvtár” kapcsoló a Beállításokban, súgó bővítve
- Új tesztek: decor3d (modellek, kattintás-sorozat, szivárgás, őr), lib3d

## v5 — Díszek D3 + kezdő készlet (2026-11-16)
- Új díszek: kis sárkány + felhő (prüszköl, csapkod, elalszik, esik), alvó macska (ébredés, dorombolás, morcos), bagoly (körülnéz, huhog, megrémül), cserepes pozsgás (virágzik, katicabogár), book-nook minivilág (lámpa-kapcsoló, kinyíló ajtó, macska)
- Kezdő készlet: 7 dísz szétosztva a polcokon (csak első betöltéskor)
- Idle-animáció csak a látható díszeken; súgó bővítve; test/decor3.test.js

## v4 — Díszek D2 (2026-11-16)
- Olvasó szellem, gyertyás lámpás, két üvegablak-lámpa (kapcsolható fény, jelenetek); `dcApi`, tartós `off`

## v3 — Díszek D1 (2026-11-16)
- Dísz-keretrendszer, sárkány-pár (orrbökés, farok-legyintés), Díszek ablak, szemkövetés, billentyűs játék

## v2 — Könyvtár és minőség (2026-11-15)
- Könyvtár nézet (polcok, gerincek, húzás, rendezés), Mozi 339 film, Otthoni főzés/sütés téma, koherencia-átdolgozás, Kímélő mód, kockalapok javítása

## v1 (2026-11-14)
- Témák, motor, 3D kockák, szerkesztő, könyvspolc, napló, súgó
