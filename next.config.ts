import type { NextConfig } from "next";

const JEDLIK_API = "https://jedlikinfo.jedlik.eu/api/api";

//! ─── A `/` NEM LAP, HANEM ÚT (JDLK-68, JDLK-77) ────────────────────────────
//! Aki már járt valamelyik nézetben, oda kerül vissza, ahol legutóbb járt
//! (süti); mindenki más az `/orarend`-re. Ez korábban a `proxy.ts`-ben élt — és
//! emiatt a proxy MINDEN kérés elé beállt. Itt a Vercel útválasztója dönt róla
//! a CDN-en, függvényhívás nélkül.
//*
//! A SÜTI NEVE ÉS A NÉZETEK A `lib/last-view.ts`-BŐL JÖNNEK — itt kézzel
//! ismételve, mert a konfiguráció nem tölthet be alkalmazáskódot. Hogy ne
//! csúszhassanak szét, a `next-config.test.ts` összeveti a kettőt.
//*
//! MIÉRT 307 ÉS NEM 301 (`permanent: false`): mert ez az átirányítás
//! SZEMÉLYES, a sütin múlik. Egy állandót a böngésző eltenne, és aki később a
//! `/ma`-t szokta meg, azt is örökre az `/orarend`-re küldené. A lekérdezés
//! (`/?class=10A`) magától továbbmegy.
export const LAST_VIEW_COOKIE_NAME = "orarend_last_view_v2";
export const REMEMBERED_VIEWS = ["/ma", "/tanari"] as const;
export const DEFAULT_VIEW_ROUTE = "/orarend";

const nextConfig: NextConfig = {
  //* FEJLESZTÉS TELEFONRÓL, TAILSCALE-EN VAGY A HELYI HÁLÓN (`bence-2.local`,
  //* a port nem számít). A dev szerver alapból csak a
  //* `localhost`-nak adja ki a saját JS-darabjait; más gépnévről a lap HTML-je
  //* betölt, a szkriptek nem, és az órarend örökre „töltődik". Csak `next dev`
  //* alatt számít, élesben hatástalan.
  allowedDevOrigins: ["*.tail3f6430.ts.net", "bence-2.local"],
  //! A SERVICE WORKER SOHA NE RAGADJON BE. Ha a böngésző saját gyorsítótára
  //! tartja meg a `sw.js`-t, a régi verzió akár napokig kiszolgálhat régi vázat
  //! — a frissítés ilyenkor nem ér el a felhasználóig.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      //! ─── CSAK AZ `/embed` KERETEZHETŐ BÁRHONNAN ─────────────────────────
      //! A beágyazott rács dolga, hogy idegen oldalak iframe-jében fusson —
      //! ezért ott a `frame-ancestors *` KIMONDJA, hogy bárki keretezheti. A
      //! tartalom nyilvános órarend; a befogadó csak a megjelenítést
      //! befolyásolhatja, és az is meg van jelölve a rácson (`lib/embed.ts`).
      //! A lap többi útvonala NEM kapja meg ezt a fejlécet.
      {
        source: "/embed",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
          { key: "X-Robots-Tag", value: "noindex" },
        ],
      },
      //! A LEÍRÁS (`/docs`) NEM KERESŐBE VALÓ, és SEHONNAN NINCS RÁ LINK —
      //! a robots.txt-ben sem, mert az nyilvános. A fejléc a `noindex` meta
      //! mellett a nem-HTML kérőknek is kimondja.
      {
        source: "/docs",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      //* A segédszkript: egy óráig gyorsítótárazható, hogy a befogadó oldalak
      //* ne kérjék le minden betöltéskor, de egy javítás aznap kiérjen.
      {
        source: "/embed.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      //! ─── A `public/` FÁJLJAI NE KÉRDEZZENEK VISSZA MINDEN MEGNYITÁSKOR ────
      //! A Vercel a `public/` fájljait alapból `max-age=0, must-revalidate`-tel
      //! adja ki: a böngésző MINDEN használatkor rákérdez, és minden kérdés egy
      //! CDN-kérés a havi keretből (JDLK-77). Ezek a fájlok csak kiadással
      //! változnak.
      //*
      //* A tanév statikus fájljai (Wrapped): egy óráig frissek, utána még egy
      //* napig a régi is jó, amíg a háttérben frissül.
      {
        source: "/wrapped-data/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, stale-while-revalidate=86400",
          },
        ],
      },
      //* A jel és az ikonok: egy nap. Egy új ikon így legkésőbb másnap kiér.
      {
        source: "/brand/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...REMEMBERED_VIEWS.map((view) => ({
        source: "/",
        has: [
          { type: "cookie" as const, key: LAST_VIEW_COOKIE_NAME, value: view },
        ],
        destination: view,
        permanent: false,
      })),
      { source: "/", destination: DEFAULT_VIEW_ROUTE, permanent: false },
    ];
  },
  async rewrites() {
    return [
      {
        //! `:path+`, NEM `:path*`: legalább egy szegmens kell. Így a csupasz
        //! `/api/jedlik` nem megy ki az iskolához — minden, ami kimegy, a
        //! `proxy.ts` kapuján is átment (a matchere ugyanezt a kört fedi).
        source: "/api/jedlik/:path+",
        destination: `${JEDLIK_API}/:path+`,
      },
    ];
  },
};

export default nextConfig;
