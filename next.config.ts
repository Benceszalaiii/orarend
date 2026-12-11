import type { NextConfig } from "next";

const JEDLIK_API = "https://jedlikinfo.jedlik.eu/api/api";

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
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/jedlik/:path*",
        destination: `${JEDLIK_API}/:path*`,
      },
    ];
  },
};

export default nextConfig;
