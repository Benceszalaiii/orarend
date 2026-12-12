//! ─── SERVICE WORKER ────────────────────────────────────────────────────────
//! EZ A VÁZAT TARTJA MEG, NEM AZ ADATOT. Az órarend `POST`-tal jön, a Cache API
//! pedig nem tárol POST-választ — a legutóbb lekért hét ezért a localStorage-ban
//! ül (`lib/timetable-cache.ts`). Itt a HTML, a JS és a CSS marad meg, hogy a
//! lap térerő nélkül is ELINDULJON, és legyen mi megjelenítse a mentett hetet.
//!
//! Szándékosan kézzel írt és rövid: egy offline gyorsítótár-könyvtár több
//! viselkedést hozna, mint amennyit ez a lap használ.

//* v6: minden mentett váz megkapja, melyik buildből jött (`BUILD_HEADER`), és
//* azonnal csak a legfrissebb build váza indul — a régi, jelöletlen
//* példányokat ezért ki kell söpörni.
const VERSION = "orarend-v6";
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;

//! FEJLESZTÉSBEN A WORKER FUT, DE NEM GYORSÍTÓTÁRAZ. Amíg `next dev` alatt
//! EGYÁLTALÁN nem volt worker, az értesítéseket helyben LEHETETLEN volt
//! kipróbálni: az engedélyt a böngésző megadta, aztán a feliratkozás
//! némán elbukott, mert nincs mire feliratkozni — a lap pedig azt írta ki,
//! hogy „ez a böngésző nem tudja fogadni az értesítéseket". Nem a böngésző
//! volt a hibás, hanem a hiányzó worker.
//*
//* A tiltás oka viszont valós volt, és megmarad: a `/_next/static/` alatti
//* fájlneveket a fejlesztői kiszolgáló ÚJRA MEG ÚJRA kiadja ugyanazon a néven,
//* egy „előbb a gyorsítótárból" szabály tehát a tegnapi kódot szolgálná ki.
//* Ezért fejlesztésben a `fetch` figyelő MEG SEM SZÓLAL — a worker ilyenkor
//* kizárólag a push és a koppintás kedvéért él. A megkülönböztetés a bejegyzés
//* címéből jön (`/sw.js?dev=1`, lásd `lib/sw-register.ts`), mert a workerben
//* nincs `process.env`.
const DEV = new URL(self.location.href).searchParams.get("dev") === "1";

//! MINDEN ELŐRE GENERÁLT ÚTVONAL ELŐRE MENTVE. Korábban csak a `/ma` és az
//! `/orarend` volt itt, a navigációs tartalék pedig ISMERETLEN cím esetén a
//! `/ma`-t adta vissza — vagyis a `/statisztika` hálózat nélkül a MAI NAP
//! tartalmát rajzolta ki, `/statisztika` címmel a sávban. Rossz oldal a jó
//! URL-en: ez rosszabb a hibánál, mert nem látszik rajta, hogy hibás.
//*
//* Ami kimarad: a `/statisztika` (kiszolgálón dől el, belépéshez kötött) és a
//* `/design` (fejlesztői próbalap). Ezek hálózat nélkül az `OFFLINE_URL`-t
//* kapják — egy lapot, ami MEGMONDJA, hogy nincs kapcsolat.
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  "/",
  "/ma",
  "/orarend",
  "/adatvedelem",
  OFFLINE_URL,
  "/icon-192.png",
  "/icon-512.png",
];

//! A HTML ÖNMAGÁBAN NEM LAP. A `/_next/static/` alatti kód- és stíluslapok
//! neve BUILDENKÉNT változik (tartalom-hash), ezért nem lehet őket listába
//! írni — ki viszont OLVASHATÓK abból a HTML-ből, amit épp elmentettünk.
//*
//* Enélkül a legelső látogatás utáni offline nyitás TELJESEN ÜRES lapot adott:
//* a váz megvolt, a hozzá tartozó JS és CSS nem, mert azokat a böngésző még a
//* worker átvétele ELŐTT töltötte le — a `fetch` figyelő tehát soha nem látta
//* őket, és a futásidejű gyorsítótárba sem kerültek be. A lap csak a MÁSODIK
//* megnyitás után vált offline-képessé, amiről a felhasználó mit sem tudott.
const ASSET_PATTERN = /\/_next\/static\/[A-Za-z0-9._\-/]+/g;

