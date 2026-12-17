# Biztonsági szabályzat

## Támogatott verzió

Egyetlen verzió van: ami a `main` ágon áll, és élesben a
[jedlik.info](https://jedlik.info) címen fut. Régebbi kiadásokat nem javítunk
külön.

## Sebezhetőség bejelentése

Kérlek, **ne nyiss nyilvános issue-t** biztonsági hibáról. Használd a GitHub
privát bejelentését: a repó **Security** fülén → *Report a vulnerability*
([Benceszalaiii/orarend](https://github.com/Benceszalaiii/orarend/security/advisories/new)).

Írd le, mit találtál, hogyan lehet előidézni, és mit érint. Pár napon belül
válaszolunk; a javításig kérjük, ne hozd nyilvánosságra.

## Mi tartozik ide

- Az oldal és az `/api/*` végpontjai (órarend, értesítések, naptár-feed,
  beállítás-szinkron, belépés, üzemeltetői pult).
- A beágyazás (`/embed`, `/embed.js`) — lásd lent.
- **Nem** tartozik ide a Jedlikinfo (`jedlikinfo.jedlik.eu`): az az iskola
  rendszere, mi csak olvassuk a nyilvános órarendjét. Az ottani hibát az
  iskolának jelezd.

## Titkok és kulcsok

- Minden titok környezeti változóban él (Vercelen titkosítva), soha nem a
  repóban. A nevük és a szerepük a `.env.example`-ben áll, érték nélkül.
- Titkos: `BETTER_AUTH_SECRET`, `BETTER_AUTH_API_KEY`, `GOOGLE_CLIENT_SECRET`,
  `VAPID_PRIVATE_KEY`, `CRON_SECRET`, `STATS_KEY`, a Redis-tokenek és az
  adatbázis-címek. Nyilvános (a böngészőbe is kimegy):
  `NEXT_PUBLIC_VAPID_PUBLIC_KEY`.
- Az ütemezett kiküldő (`/api/ertesites/tick`) csak a `CRON_SECRET`-tel hívható;
  az üzemeltetői pult (`/admin`) csak `isAdmin` fióknak nyílik.
- A naptár-feed címe egy kitalálhatatlan jegy (`/api/naptar/<token>`), ami
  bármikor visszavonható; tanári feedet csak igazolt tanári fiók kérhet.

## Robotok

Az AI-robotokat a `robots.txt` kéri (közös névsor: `src/lib/ai-bots.ts`);
kivétel az `/llms.txt` és a nyilvános `/api`. A kérést **nem tartatjuk be**
403-mal: a lapok statikusak és nyilvánosak, a lap AI-támogatású funkciókat is
kínál, és a kikényszerítés minden oldalbetöltést egy függvényhívássá tett
(JDLK-77). Tűzfalszabály sem pótolja.

## Sebesség kontra frissesség (JDLK-77)

A költség és a sebesség miatt néhány döntés tudatosan cserél frissességet
kevesebb szerverhívásra. Egyik sem ad jogot és nem kerül meg ellenőrzést:

- **`orarend_auth_hint` süti.** Belépéskor kerül ki, tartalma `1`, 30 napig
  él, kijelentkezéskor törlődik; nem `httpOnly`, mert a böngésző olvassa. Csak
  azt dönti el, hogy a lap rákérdez-e a munkamenetre — a szerver minden
  védett kérésnél a valódi munkamenetet ellenőrzi. Hamisítva legfeljebb egy
  fölösleges `get-session` hívás lesz belőle.
- **A fiók témája a helyi tárolóban** (`orarend:theme-preset:v1`). A CSS a
  saját szerverünk tisztított kimenete (`getThemePreviewCss`), legfeljebb
  32 KB, `<style>` szövegként kerül a lapra (szkriptet nem futtathat), az
  `/embed` alatt nem. Kijelentkezéskor törlődik.
- **A képernyőmegosztás listája** (`GET /api/webrtc/streams`) 2 másodpercig a
  CDN-ről jön (+4 s elavult kiszolgálás). Nyilvános adat, munkamenetet nem
  olvas; az ára, hogy egy új vagy leállított megosztás pár másodperccel
  később jelenik meg vagy tűnik el.
- **A megosztó tanári jele** a szívverésben (`teacherForHeartbeat`)
  felhasználónként 5 percig a futó példány memóriájából jön. Egy visszavont
  tanári jog így legfeljebb 5 percig még „élő” jelzést tehet a diákok
  óráira; a tanári írások (`requireTeacher`) továbbra is minden alkalommal
  az adatbázist kérdezik.

## A Jedlikinfo-átjáró (`/api/jedlik/*`)

A böngésző a Jedlikinfót a saját címünkön át éri el (`next.config.ts`
átirányító), hogy a CORS ne bukjon el. Az átjáró nem nyitott proxy:

- **Csak az órarend olvasása megy át.** `GET`/`HEAD` a `timetable/*` és a
  `hallmanagement/` útra, `POST` kizárólag a `timetable/cards`-ra. Minden más
  — a Jedlikinfo `login` végpontja is — 404, még a továbbítás előtt
  (`src/proxy.ts`; a proxy már csak az `/api/jedlik/*` kéréseken fut). Így senki nem próbálgathat iskolai jelszavakat a mi
  címünkről, a belépés sebességkorlátját megkerülve.
- **Süti nem megy az iskolához.** A továbbított kérésből a `Cookie` és az
  `Authorization` fejléc kimarad: a jedlik.info sütijei (a belépett
  munkamenet sütije is) nem jutnak el a Jedlikinfo szerveréig.
- Új Jedlikinfo-végpont használatához a `src/proxy.ts` listáját kell bővíteni
  (és a `src/proxy.test.ts`-t vele).

## Beágyazás (`/embed`)

- **Keretezés.** Csak az `/embed` útvonal kap `Content-Security-Policy:
  frame-ancestors *` fejlécet: azt bárki beágyazhatja. A lap többi része nem
  ilyen célra készült.
- **Csak megjelenítés.** A befogadó oldal által küldött óraváltozások az
  iframe-ben maradnak: nem mennek a szerverre, nem íródnak a látogató
  tárolójába, és a rácson mindig jelölve vannak („elmarad", „módosítva", „új"),
  hogy ne lehessen őket a Jedlikinfo adatának kiadni.
- **Nem ír a készülékre.** A beágyazott rács (`ephemeral` mód) nem ment
  választott alanyt, heti pillanatképet vagy csoportdöntést, nem jelent
  használatot, és nem futtat service workert, szinkront vagy értesítést.
- **Üzenetek.** Csak a közvetlen szülőablak üzenetét fogadjuk el; ha a cím
  megadja az `origin`-t, csak attól az eredettől, és válasz is csak oda megy.
  Minden üzenetet séma ellenőriz (`src/lib/embed.ts`): legfeljebb 64 KB,
  legfeljebb 200 változás, mezőnként 120 karakter. A hibás üzenet `error`
  választ kap, a rácsot nem dönti le. Más forrású üzenetet némán eldobunk.
- **A befogadó színei.** A `colors` csak a lap ismert színtokenjeit állíthatja
  (zárt lista, ismeretlen kulcs hiba), értéknek csak hex, beágyazás nélküli
  színfüggvény vagy `transparent` jöhet, legfeljebb 80 karakter — `var()`,
  `url()`, `calc()` vagy `;` nem fér át a mintán, így a befogadó nem tölthet be
  semmit és nem írhat CSS-t. A `radius` csak egyszerű hossz (`px`, `rem`,
  `em`), a `palette` csak a lap saját palettáinak egyike. Ugyanez a minta
  védi a festés előtti szkriptet is, és a böngésző a beállítás előtt
  `CSS.supports`-szal még egyszer ellenőriz.
- **Kimenő adatok.** A kifelé küldött üzenetek (`view`, `lesson-click`, …)
  csak nyilvános órarend-adatot tartalmaznak; rögzített `origin` nélkül `"*"`
  célra mennek.
