import type { Metadata } from "next";
import { Landing } from "./_components/landing";

//! ─── A NYITÓLAP CÍME ───────────────────────────────────────────────────────
//! Régen a gyökéren (`/`) állt, és a `/home` csak egy megőrzött visszaút volt
//! azoknak, akiket a süti már továbbküldött. JDLK-68 óta a `/` MINDENKIT
//! továbbküld (`proxy.ts`): aki a jedlik.info-t beírja, az az órarendjét
//! akarja látni, nem a bemutatkozást. A nyitólap ezért ide költözött, a
//! keresőnek szánt címével, leírásával és strukturált adataival együtt. Az
//! első megnyitás választója („Kié az órarend?") és a váltó „Nyitólap"
//! hivatkozása mutat ide.

//! A CÍM ÉS A LEÍRÁS A KERESŐNEK SZÓL, NEM A MÁRKÁNAK. Aki a Jedlik
//! órarendjét keresi, az „jedlik órarend"-et, „jedlik teremkereső"-t gépel —
//! a régi cím („a Jedlik hete egy lapon") egyikre sem felelt. A márkanév a
//! cím végén áll, ahogy a többi lapé is (`… - Jedlik Info`).
const TITLE = "Jedlik órarend osztályra, tanárra, teremre | Jedlik Info";
const DESCRIPTION =
  "A győri Jedlik Ányos technikum órarendje: csoportbontások, duális hetek, teremkereső, ügyelet és értesítések egy helyen — ingyen, belépés nélkül.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  //! A NYITÓLAP EGY CÍMEN ÁLL: itt. A `/` mostantól az `/orarend`-re visz
  //! (`proxy.ts`), tehát a kanonikus cím sem mutathat oda.
  alternates: { canonical: "https://jedlik.info/home" },
  //* A megosztott link előnézete. A képet a `opengraph-image.png` adja (fájl
  //* szerinti konvenció), ide csak a szöveg és a típus kell.
  openGraph: {
    type: "website",
    locale: "hu_HU",
    url: "https://jedlik.info/home",
    siteName: "Jedlik Info",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

//! ─── STRUKTURÁLT ADAT ──────────────────────────────────────────────────────
//! A `WebSite` a keresőtalálat fölötti webhelynevet adja („Jedlik Info"), a
//! `WebApplication` pedig kimondja, mi ez: ingyenes webes alkalmazás. NINCS
//! `EducationalOrganization` és nincs `publisher: iskola` — a Jedlik Info nem
//! hivatalos projekt, és a strukturált adat sem állíthatja az ellenkezőjét.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://jedlik.info/#website",
      url: "https://jedlik.info/",
      name: "Jedlik Info",
      alternateName: "Jedlik órarend",
      inLanguage: "hu-HU",
    },
    {
      "@type": "WebApplication",
      "@id": "https://jedlik.info/#app",
      name: "Jedlik Info",
      url: "https://jedlik.info/",
      description: DESCRIPTION,
      inLanguage: "hu-HU",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, iOS, Android",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "HUF" },
      featureList: [
        "Heti órarend osztályra, tanárra és teremre",
        "Csoportbontások összevonása",
        "Duális hetek jelölése",
        "Progresszív mód: a mai nap egy képernyőn",
        "Teremkereső: szabad termek óránként",
        "Folyosóügyelet",
        "Tantárgyak: ki tanítja, melyik osztálynak",
        "Push-értesítések és naptár-feliratkozás",
        "Offline elérés",
      ],
      isPartOf: { "@id": "https://jedlik.info/#website" },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        //* Állandó, saját adat — a `<` cseréje csak a szokásos óvintézkedés.
        // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD, a Next ajánlott módja
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c"),
        }}
      />
      <Landing />
    </>
  );
}