//! ÁTIRÁNYÍTOTT VÁLASZT A CACHE API NEM VESZ ÁT. A `Cache.put` `TypeError`-t
//! dob, ha a válasz `redirected` — a `/` pedig az órarend egyik nézetére
//! irányít (lásd `src/proxy.ts`). Enélkül a nyitócím némán
//! kimaradt volna a vázból: hálózat nélkül az „nincs kapcsolat" lap jött volna
//! a saját órarendje helyett.
//*
//* Az átcsomagolás ugyanazt a törzset és fejlécet viszi tovább, csak a
//* „követett átirányítás" jelölés vész el vele — pontosan az, ami zavar.
//*
//! A JELÖLÉS VISZONT NEM VESZHET EL NYOMTALANUL. Az átirányításból mentett
//! példány a `/` kulcsán egy MÁSIK lap tartalmát hordja (pl. a `/ma`-ét). Ezt
//! offline tartaléknak jó, azonnali indításra nem: a cím és a tartalom szétesne.
//! Ezért kap egy saját fejlécet, amiből a `navigate` felismeri.
const REDIRECTED_HEADER = "x-sw-redirected";

//! ─── MELYIK BUILDBŐL JÖTT A VÁZ ─────────────────────────────────────────────
//! EGY KIADÁS UTÁN A MENTETT VÁZAK EGYENKÉNT, NÉZETENKÉNT AVULTAK EL. A
//! `navigate` minden nézetet a mentett példányból indít, és CSAK AZT az egyet
//! frissíti a háttérben, amelyiket épp megnyitották. Kiadás után ez így festett:
//! a `/ma` a régi buildet mutatta; egy koppintás az `/orarend`-re TELJES
//! újratöltés lett (a Next.js eltérő buildnél nem kliensoldalon navigál), és a
//! worker az `/orarend` RÉGI vázát adta vissza; visszafelé a `/ma` már az újat.
//! A lap nézetenként ugrált a régi és az új elrendezés között, és minden
//! kattintás újratöltés volt, amíg minden nézetet egyszer meg nem nyitottak.
//*
//* Ezért minden mentett HTML megkapja a buildje azonosítóját, a worker pedig
//* megjegyzi a legfrissebbet, amit a hálózattól látott (`BUILD_KEY`). Azonnal
//* csak az a váz indul, amelyik ehhez a buildhez tartozik; ha új buildet lát,
//* a többi vázat is frissíti, és szól a lapnak, amelyik a régiből indult
//* (`markOutdated`).
const BUILD_HEADER = "x-sw-build";
const BUILD_KEY = "/__sw/build";
//! UGYANEZ A KÉT SZÖVEG ÁLL A `lib/sw-register.ts`-BEN — a worker nem tud
//! importálni.
const NEW_BUILD_MESSAGE = "orarend:new-build";
const CHECK_BUILD_MESSAGE = "orarend:check-build";

//* A Vercel kiadásonként egyedi `data-dpl-id`-t ír a `<html>`-re; ahol ez
//* nincs (helyi `next start`), a Next.js a build azonosítóját a lapba ágyazott
//* RSC-adatban küldi (`"b":"…"`, a szkriptben escape-elve).
const BUILD_PATTERNS = [
  /<html[^>]*\sdata-dpl-id="([^"]+)"/,
  /\\"b\\":\\"([A-Za-z0-9_-]{6,})\\"/,
];

function buildOf(html) {
  for (const pattern of BUILD_PATTERNS) {
    const match = html.match(pattern);
    if (match) return match[1];
  }
  return null;
}

