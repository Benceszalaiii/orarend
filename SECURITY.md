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

Az AI-robotokat a `robots.txt` kéri, a `src/proxy.ts` pedig 403-mal be is
tartatja (közös névsor: `src/lib/ai-bots.ts`). Kivétel az `/llms.txt` és a
nyilvános `/api`.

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
- **Kimenő adatok.** A kifelé küldött üzenetek (`view`, `lesson-click`, …)
  csak nyilvános órarend-adatot tartalmaznak; rögzített `origin` nélkül `"*"`
  célra mennek.
