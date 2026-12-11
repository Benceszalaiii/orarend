import { describe, expect, test } from "bun:test";
import { FIELDS } from "./fields";
import { shuffledFields } from "./slides";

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
