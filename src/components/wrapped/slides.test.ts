import { describe, expect, test } from "bun:test";
import { SAMPLE_WRAPPED, shareData } from "./data";
import { FIELDS } from "./fields";
import { buildSlides, shuffledFields } from "./slides";

describe("shuffledFields", () => {
  test("két egymás utáni dia sosem kapja ugyanazt a színt", () => {
    for (let run = 0; run < 500; run++) {
      const out = shuffledFields(12, FIELDS.ink);
      expect(out).toHaveLength(12);
      for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1]);
    }
  });

  test("a zárás előtti dia nem a zárás színe", () => {
    for (let run = 0; run < 500; run++) {
      const out = shuffledFields(12, FIELDS.ink);
      expect(out[11]).not.toBe(FIELDS.ink);
    }
  });

  test("mind a nyolc szín sorra kerül, mielőtt bármelyik ismétlődne", () => {
    for (let run = 0; run < 500; run++) {
      expect(new Set(shuffledFields(12, FIELDS.ink).slice(0, 8)).size).toBe(8);
    }
  });
});

describe("Wrapped bemutató és megosztás", () => {
  test("az első dia megvárja az indítást", () => {
    expect(buildSlides(SAMPLE_WRAPPED)[0].durationMs).toBeNull();
  });
  test("hiányzó adatból nem készül üres dia", () => {
    const sparse = {
      ...SAMPLE_WRAPPED,
      topSubjects: [],
      topTeacher: { ...SAMPLE_WRAPPED.topTeacher, name: "" },
      topRoom: { ...SAMPLE_WRAPPED.topRoom, name: "" },
    };
    const slides = buildSlides(sparse);
    expect(
      slides
        .map((s) => s.id)
        .filter((id) =>
          ["teacher", "room", "top-subject", "top-five"].includes(id),
        ),
    ).toEqual([]);
    expect(slides.some((s) => s.label.includes("undefined"))).toBe(false);
    const two = buildSlides({
      ...sparse,
      topSubjects: SAMPLE_WRAPPED.topSubjects.slice(0, 2),
    });
    expect(two.find((s) => s.id === "top-five")?.label).not.toContain(
      "öt tantárgy",
    );
  });
  test("a név és az osztály csak külön kérésre jelenik meg a képen", () => {
    const clean = shareData(SAMPLE_WRAPPED, false);
    expect(clean.classShort).toBe("");
    expect(clean.topTeacher.name).toBe("");
    expect(shareData(SAMPLE_WRAPPED, true).topTeacher.name).toBe("Példa Péter");
  });
});
