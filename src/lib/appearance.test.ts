import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { installBrowser, uninstallBrowser } from "@/test/browser";
import {
  ACCENT_ROLES,
  accentSeedHash,
  appearanceScript,
  applyAppearance,
  DEFAULT_PALETTE,
  DEFAULT_THEME,
  FILL_ROLES,
  generateMandarin,
  inSrgb,
  isPalette,
  isTheme,
  loadPalette,
  loadTheme,
  PALETTE_ACCENT,
  PALETTE_HUE,
  PALETTE_META,
  PALETTE_STORAGE_KEY,
  PALETTES,
  resolveTheme,
  savePalette,
  saveTheme,
  THEME_STORAGE_KEY,
  THEMES,
} from "./appearance";

afterEach(uninstallBrowser);

describe("őrök", () => {
  test("téma és paletta", () => {
    for (const t of THEMES) expect(isTheme(t)).toBe(true);
    for (const p of PALETTES) expect(isPalette(p)).toBe(true);
    expect(isTheme("sepia")).toBe(false);
    expect(isPalette("ciklus ")).toBe(false);
    expect(isTheme(DEFAULT_THEME)).toBe(true);
    expect(isPalette(DEFAULT_PALETTE)).toBe(true);
  });

  test("minden palettának van felirata", () => {
    for (const p of PALETTES) expect(PALETTE_META[p].label).toBeTruthy();
  });
});

describe("resolveTheme", () => {
  test("a konkrét választás önmaga", () => {
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
  });

  test("rendszer: szerveren sötét, böngészőben a média-lekérdezés", () => {
    expect(resolveTheme("system")).toBe("dark");
    installBrowser({ media: { "(prefers-color-scheme: dark)": false } });
    expect(resolveTheme("system")).toBe("light");
    installBrowser({ media: { "(prefers-color-scheme: dark)": true } });
    expect(resolveTheme("system")).toBe("dark");
  });
});

describe("accentSeedHash és a paletták", () => {
  test("determinisztikus, 32 bites előjel nélküli", () => {
    expect(accentSeedHash("")).toBe(0);
    expect(accentSeedHash("a")).toBe(97);
    expect(accentSeedHash("ab")).toBe(97 * 31 + 98);
    const long = accentSeedHash("Digitális kultúra".repeat(20));
    expect(long).toBeGreaterThanOrEqual(0);
    expect(long).toBeLessThan(2 ** 32);
    expect(Number.isInteger(long)).toBe(true);
  });

  test("ugyanaz a mag mindig ugyanazt a színt adja, 0–360 között", () => {
    for (const p of PALETTES) {
      for (const seed of ["mat", "tör", "Fizika", "x"]) {
        const a = PALETTE_ACCENT[p](seed);
        expect(PALETTE_ACCENT[p](seed)).toEqual(a);
        expect(a.h).toBeGreaterThanOrEqual(0);
        expect(a.h).toBeLessThan(360);
        expect(PALETTE_HUE[p](seed)).toBe(a.h);
      }
    }
  });

  test("a régi paletták szorzó és eltolás nélküliek", () => {
    for (const p of ["ciklus", "prizma", "nyugodt"] as const) {
      const a = PALETTE_ACCENT[p]("mat");
      expect(a.c).toBe(1);
      expect(a.l).toBe(0);
    }
  });
});

