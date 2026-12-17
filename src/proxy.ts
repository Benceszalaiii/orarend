import { type NextRequest, NextResponse } from "next/server";

//! ═══════════════════════════════════════════════════════════════════════════
//! A PROXY EGYETLEN DOLGA: A JEDLIKINFO-ÁTJÁRÓ (JDLK-77)
//! ═══════════════════════════════════════════════════════════════════════════
//! A PROXY MINDEN KÉRÉS ÚTJÁBA BEÁLL, AMIRE A MATCHER ILLESZKEDIK — és a
//! Vercelen ez pénz: minden futás a Fluid compute szerint számlázódik, és
//! MEGELŐZI a CDN-t, vagyis egy statikus lapot is függvényhívássá tesz.
//! Korábban itt állt az AI-robotok 403-a és a `/` átirányítása is, ezért a
//! matcher a TELJES lapot fedte: minden megnyitás, minden `/api` hívás, minden
//! WebRTC-lekérdezés átment rajta.
//*
//! MOST CSAK AZ ÁTJÁRÓ MARADT, mert csak ő igényel kódot:
//! - a `/` átirányítása a `next.config.ts` `redirects`-ében él, sütire
//!   illesztve — a Vercel útválasztója dönt róla, függvény nélkül;
//! - az AI-robotok lapszintű tiltása megszűnt. A `robots.txt` (`app/robots.ts`)
//!   továbbra is kiírja a szabályt, a `/api` és a `/llms.txt` nyitva.
//*
//! ÚJ FELADATOT IDE CSAK AKKOR, HA STATIKUS SZABÁLLYAL (`next.config.ts`
//! `redirects`/`rewrites`/`headers`) NEM MEGOLDHATÓ, és akkor is a matcher
//! szűkítésével, nem tágításával.
//! ═══════════════════════════════════════════════════════════════════════════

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

export function proxy(request: NextRequest) {
  return jedlikGate(request);
}

//! CSAK AZ ÁTJÁRÓ ÚTVONALAI. A `next.config.ts` átirányítója `:path+`-szal
//! ugyanezt a kört fedi (legalább egy szegmens), tehát nincs olyan
//! `/api/jedlik` cím, ami a kapu nélkül jutna ki az iskolához.
export const config = {
  matcher: ["/api/jedlik/(.*)"],
};
