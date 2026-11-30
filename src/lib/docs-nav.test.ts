import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CHANGELOG, changelogAnchor } from "./changelog";
import { DOCS, docsSection } from "./docs-nav";

//* A lapok forrásából olvassuk ki, mely szakaszcímeket rajzolják. Ha egy lapon
//* új `DocsHeading` áll, ami nincs a térképen, a `docsSection` már renderkor
//* dobna; ez a teszt a FORDÍTOTTJÁT fogja meg: a térképen álló, de a lapról
//* eltűnt szakaszt — amire az oldalsáv halott horgonnyal mutatna.
function headingsIn(page: string): string[] {
  const src = readFileSync(
    join(import.meta.dir, "..", "app", page.slice(1), "page.tsx"),
    "utf8",
  );
  return [...src.matchAll(/<DocsHeading\s+page="([^"]+)"\s+id="([^"]+)"/g)].map(
    (m) => {
      expect(m[1]).toBe(page);
      return m[2];
    },
  );
}

describe("olvasnivalók térképe", () => {
  for (const page of DOCS.filter((p) => p.href !== "/valtozasok")) {
    test(`${page.href}: a lap pontosan a térkép szakaszait rajzolja, sorrendben`, () => {
      expect(headingsIn(page.href)).toEqual(page.sections.map((s) => s.id));
    });
  }

  test("a szakaszok azonosítói lapon belül egyediek", () => {
    for (const page of DOCS) {
      const ids = page.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  test("a változásnapló szakaszai a bejegyzésekből jönnek", () => {
    const changelog = DOCS.find((p) => p.href === "/valtozasok");
    expect(changelog?.sections.map((s) => s.id)).toEqual(
      CHANGELOG.map(changelogAnchor),
    );
  });

  test("ismeretlen szakaszra hangosan hibázik", () => {
    expect(() => docsSection("/temak", "nincs-ilyen")).toThrow();
  });
});
