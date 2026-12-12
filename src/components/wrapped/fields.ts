import type { Liquid } from "./liquid";

export type Field = {
  /** A dia sima színe: ez látszik, ha nincs WebGL. */
  bg: string;
  /** Szöveg. */
  ink: string;
  /** Kiemelés (a helyezések száma és sávja): a mezőn jól látszó szín. */
  accent: string;
  /** A folyékony háttér négy színe: alap, mély, világos, szikra. */
  liquid: Liquid;
};

//! A PALETTA A TANÉVÉ, NEM AZ APPÉ. A rács sötét, csendes felület; a Wrapped
//! ünnep, ezért minden dia egy telített, folyékony színmező (`liquid.ts`). A címer kékje nyit és a
//! tinta-fekete zár; a piros csak pontként jelenik meg (a ji pöttye), mert
//! az appban a piros jelentése „most", és ezt egy ünnepi lap sem írja felül.
export const FIELDS = {
  crest: {
    bg: "#2346d8",
    ink: "#f7f6ff",
    accent: "#c8f031",
    liquid: ["#2346d8", "#0b1a7a", "#4a6cf2", "#9fd8ff"],
  },
  lime: {
    bg: "#c8f031",
    ink: "#132007",
    accent: "#132007",
    liquid: ["#c8f031", "#86c414", "#efff8f", "#2fd39a"],
  },
  tangerine: {
    bg: "#ff6a2b",
    ink: "#2a0c00",
    accent: "#2a0c00",
    liquid: ["#ff6a2b", "#d8320d", "#ffad62", "#ff3f86"],
  },
  pink: {
    bg: "#ff93c9",
    ink: "#3d0623",
    accent: "#3d0623",
    liquid: ["#ff93c9", "#e2559e", "#ffd2e7", "#ffb36b"],
  },
  mint: {
    bg: "#46e3b2",
    ink: "#04291e",
    accent: "#04291e",
    liquid: ["#46e3b2", "#13a585", "#b8ffe4", "#d4f53a"],
  },
  violet: {
    bg: "#6b3cff",
    ink: "#f6f2ff",
    accent: "#c8f031",
    liquid: ["#6b3cff", "#3412b8", "#8a66ff", "#ff6fd2"],
  },
  yolk: {
    bg: "#ffd23f",
    ink: "#2b1f00",
    accent: "#2b1f00",
    liquid: ["#ffd23f", "#f29b0b", "#fff3a6", "#ff6f2e"],
  },
  ink: {
    bg: "#0f1022",
    ink: "#f4f2ea",
    accent: "#c8f031",
    liquid: ["#11132a", "#05060f", "#23275a", "#4a2f9a"],
  },
  //* A kapu és a megosztott kép tintája: éjszakai alap ibolya szálakkal. A
  //* lime itt a szövegé (a nagy szám, az eldöntetlenek száma), ezért a tinta
  //* nem használhatja: lime foltban a lime szám eltűnne.
  night: {
    bg: "#0f1022",
    ink: "#f4f2ea",
    accent: "#c8f031",
    liquid: ["#11132a", "#05060f", "#1f2450", "#4b34b8"],
  },
} satisfies Record<string, Field>;
