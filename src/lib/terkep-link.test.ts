import { describe, expect, test } from "bun:test";
import { roomParts, terkepLink } from "./terkep-link";

const BASE = "https://terkep.example/terkep";

describe("terkepLink", () => {
  test("beállítás nélkül nincs link", () => {
    expect(terkepLink({ to: "214" }, undefined)).toBeNull();
    expect(terkepLink({ to: "214" }, "")).toBeNull();
    expect(terkepLink({ to: "214" }, "   ")).toBeNull();
  });

  test("csak http(s) vagy saját útvonal lehet az alap", () => {
    expect(terkepLink({ to: "214" }, "javascript:alert(1)")).toBeNull();
    expect(terkepLink({ to: "214" }, "//idegen.example/terkep")).toBeNull();
    expect(terkepLink({ to: "214" }, "/terkep")).toBe("/terkep?cel=214");
    expect(terkepLink({ to: "214" }, `${BASE}/`)).toBe(`${BASE}?cel=214`);
  });

  test("cél és indulás", () => {
    expect(terkepLink({ to: "214" }, BASE)).toBe(`${BASE}?cel=214`);
    expect(terkepLink({ from: "102", to: "214" }, BASE)).toBe(
      `${BASE}?cel=214&itt=102`,
    );
  });

  test("teremváltós blokk: a cél az első terem, az indulás az utolsó", () => {
    expect(terkepLink({ from: "102 · 303", to: "T5 · 214" }, BASE)).toBe(
      `${BASE}?cel=T5&itt=303`,
    );
  });

  test("ugyanaz a terem: nincs indulás", () => {
    expect(terkepLink({ from: "214", to: "214" }, BASE)).toBe(
      `${BASE}?cel=214`,
    );
    expect(terkepLink({ from: "Tk", to: "TK" }, BASE)).toBe(`${BASE}?cel=TK`);
  });

  test("terem nélküli óra: nincs link", () => {
    expect(terkepLink({ from: "102", to: "" }, BASE)).toBeNull();
    expect(terkepLink({ to: null }, BASE)).toBeNull();
  });

  test("ékezet és szóköz kódolva", () => {
    expect(terkepLink({ to: "Könyvtár" }, BASE)).toBe(
      `${BASE}?cel=K%C3%B6nyvt%C3%A1r`,
    );
    expect(terkepLink({ to: "119-2" }, `${BASE}?x=1`)).toBe(
      `${BASE}?x=1&cel=119-2`,
    );
  });

  test("roomParts", () => {
    expect(roomParts(" 102 ·  · 303 ")).toEqual(["102", "303"]);
    expect(roomParts(undefined)).toEqual([]);
  });
});