describe("mandarin — a generált paletta", () => {
  const css = readFileSync(join(import.meta.dir, "../app/globals.css"), "utf8");
  const key = ([l, c]: readonly [number, number]) => `${l}/${c}`;

  test("a szerepkör-lista pontosan a globals.css jelölő szabályai", () => {
    //* `calc(0.62 + var(--acc-l, 0)) calc(0.18 * var(--acc-c, 1))`
    const marks = new Set(
      [
        ...css.matchAll(
          /calc\(([\d.]+) \+ var\(--acc-l, 0\)\)\s+calc\(([\d.]+) \* var\(--acc-c, 1\)\)/g,
        ),
      ].map((m) => `${Number(m[1])}/${Number(m[2])}`),
    );
    expect(new Set(ACCENT_ROLES.map(key))).toEqual(marks);

    //* `oklch(0.335 calc(0.042 * var(--acc-c, 1))` — a halványakat (0,9
    //* fölött) a generátor szándékosan nem nézi.
    const fills = new Set(
      [
        ...css.matchAll(
          /oklch\(([\d.]+) calc\(([\d.]+) \* var\(--acc-c, 1\)\)/g,
        ),
      ]
        .filter((m) => Number(m[1]) < 0.9)
        .map((m) => `${Number(m[1])}/${Number(m[2])}`),
    );
    expect(new Set(FILL_ROLES.map(key))).toEqual(fills);
  });

  test("a globals.css választja a mandarint", () => {
    expect(css).toContain('[data-palette="mandarin"]');
    expect(css).toContain("var(--h-mandarin, 210)");
  });

  const slots = generateMandarin();

  test("tíz rekesz, felváltva a két családból", () => {
    expect(slots).toHaveLength(10);
    slots.forEach((s, i) => {
      const warm = s.h >= 10 && s.h <= 70;
      const iris = s.h >= 255 && s.h <= 325;
      expect(i % 2 === 0 ? warm : iris).toBe(true);
      expect(Math.abs(s.l)).toBeCloseTo(0.035);
    });
  });

  test("minden szerepkörben belefér az sRGB-be", () => {
    for (const { h, c, l } of slots) {
      expect(c).toBeGreaterThan(0.5);
      expect(c).toBeLessThanOrEqual(0.95);
      for (const [L, C] of ACCENT_ROLES)
        expect(inSrgb(L + l, C * c, h)).toBe(true);
      for (const [L, C] of FILL_ROLES) expect(inSrgb(L, C * c, h)).toBe(true);
    }
  });

  test("legalább annyira elválnak, mint a ciklus színei", () => {
    //* OKLab-távolság a világos pöttyön (`.acc-dot`: 0,62 / 0,18).
    const lab = ({ h, c, l }: { h: number; c: number; l: number }) => {
      const r = (h * Math.PI) / 180;
      return [0.62 + l, 0.18 * c * Math.cos(r), 0.18 * c * Math.sin(r)];
    };
    let min = Infinity;
    for (let i = 0; i < slots.length; i++)
      for (let j = i + 1; j < slots.length; j++) {
        const [a, b] = [lab(slots[i]), lab(slots[j])];
        min = Math.min(min, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      }
    expect(min).toBeGreaterThanOrEqual(0.056);
  });
});

describe("tárolás", () => {
  test("oda-vissza, felesleges írás nélkül", () => {
    const b = installBrowser();
    expect(loadTheme()).toBeNull();
    expect(loadPalette()).toBeNull();
    saveTheme("light");
    saveTheme("light");
    savePalette("alkony");
    expect(loadTheme()).toBe("light");
    expect(loadPalette()).toBe("alkony");
    expect(b.events).toHaveLength(2);
  });

  test("ismeretlen tárolt érték: null", () => {
    const b = installBrowser();
    b.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    b.localStorage.setItem(PALETTE_STORAGE_KEY, "neon");
    expect(loadTheme()).toBeNull();
    expect(loadPalette()).toBeNull();
  });

  test("dobó tárhely", () => {
    const b = installBrowser();
    b.localStorage.broken = true;
    expect(loadTheme()).toBeNull();
    expect(loadPalette()).toBeNull();
    expect(() => saveTheme("dark")).not.toThrow();
    expect(() => savePalette("nyar")).not.toThrow();
  });
});

describe("applyAppearance", () => {
  test("szerveren nem dob", () => {
    expect(() => applyAppearance("dark", "ciklus")).not.toThrow();
  });

  test("a <html> osztálya, adatai és color-scheme-je", () => {
    const b = installBrowser({
      media: { "(prefers-color-scheme: dark)": false },
    });
    const root = b.document.documentElement;
    applyAppearance("dark", "prizma");
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.palette).toBe("prizma");
    expect(root.style.colorScheme).toBe("dark");
    applyAppearance("system", "nyar");
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.dataset.theme).toBe("system");
    expect(root.style.colorScheme).toBe("light");
  });
});

