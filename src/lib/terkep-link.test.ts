import { describe, expect, test } from "bun:test";
import {
  previousRoomBefore,
  roomParts,
  terkepLink,
  terkepPageLink,
} from "./terkep-link";

const BASE = "https://terkep.example/terkep";

describe("terkepPageLink", () => {
  test("a folyékony váltó célterem nélkül nyitja meg a beállított térképet", () => {
    expect(terkepPageLink(` ${BASE}/ `)).toBe(BASE);
    expect(terkepPageLink("/terkep")).toBe("/terkep");
    expect(terkepPageLink("")).toBeNull();
    expect(terkepPageLink("/\\idegen.example/terkep")).toBeNull();
    expect(terkepPageLink("https://?cel=214")).toBeNull();
  });
});

describe("terkepLink", () => {
  test("üres beállítás letiltja a linket", () => {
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
    expect(terkepLink({ to: "119-2" }, `${BASE}?x=1#terem`)).toBe(
      `${BASE}?x=1&cel=119-2#terem`,
    );
  });

  test("roomParts", () => {
    expect(roomParts(" 102 ·  · 303 ")).toEqual(["102", "303"]);
    expect(roomParts(undefined)).toEqual([]);
  });
});

describe("previousRoomBefore", () => {
  const runs = [
    { startMin: 480, endMin: 525, rooms: ["102"] },
    { startMin: 535, endMin: 625, rooms: ["102", "303"] },
    { startMin: 635, endMin: 680, rooms: [""] },
    { startMin: 750, endMin: 795, rooms: ["25"] },
  ];

  test("az előtte utoljára véget érő óra utolsó terme", () => {
    //* Teremváltós blokk után ott vagy, ahol a blokk VÉGET ért.
    expect(previousRoomBefore(runs, 750)).toBe("303");
    expect(previousRoomBefore(runs, 535)).toBe("102");
  });

  test("a nap első óráján nincs honnan indulni", () => {
    expect(previousRoomBefore(runs, 480)).toBeNull();
    expect(previousRoomBefore([], 600)).toBeNull();
  });
});
