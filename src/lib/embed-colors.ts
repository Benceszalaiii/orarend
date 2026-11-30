//! ═══════════════════════════════════════════════════════════════════════════
//! A BEFOGADÓ SZÍNEI — KULCSOK ÉS MINTÁK
//! ═══════════════════════════════════════════════════════════════════════════
//! Külön modul, import nélkül, mert KÉT helyről kell: a beágyazás szerződése
//! (`embed.ts`) ezzel ellenőriz, a festés előtti szkript (`appearance.ts`)
//! pedig ugyanezzel festi az iframe-et az első képkockától. Az `embed.ts` az
//! `appearance.ts`-ből veszi a palettákat — ha ez ott lakna, kör lenne belőle.
//! ═══════════════════════════════════════════════════════════════════════════

//! A befogadó a rács FELÜLETÉT a saját színeire festheti: ezek a lap
//! tokenjei (`globals.css`), a kulcs a JSON-ban camelCase, a `<html>`-en a
//! megfelelő CSS-változó lesz belőle. A lista ZÁRT: ismeretlen kulcs hiba,
//! hogy egy elírás ne tűnjön el némán.
//*
//! ÉRTÉKNEK CSAK SZÍN JÖHET, SEMMI MÁS. Hex, egy színfüggvény (`oklch(…)`,
//! `rgb(…)`, `color(srgb …)`…) BEÁGYAZÁS NÉLKÜL, vagy `transparent`. Zárójel a
//! zárójelben nem lehet, így `var()`, `url()`, `calc()` sem — a befogadó nem
//! hivatkozhat a mi változóinkra, és nem tölthet be semmit. A böngésző a
//! beállítás előtt még egyszer rákérdez (`CSS.supports`).
export const EMBED_COLOR_TOKENS = {
  background: "--background",
  foreground: "--foreground",
  card: "--card",
  cardForeground: "--card-foreground",
  popover: "--popover",
  popoverForeground: "--popover-foreground",
  primary: "--primary",
  primaryForeground: "--primary-foreground",
  secondary: "--secondary",
  secondaryForeground: "--secondary-foreground",
  muted: "--muted",
  mutedForeground: "--muted-foreground",
  accent: "--accent",
  accentForeground: "--accent-foreground",
  destructive: "--destructive",
  border: "--border",
  input: "--input",
  ring: "--ring",
} as const;

export type EmbedColorToken = keyof typeof EMBED_COLOR_TOKENS;
export type EmbedColors = Partial<Record<EmbedColorToken, string>>;

export const EMBED_COLOR_MAX = 80;
//* A festés előtti szkript (`appearance.ts`) ugyanezt a két mintát használja.
export const EMBED_COLOR_PATTERN =
  /^(?:#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([a-z0-9.%+\-\s,/]*\)|transparent)$/i;
export const EMBED_RADIUS_PATTERN =
  /^(?:\d{1,2}(?:\.\d{1,3})?)(?:px|rem|em)$|^0$/;
