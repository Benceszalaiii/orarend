import {
  EMBED_COLOR_PATTERN,
  EMBED_COLOR_TOKENS,
  EMBED_RADIUS_PATTERN,
} from "./embed-colors";
import { notifyPrefsChanged } from "./prefs-events";

//! ═══════════════════════════════════════════════════════════════════════════
//! A MEGJELENÉS — VILÁGOS/SÖTÉT ÉS A TANTÁRGYSZÍNEK KÉPLETE
//! ═══════════════════════════════════════════════════════════════════════════
//! KÉT FÜGGETLEN TENGELY, EGY HELYEN LEÍRVA. A „téma" a FELÜLETRŐL szól (a lap
//! világos vagy sötét alapon áll), a „paletta" az ADATRÓL (melyik tantárgy
//! milyen színt kap). A kettő szándékosan nem egy beállítás: aki napközben
//! világosban nézi, attól még ugyanazt a tizenkét árnyalatot akarja látni, és
//! aki halkabb színeket kér, attól még maradhat sötétben.
//!
//! MINDKETTŐ A BÖNGÉSZŐBEN LAKIK (`localStorage`), nem cookie-ban és nem a
//! szerveren. Ennek az az ára, hogy a kiszolgáló nem tudja előre, mit fog
//! látni a felhasználó — cserébe viszont a lap MINDEN oldala statikus marad,
//! belépés nélkül is működik, és offline is a helyes témával indul. A
//! villanást a `<head>`-be tett, festés ELŐTT lefutó szkript zárja ki
//! (`components/appearance/appearance-script.tsx`).
//!
//! AMI VISZONT A SZERVEREN DŐL EL: a tweakcn-preset (`lib/theme-presets.ts`).
//! Az belépéshez kötött, mert harmadik féltől jövő CSS-t kell szűrni hozzá —
//! azt nem bízzuk a kliensre.
//! ═══════════════════════════════════════════════════════════════════════════

//! ─── A TÉMA ────────────────────────────────────────────────────────────────

export type Theme = "system" | "light" | "dark";

export const THEMES = ["system", "light", "dark"] as const;

//! AZ ALAPÉRTELMEZÉS A RENDSZERÉ, NEM A MIÉNK. A lap sokáig csak sötét volt (a
//! `<html>`-en kézzel ott ült a `dark` osztály), és ez egy órarendnél nem
//! semleges döntés: reggel, napfényben, a folyosón nézik. Amíg a felhasználó
//! nem mond mást, azt vesszük, amit a készülékén már beállított.
export const DEFAULT_THEME: Theme = "system";

export const THEME_STORAGE_KEY = "orarend:theme:v1";

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme);
}

/** A választás FELOLDVA — ezt viseli a `<html>` a `dark` osztály alakjában. */
export function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") return theme;
  //* Szerveren nincs `matchMedia`; ott a sötét a tartalék, mert a lap eddig is
  //* azon állt — a szkript a böngészőben úgyis felülírja festés előtt.
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

//! ─── A PALETTA ─────────────────────────────────────────────────────────────

export type Palette =
  | "ciklus"
  | "prizma"
  | "nyugodt"
  | "alkony"
  | "nyar"
  | "mandarin";

export const PALETTES = [
  "ciklus",
  "prizma",
  "nyugodt",
  "alkony",
  "nyar",
  "mandarin",
] as const;

//* A `ciklus` az, ami eddig is volt — aki nem nyúl a beállításhoz, annak a lap
//* semmit nem változik.
export const DEFAULT_PALETTE: Palette = "ciklus";

export const PALETTE_STORAGE_KEY = "orarend:palette:v1";

export function isPalette(value: unknown): value is Palette {
  return PALETTES.includes(value as Palette);
}

