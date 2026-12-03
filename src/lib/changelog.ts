//! A VÁLTOZÁSNAPLÓ A DIÁKNAK SZÓL. A naptárban és az órarendben észrevehető
//! változások, az új lehetőségek és a javítások kerülnek ide.
//! Egy naphoz egy bejegyzés tartozik, a legfrissebb kerül felülre.
//! A dátum az első éles megjelenés napja budapesti idő szerint.

export type ChangelogEntry = {
  date: string;
  title: string;
  items: readonly string[];
};

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    date: "2026-12-01",
    title: "Ütemterv: a tanév egy képernyőn",
    items: [
      "Új lap, az Ütemterv: a tanév tizenkét hónapja egy képernyőn, mint a Naptár évnézete. A lap teteje megmondja, hány tanítási nap van még a következő szünetig.",
      "A szünetek évszakszínű sávok: ősszel levelek hullanak bennük, télen havazik, nyáron süt a nap. A hosszú hétvégék kékkel jelölve.",
      "Egy hónapra kattintva az kinagyítódik, és minden napján látod, mi történik. Lapozni a nyilakkal vagy telefonon húzással lehet, visszafelé a tanévre kattintva kicsinyíthetsz.",
      "Minden hét elején ott áll, hány tanítási napos a hét, és hogy A vagy B hét. A rövidített órás napokat sárga pont jelöli.",
    ],
  },
  {
    date: "2026-11-30",
    title: "Könnyebben használható fejléc és Mandarin téma",
    items: [
      "Asztalon feliratot kaptak az órarend eszközei. A hétválasztó a fejléc dátumára kattintva nyílik meg, telefonon pedig külön Menü gomb gyűjti össze a hétválasztót és a beállításokat.",
      "A gyors osztály-, tanár- és teremválasztó keskeny ablakban is a képernyőn belül marad. A Ma nézet napsávja ugyanazokat a rövidítéseket használja, mint a heti nézet.",
      "A Megjelenés menüben új Mandarin tantárgyszínek választhatók, narancs és írisz árnyalatokkal. Belépve a teljes felületet is átállíthatod a Dogarend ihlette Mandarin témára.",
      "A Témák lapon mind a hat tantárgyszín-palettát megnézheted világos és sötét alapon. A Témák, a Változások és az Adatvédelem között közös menüből válthatsz, a régi Miért? lap megszűnt.",
      "Kikerült a Megjelenés menüből az Áradó lapváltás kapcsolója.",
      "A kezdőképernyőre telepített app iPhone-on már nem takarja el a fejlécet a rendszer homályosító sávjával. Ehhez az appot újra ki kell tenni a kezdőképernyőre.",
      "A heti órarend más weboldalakba is beágyazható. A beágyazott rács nem ment semmit a böngésződbe, és a beágyazó oldal által rárakott óraváltozások mindig jelölve vannak.",
    ],
  },
  {
    date: "2026-11-23",
    title: "Teremórarend, gyorsválasztó és gyorsabb indulás",
    items: [
      "Minden teremnek saját, megosztható heti órarendje lett. A kártyákon az osztály és a tanár is látszik, a rácsot pedig a fejléc váltójából nyithatod meg.",
      "A fejléc váltójában közvetlenül választhatsz évfolyam szerint osztályt, kezdőbetű szerint tanárt és emelet szerint termet. A hagyományos lista továbbra is kiválasztható.",
      "Az Ügyelet, a Teremkereső, a Tantárgyak, a Kivetítés és a Nyitólap nagy képernyőn saját ikont kapott a váltóban. Telefonon az iránytű alatt találod őket, ahogy az asztalon elrejtett helyeket is.",
      "Az óra részletlapjáról a Kivetítés a terem saját oldalán nyílik meg. Ha a teremhez még nincs közös ScreenTask-cím, itt a saját mentett címedet is használhatod.",
      "A Ma nézet a dupla és tripla órákat is helyesen számolja. A piros „most” vonal és a napi óra ébredéskor rögtön frissül, a Ma és az Ügyelet pedig éjfélkor átvált az új napra.",
      "Az előzőleg megnyitott órarendnézetek a mentett példányból gyorsabban elindulnak, miközben a friss változat a háttérben töltődik le.",
      "A nyitólap képekkel és hivatkozásokkal mutatja be a Teremkeresőt, a teremórarendet és a Tantárgyakat. Az Ügyelet, a Kivetítés és a naptár-feliratkozás is helyet kapott rajta.",
      "Elkészült a „ji” jel rozmáros változata, amiben a betűk pontjai a rozmár szemei, a betűszárak pedig az agyarai.",
    ],
  },
  {
    date: "2026-10-04",
    title: "Új név, új jel és új ikonok",
    items: [
      "Az órarendnéző neve Jedlik Info lett. A független projekt az iskola JedlikInfó portáljának nyilvános órarendadatait jeleníti meg.",
      "A „ji” jel és a gombok az iskola címerének kékjét kapták, az i pontjához pedig az órarend „most” vonalának pirosa került.",
      "A böngészőfül és a telepített app is új ikont kapott. iPhone-on a kezdőképernyő ikonjához újra ki kell tenni az appot.",
    ],
  },
  {
    date: "2026-10-03",
    title: "Tantárgyak és személyre szabott értesítések",
    items: [
      "A Tantárgyak lapon rákereshetsz egy tárgyra, és megnézheted, melyik tanár melyik osztálynak tanítja. Kereshetsz ékezet nélkül, válthatsz osztályonkénti és tanáronkénti nézet között, és megoszthatod a kiválasztott tárgy linkjét.",
      "A lista az A és a B hét órarendjéből áll össze. Az órarendben kiválasztott osztályod kiemelve, elöl jelenik meg a tárgy adatlapján.",
      "Az óra előtti emlékeztetők és az órarendváltozásról szóló értesítések a kiválasztott csoportodhoz és a duális napjaidhoz igazodnak. Duális napon a munkahelyi blokkra is kaphatsz emlékeztetőt.",
    ],
  },
  {
    date: "2026-09-28",
    title: "Órarendadatok az asszisztenseknek",
    items: [
      "Az osztályok és tanárok heti órarendje, valamint a teremfoglaltság nyilvános JSON-adatként is lekérhető. Az asszisztensek az osztály- és tanárlistából közvetlenül meg tudják nyitni a megfelelő órarendet, az ékezetes nevek pedig helyesen jelennek meg.",
    ],
  },
  {
    date: "2026-09-23",
    title: "Fájlelőnézet a képernyőmegosztásban",
    items: [
      "A megosztott képeket és szövegfájlokat a képernyőmegosztás chatjében is meg lehet nézni. A kód színezve jelenik meg és másolható, a fájlok le is tölthetők.",
      "Ha az első csatlakozás nem sikerül, a néző böngészője újra megpróbál kapcsolódni.",
    ],
  },
  {
    date: "2026-09-19",
    title: "Fájlküldés a képernyőmegosztásban",
    items: [
      "A képernyőmegosztás résztvevői fájlokat is küldhetnek a chatben. Küldés és fogadás közben látszik, hol tart az átvitel.",
    ],
  },
  {
    date: "2026-09-18",
    title: "Képernyőmegosztás a böngészőből",
    items: [
      "A Képernyőmegosztás próbalapon telepítés nélkül indíthatsz vagy nézhetsz élő megosztást. A megosztás jelszóval védhető, és a résztvevők chatelhetnek.",
      "Ha egy tanár a saját óráján megosztja a képernyőjét, a diákok az óra adatlapjáról is csatlakozhatnak.",
    ],
  },
  {
    date: "2026-09-17",
    title: "Helyek és az üzemeltetői pult",
    items: [
      "A fejléc iránytűje összegyűjti a gyakran használt helyeket, köztük az Ügyeletet, a Teremkeresőt és a Kivetítést. A Megjelenés menüben ekkortól lehetett bekapcsolni az áradó lapváltást.",
      "A Kivetítésnél a böngésző engedélyével meg lehet keresni az ugyanazon a hálózaton futó ScreenTask-kivetítést.",
      "Az üzemeltetői pultra kerültek a közlemények és a fiókok kezelése, valamint az osztályonkénti használati rangsor és a napi grafikonok.",
      "A Miért? lapon elolvashatod, miért készült a projekt.",
    ],
  },
  {
    date: "2026-09-16",
    title: "Folyékony váltó, közlemények és közös kivetítés",
    items: [
      "A fejléc folyékony váltót kapott. Innen lehet váltani a Ma és a Hét, valamint a diák- és tanárnézet között.",
      "Az órarend oldalain megjelenhetnek a közlemények, például egy tájékoztató a fejléc alatt vagy egy karbantartási üzenet.",
      "A tanárok közös tanórai linkeket és termenként ScreenTask-címet adhatnak meg. A diákok a kivetítést ugyanarról a wifiről, a terem saját linkjén nyithatják meg.",
      "A belépőoldalon egyértelműbb lett, mikor kell az iskolai Google-fiókot választani.",
    ],
  },
  {
    date: "2026-09-11",
    title: "Tanórai linkek és ScreenTask",
    items: [
      "Az órakártya részletlapján elmentheted a tanárhoz és a tantárgyhoz tartozó saját linkjeidet. Belépve más eszközön is elérhetők.",
      "Ha a tanár ScreenTaskkal vetít, az óra részletlapján megadhatod a gépe címét és nézheted a képét az iskolai wifin.",
      "A Teljes órarend kapcsolóval ideiglenesen megnézheted az osztály összes óráját, és egy koppintással visszatérhetsz a saját nézetedhez.",
      "A böngészőfül új ikont kapott.",
    ],
  },
  {
    date: "2026-09-10",
    title: "Iskolai Google-belépés, Teremkereső és naptár",
    items: [
      "Beléphetsz a @jedlik.eu vagy @students.jedlik.eu végű Google-fiókoddal. Új fiókot a Google-gombbal hozhatsz létre. A régi fiókokba ekkor még iskolai jelszóval is be lehetett lépni. A korábbi fiókot a belépőoldalon vagy a fiókmenüben össze lehet kapcsolni a Google-fiókkal, így a mentett beállítások és a gyors belépés is megmaradnak.",
      "A Teremkereső megmutatja, melyik terem szabad most vagy egy választott órában, meddig marad üres, és melyik foglalt.",
      "Az osztályórarendet és a saját tanári órarendet is felveheted a naptáradba. A feliratkozás követi az órarendi változásokat, a csoportbontást és a duális napokat. A naptár-link bármikor visszavonható.",
      "Telefonon tovább lehet lapozni a szomszédos hétre a heti rács szélén. A duális napok beállítása után is a helyén marad a görgetés.",
      "A Testreszabásban elrejtheted a ritkán használt eszköztárgombokat. A rejtett műveletek a menüből továbbra is elérhetők.",
    ],
  },
  {
    date: "2026-09-09",
    title: "Folyosóügyelet",
    items: [
      "Az Ügyelet lapon szünetenként és emeletenként látszik, ki ügyel, valamint ki az aznapi vezetői ügyeletes. Az időpontok követik az aznapi csengetési rendet.",
    ],
  },
  {
    date: "2026-09-07",
    title: "Új tantárgyszínek és 404-es oldal",
    items: [
      "A tantárgyszínek közé bekerült az Alkony és a Nyár paletta. A lenyíló listák elemei világos és sötét alapon is jobban olvashatók.",
      "Ha egy cím nem található, külön oldalról juthatsz vissza az órarendhez.",
      "Az oldal betöltési teljesítményét a Vercel Speed Insights méri. Erről az Adatvédelem lapon olvashatsz.",
    ],
  },
  {
    date: "2026-09-06",
    title: "Világos és sötét mód, tanári Ma nézet",
    items: [
      "Az oldal követheti az eszköz világos vagy sötét módját, és kézzel is átállítható. Három tantárgyszín-paletta közül választhatsz, belépve pedig a teljes felülethez is választhatsz témát.",
      "A Ma nézetben a tanárok is egy lapon láthatják az aktuális órát, a következőt és a napi beosztást.",
      "Iskolai tanári fiókkal a tanári órarend értesítéseire is feliratkozhatsz. Az emlékeztető az osztályt és a termet emeli ki.",
      "A heti rácson a csengetésjelző segít tájékozódni, ha az aktuális óra a látható részen kívülre került.",
      "Az első látogatáskor bemutatkozó nyitólap fogad. Visszatérve az oldal emlékszik az utoljára megnyitott nézetre.",
    ],
  },
  {
    date: "2026-09-04",
    title: "Tanári órarend, iskolai fiók és lábléc",
    items: [
      "A Tanár nézetben hetente megnézheted, hogy egy tanár melyik osztályt, melyik teremben tanítja.",
      "Az opcionális iskolai belépés ekkor még az iskolai jelszóval működött. Belépve a csoportbontás és a duális beosztás több eszközön is megmarad, a következő belépéshez pedig beállíthatsz ujjlenyomatos vagy arcfelismeréses gyors belépést.",
      "A már megnyitott órarend hálózat nélkül is elővehető. Az oldal jelzi, ha a készüléken mentett adatokat mutatja.",
      "A láblécbe kerültek a Változások, az Adatvédelem és a Forráskód linkjei. Innen bármikor indítható a kezdőképernyőre telepítés, és az oldal a Google Kereső kedvenc forrásai közé is felvehető.",
      "A duális beosztás a heti és a napi órarendből szerkeszthető, a külön Duális lap megszűnt.",
    ],
  },
  {
    date: "2026-09-03",
    title: "Óra előtti értesítések és napsáv",
    items: [
      "Értesítést kérhetsz 10 perccel az óra kezdete előtt, illetve órarendváltozáskor. Osztályonként kapcsolható, a böngésző engedélyét a harang ikon mögötti párbeszédből kérheted.",
      "A napi nézet saját napsávot kapott, ahol koppintással válthatsz a hét napjai között.",
      "A tanítási naptárból a szünetek, az áthelyezett napok és az eltérő csengetési rend is megjelenik. Tanítás nélküli napon évszakhoz illő háttér és a következő tanítási napig tartó visszaszámláló fogad.",
      "A „most” sáv a rendhagyó csengetési időkhöz is igazodik.",
    ],
  },
  {
    date: "2026-09-02",
    title: "Duális napok és telepítés iPhone-on",
    items: [
      "Megadhatod, hogy az A és a B héten melyik napokon vagy duális képzésen. Ezekre a napokra az órarend a munkahelyi blokkot mutatja, az osztály teljes órarendje külön megnyitható.",
      "Az iPhone-os telepítési tipp megmutatja, hogyan teheted ki az oldalt a kezdőképernyőre.",
    ],
  },
  {
    date: "2026-09-01",
    title: "Napi nézet, megnevezett hibák és nyomtatás",
    items: [
      "A Ma lapon az aktuális órát vagy szünetet, a következő váltásig hátralévő időt és a nap óráit látod.",
      "A hibák külön üzenetet kaptak. Látszik, ha nincs hálózat, az iskola szervere nem válaszol, vagy az órarendi adat hibás.",
      "A heti rács fekvő A4-es lapra nyomtatható világos háttérrel, a tantárgyak saját színeivel. Kisebb képernyőn annyi nap jelenik meg egyszerre, amennyi olvashatóan kifér.",
    ],
  },
  {
    date: "2026-08-31",
    title: "Első változat",
    items: [
      "A Jedlik heti órarendje teljes képernyőn, bejelentkezés nélkül használható.",
      "Az órarendben megadhatod, melyik csoportba jársz a bontott órákon, és a választás megmarad az eszközön.",
      "A piros vonal az aktuális időt jelöli, hogy lásd, hol tart a tanítási nap.",
    ],
  },
];

export function changelogAnchor(entry: ChangelogEntry): string {
  return `v-${entry.date}`;
}
