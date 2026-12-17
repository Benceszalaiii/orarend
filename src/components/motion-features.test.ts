import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

//! A MOTION CSOMAGMÉRETÉNEK ŐRE (JDLK-77, lásd `motion-features.tsx`). Mindkét
//! hiba csendes: a lap működik, csak ~14 kB-tal több JS-t tölt le, vagy egy
//! animáció nem játszódik le. Ezért nem a böngészőre bízzuk, hanem itt fogjuk meg.
const SRC = join(import.meta.dir, "..");

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

const files = sources(SRC).map((path) => ({
  path: path.slice(SRC.length + 1),
  text: readFileSync(path, "utf8"),
}));

describe("motion", () => {
  test("senki nem importál a `motion/react`-ből vagy a `motion` csomagból", () => {
    const offenders = files
      .filter(({ text }) => /from\s+["']motion(\/[^"']*)?["']/.test(text))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  test("a teljes `motion.*` komponens helyett mindenhol `m.*`", () => {
    const offenders = files
      .filter(({ text }) => /<\/?motion\.[a-z]/.test(text))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });

  test("ahol `m.*` rajzolódik, ott a fájl a `MotionFeatures`-t is használja", () => {
    const offenders = files
      .filter(({ text }) => /<m\.[a-z]/.test(text))
      .filter(({ text }) => !text.includes("<MotionFeatures>"))
      .map(({ path }) => path);
    expect(offenders).toEqual([]);
  });
});