export const PALETTE_META: Record<Palette, { label: string; hint: string }> = {
  ciklus: {
    label: "Ciklus",
    hint: "Tizenkét kézzel válogatott árnyalat",
  },
  prizma: {
    label: "Prizma",
    hint: "Minden tantárgy saját színt kap",
  },
  nyugodt: {
    label: "Nyugodt",
    hint: "Egyetlen hideg családban marad",
  },
  alkony: {
    label: "Alkony",
    hint: "Tíz árnyalat egyetlen égboltról",
  },
  nyar: {
    label: "Nyár",
    hint: "Dinnyétől a mélyvízig",
  },
  mandarin: {
    label: "Mandarin",
    hint: "Mandarin és írisz, két mélységben",
  },
};

//! ─── A KÖZÖS MAG: A TANTÁRGY SZÁMA ─────────────────────────────────────────
//! MIND AZ ÖT KÉPLET UGYANEBBŐL A SZÁMBÓL INDUL, és ez nem spórolás. Ha
//! palettánként más lenne a szórás, ugyanaz a tantárgy nem csak MÁS színt
//! kapna a váltás után, hanem más SZOMSZÉDOKAT is: ami eddig egyedül állt a
//! napban, az hirtelen összeolvadna a mellette lévővel. Egy mag, öt
//! leképezés — a tantárgyak egymáshoz mért viszonya megmarad.
//*
//* A képlet maga a régi `accentHue`-ból való, változatlanul: `hash * 31 + kód`.
//* Nem kriptográfiai, nem is kell annak lennie — annyi a dolga, hogy rövid,
//* egymáshoz hasonló tantárgyrövidítéseket („mat", „mag") szétszórjon.
export function accentSeedHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

//! ─── 1. CIKLUS — A RÉGI, KÉZZEL VÁLOGATOTT KÖR ─────────────────────────────
//! Nem egyenletes osztás, és pont ez a lényege: az OKLCH körén a sárga-zöld
//! szakasz sokkal gyorsabban vált érzékelt színt, mint a kék, ezért ott
//! sűrűbbek, a kékben ritkábbak a lépések. Egyenletes 30°-os osztásnál a hét
//! fele kékesnek látszana.
const CIKLUS_HUES = [258, 232, 210, 192, 172, 150, 128, 96, 72, 45, 22, 4];

//! ─── 2. PRIZMA — MINDENKINEK SAJÁT SZÍN ────────────────────────────────────
//! A ciklus tizenkét rekesze egy nagy órarendben ELFOGY: tizenhárom tantárgynál
//! biztosan van két egyforma színű, és ha épp egymás mellé esnek, a rács
//! hazudik — a szín itt AZONOSÍTÓ, nem dísz.
//*
//! EZÉRT ITT NINCSENEK REKESZEK. A `137.508` az aranyszög: bármely két
//! egymást követő érték a lehető legtávolabb esik a körön, tehát a szomszédos
//! kivonatok is jól elválnak. A `% 360` után egész fokra kerekítünk — a
//! tizedesnek nincs látható haszna, a HTML-be viszont minden kártyán bekerülne.
//*
//! ÁRA, KIMONDVA: a teljes kör azt is jelenti, hogy a sárga-zöld szakasz is
//! játszik. Ott az OKLCH azonos világossággal telítettebbnek látszik, tehát a
//! rács tarkább lesz, mint a `ciklus`. Aki ezt választja, pont ezt kéri.
const GOLDEN_ANGLE = 137.508;

//! ─── 3. NYUGODT — EGY CSALÁDON BELÜL ───────────────────────────────────────
//! A HARMADIK KÉPLET NEM „MÉG EGY SZÍNSOR", HANEM AZ ELLENKEZŐ IRÁNY. Egy
//! teljes hét kirakva harminc-negyven kártya; tizenkét különböző színárnyalattal
//! a rács tarka mozaik, amin nincs hova pihentetni a szemet. Ez a paletta a
//! lap saját kobaltja körüli hideg sávban marad (türkiz → indigó), és a
//! tantárgyakat ezen belül különbözteti meg.
//*
//! AMIT EZÉRT FELADUNK, AZT MONDJUK KI: nyolc rekesz száz fokon osztozik,
//! tehát két tantárgy színe KÖZELEBB kerül egymáshoz, mint a `ciklus`-ban. Aki
//! a színt azonosításra használja, annak a `prizma` való; ez a paletta azoknak
//! szól, akiknek a szín hangulat, és a nap alakját a helyzet és a felirat adja.
const NYUGODT_HUES = [172, 187, 202, 217, 232, 247, 262, 277];

