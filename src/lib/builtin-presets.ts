import type { PresetTokens, ThemePreset } from "./theme-presets";

//! ═══════════════════════════════════════════════════════════════════════════
//! BEÉPÍTETT FELÜLETEK — a tweakcn-listán kívül, a saját kódunkban
//! ═══════════════════════════════════════════════════════════════════════════
//! UGYANAZ A CSATORNA, MINT A TWEAKCN-PRESETEKÉ: a „Felület" listában
//! jelennek meg, a felhasználó sorába kerülnek (`User.themePreset`), és a
//! szerver ágyazza be őket (`components/appearance/theme-style.tsx`). A
//! különbség annyi, hogy ezeknek a tokenjei NEM hálózatról jönnek, hanem
//! innen — tehát nincs külső kérés, és nincs mit gyorsítótárazni.
//*
//! //! A SZŰRŐT EZEK IS MEGJÁRJÁK (`getThemePresetTokens`). Nem azért, mert nem
//! //! bízunk magunkban, hanem mert egy közös út a garancia arra, hogy egy
//! //! elírás se nyúlhasson a márkajelekhez vagy a tantárgyszínekhez.
//! ═══════════════════════════════════════════════════════════════════════════

//! ─── MANDARIN — A DOGAREND FELÜLETE ────────────────────────────────────────
//! A vizsgaremek (Dogarend) „Tangerine Under Glass" rendszerének színei, a
//! lap shadcn-tokenjeire fordítva. Világosban mandarinpapír Black Iris
//! tintával; sötétben Black Iris éjszaka, rajta izzó mandarin.
//*
//! KÉT DOLOG MÁSKÉNT, MINT A DOGARENDBEN — és miért:
//!   • A `--card` itt PORCELÁN, nem tömör mandarin. A Dogarendben a kártya a
//!     dolgozat jele; nálunk a `card` minden panel háttere, és egy tömör
//!     mandarin lap minden dobozzal rikító lenne. A porcelán a Dogarend
//!     üveglapjának színe — azt a szerepet tölti be itt is.
//!   • A márkajelek (`--brand` piros „most", a címerkék sáv és jel) maradnak:
//!     a preset ezekhez nem nyúlhat (`BLOCKED_TOKENS`). A piros itt
//!     CSELEKVÉST jelöl, nem témát.
//*
//! A türkiz (Deep Current / Current Glow) csak a fókuszgyűrűn szólal meg —
//! ugyanaz a szabály, mint ott: a türkiz jelentés, nem dísz.
const INK = "oklch(0.141 0.024 282.9)"; //* Black Iris
const PAPER = "oklch(0.967 0.018 48.5)"; //* Tangerine 50
const PEACH_WASH = "oklch(0.935 0.036 48.3)";
const PORCELAIN = "oklch(0.983 0.009 52.1)";
const TANGERINE = "oklch(0.735 0.168 40.2)";
const MOON = "oklch(0.945 0.011 286.2)"; //* Moon Paper
const IRIS_PANEL = "oklch(0.197 0.022 284.2)";
const IRIS_RAISED = "oklch(0.234 0.029 284)";

const MANDARIN_TOKENS: PresetTokens = {
  base: { radius: "1.25rem" },
  light: {
    background: PAPER,
    foreground: INK,
    card: PORCELAIN,
    "card-foreground": INK,
    popover: PORCELAIN,
    "popover-foreground": INK,
    primary: INK,
    "primary-foreground": PAPER,
    secondary: PEACH_WASH,
    "secondary-foreground": INK,
    muted: PEACH_WASH,
    "muted-foreground": "oklch(0.432 0.034 284.9)", //* Slate Iris, 7,3:1
    accent: PEACH_WASH,
    "accent-foreground": INK,
    destructive: "oklch(0.501 0.178 28.7)", //* Signal Red
    "destructive-foreground": PORCELAIN,
    border: "oklch(0.141 0.024 282.9 / 14%)",
    input: "oklch(0.141 0.024 282.9 / 22%)",
    ring: "oklch(0.481 0.081 219.8)", //* Deep Current
    "chart-1": TANGERINE,
    "chart-2": "oklch(0.481 0.081 219.8)",
    "chart-3": "oklch(0.636 0.159 38.7)", //* Ember
    "chart-4": "oklch(0.432 0.034 284.9)",
    "chart-5": "oklch(0.866 0.078 46.6)", //* Tangerine Soft
  },
  dark: {
    background: INK,
    foreground: MOON,
    card: IRIS_PANEL,
    "card-foreground": MOON,
    popover: IRIS_RAISED,
    "popover-foreground": MOON,
    primary: TANGERINE,
    "primary-foreground": INK,
    secondary: IRIS_PANEL,
    "secondary-foreground": MOON,
    muted: IRIS_PANEL,
    "muted-foreground": "oklch(0.695 0.039 285.3)", //* Iris Mist, 7,3:1
    accent: IRIS_RAISED,
    "accent-foreground": MOON,
    destructive: "oklch(0.7 0.17 22)", //* Signal Red Night
    "destructive-foreground": INK,
    border: "oklch(0.793 0.032 285.6 / 12%)",
    input: "oklch(0.793 0.032 285.6 / 18%)",
    ring: "oklch(0.744 0.093 215.4)", //* Current Glow
    "chart-1": TANGERINE,
    "chart-2": "oklch(0.744 0.093 215.4)",
    "chart-3": "oklch(0.427 0.096 40.6)", //* Ember Deep
    "chart-4": "oklch(0.695 0.039 285.3)",
    "chart-5": "oklch(0.636 0.159 38.7)",
  },
};

type BuiltInPreset = ThemePreset & { tokens: PresetTokens };

//! A SLUG ELŐTAGJA (`jedlik-`) a tweakcn-névtértől választja el: ha ott
//! valaha lenne egy „mandarin" nevű preset, az nem ütközhet a mienkkel.
export const BUILT_IN_PRESETS: readonly BuiltInPreset[] = [
  {
    slug: "jedlik-mandarin",
    title: "Mandarin",
    description: "Mandarinpapír, Black Iris tinta",
    swatch: {
      light: [PAPER, INK, TANGERINE, PEACH_WASH],
      dark: [INK, TANGERINE, IRIS_RAISED, MOON],
    },
    tokens: MANDARIN_TOKENS,
  },
];

export function builtInPreset(slug: string): BuiltInPreset | undefined {
  return BUILT_IN_PRESETS.find((p) => p.slug === slug);
}

/** A választó listájához — a tokenek nélkül, mert azok a kliensnek nem kellenek. */
export function builtInPresetList(): ThemePreset[] {
  return BUILT_IN_PRESETS.map(({ tokens: _tokens, ...preset }) => preset);
}
