//! ---------------------------------------------------------------------------
//! A VÁLTOZÁSNAPLÓ A DIÁKNAK SZÓL, NEM A FEJLESZTŐNEK
//! ---------------------------------------------------------------------------
//! NEM A COMMITOK LISTÁJA. A `git log` már létezik, egy koppintásra van innen
//! (lásd a lábléc GitHub-hivatkozását), és pontosan azt mondja el, ami a diákot
//! NEM érdekli: melyik fájl, melyik refaktor, melyik elgépelés. Itt az áll, ami
//! MEGVÁLTOZOTT A LAPON — amit a következő megnyitáskor észrevesz, vagy
//! észrevehetne, ha szólnánk.
//*
//! EGY NAP EGY BEJEGYZÉS. Nem verziószámozunk: a lapnak nincs letölthető
//! kiadása, folyamatosan frissül, és egy „v0.4.2" itt csak úgy TENNE, mintha
//! jelentene valamit. A dátum viszont valódi kapaszkodó: a diák arra emlékszik,
//! hogy „a múlt héten még máshogy nézett ki".
//*
//* A lista kézzel bővül, és ez szándékos: ami ide bekerül, arról valaki
//* eldöntötte, hogy ELMONDANI is érdemes. Új bejegyzés a tömb ELEJÉRE megy.

export type ChangelogEntry = {
  //* ISO dátum — a megjelenítést a `DATE_FMT` végzi, hogy a lista egységes
  //* maradjon akkor is, ha valaki más formában írná be.
  date: string;
  title: string;
  items: readonly string[];
};

export const CHANGELOG: readonly ChangelogEntry[] = [
  {
    date: "2026-11-30",
    title: "Mandarin téma és a Témák lap",
    items: [
      "Új tantárgyszín-képlet: a Mandarin. Két színcsaládból dolgozik (mandarin és írisz), két mélységben, így a szomszédos órák jól elválnak egymástól világosban és sötétben is.",
      "Belépve új beépített felület is választható, szintén Mandarin néven: mandarinpapír háttér, sötét írisz tinta, este írisz éjszaka izzó mandarinnal.",
      "Új Témák lap: egy helyen mutatja az összes tantárgyszín-képletet világos és sötét alapon, és a választható felületeket. Innen, a Változások és az Adatvédelem mellől érhető el.",
    ],
  },
  {
    date: "2026-10-04",
    title: "Új név és jel: Jedlik Info",
    items: [
      "Az oldal neve mostantól Jedlik Info. Az új jel a „ji”: a betűk az iskola címerének kékjét viselik, az i pontja a címer pirosát — ugyanazt a pirosat, ami az órarendben a „most”-ot jelöli.",
      "Az oldal fő színe a címer kékje lett. A kék gombok felirata így világos és sötét témában is jól olvasható.",
      "A kezdőképernyőre korábban kitett ikont az Android magától lecseréli; iPhone-on ehhez újra ki kell tenni.",
      "A Jedlik Info továbbra is nem hivatalos, magánjellegű projekt, és nem azonos az iskola JedlikInfó portáljával.",
    ],
  },
  {
    date: "2026-09-10",
    title: "Google-belépés — az iskolai jelszó kivezetése",
    items: [
      "Belépni mostantól az iskolai Google-fiókoddal (@jedlik.eu vagy @students.jedlik.eu) is lehet — jelszó begépelése nélkül.",
      "Iskolai jelszóval új fiók már nem hozható létre. Ha még sosem léptél be, a Google-gombot használd; a korábban létrehozott fiókok egyelőre változatlanul be tudnak lépni vele.",
      "Aki eddig iskolai jelszóval lépett be, a fiókgombon (vagy a /belepes lapon) tudja összekötni a fiókját a Google-fiókjával — érdemes minél előbb megtenni, hogy a beállításai (és a gyors belépés, ha van) ne vesszenek el, mire az iskolai jelszavas belépés is teljesen megszűnik.",
      "A korábban beállított gyors belépés (ujjlenyomat) változatlanul működik.",
    ],
  },
  {
    date: "2026-09-04",
    title: "Lábléc",
    items: [
      "A lap aljára került egy halvány sor, amiben egy helyen megvan minden, ami nem az órarend: ki készítette, mi változott, mit tárolunk, és hol a forráskód.",
      "A telepítés („tedd ki a kezdőképernyőre”) mostantól bármikor elindítható a láblécből — eddig csak az az egyszeri kártya kínálta, ami elsőre felugrott.",
      "A Jedlik Info felvehető a Google keresés kedvenc forrásai közé.",
    ],
  },
  {
    date: "2026-09-03",
    title: "Progresszív mód",
    items: [
      "A napi nézet saját napsávot kapott: a hét napjai egy sorban, a mai kiemelve, koppintásra vált.",
      "Tanítás nélküli napokra külön lap került, évszakhoz illő háttérrel és visszaszámlálóval a következő tanítási napig.",
      "A „most” sáv pontosabban követi a csengetési rendet.",
    ],
  },
  {
    date: "2026-09-02",
    title: "Értesítések és duális hetek",
    items: [
      "Push-értesítés 10 perccel az óra kezdése előtt, és ha megváltozik az órarend. Osztályonként kapcsolható, az engedélyt csak a harang ikonra koppintva kérjük.",
      "A duális képzés hetei külön jelölést kaptak: a lap tudja, mikor van iskola és mikor cég.",
      "Az órarend a tanítási naptárt is figyelembe veszi — a szünetek és az áthelyezett napok a helyükre kerültek.",
      "iPhone-on egyszer megjelenik egy tipp arról, hogyan lehet a lapot a kezdőképernyőre tenni.",
    ],
  },
  {
    date: "2026-09-01",
    title: "Megnevezett hibák és nyomtatás",
    items: [
      "Minden hibafajta saját üzenetet kapott: kiderül belőle, kinél van a baj — nálunk, a hálózatnál vagy az iskola szerverénél —, és van-e értelme várni.",
      "A heti rács A4-es fekvő lapra nyomtatható, saját világos palettával, ami megtartja a tantárgyak színeit.",
    ],
  },
  {
    date: "2026-08-31",
    title: "Első változat",
    items: [
      "A Jedlik heti órarendje teljes képernyőn, bejelentkezés nélkül.",
      "Az osztály csoportbontásai összevonhatók arra a csoportra, ahová tényleg jársz; a választás megmarad az eszközön.",
    ],
  },
];

//* A bejegyzés horgonya a lapon és az oldalsávban — a dátum egyedi (egy nap
//* egy bejegyzés, lásd fent).
export function changelogAnchor(entry: ChangelogEntry): string {
  return `v-${entry.date}`;
}