//* A worker bármikor leállhat, ezért a legfrissebb build a gyorsítótárban ül;
//* a memóriában csak a felolvasott példány. `undefined`: még nem olvastuk.
let knownBuild;

async function readBuild() {
  if (knownBuild !== undefined) return knownBuild;
  const stored = await caches.match(BUILD_KEY, { cacheName: SHELL });
  knownBuild = stored ? await stored.text() : null;
  return knownBuild;
}

async function writeBuild(build) {
  knownBuild = build;
  const shell = await caches.open(SHELL);
  await shell.put(BUILD_KEY, new Response(build));
}

//* A mentendő példány: ugyanaz a törzs és fejléc, plusz a két jelölés. Az
//* átcsomagolás a „követett átirányítás" jelölést is eldobja — pontosan azt,
//* ami a `Cache.put`-ot elbuktatná.
function stamp(response, body, build) {
  const headers = new Headers(response.headers);
  if (response.redirected) headers.set(REDIRECTED_HEADER, "1");
  if (build) headers.set(BUILD_HEADER, build);
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

//* Egy friss válasz a vázba. HTML-nél kiolvassa a buildet, és előre letölti a
//* hivatkozott kód- és stíluslapokat; a build azonosítóját adja vissza.
async function saveShell(request, response) {
  const shell = await caches.open(SHELL);
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) {
    await shell.put(request, stamp(response, response.body, null));
    return null;
  }
  const html = await response.text();
  const build = buildOf(html);
  await shell.put(request, stamp(response, html, build));
  await warmAssets(html);
  return build;
}

//! AZ AZONNALI INDÍTÁS FELTÉTELE: a mentett váz a legfrissebb buildből van.
//* Ha a build sehol nem olvasható ki (a Next.js megváltoztatná a formát),
//* mindkét oldal `null`, és a régi viselkedés marad — a gyors indulás nem
//* veszhet el csendben egy felismerési hiba miatt.
async function isCurrent(cached) {
  return cached.headers.get(BUILD_HEADER) === (await readBuild());
}

//! ─── SZÓLNI A RÉGI VÁZBÓL INDULT LAPNAK ─────────────────────────────────────
//! AZ ÜZENET A LAP ELŐTT ÉRKEZHET. A háttérbeli kör a lap kirajzolásával
//! párhuzamosan fut, és gyakran HAMARABB ér véget, mint ahogy a lap feliratkozik
//! a worker üzeneteire — az akkor küldött jelzés egyszerűen elveszett, és a lap
//! a régi buildben maradt. Ezért kétfelől: a worker megjegyzi az elavult lapot,
//! és ha az már figyel, szól; a lap pedig feliratkozás után maga is rákérdez
//! (`CHECK_BUILD_MESSAGE`), és akkor kap választ.
//*
//* Csak a memóriában: a lap az első másodpercekben kérdez, a worker addig fut.
//* Ha mégis leállna, a következő navigáció úgyis teljes betöltés lesz (a Next.js
//* eltérő buildet lát), és az már az új vázat kapja.
const outdatedClients = new Set();

async function markOutdated(clientId) {
  if (!clientId) return;
  outdatedClients.add(clientId);
  const client = await self.clients.get(clientId);
  client?.postMessage({ type: NEW_BUILD_MESSAGE });
}

self.addEventListener("message", (event) => {
  if (event.data?.type !== CHECK_BUILD_MESSAGE) return;
  const source = event.source;
  if (!source || !outdatedClients.has(source.id)) return;
  outdatedClients.delete(source.id);
  source.postMessage({ type: NEW_BUILD_MESSAGE });
});

