# Jedlik Info

A Jedlik heti órarendje teljes képernyőn: bejelentkezés nélkül is használható,
opcionális iskolai belépéssel.

Nem hivatalos, magánjellegű projekt. A neve hasonlít, de nem azonos az iskola
saját JedlikInfó portáljával: annak nyilvános órarendadatait jeleníti meg.

A nyilvános órarend API-t olvassa, feloldja az osztály csoportbontásait arra a csoportra, ahová a
diák tényleg jár, és a hetet teljes képernyős rácsként mutatja — ami egy A4-es
fekvő lapra is kinyomtatható.

## Mit tud

- **Navigáció a fejlécben.** A jobb felső folyékony váltóban a Hét és a Ma
  mellett asztalon (80rem-től) a helyek is saját ikont kapnak — Ügyelet,
  Teremkereső, Tantárgyak, Ütemterv, Kivetítés, Terminál —, névvel és
  gyorsbillentyűvel a buborékban. Telefonon ugyanezek az iránytű buborékában
  vannak. A testreszabóban elrejtett helyek asztalon az iránytű mögé kerülnek.
- **Terminál** (`/terminal`). Az iskola élő táblája, ugyanaz, mint az
  `/orarend` első megnyitásakor: Osztályok / Tanárok fül, minden cellán, mi
  megy most és hol; egy koppintás, és nyílik az órarend. Csak a tábla: a régi,
  görgetős bemutató nyitólap megszűnt (a `/home` ide irányít).
