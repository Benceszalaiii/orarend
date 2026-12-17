import {
  BookOpen,
  CalendarRange,
  Cast,
  DoorOpen,
  type LucideIcon,
  Map as MapIcon,
  PanelsTopLeft,
  ShieldCheck,
} from "lucide-react";
import type { MenuItemId } from "@/lib/menu-items";
import { terkepPageLink } from "@/lib/terkep-link";

//! ═══════════════════════════════════════════════════════════════════════════
//! A HELYEK — AMI NEM NÉZET, DE MINDENHONNAN ELÉRHETŐ
//! ═══════════════════════════════════════════════════════════════════════════
//! Az ügyelet, a teremkereső, a kivetítés és a Terminál NEM ugyanarra az adatra
//! néző nézet (az a `PillNav` Hét/Ma tengelye), hanem az iskoláról és a lapról
//! szóló lapok. Ezért EGY cellán osztoznak a váltóban, egy buborék mögött — és
//! ugyanez a lista adja a sáv gyorsgombjait is, hogy a kettő sose térjen el.
//*
//! AZ AZONOSÍTÓ UGYANAZ, MINT A TESTRESZABÓ JELE (`MenuItemId`). A sáv ezzel
//! kérdezi meg, látszik-e a gyorsgomb; a buborékban viszont MINDIG mind ott
//! van — a testreszabás a sávot rövidíti, nem az utat.
//! ═══════════════════════════════════════════════════════════════════════════

export type PlaceId = Extract<
  MenuItemId,
  | "duty"
  | "rooms"
  | "roomTimetable"
  | "map"
  | "subjects"
  | "plan"
  | "screens"
  | "home"
>;

export type Place = {
  id: PlaceId;
  href: string;
  label: string;
  hint: string;
  Icon: LucideIcon;
  /** A sáv gyorsbillentyűje (lásd `chrome/rail-tips.tsx`). */
  hotkey: string;
};

//* A sorrend a buborék sorrendje: előbb az iskola lapjai, a Terminál utoljára,
//* elválasztva — ahhoz nyúlnak a legritkábban.
const mapHref = terkepPageLink();

export const PLACES: readonly Place[] = [
  {
    id: "duty",
    href: "/ugyelet",
    label: "Ügyelet",
    hint: "Ki ügyel most, és hol",
    Icon: ShieldCheck,
    hotkey: "u",
  },
  {
    id: "rooms",
    href: "/teremkereso",
    label: "Teremkereső",
    hint: "Melyik terem üres most",
    Icon: DoorOpen,
    hotkey: "k",
  },
  ...(mapHref
    ? [
        {
          id: "map" as const,
          href: mapHref,
          label: "Térkép",
          hint: "Az iskola termei és útvonalai",
          Icon: MapIcon,
          hotkey: "e",
        },
      ]
    : []),
  //! A TEREM HETI RÁCSA (`/terem`) MÁR NEM HELY. A váltóban a „Hét" cella
  //! harmadik szerepe lett (Diák · Tanár · Terem, lásd `pill-nav.tsx`), mert
  //! ugyanaz a rács, csak más alannyal. A `roomTimetable` jel a
  //! testreszabóban kihasználatlanul marad (szerződés, lásd `menu-items.ts`).
  {
    id: "subjects",
    href: "/tantargyak",
    label: "Tantárgyak",
    hint: "Ki mit tanít, kinek, hány órában",
    Icon: BookOpen,
    hotkey: "t",
  },
  //* A tanév rendje (JDLK-56): hol a következő szünet. Iskolai lap, nem
  //* nézet — nincs alanya, mindenkinek ugyanaz.
  {
    id: "plan",
    href: "/utemterv",
    label: "Ütemterv",
    hint: "A tanév és a szünetek",
    Icon: CalendarRange,
    hotkey: "p",
  },
  {
    id: "screens",
    href: "/kivetites",
    label: "Kivetítés",
    hint: "A termek kivetítői",
    Icon: Cast,
    hotkey: "v",
  },
  {
    id: "home",
    href: "/terminal",
    label: "Terminál",
    hint: "Minden osztály mai órarendje",
    Icon: PanelsTopLeft,
    hotkey: "n",
  },
];

export function placeOf(pathname: string): Place | null {
  return PLACES.find((p) => p.href.split(/[?#]/, 1)[0] === pathname) ?? null;
}

//! ─── A REPÜLŐ IKON ────────────────────────────────────────────────────────
//! A buborék sorára koppintva a lap VÁLT, tehát a váltó leszerelődik, és az új
//! lapon egy friss példány áll fel (ugyanaz a helyzet, mint a folyadék
//! átadásánál, lásd `pill-nav.tsx`). A sor ikonja ezért egy modulszintű
//! jegyzetben hagyja hátra, HOL állt a képernyőn; az új váltó onnan repíti a
//! saját cellájába. Rövid ideig érvényes: egy késve betöltő lapon a repülés már
//! nem a koppintás folytatása, hanem egy váratlan mozgás.
type Flight = {
  id: PlaceId;
  x: number;
  y: number;
  size: number;
  at: number;
};
let flight: Flight | null = null;
const FLIGHT_TTL = 1400;

export function launchFlight(id: PlaceId, el: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  flight = {
    id,
    x: r.left + r.width / 2,
    y: r.top + r.height / 2,
    size: r.width,
    at: performance.now(),
  };
}

export function readFlight(id: PlaceId | undefined): Flight | null {
  if (typeof window === "undefined" || !flight || flight.id !== id) return null;
  return performance.now() - flight.at < FLIGHT_TTL ? flight : null;
}