//! ─── AMIT EGY PALETTA VISSZAAD ─────────────────────────────────────────────
//! SOKÁIG EGY SZÁM VOLT: a fok. A világosságot és a telítettséget a CSS adta
//! hozzá, szerepkörönként fixen — a pötty világosban mindig `oklch(0.62 0.18
//! …)`, akármelyik fokon állt.
//!
//! //! EBBŐL KÉT DOLOG NEM MEGY. Az egyik: a színkör NEM egyformán mély. A
//! //! 0.18-as telítettség 0.62-es világosságon a bíbornál bőven belefér az
//! //! sRGB-be, a türkiznél viszont már a 0.106 a plafon — a böngésző ilyenkor
//! //! némán visszavág, és minden képernyő máshol. A mai három paletta
//! //! szín-szerepkör párjainak negyede-harmada így fut. A másik: két árnyalat
//! //! között a szem csak a fokban lát különbséget, pedig a világosság
//! //! ERŐSEBBEN elválaszt.
//!
//! EZÉRT A KÉPLET MOSTANTÓL HÁRMAT AD: fokot, telítettség-szorzót és
//! világosság-eltolást. A régi három paletta 1-et és 0-t ad — nekik a lapon
//! semmi nem változik, és a HTML-be sem kerül több (lásd `lib/accent.ts`).
export type Accent = { h: number; c: number; l: number };

const plain = (h: number): Accent => ({ h, c: 1, l: 0 });

//! ─── 4. ALKONY — EGY ÍV, NEM A KÖR ─────────────────────────────────────────
//! A NEGYEDIK PALETTA NEM OSZT, HANEM BEJÁR. Tíz árnyalat 250°-tól 46°-ig, a
//! nullán átfordulva: éjkék, indigó, ametiszt, orgona, szilva, málna, rózsa,
//! vörösréz, parázs, borostyán — pontosan az a sorrend, ahogy egy alkonyi ég a
//! zenittől a horizontig változik. Nincs benne sárga és nincs benne zöld: a
//! rács így nem konfetti lesz, hanem egyetlen jelenet.
//*
//* AZ ÍV HELYE MÉRÉS, NEM ÍZLÉS: ez az egyetlen összefüggő szakasz, ahol tíz
//* árnyalat elfér úgy, hogy a tizenkét szerepkör EGYIKÉT SEM kell a böngészőnek
//* visszavágnia. A `c` ezt a fokonként eltérő plafont követi.
//*
//! A `l` KÉT MÉLYSÉGBE RENDEZI A SORT, és ez nem dísz: a szűk ívvel elveszített
//! elválasztást szerzi vissza. Nélküle a legszorosabb pár 0,039-nél lenne (a
//! `ciklus` 0,056-ja alatt), vele 0,054 — vagyis tíz rekesszel is annyit
//! választ el, mint a teljes körre szórt tizenkettő.
const ALKONY: Accent[] = [
  { h: 250, c: 0.8, l: -0.045 }, //* éjkék
  { h: 268, c: 0.74, l: -0.005 }, //* indigó
  { h: 286, c: 0.78, l: -0.04 }, //* ametiszt
  { h: 304, c: 0.84, l: 0 }, //* orgona
  { h: 322, c: 0.9, l: -0.035 }, //* szilva
  { h: 340, c: 0.92, l: 0.005 }, //* málna
  { h: 356, c: 0.9, l: -0.03 }, //* rózsa
  { h: 14, c: 0.84, l: 0.008 }, //* vörösréz
  { h: 30, c: 0.84, l: -0.025 }, //* parázs
  { h: 46, c: 0.8, l: 0.015 }, //* borostyán
];