- **Gyorsválasztás.** A váltóban Diák · Tanár · Terem áll (a Ma csak Diák ·
  Tanár), és az aktív szerep viseli a kiválasztott alanyt („13C"). Rákoppintva
  görgetés nélkül, legfeljebb két koppintásból választasz: az osztályok
  évfolyam-sorokban, a tanárok betű, a termek emelet szerint. A buborék
  sarkában a „Hagyományos lista" visszahozza a böngésző saját listáját; a
  Testreszabásban visszakapcsolható, és a beállítás szinkronizálódik.
- **Egyenesen az órarendre.** A `jedlik.info` rögtön az órarendet mutatja:
  aki már járt itt, oda kerül, ahol legutóbb volt (Hét, Ma vagy tanári
  nézet), mindenki más az `/orarend`-re.
- **Kié az órarend?** Első megnyitáskor — amíg ezen a gépen még nem
  választottál osztályt — az `/orarend` nem egy idegen osztály hetét mutatja,
  hanem egy táblát két füllel. Az **Osztályok** fülön minden osztály egy
  kattintásra, egyforma cellákban, sor = évfolyam, oszlop = A–E, minden cellán
  a teljes név („10B"); alatta ugyanabban az öt oszlopban a többi csoport
  (9KNY, 13KE, Nagyinet…). A **Tanárok** fülön ugyanez a tábla a tanárokkal,
  ábécérendben, a kezdőbetűkkel a cellák sarkában. Minden cella elárulja, hol
  tart most a gazdája: milyen óra fut, melyik teremben (a tanárnál melyik
  osztállyal), mennyi van még belőle, vagy mi jön utána. Ez egy félóránként
  frissülő pillanatkép (`/api/most`, a teremkereső teremsepréséből), a „most"-ot
  a készülék órája számolja. A választott osztály a rács tetején álló pirulává
  alakul, így látszik, hol lehet később váltani. A listák a szerveren
  készülnek (óránként frissülnek), ezért JavaScript nélkül és a keresőnek is
  működik.
- **Órarend testreszabása** (`/testreszabas`). Az órarend menüjéből és
  a Wrappedből nyitható meg, az első látogatáskor kimarad. Az osztályod
  kiválasztása után külön beállíthatod a duális napokat és a megjelenést.
  A közös csoportjelű órákról egyszerre is dönthetsz. A mentett választásaid
  megmaradnak, egyenként módosíthatod őket. A nyelvi csoport és a matematika
  független a szakmai bontástól. A változtatások azonnal mentődnek. A Kész
  gomb oda visz vissza, ahonnan érkeztél.
- **Jedlik Wrapped** (`/wrapped`, az `/orarend` menüjében a lime
  „Wrapped" felirat a ji jellel, az Infó mellett). A tanév story-formában, ahogy a
  zenei évösszefoglalók: hány órán ültél, a kedvenc tantárgyad, akit a
  legtöbbet láttál, a második otthonod (terem), a leghosszabb napod és a
  tanéved típusa, minden dia egy folyékony, szemcsés tintamező (WebGL; a
  diák színe minden lejátszáskor véletlenszerű, két egymás utáni sosem
  egyezik), és
  koppintáskor az új dia színe onnan folyik szét, ahol megérintetted (WebGL
  nélkül sima színmező). Koppintás előre/vissza, nyomva tartás szünet, asztalon
  nyilak és szóköz. A végén egy megosztható 1080×1920-as kép, ami a
  készüléken készül, hat választható háttérrel (Éjszaka, Óceán, Naplemente,
  Erdő, Szilva, Grafit; mindegyiknek saját tintamintája és kiemelőszíne
  van). A kép Instagram storyra készül: a szöveg kimarad a story fenti és
  lenti, a felület által eltakart sávjából. A Megosztás mellett egy Instagram
  gomb csak a képet adja át (szöveg nélkül), így a telefon megosztó ablakában
  az Instagram „Történet" célja is megjelenik; az Instagram közvetlenül
  weblapról nem nyitható meg storyval. A zárás kártyája maga ez a kép: amit látsz, azt osztod meg. **Csak eldöntött órarenddel nyílik:** amíg az osztályod
  aktuális hetén akár egy csoportbontás eldöntetlen, a lap a
  testreszabáshoz irányít. A számok a **saját órarendedből** jönnek: a tanév
  osztályonként előre összeszámolt adatára a böngésző teszi rá a te
  csoportbontás-döntéseidet és duális napjaidat (lásd *Honnan jönnek az
  adatok*), és csak a már lezajlott napokat számolja. A duális nap órát nem
  ad, de a munkanapod ideje beleszámít a tanév óráiba. Az alkalmi programok
  (szülői értekezlet, táncpróba, kirándulás, színház- és múzeumlátogatás…)
  nem tanórák, ezek sehol nem számítanak. Ahol óraszám áll, ott
  mindig két szám: a **tanórák** darabszáma és a **valódi idő** (óra, perc),
  mert egy tanóra 45, 40 vagy rövidített napon 25 perc — nem egy óra.
- **Heti rács.** A suli listájából bármelyik osztály, regisztráció nélkül. Az
  utoljára választott osztály megmarad az eszközön.
- **Duális beosztás.** Duális osztályban egy A/B hét × hétfő–péntek rácson
  jelölöd be, mely napokon vagy a munkahelyen, és megadhatod, **mikortól
  meddig** tart a munkanapod (beállítás nélkül 8:00–15:00): egy idő minden
  duális napra, gyakori műszakok egy koppintásra, negyedórás −/+ léptetővel;
  a „Naponta eltérő" kapcsolóval napokra bontva. Ezt az időt mutatja a heti rács duális
  kártyája, a `/ma` munkanap-sávja, a naptár-feliratkozás és az értesítés, és a
  Wrapped is beszámítja a tanév idejébe.
- **Iskolatérkép.** A heti órakártya teremjelvényéről az óra első terméhez
  kérhetsz útvonalat. A folyékony váltó **Térkép** linkje a teljes iskolatérképet
  nyitja meg a [map.jedlik.info](https://map.jedlik.info) címen. Telefonon az
  iránytű menüjében találod. Helyi fejlesztéskor a cím a
  `NEXT_PUBLIC_TERKEP_URL` változóval írható felül.
- **Nagyítható nap.** Két ujjal csippentve (érintőpadon csippentve, egérrel
  Ctrl + görgővel, billentyűvel `+` / `−` / `0`) a rács időtengelye megnyúlik,
  mint egy térkép, és az ujjak alatti perc a helyén marad. A kártyák nagyítva
  egyre többet mondanak: teljes tárgy- és tanárnév, csoport, időtartam,
  feliratos szünetek. Elengedve a lépték rugóval áll be; az „Egész nap" gomb
  visszahoz. A nagyítás csak az eszközön marad.
- **Terem** (`/terem`). Egy terem heti rácsa, a váltó Terem szerepéből: mikor, melyik osztály és melyik tanár van benne. Ugyanaz a
  lap, mint az osztályé és a tanáré, a Jedlikinfo `timetable/classrooms`
  listájával és a `timetable/cards` `classroom` szűrőjével; a link megosztható
  (`?classroom=102`). Értesítés, naptár-feliratkozás és duális beosztás itt
  nincs — a termet nézik, nem követik. A választott terem csak az eszközön marad.
- **Csoportbontás összevonása.** Az API az osztály minden párhuzamos csoportjának
  kártyáját visszaadja, ezért a bontott órák a rácsban egymásra csúsznak. Az
  ütköző kártyák azonosság szerint csoportokba kerülnek, a diák kiválasztja a
  sajátját, és a választás osztályonként megmarad — onnantól a rács az *ő*
  órarendje, nem az osztályé.
- **Útvonal ide.** Az óra részletlapján a terem alatt útvonallink, a Ma lap
  nagy blokkjában pedig egy „Útvonal a következő órához" gomb visz az
  iskolatérképre: `?cel=` a terem, szünetben
  `?itt=` az előző óra terme, óra közben a következő óráé. A részletlapon
  `?itt=` a nap előző órájának terme (a link ki is írja: „indulás: 25"); a nap
  első óráján nincs, ott a főbejárattól tervez. A térkép onnan lépésről
  lépésre, emeletek között is vezet. Az URL-be csak a terem jele kerül.
- **Linkek, Meet és kivetítés az óra mellett.** Az óra részletlapján egy sor
  kis jelvény: minden mentett link, a terem kivetítője és a tanár élő
  képernyőmegosztása (piros pötty) egy koppintással nyílik. A Google Meet-,
  Classroom-, Teams- és Drive-linkeket a címükből felismeri, és rövid névvel,
  saját ikonnal mutatja (a Meet kerül előre); a mentett cím nem változik. Az
  üres fajta egy halk „+ Link" / „+ Kivetítés" jelvény, ami koppintásra
  kinyitja az űrlapot; a ceruza a szerkesztést és a törlést nyitja ki. A
  linkek a tanár + tárgy, a kivetítő címe a terem szerint mentődik, belépés
  nélkül csak az eszközön (`orarend:lesson-extras:v1`).
- **Most sáv.** Aktuális óra, szünet vagy *Mára vége*, visszaszámlálóval a
  következő váltásig.
- **Értesítések.** 10 perccel az óra kezdése előtt, és ha megváltozik az órarend.
  Osztályonként kapcsolható, és a böngésző engedélyét CSAK a harang ikon utáni
  saját párbeszédből kérjük — soha oldalbetöltéskor.
- **Naptár-feliratkozás.** Az órarend felvehető a telefon naptárába
  (`webcal://`), és **pontosan azokat az órákat tartalmazza, amiket a rácson is
  látsz** — az elrejtett csoportok órái nem kerülnek bele. Az adat óránként
  frissül; a linket egy kattintással vissza lehet vonni.
- **Tantárgyak** (`/tantargyak`). Három irányból nézhető, a lista fölötti
  kapcsolóval:
  - **Tantárgyak:** ki tanítja, és melyik osztálynak, linkkel a tanár és az
    osztály órarendjére. Ékezet nélkül is keres, a kiválasztott tárgy linkje
    megosztható (`?tantargy=Fizika`), és a lista a sok tanárt és osztályt
    érintő tárgyakkal kezd. Egy tárgyon belül osztályonként (alapból) vagy
    tanáronként nézhető (`&nezet=tanar`).
  - **Osztályok** (`?osztaly=10A`): egy osztály összes tárgya, tárgyanként a
    **heti óraszámmal** és a tanárral, a nagy tárgyakkal kezdve. Az osztályok
    rácsban állnak, mint az első megnyitás választójában.
  - **Tanárok** (`?tanar=BB`): mit tanít egy tanár, melyik osztálynak, heti
    hány órában, és mennyi a heti óraszáma.

  A heti óraszám csoportonként értendő (a két programozás-csoport 5-5 órája az
  osztálynak 5 óra), és ha az A és a B héten más, mindkettő látszik („4 / 2",
  „csak B héten"). A nevek egymásra mutatnak: egy osztály tárgya a tárgyra, a
  tanára a tanárra visz. Az adat az iskola érvényes **órarend-sablonjából**
  jön, **naponta** frissül, és a szerver minden látogatónak közösen tárolja
  (lásd *Honnan jönnek az adatok*). Ha az órarendben választottál osztályt, az
  kerül előre, és meg is van jelölve — ezt a lap csak a böngészőből olvassa,
  nem küldi el.
- **Ütemterv** (`/utemterv`). A tanév az Apple Naptár mintájára. Az
  évnézetben tizenkét hónap a teljes szélességen; a szünetek évszakszínű
  sávok (őszi borostyán, téli jégkék, tavaszi zöld, nyári arany), bennük az
  évszak időjárásával (levelek, hó, napfény — csak CSS-transzform, és
  mozgáscsökkentésnél ki van kapcsolva). Minden hét elején a hét tanítási
  napjainak száma. A lap teteje kimondja, hány tanítási nap van még a
  következő szünetig; alatta a tanév szalagja és a szünetek sora. Egy hónapra
  kattintva az a helyéből kinagyítódik a havi nézetbe (View Transitions):
  nagy cellák a napok bejegyzéseivel, a szünet egész napos sávként.
  Függőleges görgetéssel vagy a ‹ › gombokkal egész hónapot lehet
  lapozni. Telefonon a függőleges és vízszintes húzás is működik.
  Billentyűzettel a nyilak, a PageUp/PageDown és az Esc is használhatók.
  A forrás a Jedlikinfo `timetable/calendarplan` végpontja, havonként egy kérés a
  böngészőből (a lap csak kliensoldalon rajzolódik). Egy kapcsolóval
  (`?forras=google`) helyette az iskola hivatalos, nyilvános Google Naptára
  (jedlik@jedlik.eu) jelenik meg beágyazva — ez csak átváltáskor töltődik be. A link megosztható
  (`?tanev=2027`, `?honap=2026-12`), a böngésző Vissza gombja a hónapból az
  évbe visz.
- **Kivetítés** (`/kivetites/<terem>`). A tanári gépen futó ScreenTask képe
  saját lapon, ugyanarról a wifiről: a böngésző közvetlenül a tanári gépről
  tölti le, a szerverünk nem látja. A terem címét egy tanár egyszer beállítja,
  onnantól a link (akár QR-kódként az ajtón) mindenkinek működik. Az óra
  részletlapjának „Kivetítés" jelvénye is erre a lapra visz
  (`?tanar=<jel>`, hogy a diák saját, tartalék címe is meglegyen), a vissza gomb
  pedig az órarendre. Ahol a böngésző nem engedi a lapba ágyazott képet
  (Safari, Firefox, `.local` név), a ScreenTask saját oldala nyílik új lapon.
- **Megjelenés.** Világos, sötét vagy a rendszeré; a tantárgyszíneknek hat
  képlete van (`lib/appearance.ts`), köztük a **Mandarin**, amit nem táblázat
  ad, hanem generátor: két színcsalád (mandarin és írisz), két mélységben, a
  telítettséget a kód számolja ki úgy, hogy minden szín beleférjen az sRGB-be.
  Belépve a „Felület" is választható: a beépített **Mandarin** (mandarinpapír,
  Black Iris tinta — `lib/builtin-presets.ts`) vagy egy tweakcn-preset.
- **Egy pillantás** (`/glance?osztaly=13C`). Az `/orarend` telefonos nézete,
  csak a mai napra és lecsupaszítva — Siri-parancsba, az iOS Parancsok
  webnézetébe vagy a Főképernyőre szánva. Ugyanaz a „most" sáv, ugyanaz a
  naposzlop idősávval, tantárgyszínű kártyákkal és összevonás-gombbal; nincs
  benne váltó, napsáv, lapozás, részletlap és fiók. A **csoportbontás itt is
  eldönthető**: a gomb ugyanazt a „Melyik órára jársz?" választót nyitja, a
  döntés ugyanabba a tárolóba (`orarend:merge-prefs:v1`) kerül, mint a rácson,
  és visszavonható — ami itt eldőlt, az az `/orarend`-en is úgy látszik, és
  fordítva. Nem React-lap, hanem egyetlen, magában teljes HTML-válasz
  (`app/glance/route.ts`): soron belüli CSS, rendszerbetű, kép és külső
  szkript nélkül, tömörítve kb. 10 kB. A nap kártyáit egy szinkron, beágyazott
  szkript (`lib/glance-client.ts`) rajzolja ki a döntések alapján még az első
  kirajzolás előtt, így nincs villanás. A CDN osztályonként 5 percig frissnek
  tartja, utána a háttérben frissít (`stale-while-revalidate`), így a néző nem
  várja meg a Jedlikinfót; a cél az 1 másodperc alatti LCP. Ha a CDN éjfél után
  még a tegnapi napot adná, a mai dátummal egyszer újrakéri. Nem számol, nem
  küld semmit; `noindex`.
- **Beágyazás** (`/embed`). A heti rács más oldalba is betehető iframe-ként,
  a lap kerete (fejléc, közlemények, szinkronok, telepítési tipp) nélkül. A
  befogadó a címben (`?class=13C`, `?teacher=`, `?classroom=`, `week`, `theme`,
  `toolbar=0`, `themePicker=0`, `origin`, `changes`, `colors`, `palette`,
  `radius`) és élőben `postMessage`-dzsel mondja meg, mit mutasson. A rácsot
  a **saját színeire** festheti (a felület tokenjei — háttér, kártya, keret,
  szöveg, kiemelés —, a tantárgyszínek palettája és a lekerekítés), és
  **óraváltozásokat** is ráhúzhat: elmaradó
  (áthúzva marad), módosult (terem, tanár, tárgy) és új órákat — a kártyán
  mindegyik jelölve van. Visszafelé `ready`, `view`, `resize` (automatikus
  magasság), `lesson-click`, `theme` és `error` üzenetet kap. A rácsban
  téma-választó is van, a jobb alsó sarkában pedig a Jedlik Info jele és
  neve, hivatkozásként a jedlik.info órarendjére. A magában álló csoportbontott óra beágyazva a teljes
  oszlopot kapja (az `/orarend` fél oszlopa helyett); ahol két csoport órája
  egyszerre fut, azok fél-fél szélességben állnak. A rács a keret
  szélességéhez igazodik: annyi napot mutat, amennyi olvashatóan kifér (kb.
  750 px-től az egész hetet, 560 px alatt egy napot), a többit egy nap-sávval
  lehet elérni — vízszintes görgetés nincs. A változások csak az
  iframe-ben élnek; a beágyazott
  rács semmit nem ír a látogató böngészőjébe, és nem számít a használati
  statisztikába. Egysoros beágyazás: `<script src="/embed.js">` +
  `JedlikOrarend.mount("#elem", { class: "13C" })`. A szerződés a
  `src/lib/embed.ts`-ben van; a fejlesztőknek szóló leírás a `/docs` lapon
  (sehonnan nincs rá link, és `noindex`).
- **Nyomtatás.** `@page { size: A4 landscape }`, saját világos palettával, ami
  megtartja a tantárgyak színeit: a szín itt információ, nem dekoráció.
- **Megnevezett hibák.** Az órarend adatai nem a mieink, ezért minden hibafajtának
  — offline, hálózat, időtúllépés, szerver, kérés, hibás válasz, ismeretlen
  osztály — saját üzenete van, ami megmondja, kinél van a baj, és van-e értelme
  várni.

## Mire épül

- [Next.js 16](https://nextjs.org) (App Router) + React 19
- Tailwind CSS 4, Radix UI primitívek, `framer-motion` (`m.*` +
  `LazyMotion`, lásd `components/motion-features.tsx`), `sonner`
- TypeScript, [Biome](https://biomejs.dev) linthez és formázáshoz
- [Bun](https://bun.sh) csomagkezelőnek
- Az órarend vendégként is működik; az opcionális iskolai belépést Better Auth +
  Prisma kezeli
- Szerveroldali tár (Upstash Redis): az osztályszintű használati számláló, a
  push-értesítések (+ VAPID), a naptár-feliratkozás és a tantárgyak napi
  katalógusa
- A függvények **Frankfurtban (`fra1`) futnak** (`vercel.json`), az
  adatbázis (Neon, `eu-central-1`) mellett és a diákokhoz közel. A Vercel
  alapértelmezése `iad1` (Washington) volt: minden oldalbetöltés egy
  óceánon túli adatbázis-kört fizetett.
- **Azonnali indítás.** A service worker (`public/sw.js`) a nézeteket
  (`/ma`, `/orarend`, `/tanari`, …) a mentett vázból nyitja meg, és a friss
  HTML-t a háttérben tölti le a következő indításra; az órarend a böngésző
  helyi példányából rajzolódik ki, amíg a friss hét megérkezik. Minden
  mentett váz tudja, melyik kiadásból jött: egy új kiadás után a worker az
  összes vázat frissíti, és a régi kiadásból indult, még érintetlen lap
  egyszer magától újratöltődik — az új elrendezés így egy lépésben jön, nem
  nézetenként. A belépéshez
  kötött lapok (`/admin`, `/statisztika`, `/belepes`) továbbra is előbb a
  hálózatot kérdezik.
- **Statikus lapok, kevés függvényhívás.** A nyilvános lapok (`/orarend`,
  `/ma`, `/terminal`, `/wrapped`, `/embed`, …) a buildkor készülnek el, és a
  CDN-ről jönnek; a gyökér-layout ezért soha nem olvashat fejlécet, sütit vagy
  munkamenetet. Ami személyes, az a böngészőben dől el: a belépett állapot
  (`lib/session.ts`) az egyszeri átmeneti ellenőrzés után csak akkor kérdez
  a szerverre, ha a `orarend_auth_hint` süti szerint van mit
  (`lib/auth-hint.ts`), a fiókhoz választott téma pedig a
  helyi tárolóból festődik ki az első képkocka előtt
  (`lib/theme-preset-local.ts`). A `/` átirányítása a `next.config.ts`-ben él
  (sütiből, függvény nélkül), a `src/proxy.ts` pedig már csak az
  `/api/jedlik/*` kapuja. A `termek` és a `tantargyak` válaszát a CDN tartja
  (`s-maxage`), a képernyőmegosztás listáját két másodpercig.

## Indítás

```bash
bun install
```

```bash
bun dev
```

Nyisd meg: [http://localhost:3000](http://localhost:3000). A `/` átirányít az
`/orarend` útvonalra.

Opcionális, nem titkos beállítás: `NEXT_PUBLIC_TERKEP_URL` — a térkép lapjának
címe. Alapértelmezés: `https://map.jedlik.info`; helyben felülírható (pl. a
futó jedlik-map `http://localhost:3020/terkep`). Üres értékkel minden
térképlink eltűnik (lásd *Mit tud*: Iskolatérkép, Útvonal ide).

### Parancsok

| Parancs | Mit csinál |
| --- | --- |
| `bun dev` | Fejlesztői szerver |
| `bun run build` | Éles build |
| `bun start` | Az éles build kiszolgálása |
| `bun run lint` | `biome check` |
| `bun run format` | `biome format --write` |
| `bun run brand:icons` | A teljes ikonkészlet újrarajzolása a jelből (`src/lib/brand-mark.ts`) |

## Honnan jönnek az adatok

Az órarendnek nincs saját szervere. A `next.config.ts` az `/api/jedlik/:path+`
kéréseket átírja a `https://jedlikinfo.jedlik.eu/api/api/:path+` címre, és a
kliens ezt a proxyt hívja. Átmenni csak az alábbi olvasó végpontok (és a
`timetable/*` többi `GET`-je, pl. `calendarplan`, `ringsystem`) tudnak, süti
nélkül — a kaput a `src/proxy.ts` tartja, lásd `SECURITY.md`:

| Végpont | Mire kell |
| --- | --- |
| `GET timetable/classes` | Az osztálylista |
| `GET timetable/teachers` | A tanárlista |
| `GET timetable/classrooms` | A teremlista — lásd `lib/free-rooms-source.ts` |
| `POST timetable/cards` | Egy hét óráinak kártyái |
| `GET hallmanagement/` | A folyosóügyeleti beosztás — lásd `lib/hall-duty.ts` |

A **Wrapped** (`/wrapped`) nem kérdezi le a tanév minden hetét a
böngészőből. Az osztályonként mindenkire érvényes részt (a tanév összes hete,
A/B szűrés, tanítás nélküli napok, a napok saját — rövidített — csengetése)
egy előre elkészített statikus fájl hozza: `/wrapped-data/<osztály>.json`
(`public/wrapped-data/`, az útvonal a `lib/wrapped-year.ts` `WRAPPED_DATA_BASE`
állandója). A fájlokat egy helyi szkript állítja elő a Jedlikinfóból, és a
repóban vannak; frissítéskor a szkriptet újra kell futtatni, és a fájlokat
commitolni. A
böngészőben csak a diáktól függő rész fut (`computeWrapped`): a
csoportbontás-döntések és a duális napok alkalmazása, ugyanazzal a feloldással
(`resolveDay`), mint a `/ma` heti összesítése. Ha egy osztálynak nincs fájlja,
a lap ezt mondja, nem mintát mutat.

A `timetable/substitutions` 404-et ad — az API-ban nincs helyettesítés-feed,
ezért az app sem mutat ilyet.

A `timetable/cards` HÁROM szűrőt ismer (`class`, `teacher`, `classroom`), és
PONTOSAN EGYET szabad kitölteni: mindhármat üresen hagyva a válasz csendben az
első osztály órarendje lesz. A kártya két alsó sarkának jelentése a szűrőtől
függ — a részletek a `lib/timetable.ts` és a `lib/free-rooms.ts` fejlécében.

Az üres termeket a szerver keresi ki (`GET /api/termek?nap=&ido=`), mert egy hét
teremfoglaltsága annyi kérés, ahány terem van; a `lib/free-rooms-source.ts`
fejléce írja le, mi tartja ezt kordában.

A **Tantárgyak** (`GET /api/tantargyak`) ugyanígy termenként kérdez, de nem a
dátumos hetet, hanem a terem **órarend-sablonját** (`full: true`): a tanév
rendes órarendjét az A, a B és a közös hetek kártyáival, szünnap és egyszeri
esemény nélkül. A heti óraszámhoz ez kell — a dátumos hétből egy szünnap vagy
a téli szünet kiveszi az órákat. A sablont a szerver **naponta egyszer** kéri
le (71 kérés, négyesével), a kész katalógust két hétig a Redisben tartja, és
éjfél után a tegnapit adja ki, amíg a háttérben elkészül a mai. Redis nélkül a
példány memóriája tárolja. A részletek a `lib/subject-catalog.ts` és a
`lib/subjects-source.ts` fejlécében.

Minden állapot a `localStorage`-ban van:

| Kulcs | Mit tárol |
| --- | --- |
| `orarend:class:v1` | Az utoljára választott osztály |
| `orarend:merge-prefs:v1` | A csoportbontás-választások, osztályonként |
| `orarend:usage:v1` | Mely osztályokat jelezte ma ez az eszköz (helyi, sosem küldjük el) |
| `orarend:wrapped-usage:visit:v1`, `orarend:wrapped-usage:story:v1` | A Wrapped oldal és a történet első megnyitásának tanéve |
| `orarend:wrapped-seen:v1` | Melyik tanévben láttad a történetet a menüjelzés óta |
| `orarend:calendar:v1` | A kiadott naptár-linkek (jegy + lenyomat), alanyonként |

## Használati statisztika

A **Wrapped** rész az `/admin/statisztika#wrapped` oldalon külön mutatja,
hány böngésző nyitotta meg az oldalt és hányban töltődött be a történet.
A két szám tanévenként egyszer számolja ugyanazt a böngészőt, vendégként is.
Az időszakválasztó az aktuális tanéven belüli oldal- és történetmegnyitásokra és a
napi grafikonra hat, az ismételt megnyitásokkal együtt. Az első alkalmat
a böngésző jelzi, így a több eszköz vagy a helyi adatok törlése növelheti
a becslést. A méréshez azonosítót nem küldünk. A demó és a fejlesztői
szerver nem növeli a számlálókat.

**Osztályonkénti használat**

A kliens osztályonként naponta egyszer küld egy jelzést a `/api/hasznalat`
végpontra, amiben egyetlen adat van — az osztály neve. Eszközazonosító, IP,
pontos időpont nem megy vele, és a szerver sem tárol ilyet: a tárolóban napi
bontású, osztályonkénti darabszám áll. A napi deduplikáció jelölője a
`localStorage`-ban marad, elküldve soha nincs.

A számokat az üzemeltetői pult **`/admin/statisztika`** lapja mutatja meg
(`isAdmin` joggal, `noindex`): osztályonkénti rangsor sávokkal, napi görbe és
7 / 30 / 90 / 365 napos időszak. A régi `/statisztika` cím ide irányít át.

Gépi kiolvasásra az osztályok összesítése érhető el.

| Végpont | Mire kell |
| --- | --- |
| `POST /api/hasznalat/wrapped` | Névtelen Wrapped-jelzés (`event` értéke `visit` vagy `story`, `first` logikai érték) |
| `POST /api/hasznalat` | Egy osztály jelzése (`{"class":"13C"}`) → `204` |
| `GET /api/hasznalat?days=30` | Az összesítés kiolvasása — `x-stats-key` fejléc kell hozzá |

A kiolvasás kulcs nélkül `404`-et ad, tehát a végpont létezése sem derül ki.

| Env-változó | Mire kell |
| --- | --- |
| `REDIS_KV_REST_API_URL`, `REDIS_KV_REST_API_TOKEN` | A számláló tárolója (Vercel marketplace → Upstash Redis) |
| `STATS_KEY` | A `GET /api/hasznalat` kulcsa. Beállítatlanul a gépi kiolvasás nem működik |

A `STATS_KEY` legyen hosszú és véletlenszerű (`openssl rand -hex 24`): egyetlen
titok védi a gépi kiolvasást.

Redis nélkül az app változatlanul működik, csak nem számol — egy elfelejtett
env-változó nem viheti el az órarendet.

## Értesítések (web push)

Két dologról szól, semmi másról: **10 perccel az óra kezdése előtt**, és ha
**megváltozik az órarend** (elmarad egy óra, teremcsere, tanárcsere,
áthelyezés).

**Az engedélyt csak kattintás után kérjük.** A böngésző kérdését egyszer lehet
feltenni, és a reflexből elutasított engedélyt JS-ből soha többé nem lehet
újrakérni — egy oldalbetöltéskor felugró kérdés tehát nem „korai", hanem
végleges. Ezért a sorrend kötött: harang ikon → **saját** párbeszéd (mit
ajánlunk, melyik osztályra) → és csak az igenlő gombból a böngésző kérdése.
A feliratkozás **osztályonkénti**, legfeljebb ötre; alapértelmezésben a nézett
osztály van kijelölve.

**Tanárra is lehet feliratkozni** (`/ma` tanári nézete és `/tanari`), legfeljebb
kettőre. Ugyanaz a két jelzés, más első mondattal: a tanárnak nem a tantárgy a
hír, hanem az **osztály és a terem** — az emlékeztető azzal kezd. Ez az egyetlen
ág, amit igazolni kell: tanári feliratkozást csak iskolai belépéssel, tanárként
igazolt fiók (`isTeacher`) hozhat létre vagy módosíthat, és ezt a `POST
/api/ertesites` végpont ellenőrzi — a felület csak megmutatja a válaszát. A már
tárolt lista **megújításához** viszont nincs szükség munkamenetre: a
feliratkozás 400 napig él, a belépés 30-ig, és egy lejárt munkamenet nem
kapcsolhatja ki némán valakinek az értesítéseit.

iOS-en a web push csak a **kezdőképernyőre kitett** appnál működik — a
párbeszéd ilyenkor nem hibát mutat, hanem a két telepítési lépést.

### Hogyan áll össze

| Rész | Mit csinál |
| --- | --- |
| `components/pwa/notification-menu.tsx` | A harang és a párbeszéd — az engedélykérés egyetlen kiindulópontja |
| `lib/push.ts` | Feliratkozás, módosítás, leiratkozás, képességfelismerés (kliens) |
| `lib/push-plan.ts` | Tiszta számítás: kinek, mikor, miről — hálózat és tároló nélkül |
| `lib/push-store.ts` | Feliratkozások, foglalások, heti lenyomatok (Redis, csak szerver) |
| `lib/push-send.ts` | VAPID-aláírás és kiküldés; a lejárt végpontok takarítása |
| `api/ertesites/` | Feliratkozás (`POST`) és leiratkozás (`DELETE`) |
| `api/ertesites/tick/` | Az ütemezett feladat — az egyetlen hely, ahonnan értesítés kimegy |
| `public/sw.js` | A `push`, `notificationclick` és `pushsubscriptionchange` kezelése |

A háttérfeladatot percenként érdemes futtatni, de a Jedlikinfót **10
percenként** kérdezi meg osztályonként: az emlékeztető perc-pontos, a
változásfigyelés viszont nem éri meg, hogy a suli szerverét terheljük vele. A
kétszeres kiküldést nem az ütemezés pontossága zárja ki, hanem egy Redisben
**lefoglalt** kulcs (`SET NX`) — ugyanaz a minta, mint a jedlik-szakkor
levélküldésénél.

> **Az ütemezés kívülről jön.** A `vercel.json` csak a függvények régióját
> rögzíti, cront nem: a Vercel Hobby-terve naponta csak egyszer futtat cront, ami az óra előtti
> emlékeztetőhöz kevés. A végpont bármelyik ütemezőnek megfelel — a hívás
> `GET` vagy `POST` a `/api/ertesites/tick`-re, `Authorization: Bearer
> $CRON_SECRET` fejléccel.

### Ütemezés Upstash QStash-sel

A QStash **Vercel-integráción keresztül napi 500 üzenet** a keret. Percenként
futva ez már a tanítási sávban is kevés lenne — de percenként futni sosem volt
szükséges: a `LEAD_WINDOW_MINUTES` (6 perc) miatt egy emlékeztető nem egy
pillanatban, hanem egy **hat perc széles ablakban** esedékes. Egy **5
percenkénti** tick ezért minden ablakba beleesik; nem szerencse kérdése, hanem
a `push-shared.ts`-ben leírt tűrés.

| Sáv | Mire jó | Hívás/nap |
| --- | --- | --- |
| `*/5 6-17` | a tanítási nap: emlékeztető + változásfigyelés | 144 |
| `*/5 19-21` | esti sáv: a másnapi változások még aznap kimennek | 36 |
| | **összesen** | **180** |

Ez az 500-as keret **harmada** — marad hely kézi tesztre, egy harmadik sávra,
és arra is, ha a suli később hosszabb napot csenget.

> **A csengetési rend ezt megengedi.** A Jedlik minden kezdése 5-tel osztható
> perc (07:10, 08:00, 08:55, 09:50, 10:50, 11:45, 12:40, 13:35, 14:30 —
> ellenőrizve több évfolyamon), tehát `start - 10` is az: a tick PONT az
> emlékeztető percében fut, nulla csúszással, és a „10 perc múlva" szöveg
> szó szerint igaz. Ráadásul minden ablakba KÉT tick esik (pl. 07:50 és
> 07:55), így egy kiesett hívás sem némítja el a jelzést.
>
> Ha a suli valaha 5-ös rácson kívüli kezdésre vált, a jelzés akkor sem vész
> el, csak legfeljebb 4 percet csúszik; `*/3` (napi 300 hívás) 2 percre
> szorítja, és szintén belefér a keretbe.

```bash
curl -X POST \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Upstash-Cron: CRON_TZ=Europe/Budapest */5 6-17,19-21 * * 1-5" \
  -H "Upstash-Method: GET" \
  -H "Upstash-Forward-Authorization: Bearer $CRON_SECRET" \
  -H "Upstash-Retries: 0" \
  "https://qstash.upstash.io/v2/schedules/https://<a-domain>/api/ertesites/tick"
```

Amire figyelni kell:

- **`Upstash-Forward-` prefix.** A QStash a saját `Authorization` fejlécével
  azonosítja magát nálad; a tick titkát ezért `Upstash-Forward-Authorization`
  néven kell átadni, és a prefix nélkül érkezik meg a végponthoz.
- **`Upstash-Method: GET`.** A QStash alapból `POST`-tal hív. A végpont
  mindkettőt kiszolgálja, szóval ez nem törik el, ha lemarad.
- **`Upstash-Retries: 0`.** Az újrapróbálkozás itt fölösleges: egy perc múlva
  úgyis jön a következő tick, a foglalások miatt pedig egy sikeres kiküldést
  nem küld el újra senki. Minden retry viszont üzenet a napi keretből.
- Az óra-mező sávjai a záró órát is tartalmazzák: az utolsó délutáni tick
  17:55-kor, az utolsó esti 21:55-kor fut. A `CRON_TZ` miatt a nyári/téli
  időszámítás váltása sem csúsztatja el a sávokat.
- **A `*/5` nem szabadon hangolható.** Ha 6 percnél ritkábbra állítod, az
  emlékeztetők egy része NÉMÁN elmarad: a tick átlépi az ablakot. A kettő
  együtt mozog — a `LEAD_WINDOW_MINUTES`-t is emelni kell hozzá.

Percenkénti cront támogató platformon (vagy Vercel Prón) ugyanez egy
`vercel.json`-nal is megoldható:
`{ "crons": [{ "path": "/api/ertesites/tick", "schedule": "* * * * *" }] }`.

| Env-változó | Mire kell |
| --- | --- |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | A feliratkozás nyilvános kulcsa (a kliensbe is bekerül — nem titok) |
| `VAPID_PRIVATE_KEY` | **A küldés joga.** Aki megszerzi, a te nevedben ír a diákok telefonjára |
| `VAPID_SUBJECT` | Elérhetőség a push-szolgáltatóknak (`mailto:` vagy `https://`) |
| `CRON_SECRET` | Az ütemezett feladat kulcsa. Nélküle a végpont `404` |

A `QSTASH_TOKEN` nem az app env-változója — csak az ütemezés
létrehozásához kell egyszer, az Upstash konzoljából.

Kulcspár generálása: `bunx web-push generate-vapid-keys`.

VAPID-kulcs vagy Redis nélkül az app változatlanul működik, csak a harang nem
kapcsol be semmit — egy elfelejtett env-változó itt sem viheti el az órarendet.

## Naptár-feliratkozás (webcal)

Az órarend iCalendar-feedként is kiszolgálható, hogy a telefon naptárában
megjelenjen. A funkció egyetlen ígérete: **a feed azt mutatja, amit a rács** —
ugyanaz a `resolveDay` fut rajta (`lib/timetable-merge.ts`), ugyanazzal a
döntés-listával, tehát az elrejtett csoportok órái a naptárba sem kerülnek be.

| Végpont | Mire kell |
| --- | --- |
| `POST /api/naptar` | Link készítése vagy frissítése → `{token, webcal, https, google}` |
| `DELETE /api/naptar?token=…` | Visszavonás — a sor azonnal törlődik |
| `GET /api/naptar/<jegy>.ics` | Maga a feed. Ismeretlen jegyre `404`; ha még nincs mentett órarend és a Jedlikinfo sem válaszol, `503` (üres naptár helyett, amit a kliens törlésnek venne) |

**A jegy maga a jogosultság.** A naptáralkalmazás süti nélkül kérdez, tehát nincs
mihez kötni: a link 16 bájt véletlen (base64url, 22 karakter), kitalálhatatlan és
visszavonható. Aki ismeri, látja azt az órarendet — ez a felületen és az
`/adatvedelem`-en is ki van írva. Tanári feedet csak iskolai belépéssel, tanári
fiókkal lehet létrehozni; ugyanaz a határ, mint az értesítéseknél.

**Ez az a funkció, amitől a csoportbontás-döntés elhagyja a böngészőt.** Nem
elkerülhető: a szűrést a kiszolgálónak kell elvégeznie. Ezért kizárólag a diák
explicit kérésére jön létre, és a visszavonás az adatot is törli.

**Frissesség.** Alanyonként (nem feliratkozónként) tartunk egy öt hetes ablakot
(előző hét + 3 hét előre) a Redisben, óránkénti frissességgel: száz feliratkozó
ugyanarra az osztályra ugyanannyi Jedlikinfo-kérés, mint egy. A lejárt ablakot
azonnal kiszolgáljuk, és a frissítés a válasz UTÁN fut (`after()`), foglalás
mögött. Amit **soha nem adunk vissza**, az az üres feed egy külső kimaradás
miatt: a feliratkozásos naptár az üres listát TÖRLÉSNEK érti, vagyis egy
ötperces üzemzavarból a diák telefonjáról eltűnne az egész órarendje.

**Amit a naptár csinál, arról mi nem döntünk.** A `REFRESH-INTERVAL` és az
`X-PUBLISHED-TTL` óránkénti újraolvasást javasol; az Apple Naptár és az Outlook
figyeli, a Google Naptár viszont a maga (jóval ritkább) ütemében olvas újra. Ezért
a felület a MI oldalunkról beszél („az adat óránként frissül"), és a
változásokról továbbra is a push-értesítés szól időben.

Redis nélkül a funkció `503`-at ad, és a felületen sem ígér semmit — ugyanaz a
szabály, mint az értesítéseknél.

## Arculat

A jel a **„ji"** (Jedlik Info) két kisbetűje: egyenes szárak, kerek pontok. A
betűk az iskola címerének kékjét (`#2D57A4`), az i pontja a címer pirosát
(`#E61B20`) viseli. A piros a jelben ugyanazt jelenti, mint az appban: a „most"-ot.
Magyarul a pont pont, a pontos pedig az, aki időben ott van.

- A színek a [jedlik.eu](https://jedlik.eu) 2020-as címeréről vannak
  mintavételezve. A címerkék az app fő színe (`--primary`) is; a piros a
  `--brand` párja. A jel szándékosan csak a színeket veszi át, a pajzsot és a
  képeit nem: az app nem hivatalos, és a jele nem állíthatja magáról, hogy az
  iskoláé.
- A jel geometriája egy helyen él: `src/lib/brand-mark.ts`. Ebből rajzol a
  felület (`components/brand/ji-mark.tsx`), és ebből készül a teljes
  ikonkészlet: `bun run brand:icons` (favicon, `icon.svg`, `apple-icon`, PWA-
  és maszkolható ikon, megosztási kép).
- A `public/brand/` mappában a jel önállóan, világos és sötét alapra, a
  vízszintes logó és a megosztási kép forrása. A logó és a megosztási kép a
  „Jedlik Info" szót Geist-körvonalként hordozza; ha a szó változik, ezeket
  kézzel kell újrarajzolni, a szkript csak raszterizálja őket.

## Felépítés

```
src/
  app/
    terminal/      Terminál: az élő osztály- és tanártábla
    home/          csak átirányítás a `/terminal`-ra
    orarend/       heti rács (ide visz a `/`); első megnyitáskor a választó
    ma/            a mai nap egy képernyőn
    tanari/        tanári heti nézet
    terem/         egy terem heti nézete
    utemterv/      a tanév egy képernyőn (csak kliensoldalon rajzolódik)
    temak/         a témák bemutatása (paletták, felületek)
    valtozasok/    változások listája
    belepes/       opcionális iskolai belépés
    adatvedelem/   adatvédelmi tájékoztató
    embed/         a beágyazható heti rács (iframe, `postMessage`)
    glance/        az /orarend telefonos napja, gyorsan (kész HTML, Siri-parancsokhoz)
    docs/          a beágyazás leírása — sehonnan nincs rá link, `noindex`
    admin/         üzemeltetői pult (isAdmin): felhasználók, statisztika, közlemények
    api/auth/      bejelentkezés és passkey-végpontok
    api/beallitasok/ beállítás-szinkron végpontok
    api/hasznalat/ osztályszintű használati számláló
    api/ertesites/ push-feliratkozás + az ütemezett kiküldő (`tick`)
    api/naptar/    naptár-link készítése, visszavonása és maga az `.ics` feed
  components/
    brand/         a „ji" jel és a név (`JiMark`, `BrandLockup`)
    docs-shell.tsx az olvasnivalók (Témák, Változások, Adatvédelem) közös kerete
    docs-sidebar.tsx a dokumentációs oldalsáv (lapok, szakaszok, telefonos menü)
    timetable/     rács, óra-blokkok, most sáv, összevonás-vezérlők
    ui/            Radix-alapú primitívek
  lib/
    brand-mark.ts       a jel geometriája és a címer színei (egyetlen forrás)
    docs-nav.ts         az olvasnivalók lapjai és szakaszaik (az oldalsáv és a címsorok forrása)
    changelog.ts        a Változások lap bejegyzései
    timetable.ts        API-kliens, típusok, hibafajták
    session.ts          könnyű `useSession` — a Better Auth kliensét csak belépett eszközön tölti be
    auth-hint.ts        a belépés jelzősütije (`orarend_auth_hint`): kell-e egyáltalán kérdezni
    theme-preset-local.ts a fiók témájának helyi másolata + a festés előtti szkript része
    timetable-merge.ts  ütközések klaszterezése, csoportbontás feloldása
    embed.ts            a beágyazás szerződése: cím, üzenetek, óraváltozások
    glance.ts           a `/glance` adata, váza és stílusa (a rács tokenjei, kézzel áthozva)
    glance-client.ts    a `/glance` szinkron szkriptje: csoportbontás, sávok, „most", választó
    embed-colors.ts     a befogadó színeinek kulcsai és mintái (a szerződés és a festés előtti szkript közös forrása)
    hall-duty.ts        folyosóügyeleti beosztás, terület szerint csoportosítva
    school-year.ts      a tanév napjai, hetei és szabad szakaszai (szünetek) a `calendarplan`-ből
    dualis.ts           A/B hét-jelölés → munkahelyi vagy iskolai nap
    accent.ts           tantárgy neve → a 12 kiemelőszín egyike
    usage.ts            a kliens jelzése + napi deduplikáció
    usage-day.ts        a közös, budapesti naphatár (kliens és szerver)
    usage-store.ts      a Redis-számláló (csak szerveren)
    known-class.ts      az elfogadható osztálynevek határa (a kulcstér védelme)
    push.ts             feliratkozás és képességfelismerés (kliens)
    push-shared.ts      a kliens, a szerver és a service worker közös szerződése
    push-plan.ts        mikor és miről szóljunk — tiszta számítás
    push-store.ts       feliratkozások, foglalások, heti lenyomatok (csak szerveren)
    push-send.ts        VAPID-aláírás és kiküldés (csak szerveren)
    ics.ts              iCalendar-szöveg: escape, 75 oktettes hajtás, VTIMEZONE
    calendar-feed.ts    a feed tartalma — ugyanaz a szűrés, mint a rácson
    calendar-shared.ts  a naptár-link közös szerződése (kliens + szerver)
    calendar-local.ts   a kiadott linkek a készüléken + a frissen tartásuk
    calendar-store.ts   jegyek és az öt hetes ablak (csak szerveren)
    calendar-source.ts  a feed adatforrása: óránként egyszer, alanyonként (szerver)
    subjects.ts         a tantárgyak típusai, keresése és a heti óraszám kiírása
    subject-catalog.ts  tárgyanként, osztályonként, tanáronként — az órarend sablonjából
    subjects-source.ts  a sablon napi seprése és közös tára (csak szerveren)
scripts/
  brand-icons.ts        az ikonkészlet újrarajzolása (`bun run brand:icons`)
```

## Ha hozzányúlsz

- Az `AGENTS.md`-t a `next dev` írja; ez a Next.js-verzió konvencióit írja le —
  olvasd el, mielőtt app-kódot írsz.
- A `src/` kommentjei magyarul vannak: `//!` a nem sérthető megkötésekhez, `//*`
  a magyarázathoz. Tartsd ezt a stílust.
- Csak sötét téma. A világos paletta kizárólag a nyomtatásé.
- A `prefers-reduced-motion` mindenhol érvényesül; az érintős méretezés
  `(pointer: coarse)`-hoz kötött, nem a viewport szélességéhez.

## Jogi megjegyzés

Nem hivatalos alkalmazás. Nem áll kapcsolatban a sulival vagy a Jedlikinfóval, és
nem is ők üzemeltetik. A Jedlik Info név hasonlít az iskola JedlikInfó portáljáéhoz,
de az app nem az; a címer színeit használja, a címert magát nem. Az órarend adatai a forrásukhoz tartoznak; ez az app csak
megjeleníti őket.

## Licenc

A projekt licence [MIT, névfeltüntetési kikötéssel](LICENSE): szabadon
használható, módosítható és terjeszthető, amíg a terjesztett változat láthatóan
feltünteti **[Szalai Bencét](https://benceszalai.hu)** eredeti szerzőként.

A `/wrapped` lap display-betűje, az **Allo** (Josh Puckett, Inter-alapú) nem
ennek a licencnek a része: a `public/fonts/AlloDisplay-latin.woff2` egy
karcsúsított példány (latin és közép-európai betűk, rögzített optikai méret),
és a [SIL Open Font License 1.1](public/fonts/Allo-OFL.txt) alatt terjesztjük.
