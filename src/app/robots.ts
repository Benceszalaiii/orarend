import type { MetadataRoute } from "next";
import {
  DISALLOWED_AI_ROBOTS_TOKENS,
  LLM_CLOSED_PREFIX,
  LLM_DOC_PATH,
  LLM_OPEN_PREFIX,
} from "@/lib/ai-bots";

//! ─── A KIÍRT SZABÁLY ───────────────────────────────────────────────────────
//! Két csoport (mindenki; az AI-robotok), és a sorrendjük nem számít: a robot
//! mindig a RÁ NÉZVE legpontosabb blokkot követi, a `*` csak az marad, akit
//! senki más nem nevezett meg.
//*
//! Ez a lap NEM zár ki minden robotot — a keresőt kifejezetten várjuk. Aki
//! találatot ad, az embert hoz ide; aki tanítóanyagot gyűjt vagy kész választ
//! épít a tartalomból, az csak elvisz. A névsor és az indoklás a
//! `lib/ai-bots.ts`-ben van.
//*
//! A ROBOTS.TXT KÉRÉS, NEM ZÁR — és nem is tartatjuk be (JDLK-77). A korábbi
//! 403-as kapu (`proxy.ts`) minden lapbetöltést függvényhívássá tett, és az
//! oldal AI-asszisztenseknek is szól (`/llms.txt`, nyílt `/api`). Aki betartja,
//! nem jön; aki nem, ugyanazt a nyilvános lapot kapja, mint bárki. A kérést
//! ettől még ki kell írni: a Google-Extended és az Applebot-Extended mögött
//! nincs külön robot — ott ez az egyetlen létező eszköz.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/orarend"],
        //! A NAPTÁR-FEED CÍME SENKI KERESŐJÉBEN NINCS KERESNIVALÓJA. Nem ez
        //! védi (a védelem a kitalálhatatlan jegy, lásd `/api/naptar`), de egy
        //! véletlenül kiírt vagy megosztott linket egy kereső sem kell hogy
        //! indexeljen. A válasz maga is `X-Robots-Tag: noindex`-et visel.
        //! A BEÁGYAZOTT RÁCS (`/embed`) sem: az `/orarend` keret nélküli
        //! darabja, a kereső a teljes lapot indexelje. A leírása (`/docs`)
        //! SZÁNDÉKOSAN nincs itt: a robots.txt nyilvános, és ami benne áll, azt
        //! meg is mutatja — azt a lapot a `noindex` tartja távol a keresőtől.
        disallow: ["/api/naptar/", "/embed"],
      },
      //! AZ AI-ROBOT A GÉPNEK SZÁNT AJTÓN JÖHET BE, MÁSHOL NEM. A `/llms.txt`
      //! és az `/api` nyitva, a naptár-feed és a lapok zárva. A leghosszabb
      //! egyezés dönt: az `/api/naptar` tiltása hosszabb az `/api/` engedélyénél,
      //! az pedig a `/` tiltásánál.
      {
        userAgent: [...DISALLOWED_AI_ROBOTS_TOKENS],
        allow: [LLM_DOC_PATH, LLM_OPEN_PREFIX],
        disallow: ["/", LLM_CLOSED_PREFIX],
      },
    ],
    sitemap: "https://jedlik.info/sitemap.xml",
  };
}