//! ─── 5. NYÁR — A KÖR MÁSIK FELE ────────────────────────────────────────────
//! AMIT AZ ALKONY MEGHAGY. 8°-tól 226°-ig: dinnye, korall, mandarin, citrom,
//! fűzöld, pálma, menta, lagúna, tenger, mélyvíz. A kettő nem versenyez — a
//! színkört osztják ketté, és egyik sem lép a másik területére.
//*
//! ITT AZ `l` NEM FINOMHANGOLÁS, HANEM A PALETTA GERINCE. A napsárga és a
//! türkiz pont az a két szín, amit a képernyő ezeken a világosságokon a
//! legkevésbé tud: a sárga csak 0,8 fölött telített, a türkiz sehol, és a
//! `.acc-text` 0,5-ös világosságán a tiszta sárgából olívazöld lesz. Ezért ül
//! a citrom és a pálma feljebb, a dinnye pedig lejjebb, ahol a mély korallvörös
//! a legerősebb.
//*
//! AMIT EZÉRT FELADUNK: a szorzók itt szélesebb sávban mozognak (0,53–0,95),
//! mint az `alkony`-nál (0,74–0,95). A tenger egyszerűen nem tud annyi színt
//! adni, mint a dinnye — a víz a valóságban is halkabb, mint a görögdinnye héja.
const NYAR: Accent[] = [
  { h: 8, c: 0.95, l: -0.03 }, //* dinnye
  { h: 30, c: 0.84, l: 0.005 }, //* korall
  { h: 50, c: 0.76, l: 0.03 }, //* mandarin
  { h: 76, c: 0.72, l: 0.055 }, //* citrom
  { h: 104, c: 0.68, l: 0.02 }, //* fűzöld
  { h: 132, c: 0.9, l: 0.045 }, //* pálma
  { h: 154, c: 0.78, l: 0.01 }, //* menta
  { h: 180, c: 0.61, l: 0.045 }, //* lagúna
  { h: 202, c: 0.53, l: 0.01 }, //* tenger
  { h: 226, c: 0.64, l: 0.045 }, //* mélyvíz
];

//! ─── 6. MANDARIN — GENERÁLT, NEM KÉZZEL HANGOLT ────────────────────────────
//! A DOGAREND (a vizsgaremek) VILÁGA, TANTÁRGYSZÍNEKKÉ FORDÍTVA. Ott két
//! színcsalád van: a mandarin (meleg, a terhelés színe) és a Black Iris (a
//! tinta, az éjszaka). Ez a paletta pontosan ezt a kettőt használja, és semmi
//! mást — a Dogarend türkize szándékosan NINCS benne, mert ott a türkiz
//! JELENTÉS („szabad", „rendben"), nem dísz.
//*
//! A HÁROM SZÁMOT NEM TÁBLÁZAT ADJA, HANEM EGY KÉPLET:
//!   1. CSALÁD: a rekeszek felváltva mandarinok és íriszek, tehát két egymást
//!      követő hash-érték mindig KÜLÖN családba esik.
//!   2. FOK: családon belül öt egyenletes lépés az íven (mandarin: 10°–70°,
//!      paradicsomtól a körömvirágig; írisz: 255°–325°, kéktől az orchideáig).
//!   3. MÉLYSÉG: a lépések felváltva világosabbak és sötétebbek (±0,035) — ez a
//!      Dogarend terhelés-skálájának visszhangja (halvány mandarin → parázs), és
//!      ez szerzi vissza az elválasztást, amit a két szűk ív elvesz.
//!   4. TELÍTETTSÉG: a kód KISZÁMOLJA, nem mi tippeljük. Minden rekeszre
//!      felezéses kereséssel megkeresi azt a legnagyobb szorzót, amelynél a
//!      lap ÖSSZES jelölő szerepköre (`ACCENT_ROLES`) belefér az sRGB-be — így
//!      a böngészőnek egyetlen színt sem kell némán visszavágnia, egyik
//!      képernyőn sem.
//*
//! MÉRVE: a legszorosabb pár OKLab-távolsága a világos pöttyön 0,062 — több,
//! mint a `ciklus` 0,056-ja, pedig csak két színcsaládból dolgozik. A
//! `appearance.test.ts` ezt és a tartományt is őrzi.

