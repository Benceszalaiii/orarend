import type { Metadata } from "next";
import { loadSubjectList } from "@/lib/subject-lists";
import { TerminalBoard } from "./_components/terminal-board";

const TITLE = "TerminÃ¡l – Jedlik órarend | Jedlik Info";
const DESCRIPTION =
  "A győri Jedlik Ányos technikum élő táblája: minden osztály és tanár, mi megy most és hol — egy koppintás, és nyílik az órarend. Ingyen, belépés nélkül.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://jedlik.info/terminal" },
  //* A megosztott link előnézete. A képet a `opengraph-image.png` adja (fájl
  //* szerinti konvenció), ide csak a szöveg és a típus kell.
  openGraph: {
    type: "website",
    locale: "hu_HU",
    url: "https://jedlik.info/terminal",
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

//* Az osztály- és tanárlista óránként frissül a `fetch` gyorsítótárából
//* (`subject-lists.ts`), ugyanúgy, mint az `/orarend`-en.
export default async function Page() {
  const [classes, teachers] = await Promise.all([
    loadSubjectList("class"),
    loadSubjectList("teacher"),
  ]);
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
      <TerminalBoard classes={classes} teachers={teachers} />
    </>
  );
}