//* Az elavult buildből mentett vázak újratöltése, hogy a következő nézet is
//* azonnal, és már az új elrendezéssel induljon. Ami közben eltűnt (404), az
//* a vázból is kikerül; ami hálózati hiba miatt nem jön le, az offline
//* tartaléknak marad — azonnal indítani úgysem fogjuk (`isCurrent`).
async function refreshShells(build, skipUrl) {
  const shell = await caches.open(SHELL);
  const requests = await shell.keys();
  await Promise.all(
    requests.map(async (request) => {
      if (request.url === skipUrl) return;
      const cached = await shell.match(request);
      const stamped = cached?.headers.get(BUILD_HEADER);
      if (!stamped || stamped === build) return;
      try {
        const res = await fetch(new Request(request.url, { cache: "reload" }));
        if (res.status === 404) await shell.delete(request);
        else if (res.ok && res.type === "basic") await saveShell(request, res);
      } catch {
        /* marad a régi példány, offline tartaléknak */
      }
    }),
  );
}

//* A hálózattól épp látott build. Ha újabb a megjegyzettnél, kiadás történt.
async function noteBuild(build, sourceUrl) {
  if (!build) return;
  const previous = await readBuild();
  if (previous === build) return;
  await writeBuild(build);
  //* Az első látott build nem „új": nincs mihez képest elavult bármi.
  if (previous === null) return;
  await refreshShells(build, sourceUrl);
}

//! ─── AZONNALI INDÍTÁS ──────────────────────────────────────────────────────
//! A TELEFONON MEGNYITOTT APP EDDIG A HÁLÓZATRA VÁRT, MIELŐTT BÁRMIT RAJZOLT.
//! A HTML kérésenként renderelődik (a gyökér-elrendezés munkamenetet olvas),
//! tehát minden indítás egy teljes kiszolgálói kör volt — hidegindításkor a
//! függvény ébredésével és az adatbázis-kapcsolattal együtt, gyenge iskolai
//! wifin pedig a `fetch` addig lógott, amíg a böngésző fel nem adta. Ez volt
//! az 5–10 másodperc.
//*
//! EZEKEN A CÍMEKEN A MENTETT VÁZ AZONNAL JÖN, A FRISS A HÁTTÉRBEN ÉRKEZIK
//! (stale-while-revalidate). Biztonságosan megtehető, mert ezeknek a lapoknak a
//! HTML-je csak váz: az órarendet a böngésző tölti le, és a lap maga mondja ki,
//! ha a mutatott hét a helyi példányból van (`lib/timetable-cache.ts`). A
//! következő indítás már a háttérben frissült vázat kapja.
//*
//! AMI NINCS A LISTÁN, AZ MARAD „ELŐBB A HÁLÓZAT": a belépés, az `/admin`, a
//! `/statisztika` HTML-je a munkamenettől függ, és egy kijelentkezés után nem
//! mutathatja a mentett, belépett állapotot. A `/valtozasok` a kiszolgálón
//! számol dátumot, ezért az sem.
const FAST_START = new Set([
  "/terminal",
  "/ma",
  "/orarend",
  "/tanari",
  "/terem",
  "/teremkereso",
  "/ugyelet",
  "/tantargyak",
  "/temak",
  "/adatvedelem",
]);

//* Az átirányított vagy kivezetett címeken ne maradjon a régi HTML-váz.
const RETIRED = ["/home", "/miert"];

//* A friss HTML hivatkozta, még nem mentett kód- és stíluslapok. Egy új build
//* után így a KÖVETKEZŐ indítás is teljesen helyből fut, és hálózat nélkül sem
//* hiányzik semmi a frissített vázból.
async function warmAssets(html) {
  const runtime = await caches.open(RUNTIME);
  const urls = [...new Set(html.match(ASSET_PATTERN) ?? [])];
  await Promise.all(
    urls.map(async (url) => {
      if (await runtime.match(url)) return;
      await runtime.add(url).catch(() => undefined);
    }),
  );
}

