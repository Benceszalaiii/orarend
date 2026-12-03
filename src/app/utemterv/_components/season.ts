import type { FreeRun } from "@/lib/school-year";

//* ---------------------------------------------------------------------------
//* A SZÜNET ÉVSZAKA
//* ---------------------------------------------------------------------------
//! A SZÍN ITT IS JELENTÉS, NEM DÍSZ (PRODUCT.md, 2. elv). Négy szünet van egy
//! tanévben, és a diák nem „a harmadik kék sávot" keresi, hanem a téli
//! szünetet. Az évszak színe a sávot névvel együtt azonosítja: borostyán az
//! ősz, jégkék a tél, friss zöld a tavasz, napsárga a nyár. A hosszú hétvége
//! és az egyedi szabadnap marad a címer kékjén — az nem évszak, csak szünnap.
//*
//! AZ ÉVSZAKOT A NÉV DÖNTI EL, NEM A DÁTUM. A forrás ráírja a szünetre, hogy
//! „Őszi szünet"; egy novemberi rendkívüli szünet attól még nem ősz-tematikájú
//! esemény, hogy novemberben van.

export type Season = "autumn" | "winter" | "spring" | "summer";

export function seasonOf(run: FreeRun | undefined | null): Season | null {
  if (!run || run.tier !== "break") return null;
  const name = run.name.toLowerCase();
  if (name.startsWith("őszi")) return "autumn";
  if (name.startsWith("téli")) return "winter";
  if (name.startsWith("tavaszi")) return "spring";
  if (name.startsWith("nyári")) return "summer";
  return null;
}

/** A sáv színosztálya: évszak, vagy a címer kékje (`season-none`). */
export function seasonClass(run: FreeRun | undefined | null): string {
  const s = seasonOf(run);
  if (s) return `season-${s}`;
  return run?.tier === "break" ? "season-break" : "season-none";
}

//* Determinisztikus „véletlen" — a részecskék helye a sáv kulcsából jön, így
//* egy újrarajzolás nem kever szét minden levelet.
export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