//! A JELÖLŐ SZEREPKÖRÖK A `globals.css`-BŐL — `[alap-világosság, alap-telítettség]`.
//! Ezekre hat az `--acc-l` és az `--acc-c`. A halvány kitöltéseket (0,9
//! fölötti világosság, a nyomtatásé is) szándékosan kihagyjuk: ott a felület síkja számít, nem
//! a telítettség, és egy alig látható visszavágás a háttérben nem baj. //! Ha
//! a `globals.css` `.acc-*` szabályai változnak, ez a lista is — a teszt
//! összeveti a kettőt.
export const ACCENT_ROLES: readonly (readonly [number, number])[] = [
  [0.72, 0.09], //* .acc-tint keret
  [0.5, 0.062], //* .dark .acc-tint keret
  [0.72, 0.12], //* .acc-tint-strong keret
  [0.6, 0.1], //* .dark .acc-tint-strong keret
  [0.62, 0.18], //* .acc-dot, .acc-break, .acc-glow
  [0.74, 0.15], //* .dark .acc-dot
  [0.5, 0.16], //* .acc-text
  [0.8, 0.13], //* .dark .acc-text
  [0.68, 0.1], //* .acc-break szegély
  [0.8, 0.14], //* .dark .acc-break
  [0.78, 0.09], //* .dark .acc-break szegély
  [0.62, 0.13], //* nyomtatás: .acc-tint-strong keret
  [0.55, 0.18], //* nyomtatás: .acc-dot, .acc-break
  [0.6, 0.1], //* nyomtatás: .acc-break szegély
];

//* Sötét kitöltések: ezekre csak a `--acc-c` hat, a világosság fix.
export const FILL_ROLES: readonly (readonly [number, number])[] = [
  [0.335, 0.042], //* .dark .acc-tint
  [0.4, 0.07], //* .dark .acc-tint-strong
];

/** OKLCH → lineáris sRGB (Björn Ottosson képlete). */
export function oklchToLinearRgb(
  l: number,
  c: number,
  h: number,
): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

