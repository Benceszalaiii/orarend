import { CHANGELOG, changelogAnchor } from "@/lib/changelog";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ OLVASNIVALÓK TÉRKÉPE — LAPOK ÉS SZAKASZAIK, EGY HELYEN
//! ═══════════════════════════════════════════════════════════════════════════
//! Az oldalsáv (`components/docs-sidebar.tsx`) minden lap alatt kibontja a lap
//! szakaszait, és horgonnyal visz rájuk. Ehhez két dolognak kell egyeznie: a
//! sáv listájának és a lapon álló címsorok `id`-jének. Ha a kettő két helyen
//! élne, az első átnevezés után a sáv halott horgonyokra mutatna.
//*
//! EZÉRT A CÍMSOR IS INNEN JÖN. A lapok a `DocSection` komponenssel rajzolják
//! a szakaszcímeiket (`components/docs-shell.tsx`), ami ebből a listából veszi
//! a címet és az `id`-t — a lapon nincs külön leírt szöveg, ami elcsúszhatna.
//! A változásnapló szakaszai magukból a bejegyzésekből készülnek
//! (`lib/changelog.ts`). A `docs-nav.test.ts` ellenőrzi, hogy minden itt
//! felsorolt szakasz ott is áll a lapon.
//! ═══════════════════════════════════════════════════════════════════════════

export type DocsPath = "/temak" | "/valtozasok" | "/adatvedelem" | "/docs";

export type DocsSectionMeta = {
  id: string;
  /** A címsor a lapon. */
  title: string;
  /** Rövidebb név az oldalsávba, ha a cím hosszú. */
  short?: string;
};

export type DocsPage = {
  href: DocsPath;
  label: string;
  sections: readonly DocsSectionMeta[];
};

export const DOCS: readonly DocsPage[] = [
  {
    href: "/temak",
    label: "Témák",
    sections: [
      { id: "hol-allitod", title: "Hol állítod át" },
      { id: "vilagos-sotet", title: "Világos és sötét" },
      { id: "tantargyszinek", title: "Tantárgyszínek" },
      { id: "felulet", title: "Felület" },
    ],
  },
  {
    href: "/valtozasok",
    label: "Változások",
    sections: CHANGELOG.map((entry) => ({
      id: changelogAnchor(entry),
      title: entry.title,
    })),
  },
  {
    href: "/adatvedelem",
    label: "Adatvédelem",
    sections: [
      { id: "uzemelteto", title: "Ki üzemelteti az oldalt" },
      { id: "adatok", title: "Milyen adatokat kezelünk" },
      {
        id: "analytics",
        title: "Látogatottsági statisztika (Vercel Analytics)",
        short: "Látogatottsági statisztika",
      },
      {
        id: "speed-insights",
        title: "Teljesítménymérés (Vercel Speed Insights)",
        short: "Teljesítménymérés",
      },
      {
        id: "osztalystatisztika",
        title: "Osztályszintű használati statisztika",
      },
      {
        id: "ertesitesek",
        title: "Értesítések (opcionális)",
        short: "Értesítések",
      },
      {
        id: "naptar",
        title: "Naptár-feliratkozás (opcionális)",
        short: "Naptár-feliratkozás",
      },
      {
        id: "iskolai-fiok",
        title: "Belépés az iskolai fiókkal (opcionális)",
        short: "Belépés iskolai fiókkal",
      },
      {
        id: "google",
        title: "Belépés Google-fiókkal (opcionális)",
        short: "Belépés Google-fiókkal",
      },
      {
        id: "better-auth",
        title: "A bejelentkezést kiszolgáló háttérszolgáltató (Better Auth)",
        short: "Better Auth",
      },
      { id: "helyi-tarolas", title: "Helyi tárolás a böngészőben" },
      {
        id: "beagyazas",
        title: "Más oldalba ágyazott órarend",
        short: "Beágyazott órarend",
      },
      { id: "forras", title: "Az órarend adatainak forrása" },
      { id: "kapcsolat", title: "Kapcsolat" },
    ],
  },
  {
    href: "/docs",
    label: "Beágyazás",
    sections: [
      { id: "elo-pelda", title: "Élő példa" },
      { id: "gyors-kezdes", title: "Gyors kezdés" },
      { id: "szelesseg", title: "Szélesség és mobil" },
      { id: "parameterek", title: "A cím paraméterei" },
      { id: "sajat-szinek", title: "Saját színek" },
      { id: "oravaltozasok", title: "Óraváltozások" },
      { id: "uzenetek", title: "Üzenetek (postMessage)", short: "Üzenetek" },
      {
        id: "segedszkript",
        title: "A segédszkript (embed.js)",
        short: "A segédszkript",
      },
      { id: "biztonsag", title: "Biztonság és adatvédelem" },
    ],
  },
];

export function docsPage(href: DocsPath): DocsPage {
  const page = DOCS.find((p) => p.href === href);
  if (!page) throw new Error(`Ismeretlen olvasnivaló: ${href}`);
  return page;
}

export function docsSection(href: DocsPath, id: string): DocsSectionMeta {
  const section = docsPage(href).sections.find((s) => s.id === id);
  if (!section) throw new Error(`Ismeretlen szakasz: ${href}#${id}`);
  return section;
}
