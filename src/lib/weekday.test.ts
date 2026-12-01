import { describe, expect, test } from "bun:test";
import { weekdayName } from "./weekday";

describe("weekdayName", () => {
  test("a hét minden napja a dátumból", () => {
    const week = [
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ].map(weekdayName);
    expect(week).toEqual([
      "Hétfő",
      "Kedd",
      "Szerda",
      "Csütörtök",
      "Péntek",
      "Szombat",
      "Vasárnap",
    ]);
  });

  test("értelmetlen dátumra üres", () => {
    expect(weekdayName("")).toBe("");
    expect(weekdayName("nem-dátum")).toBe("");
  });
});
