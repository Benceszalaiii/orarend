import type { MetadataRoute } from "next";

//! A GYÖKÉR NINCS ITT, MERT NEM LAP, HANEM ÚT (JDLK-68): a `/` mindenkit
//! továbbküld (`next.config.ts`, `redirects`), és átirányító címet nem küldünk
//! be a keresőnek.
//! Az első helyen az `/orarend` áll — ide vezet a `/`, és itt fogadja az új
//! látogatót az osztály- és tanárválasztó. A nyitólap a `/terminal`-on él,
//! saját kanonikus címmel (a `/home` oda irányít, ezért nincs itt).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://jedlik.info/orarend",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: "https://jedlik.info/terminal",
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: "https://jedlik.info/tanari",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: "https://jedlik.info/terem",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.6,
    },
    //* Az iskolai lapok (lásd `chrome/places.ts`). A kivetítés nincs itt: az
    //* termenkénti link, és a lapja `noindex`.
    {
      url: "https://jedlik.info/ugyelet",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: "https://jedlik.info/teremkereso",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.6,
    },
    {
      url: "https://jedlik.info/utemterv",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: "https://jedlik.info/wrapped",
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: "https://jedlik.info/tantargyak",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.6,
    },
  ];
}