//* A hálózati kör, ami a vázat is frissíti. A navigációs előtöltés (ha a
//* böngésző tudja) a worker ébredésével PÁRHUZAMOSAN indítja a kérést, nem
//* utána — a „nincs mentett példány" ágon ez a worker indulásának idejét spórolja.
//*
//* `served`: ha a lap a mentett vázból indult, annak buildje (`navigate`
//* tölti ki). Ha a friss HTML más buildből jön, a lap elavult — szólunk neki.
function fetchAndStore(event, served) {
  const request = event.request;
  return Promise.resolve(event.preloadResponse)
    .then((preloaded) => preloaded || fetch(request))
    .then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        event.waitUntil(
          saveShell(request, copy)
            .then(async (build) => {
              if (build && served.build && build !== served.build) {
                await markOutdated(event.resultingClientId);
              }
              await noteBuild(build, request.url);
            })
            .catch(() => undefined),
        );
      }
      return response;
    });
}

async function navigate(event) {
  const request = event.request;
  const url = new URL(request.url);
  const served = { build: null };
  const network = fetchAndStore(event, served);

  if (FAST_START.has(url.pathname)) {
    const cached = await caches.match(request, { cacheName: SHELL });
    //! RÉGI BUILD VÁZÁT NEM INDÍTJUK AZONNAL. Lásd `BUILD_HEADER`: az a
    //! nézetenkénti oda-vissza ugrálás pont innen jött. Ilyenkor a hálózat
    //! jön (és frissíti a vázat); hálózat nélkül lent még a régi is megjön.
    if (
      cached &&
      !cached.headers.has(REDIRECTED_HEADER) &&
      (await isCurrent(cached))
    ) {
      //! A HÁTTÉRBELI KÖRNEK VÉGIG KELL FUTNIA, különben a böngésző a válasz
      //! után leállíthatja a workert, és a váz soha nem frissülne.
      event.waitUntil(network.catch(() => undefined));
      served.build = cached.headers.get(BUILD_HEADER);
      return cached;
    }
  }

  try {
    return await network;
  } catch {
    //* `ignoreSearch`: a mentett példány a tiszta útvonalon ül, a
    //* megnyitás viszont gyakran hoz lekérdezést (`?utm=`, megosztott
    //* link) — enélkül a saját oldalunkat NEM ismernénk fel.
    const cached =
      (await caches.match(request)) ||
      (await caches.match(request, { ignoreSearch: true }));
    if (cached) return cached;
    //! ISMERETLEN ÚTVONALRA NEM ADUNK MÁS OLDALT. Régen a `/ma` jött
    //! ilyenkor: a `/statisztika` hálózat nélkül a mai nap tartalmát
    //! mutatta, a saját címén. Aki nem tudja, hogy offline van, az azt
    //! hiszi, ELROMLOTT a lap. Az `OFFLINE_URL` kimondja, mi történt.
    return (await caches.match(OFFLINE_URL)) || Response.error();
  }
}

async function precache() {
  let newest = null;

  //! EGYENKÉNT, NEM `addAll`-LAL. Az `addAll` ATOMI: egyetlen hibás útvonal az
  //! EGÉSZ előre mentést eldobja — a korábbi `.catch()` ezt elnyelte, és a lap
  //! némán offline-képtelen maradt. Külön kérésekkel egy hiányzó cím csak
  //! ÖNMAGÁT viszi el, a többi váz megmarad.
  await Promise.all(
    PRECACHE.map(async (url) => {
      try {
        //! `reload`: telepítéskor a böngésző saját HTTP-gyorsítótárát
        //! KIKERÜLJÜK, különben egy frissítés után a régi HTML kerülne a friss
        //! vázba.
        const res = await fetch(new Request(url, { cache: "reload" }));
        if (!res.ok) return;
        //* A kód- és stíluslapokat a `warmAssets` hozza: azoknál a böngésző
        //* HTTP-gyorsítótárát NEM kerüljük ki — a hash-elt fájl örökre érvényes.
        const build = await saveShell(url, res);
        if (build) newest = build;
      } catch {
        /* ez az egy útvonal marad ki — a többi váz megvan */
      }
    }),
  );

  //* A friss gyorsítótár buildje az, amit most letöltöttünk.
  if (newest) await writeBuild(newest);
}

