import type { NextConfig } from "next";

const JEDLIK_API = "https://jedlikinfo.jedlik.eu/api/api";

const nextConfig: NextConfig = {
  //* FEJLESZTÉS TELEFONRÓL, TAILSCALE-EN. A dev szerver alapból csak a
  //* `localhost`-nak adja ki a saját JS-darabjait; más gépnévről a lap HTML-je
  //* betölt, a szkriptek nem, és az órarend örökre „töltődik". Csak `next dev`
  //* alatt számít, élesben hatástalan.
  allowedDevOrigins: ["*.tail3f6430.ts.net"],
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
