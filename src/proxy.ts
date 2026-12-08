import { type NextRequest, NextResponse } from "next/server";
import { isBlockedAiRequest } from "@/lib/ai-bots";
import { DEFAULT_VIEW, isViewRoute, LAST_VIEW_COOKIE } from "@/lib/last-view";

//! ─── AZ AI-ROBOTOK KAPUJA ──────────────────────────────────────────────────
//! A `robots.txt` KÉR, ez a néhány sor BETARTAT. A kettő ugyanabból a
//! névsorból dolgozik (`lib/ai-bots.ts`), hogy ne csúszhassanak szét: ami ki
//! van írva, az történik is.
//*
//! MIÉRT NEM ELÉG A ROBOTS.TXT: mert az egy udvarias kérés, aminek nincs
//! foganatja. Aki betartja, ide se jön — ezekre a sorokra pont az a robot fut
//! rá, amelyik nem tartotta be. A 403 még a lap kirajzolása előtt megszületik:
//! nincs adatbázis-lekérdezés, nincs Jedlik-API hívás, nincs kirajzolt HTML.
//*
//! 403 ÉS NEM 404. A 404 azt hazudná, hogy nincs itt semmi — mire a robot
//! holnap újra megkérdezi. A 403 azt mondja, ami igaz: van, de nem a tiéd.
//*
//! EZT A VÁLASZT SENKI NE TEGYE EL. A tiltás a `User-Agent`-en múlik, tehát
//! ugyanannak a címnek KÉT válasza van. Egy köztes gyorsítótár, ami csak a
//! címet nézi, a robotnak szánt 403-at a következő látogatónak is kiadná.
function blockAiBot(): NextResponse {
  return new NextResponse(
    "403 — Ez a lap egy iskola órarendje, nem tanítóanyag. Az AI-robotokat a /robots.txt is kizárja.\n",
    {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
        Vary: "User-Agent",
      },
    },
  );
}

//! ─── A JEDLIKINFO-ÁTJÁRÓ (`/api/jedlik/*`) ─────────────────────────────────
//! A `next.config.ts` átirányítója a böngésző kéréseit a Jedlikinfo felé
//! továbbítja, hogy a CORS ne bukjon el. Magától két dolgot NEM tud:
//*
//! - VÁLOGATNI. Bármilyen út, bármilyen metódussal átment — a
//!   `/api/jedlik/login` is. Bárki a mi címünkről, a saját belépésünk
//!   sebességkorlátja nélkül próbálgathatott volna iskolai jelszavakat, és a
//!   tiltást az iskola a mi szerverünkre mérte volna.
//! - ELHAGYNI A SÜTIKET. Az átirányító a kérés minden fejlécét továbbadja: a
//!   látogató jedlik.info-s sütijei — a belépett munkamenet sütije is —
//!   minden órarend-kéréssel az iskola szerverére mentek. Az adatvédelmi
//!   tájékoztató ilyet nem ígér, és a Jedlikinfónak semmi köze hozzájuk.
//*
//! Ezért itt csak az mehet át, amit a lap tényleg kér: az órarend nyilvános
//! olvasása (`timetable/*`) és a folyosóügyelet, POST-tal kizárólag a
//! `timetable/cards`. A kérésből a `Cookie` és az `Authorization` kimarad.
//! Ami nincs a listán, 404 — egy új végpont ide kerül, nem a mintát tágítjuk.
const JEDLIK_PREFIX = "/api/jedlik/";
const JEDLIK_READ =
  /^\/api\/jedlik\/(?:timetable\/[a-z]+(?:\/[\w-]+)*|hallmanagement\/?)$/i;
const JEDLIK_POST = /^\/api\/jedlik\/timetable\/cards$/i;