self.addEventListener("install", (event) => {
  //* Fejlesztésben nincs mit előre menteni — a váz úgyis percenként változik.
  if (DEV) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    precache()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          //* Fejlesztésben MINDET töröljük: ha a lap egy éles buildből jött
          //* vissza, a régi váz nem lóghat itt tovább.
          keys
            .filter((key) => DEV || !key.startsWith(VERSION))
            .map((key) => caches.delete(key)),
        ),
      )
      // A régi osztályfájlokban a tanár neve mellett személyes adat is lehet.
      .then(async () => {
        const cache = await caches.open(RUNTIME);
        const files = (await cache.keys()).filter((request) =>
          new URL(request.url).pathname.startsWith("/wrapped-data/"),
        );
        await Promise.all(files.map((file) => cache.delete(file)));
      })
      .then(() => caches.open(SHELL))
      .then((shell) =>
        Promise.all(
          RETIRED.map((path) => shell.delete(path, { ignoreSearch: true })),
        ),
      )
      //* Navigációs előtöltés: a lap kérése a worker ébredésével párhuzamosan
      //* indul. Ahol a böngésző nem tudja, a `fetchAndStore` sima kérésre vált.
      //* Fejlesztésben KI: ott a `fetch` figyelő nem szól bele, és egy el nem
      //* vett előtöltés minden navigációnál figyelmeztetést írna.
      .then(() => {
        const preload = self.registration.navigationPreload;
        if (!preload) return undefined;
        return (DEV ? preload.disable() : preload.enable()).catch(
          () => undefined,
        );
      })
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  //! A FEJLESZTŐI WORKER NEM SZÓL BELE A KÉRÉSEKBE. Lásd a `DEV` melletti
  //! indoklást: itt a hash-elt fájlnevek nem állandóak, a gyorsítótár tehát a
  //! LEGROSSZABB fajta hibát okozná — a lap működik, csak nem az a kód fut,
  //! amit épp megírtál.
  if (DEV) return;

  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  //! AZ ÓRAREND KÉRÉSEIHEZ NEM NYÚLUNK. A `/api/jedlik/*` a Jedlikinfo felé
  //! megy; egy elavult válasz itt rosszabb a hibánál, mert nem látszana rajta,
  //! hogy régi. Az adat frissessége a lap dolga, nem a gyorsítótáré.
  if (url.pathname.startsWith("/api/")) return;
  // A cím frissítéskor sem változik. A régi runtime-tár helyett csak az
  // ellenőrzött új exportot használjuk, azt is csak hálózati hiba esetén.
  if (url.pathname.startsWith("/wrapped-data/")) {
    const cacheName = `${VERSION}-wrapped`;
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            event.waitUntil(
              caches
                .open(cacheName)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined),
            );
          }
          return response;
        })
        .catch(
          async () =>
            (await caches.match(request, { cacheName })) || Response.error(),
        ),
    );
    return;
  }

  //* Az RSC-válaszok kérésenként eltérnek; eltárolva rossz oldalt adnának vissza.
  if (url.searchParams.has("_rsc")) return;

  //! A LAP MEGNYITÁSA: a nézeteken a mentett váz azonnal, mindenhol máshol
  //! előbb a hálózat. Hálózat nélkül a mentett váz jön — és a lap ilyenkor
  //! kiírja, milyen régi órarendet mutat. Lásd `navigate`.
  if (request.mode === "navigate") {
    event.respondWith(navigate(event));
    return;
  }

  //* A build kimenete tartalom-hash-elt: ami egyszer megvan, örökre érvényes.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(RUNTIME).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  //* Minden más saját erőforrás (ikonok, betűk): a mentett példány azonnal, a
  //* friss a háttérben.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(RUNTIME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