describe("appearanceScript", () => {
  //* A festés előtti szkriptet ugyanazon a hamis böngészőn futtatjuk, mint
  //* amit az `applyAppearance` lát — a kettőnek ugyanazt kell eredményeznie.
  function run(storage: Record<string, string>, dark: boolean) {
    const b = installBrowser({
      media: { "(prefers-color-scheme: dark)": dark },
    });
    for (const [k, v] of Object.entries(storage)) b.localStorage.setItem(k, v);
    const g = globalThis as Record<string, unknown>;
    g.matchMedia = b.window.matchMedia;
    try {
      new Function(appearanceScript())();
    } finally {
      delete g.matchMedia;
    }
    return b.document.documentElement;
  }

  test("érvényes szintaxis, dobás nélkül", () => {
    expect(() => new Function(appearanceScript())).not.toThrow();
  });

  test("beágyazva a cím témája erősebb a tároltnál", () => {
    const g = globalThis as Record<string, unknown>;
    g.location = { pathname: "/embed", search: "?class=13C&theme=dark" };
    try {
      const root = run({ [THEME_STORAGE_KEY]: "light" }, false);
      expect(root.classList.contains("dark")).toBe(true);
      expect(root.dataset.theme).toBe("dark");
      g.location = { pathname: "/embed", search: "?theme=auto" };
      expect(run({ [THEME_STORAGE_KEY]: "light" }, true).dataset.theme).toBe(
        "system",
      );
      //* Más lapon a `?theme=` semmit nem jelent.
      g.location = { pathname: "/orarend", search: "?theme=dark" };
      expect(run({ [THEME_STORAGE_KEY]: "light" }, false).dataset.theme).toBe(
        "light",
      );
    } finally {
      delete g.location;
    }
  });

  test("beágyazva a cím palettája és színei festenek, a hibás kimarad", () => {
    const g = globalThis as Record<string, unknown>;
    const colors = JSON.stringify({
      card: "oklch(0.25 0.03 280 / 0.6)",
      border: "#ff7a3d",
      primary: "var(--x)",
      ring: "url(x)",
      bogus: "#000",
    });
    g.location = {
      pathname: "/embed",
      search: `?palette=Mandarin&radius=20px&colors=${encodeURIComponent(colors)}`,
    };
    try {
      const root = run({ [PALETTE_STORAGE_KEY]: "alkony" }, false);
      expect(root.dataset.palette).toBe("mandarin");
      expect(root.style.vars).toEqual({
        "--card": "oklch(0.25 0.03 280 / 0.6)",
        "--border": "#ff7a3d",
        "--radius": "20px",
      });
      //* Hibás JSON: a téma és a paletta attól még érvényes.
      g.location = {
        pathname: "/embed",
        search: "?theme=dark&palette=nyar&colors=%7Bnem-json",
      };
      const broken = run({}, false);
      expect(broken.dataset.theme).toBe("dark");
      expect(broken.dataset.palette).toBe("nyar");
      expect(broken.style.vars).toEqual({});
      //* Más lapon a cím színei semmit nem jelentenek.
      g.location = { pathname: "/orarend", search: "?palette=nyar" };
      expect(run({}, false).dataset.palette).toBe(DEFAULT_PALETTE);
    } finally {
      delete g.location;
    }
  });

  test("tárolt választás alkalmazása", () => {
    const root = run(
      { [THEME_STORAGE_KEY]: "light", [PALETTE_STORAGE_KEY]: "alkony" },
      true,
    );
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.palette).toBe("alkony");
    expect(root.style.colorScheme).toBe("light");
  });

  test("szemét érték: alapértelmezés, a rendszer témájával", () => {
    const root = run(
      { [THEME_STORAGE_KEY]: "x", [PALETTE_STORAGE_KEY]: "y" },
      true,
    );
    expect(root.dataset.theme).toBe(DEFAULT_THEME);
    expect(root.dataset.palette).toBe(DEFAULT_PALETTE);
    expect(root.classList.contains("dark")).toBe(true);
  });
});