export function inSrgb(l: number, c: number, h: number): boolean {
  return oklchToLinearRgb(l, c, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
}

//* Egy fok és mélység mellett a legnagyobb szorzó, ami minden szerepkörben
//* belefér. Lefelé kerekít két tizedesre (a kerekítés sosem vihet ki a
//* tartományból), és 0,95-nél megáll: a teljes telítettség a rácson rikító.
function fitChroma(h: number, l: number): number {
  const fits = (m: number) =>
    ACCENT_ROLES.every(([L, C]) => inSrgb(L + l, C * m, h)) &&
    FILL_ROLES.every(([L, C]) => inSrgb(L, C * m, h));
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return Math.min(0.95, Math.floor(lo * 100) / 100);
}

const MANDARIN_ARCS: readonly (readonly [number, number])[] = [
  [10, 70], //* mandarin: paradicsom → parázs → mandarin → körömvirág
  [255, 325], //* írisz: kék írisz → ibolya → orgona → orchidea
];
const MANDARIN_STEPS = 5;
const MANDARIN_DEPTH = 0.035;

//! MODULBETÖLTÉSKOR EGYSZER GENERÁLÓDIK, nem kártyánként. Tíz rekesz × húsz
//! felezés × tizenhárom szerepkör — a lap első képét nem érinti.
export function generateMandarin(): Accent[] {
  const out: Accent[] = [];
  for (let k = 0; k < MANDARIN_STEPS; k++) {
    const l = k % 2 === 0 ? MANDARIN_DEPTH : -MANDARIN_DEPTH;
    for (const [from, to] of MANDARIN_ARCS) {
      const h = Math.round(from + ((to - from) * k) / (MANDARIN_STEPS - 1));
      out.push({ h, c: fitChroma(h, l), l });
    }
  }
  return out;
}

const MANDARIN = generateMandarin();

/**
 * A hat képlet. Mindegyik ugyanazt a szerződést tartja: ugyanaz a mag MINDIG
 * ugyanazt az árnyalatot adja, hálózat és állapot nélkül.
 */
export const PALETTE_ACCENT: Record<Palette, (seed: string) => Accent> = {
  ciklus: (seed) =>
    plain(CIKLUS_HUES[accentSeedHash(seed) % CIKLUS_HUES.length]),
  prizma: (seed) =>
    plain(Math.round((accentSeedHash(seed) * GOLDEN_ANGLE) % 360)),
  nyugodt: (seed) =>
    plain(NYUGODT_HUES[accentSeedHash(seed) % NYUGODT_HUES.length]),
  alkony: (seed) => ALKONY[accentSeedHash(seed) % ALKONY.length],
  nyar: (seed) => NYAR[accentSeedHash(seed) % NYAR.length],
  mandarin: (seed) => MANDARIN[accentSeedHash(seed) % MANDARIN.length],
};

//! A MINTAPÖTTY SZÍNE — a Megjelenés menü és a `/temak` lap közös képlete.
//! Ugyanaz, mint a `.acc-dot`-é, a szorzóval és az eltolással együtt: ha a
//! minta csak a fokot venné át, az `alkony` és a `nyar` a mintán MÁSNAK
//! látszana, mint a rácson — és pont az a dolga, hogy előre megmutassa.
export function paletteSwatchColor(
  palette: Palette,
  seed: string,
  dark: boolean,
): string {
  const { h, c, l } = PALETTE_ACCENT[palette](seed);
  const lightness = (dark ? 0.74 : 0.62) + l;
  const chroma = (dark ? 0.15 : 0.18) * c;
  return `oklch(${lightness} ${chroma} ${h})`;
}

/**
 * Csak a fok — a CSS-t nem használó fogyasztóknak (`accentHue`). A szorzót és
 * az eltolást ezek nem tudják hova tenni; a fénykamra a maga vásznán amúgy is
 * saját világossággal fest.
 */
export const PALETTE_HUE: Record<Palette, (seed: string) => number> =
  Object.fromEntries(
    PALETTES.map((palette) => [
      palette,
      (seed: string) => PALETTE_ACCENT[palette](seed).h,
    ]),
  ) as Record<Palette, (seed: string) => number>;

//! ─── A TÁROLÓ ──────────────────────────────────────────────────────────────
//! Ugyanaz a minta, mint a `last-view.ts`-ben és az `identity.ts`-ben: ismeretlen
//! érték = nincs érték. A tárolóba kerülhetett régi verzióból származó vagy
//! kézzel írt szöveg; abból nem csinálunk hibát, csak elfelejtjük.

export function loadTheme(): Theme | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function saveTheme(theme: Theme): void {
  try {
    if (window.localStorage.getItem(THEME_STORAGE_KEY) === theme) return;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    notifyPrefsChanged();
  } catch {
    /* privát módban nincs tárhely — a választás a lap bezárásáig él */
  }
}

export function loadPalette(): Palette | null {
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    return isPalette(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function savePalette(palette: Palette): void {
  try {
    if (window.localStorage.getItem(PALETTE_STORAGE_KEY) === palette) return;
    window.localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    notifyPrefsChanged();
  } catch {
    /* ugyanaz: a beállítás nem funkció, nem dobunk tőle hibát */
  }
}

//! ─── A DOKUMENTUMRA ÍRÁS ───────────────────────────────────────────────────
//! EGY HELYEN, MERT HÁROM HÍVÓJA VAN: a festés előtti szkript (szövegként, lásd
//! lentebb), a beállítómenü (azonnali visszajelzés), és a szinkron (amikor a
//! másik készülékről érkezik a választás). Ha bármelyik máshogy írná a
//! `<html>`-t, a három között némán szétcsúszna az állapot.
//*
//* A `dark` OSZTÁLY MARAD A MECHANIZMUS, nem `data-theme`: a Tailwind
//* `dark:` változata (`@custom-variant dark (&:is(.dark *))`) és a `.dark
//* .acc-*` szabályok mind erre néznek. A `data-theme` MELLÉ kerül, és mást
//* mond: nem azt, hogy mi LÁTSZIK, hanem hogy mit VÁLASZTOTT a felhasználó —
//* a menünek erre van szüksége, hogy a „Rendszer" gomb be tudjon jelölődni.

export function applyAppearance(theme: Theme, palette: Palette): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved = resolveTheme(theme);

  root.classList.toggle("dark", resolved === "dark");
  root.dataset.theme = theme;
  root.dataset.palette = palette;
  //! A `color-scheme` NEM DÍSZ: ettől lesz sötét a görgetősáv, a legördülő
  //! lista és minden más, amit a böngésző maga rajzol. Eddig soron belüli
  //! stílusként ült a `<html>`-en (`layout.tsx`), fixen `dark`-on.
  root.style.colorScheme = resolved;
}

//! ─── UGYANEZ, DE SZÖVEGKÉNT ────────────────────────────────────────────────
//! A festés előtti szkript nem importálhat: a `<head>`-ben, a csomag betöltése
//! ELŐTT fut. Ezért itt megismételjük — de nem kézzel bemásolt kulcsokkal,
//! hanem a fenti konstansokból generálva. Ha a kulcs vagy az alapértelmezés
//! változik, ez a szöveg VELE változik.
//*
//* Szándékosan tömör és ES5-es: ez a szkript blokkolja a festést, minden bájt
//* és minden elemzési lépés a lap első képének a késleltetése.
//*
//! A BEÁGYAZOTT RÁCS (`/embed`) TÉMÁJÁT A BEFOGADÓ ADJA (`?theme=`), és az
//! ERŐSEBB a tárolt választásnál — itt kell eldőlnie, különben az iframe előbb
//! a látogató saját témájával villanna fel. A tároló olvasása ezért külön
//! `try`-ban áll: egy idegen oldal keretében a böngésző letilthatja, és attól
//! még a cím témája érvényes.
//*
//! UGYANITT DŐL EL A BEFOGADÓ PALETTÁJA ÉS A SZÍNEI (`?palette=`, `?colors=`,
//! `?radius=`) — ugyanazzal a mintával, mint a szerződésben (`embed-colors.ts`),
//! és csak az ismert kulcsokra. Ami nem felel meg, azt némán kihagyjuk: a
//! hibát a rács jelenti (`error` üzenet), a szkript csak fest.
export function appearanceScript(): string {
  const tokens = JSON.stringify(EMBED_COLOR_TOKENS);
  return [
    "(function(){try{var t,p;",
    `try{var s=localStorage;t=s.getItem(${JSON.stringify(THEME_STORAGE_KEY)});p=s.getItem(${JSON.stringify(PALETTE_STORAGE_KEY)})}catch(e){}`,
    'try{if(location.pathname==="/embed"){var u=new URLSearchParams(location.search),q=u.get("theme");if(q==="auto")q="system";',
    `if(${JSON.stringify(THEMES)}.indexOf(q)>=0)t=q;`,
    `var g=(u.get("palette")||"").toLowerCase();if(${JSON.stringify(PALETTES)}.indexOf(g)>=0)p=g;`,
    `var e=document.documentElement.style,c=JSON.parse(u.get("colors")||"{}"),k=${tokens},x=new RegExp(${JSON.stringify(EMBED_COLOR_PATTERN.source)},"i");`,
    'for(var n in k)if(typeof c[n]==="string"&&x.test(c[n].trim()))e.setProperty(k[n],c[n].trim());',
    `var a=u.get("radius");if(a&&new RegExp(${JSON.stringify(EMBED_RADIUS_PATTERN.source)}).test(a.trim()))e.setProperty("--radius",a.trim())}}catch(e){}`,
    `if(${JSON.stringify(THEMES)}.indexOf(t)<0)t=${JSON.stringify(DEFAULT_THEME)};`,
    `if(${JSON.stringify(PALETTES)}.indexOf(p)<0)p=${JSON.stringify(DEFAULT_PALETTE)};`,
    'var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);',
    "var r=document.documentElement;",
    'r.classList.toggle("dark",d);r.dataset.theme=t;r.dataset.palette=p;',
    'r.style.colorScheme=d?"dark":"light";',
    "}catch(e){}})()",
  ].join("");
}