//! ─── ÉRTESÍTÉSEK ───────────────────────────────────────────────────────────
//! A PUSH AZÉRT ITT LAKIK, MERT A LAP NEM MINDIG FUT. Egy értesítésnek akkor
//! kell megérkeznie, amikor a diák épp NEM az órarendet nézi — zárt képernyőn,
//! másik appból. A service worker az egyetlen kód, amit a rendszer ilyenkor is
//! elindít.
//*
//* A worker NEM fogalmaz és NEM számol: a kész címet és törzset a szerver
//* küldi (lásd `lib/push-shared.ts` — `PushPayload`). Ennek oka gyakorlati: a
//* worker cseréje napokig tarthat, egy szövegjavítás pedig nem várhat annyit.

//* Ha a hasznos teher hiányzik vagy értelmezhetetlen (a szolgáltató teszt-
//* üzenete, elrontott kiküldés), akkor is MEG KELL jelennie valaminek: a
//* böngészők a `userVisibleOnly` feliratkozásnál elvárják, hogy minden push
//* látható értesítést hozzon — enélkül idővel visszavonják a jogot.
const FALLBACK = {
  kind: "change",
  title: "Jedlik Info",
  body: "Változott valami az órarendedben.",
  url: "/ma",
  tag: "orarend-fallback",
};

self.addEventListener("push", (event) => {
  let payload = FALLBACK;
  try {
    const data = event.data ? event.data.json() : null;
    if (data && typeof data.title === "string") {
      payload = { ...FALLBACK, ...data };
    }
  } catch {
    /* nem JSON — marad a tartalék */
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      //* A maszkolható ikon a rendszersáv kerek/lekerekített kereteibe is
      //* belefér; a `badge` az Android egyszínű, kicsi jele.
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: payload.tag,
      //! ÚJRAREZEGTETÜNK, HA A CÍMKE ÜTKÖZIK. Alapból az azonos címkéjű
      //! értesítés NÉMÁN cserélné le a korábbit — egy frissült változás-jelzés
      //! így észrevétlen maradna. Az emlékeztetőknél a címke amúgy is egyedi,
      //! tehát ez csak a változásokat érinti, azokat pedig észre kell venni.
      renotify: true,
      //* Az óra előtti jelzés akkor ér valamit, ha a diák felnéz rá: az
      //* órarend-értesítés nem háttérzaj.
      requireInteraction: false,
      data: { url: payload.url },
    }),
  );
});

//! A KOPPINTÁS NE NYISSON ÚJ LAPOT, HA MÁR VAN EGY. Telepített appként a
//! második ablak külön példány lenne — a diák a régiben hagyott állapotot
//! keresné a másikban. Ezért előbb a MEGLÉVŐ ablakot keressük meg, odavisszük
//! a kért nézetre, és azt hozzuk előre.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/ma";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (new URL(client.url).origin !== self.location.origin) continue;
          return client.navigate(target).then((c) => (c || client).focus());
        }
        return self.clients.openWindow(target);
      })
      .catch(() => self.clients.openWindow(target)),
  );
});

//! A VÉGPONT MAGÁTÓL IS LECSERÉLŐDHET. A böngésző időnként új push-címet ad
//! (kulcsforgatás, a szolgáltató kérése) — ilyenkor a régi cím némán
//! érvénytelenné válik, és a diák semmit nem venne észre, csak azt, hogy nem
//! jön több értesítés. Ezt a worker tudja egyedül elkapni.
//*
//* Az osztálylistát nem ismerjük itt (a `localStorage` a workerből nem
//* olvasható) — a szerver a `replaces` alapján viszi át a régi sor beállításait.
self.addEventListener("pushsubscriptionchange", (event) => {
  const old = event.oldSubscription;
  const key = old?.options?.applicationServerKey;
  if (!key) return;

  event.waitUntil(
    self.registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .then((fresh) => {
        const json = fresh.toJSON();
        return fetch("/api/ertesites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: fresh.endpoint,
            keys: json.keys,
            replaces: old.endpoint,
          }),
        });
      })
      .catch(() => undefined),
  );
});