function jedlikGate(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  const method = request.method.toUpperCase();
  const allowed =
    method === "GET" || method === "HEAD"
      ? JEDLIK_READ.test(path)
      : method === "POST" && JEDLIK_POST.test(path);
  if (!allowed) {
    return new NextResponse(null, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  headers.delete("authorization");
  return NextResponse.next({ request: { headers } });
}

//! ─── A GYÖKÉR KAPUJA ───────────────────────────────────────────────────────
//! A `/` NEM LAP, HANEM ÚT (JDLK-68). Mindenkit továbbküld, a lap kirajzolása
//! ELŐTT:
//*
//! - aki már járt valamelyik nézetben (süti), oda, ahol legutóbb járt;
//! - mindenki mást az `/orarend`-re. Aki ott még nem választott osztályt, az
//!   a „Kié az órarend?" választót kapja (`app/orarend/orarend-client.tsx`).
//*
//! MIÉRT NEM A NYITÓLAP. Régen a süti nélküli látogató (első megnyitás, egy
//! iskolai gép, egy privát ablak) a bemutatkozó lapot kapta, és még egy
//! gombot kellett nyomnia, mire az óráit látta. Aki a jedlik.info-t beírja,
//! az az órarendjét akarja, nem a termék leírását. A nyitólap a `/terminal`-on
//! él tovább, a választó lapjáról és a váltóból is elérhető.
//*
//! A KERESŐ UGYANAZT KAPJA, MINT AZ EMBER: egy átirányítást az `/orarend`-re,
//! ahol a választó a szerveren kirajzolt osztály- és tanárlistával áll. Nem
//! szolgálunk ki mást a robotnak, mint a látogatónak.
//*
//! MIÉRT ITT, ÉS NEM A LAPBAN? Mert a süti olvasása a `/`-t kérésenként
//! újrarajzolttá tenné, és a döntés úgyis a HTML letöltése előtt kell.
//*
//! MIÉRT 307 ÉS NEM 301? Mert ez az átirányítás SZEMÉLYES: a süti szerint
//! máshova visz. Egy állandó átirányítást a böngésző elraktározna, és aki
//! később a `/ma`-t szokta meg, azt is örökre az `/orarend`-re küldené.
export function proxy(request: NextRequest) {
  if (
    isBlockedAiRequest(
      request.headers.get("user-agent"),
      request.nextUrl.pathname,
    )
  ) {
    return blockAiBot();
  }

  if (request.nextUrl.pathname.startsWith(JEDLIK_PREFIX)) {
    return jedlikGate(request);
  }

  //! A TÖBBI ÚTVONALON NINCS MÁS DOLGUNK. A gyökér kapuja csak a `/`-re szól; a
  //! matcher azért tágabb nála, mert a robotszűrőnek az EGÉSZ lapot kell
  //! őriznie, nem egyetlen címet.
  if (request.nextUrl.pathname !== "/") return NextResponse.next();

  const lastView = request.cookies.get(LAST_VIEW_COOKIE)?.value;
  const target = request.nextUrl.clone();
  target.pathname = isViewRoute(lastView) ? lastView : DEFAULT_VIEW;
  //* A lekérdezés marad: a `/?class=10A` link a `/orarend?class=10A`-ra visz.

  const response = NextResponse.redirect(target);
  //! EZT A VÁLASZT SENKI NE TEGYE EL. A cél a sütin múlik; egy eltárolt
  //! átirányítás a köztes gyorsítótárban az egyik látogató `/ma`-ját a
  //! következőnek is kiadná.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

//! ─── MIRE FUSSON, ÉS MIRE NE ──────────────────────────────────────────────
//! A robotszűrő miatt a proxy már nem egyetlen címet őriz, hanem minden lapot
//! és minden `/api` hívást. Ennek ára van: ez a néhány sor most MINDEN kérés
//! útjába beáll — ezért nincs benne se adatbázis, se `await`.
//*
//! AMI KIMARAD, ÉS MIÉRT:
//! - `robots.txt`, `sitemap.xml` — EZEKET A ROBOTNAK EL KELL ÉRNIE. Aki 403-at
//!   kap a robots.txt-re, sosem tudja meg, hogy ki van tiltva; a kiírt szabály
//!   csak akkor ér valamit, ha olvasható. Ez a két sor a legfontosabb az egész
//!   listában. A `llms.txt` ugyanezért van itt: a gépnek szóló leírás, amit
//!   pont az AI-asszisztensnek kell tudnia elolvasni.
//! - `_next/static`, `_next/image` — a váz, a kép, a betűkészlet. Nincs bennük
//!   tartalom, amit érdemes lenne félteni, viszont belőlük van a legtöbb.
//! - `sw.js`, `offline.html`, `manifest` és a `public/` ikonjai — a telepített
//!   alkalmazás darabjai. Ezeket a böngésző kéri le, néha `User-Agent` nélkül.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|robots\\.txt|llms\\.txt|sitemap\\.xml|sw\\.js|offline\\.html|manifest\\.webmanifest|.*\\.(?:png|ico|ttf|svg)$).*)",
  ],
};
