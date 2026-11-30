import type { Metadata } from "next";
import { DocsHeading, DocsShell } from "@/components/docs-shell";
import {
  PALETTE_META,
  PALETTES,
  type Palette,
  paletteSwatchColor,
} from "@/lib/appearance";
import { BUILT_IN_PRESETS } from "@/lib/builtin-presets";

export const metadata: Metadata = {
  title: "Témák - Jedlik Info",
  description:
    "A Jedlik Info megjelenése: világos és sötét mód, hat tantárgyszín-képlet és a beépített Mandarin felület.",
};

//! ═══════════════════════════════════════════════════════════════════════════
//! A TÉMÁK LAPJA — MIT LEHET ÁTÁLLÍTANI, MIELŐTT ÁTÁLLÍTANÁD
//! ═══════════════════════════════════════════════════════════════════════════
//! A Megjelenés menü egy kis buborék: öt pöttyöt mutat palettánként, és csak
//! a választott módban. Ez a lap ugyanazt mutatja KITERÍTVE: minden képletet
//! világos ÉS sötét alapon egyszerre, több tantárggyal, és a beépített
//! felületeket a saját színeikkel.
//*
//! A MINTÁK NEM KÉPEK, HANEM UGYANAZ A KÉPLET, mint a rácson
//! (`paletteSwatchColor` ← `PALETTE_ACCENT`). Ha egy paletta megváltozik, ez a
//! lap magától követi — nincs kézzel karbantartott színlista.
//*
//! A KÉT ALAP RÖGZÍTETT, NEM A LAP TÉMÁJA. Különben a világos módban olvasó
//! nem látná, milyen lesz a paletta este, és fordítva.
//! ═══════════════════════════════════════════════════════════════════════════

//* Valódi tantárgyrövidítések — ugyanaz az elv, mint a menü mintájánál: a
//* diák azt akarja látni, hogy AZ Ő órái mennyire válnak el egymástól.
const SEEDS = [
  "mat",
  "magy",
  "info",
  "tesi",
  "tört",
  "angol",
  "fiz",
  "kém",
  "prog",
  "hálóz",
];

const LIGHT_BASE = "oklch(0.985 0.002 250)";
const DARK_BASE = "oklch(0.19 0.012 255)";

//* Ami a legutóbb került a listába — a lap ezt jelöli „Új"-ként.
const NEW_PALETTE: Palette = "mandarin";

function SwatchRow({ palette, dark }: { palette: Palette; dark: boolean }) {
  return (
    <div
      className="flex items-center gap-1.5 rounded-lg px-3 py-2.5 ring-1 ring-inset ring-border"
      style={{ backgroundColor: dark ? DARK_BASE : LIGHT_BASE }}
    >
      <span
        className="w-12 shrink-0 text-[11px] font-medium"
        style={{
          color: dark ? "oklch(0.78 0.01 250)" : "oklch(0.42 0.01 250)",
        }}
      >
        {dark ? "Sötét" : "Világos"}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {SEEDS.map((seed) => (
          <span
            key={seed}
            title={seed}
            className="size-4 rounded-full"
            style={{
              backgroundColor: paletteSwatchColor(palette, seed, dark),
            }}
          />
        ))}
      </span>
    </div>
  );
}

function PresetSwatch({ colors }: { colors: readonly string[] }) {
  return (
    <span className="flex overflow-hidden rounded-md ring-1 ring-inset ring-border">
      {colors.map((color) => (
        <span
          key={color}
          className="h-8 w-8"
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  );
}

export default function TemakPage() {
  return (
    <DocsShell current="/temak">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Témák
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Milyen színekben láthatod az órarendet, és hol állítod át.
      </p>

      <div className="mt-8 flex flex-col gap-10 text-sm leading-relaxed text-muted-strong">
        <section className="flex flex-col gap-2">
          <DocsHeading page="/temak" id="hol-allitod" />
          <p>
            A fejléc{" "}
            <span className="font-medium text-foreground">Megjelenés</span>{" "}
            menüjében (asztalon az{" "}
            <kbd className="rounded bg-muted px-1 font-sans text-xs">M</kbd>{" "}
            billentyűvel is). A választás ezen az eszközön megmarad; ha be vagy
            lépve, a fiókodhoz is mentődik, és a többi eszközödön is így jelenik
            meg.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/temak" id="vilagos-sotet" />
          <p>
            Három állás: <span className="text-foreground">Rendszer</span> (a
            telefonod vagy géped beállítását követi),{" "}
            <span className="text-foreground">Világos</span> és{" "}
            <span className="text-foreground">Sötét</span>. A tantárgyszínek
            mindkettőben ugyanazok — sötétben fényesebbek, hogy a sötét háttéren
            is elváljanak.
          </p>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <DocsHeading page="/temak" id="tantargyszinek" />
            <p>
              Minden tantárgy a nevéből kapja a színét, ezért ugyanaz a tantárgy
              mindig ugyanolyan színű, akármelyik osztályt nézed. Hat képlet
              közül választhatsz; a minták alatt ugyanaz a tíz tantárgy áll
              mindegyikben.
            </p>
          </div>
          <ul className="flex flex-col gap-5">
            {PALETTES.map((palette) => (
              <li key={palette} className="flex flex-col gap-2">
                <div className="flex items-baseline gap-2">
                  <h3 className="font-semibold text-foreground">
                    {PALETTE_META[palette].label}
                  </h3>
                  {palette === NEW_PALETTE && (
                    <span className="rounded-full bg-muted px-1.5 text-[11px] font-medium text-foreground">
                      Új
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {PALETTE_META[palette].hint}
                  </span>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  <SwatchRow palette={palette} dark={false} />
                  <SwatchRow palette={palette} dark />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <DocsHeading page="/temak" id="felulet" />
            <p>
              A felület a lap háttere, a panelek és a gombok színe — a
              tantárgyszínektől függetlenül. Belépve választható; a beépített
              felületek mellett a tweakcn.com témái közül is.
            </p>
          </div>
          <ul className="flex flex-col gap-4">
            {BUILT_IN_PRESETS.map((preset) => (
              <li
                key={preset.slug}
                className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-inset ring-border"
              >
                <div>
                  <h3 className="font-semibold text-foreground">
                    {preset.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {preset.description}
                  </p>
                </div>
                {preset.swatch && (
                  <div className="flex flex-wrap gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-muted-foreground">
                        Világos
                      </span>
                      <PresetSwatch colors={preset.swatch.light} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] text-muted-foreground">
                        Sötét
                      </span>
                      <PresetSwatch colors={preset.swatch.dark} />
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p>
            A piros „most” jelölés és a Jedlik címerének színei minden felületen
            változatlanok maradnak: ezek jelentést hordoznak, nem díszítést.
          </p>
        </section>
      </div>
    </DocsShell>
  );
}
