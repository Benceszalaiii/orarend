import { describe, expect, test } from "bun:test";
import type { RawRoomCard } from "./free-rooms";
import {
  buildSubjectCatalog,
  listOrderName,
  type TemplateSweep,
} from "./subject-catalog";

//! ═══════════════════════════════════════════════════════════════════════════
//! REGRESSZIÓS TESZT — MIÉRT ÉPP EZ
//! ═══════════════════════════════════════════════════════════════════════════
//!  • A NÉV AZ AZONOSÍTÓ, NEM A JEL. A „Matematika" és a „Szakmai matematika"
//!    a forrásban egyaránt `mat` — ha a jel szerint gyűjtenénk, a két tárgy
//!    tanárai egy listába folynának.
//!  • EGY KÁRTYA NEM EGY ÓRA. A dupla óra egy kártya két órán át; a két
//!    csoportra bontott óra két kártya EGY sávban — az osztálynak az egy óra.
//!  • CSOPORTONKÉNT, NEM ÖSSZEADVA. A 10A két programozás-csoportja 5-5 órát
//!    kap; az osztály tárgya 5 órás, nem 10.
//!  • AZ A/B HÉT ÉS A TANÉVSZAKASZ. A csak B hetes óra az A héten nulla; a
//!    forgó gyakorlati csoportok három szakasza nem háromszoros óraszám.
//!  • A SZAKKÖR. Osztály nélküli kártya — a tanára attól még tanítja.
//! ═══════════════════════════════════════════════════════════════════════════

const card = (over: Partial<RawRoomCard>): RawRoomCard => ({
  text: "mat",
  textTitle: "Matematika",
  leftBottom: "CSG",
  leftBottomTitle: "Gézáné Csóka",
  rightBottom: "10A",
  groupName: "10A-Egész osztály",
  week: "AB",
  dayOfWeek: 1,
  fromPeriod: 1,
  periodsCount: 1,
  terms: "111",
  ...over,
});

const sweep = (
  cards: RawRoomCard[],
  over: Partial<TemplateSweep> = {},
): TemplateSweep => ({
  validFrom: "2026-10-12",
  fetchedAt: 1_000,
  rooms: [{ short: "108", cards }],
  unknown: [],
  ...over,
});

describe("buildSubjectCatalog — óraszám", () => {
  test("a dupla óra kettő, ugyanaz a sáv kétszer egy", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({ dayOfWeek: 1, fromPeriod: 1, periodsCount: 2 }),
        card({ dayOfWeek: 3, fromPeriod: 4 }),
        //* Ugyanaz az óra egy másik terem válaszában is — egyszer számít.
        card({ dayOfWeek: 3, fromPeriod: 4 }),
      ]),
    );
    expect(catalog.classes[0].subjects[0].hours).toEqual([{ a: 3, b: 3 }]);
    expect(catalog.teachers[0].hours).toEqual({ a: 3, b: 3 });
  });

  test("a bontott tárgy csoportonként, nem összeadva", () => {
    const prog = (over: Partial<RawRoomCard>) =>
      card({ text: "prog", textTitle: "Programozási alapok", ...over });
    const catalog = buildSubjectCatalog(
      sweep([
        prog({
          leftBottom: "BB",
          leftBottomTitle: "Bence Balogh",
          groupName: "10A-10A A csoport",
          dayOfWeek: 1,
          fromPeriod: 4,
          periodsCount: 2,
        }),
        prog({
          leftBottom: "NL",
          leftBottomTitle: "László Nits",
          groupName: "10A-10A B csoport",
          dayOfWeek: 1,
          fromPeriod: 7,
        }),
        prog({
          leftBottom: "NL",
          leftBottomTitle: "László Nits",
          groupName: "10A-10A B csoport",
          dayOfWeek: 2,
          fromPeriod: 7,
        }),
      ]),
      new Map([
        ["BB", "Balogh Bence"],
        ["NL", "Nits László"],
      ]),
    );
    const subject = catalog.classes[0].subjects[0];
    expect(subject.hours).toEqual([{ a: 2, b: 2 }]);
    //* A tanárlista nevei, vezetéknév szerint rendezve.
    expect(subject.teachers).toEqual([
      { short: "BB", name: "Balogh Bence" },
      { short: "NL", name: "Nits László" },
    ]);
    expect(catalog.subjects[0].classes[0].hours).toEqual([{ a: 2, b: 2 }]);
  });

  test("az eltérő csoportok mind megmaradnak, a nagyobb elöl", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({ groupName: "09A-09A A csoport", week: "A", fromPeriod: 1 }),
        card({ groupName: "09A-09A B csoport", week: "B", fromPeriod: 1 }),
        card({ groupName: "09A-09A B csoport", week: "AB", fromPeriod: 2 }),
      ]),
    );
    expect(catalog.classes[0].subjects[0].hours).toEqual([
      { a: 1, b: 2 },
      { a: 1, b: 0 },
    ]);
  });

  test("csak B héten: az A hét nulla", () => {
    const catalog = buildSubjectCatalog(
      sweep([card({ week: "B", periodsCount: 3 })]),
    );
    expect(catalog.classes[0].subjects[0].hours).toEqual([{ a: 0, b: 3 }]);
  });

  test("a forgó csoportok szakaszai nem adódnak össze", () => {
    const rot = (group: string, terms: string) =>
      card({
        textTitle: "Forgácsolás projekt altantárgy 1",
        text: "fp1",
        rightBottom: "12D",
        groupName: group,
        terms,
        dayOfWeek: 3,
        fromPeriod: 5,
        periodsCount: 2,
      });
    const catalog = buildSubjectCatalog(
      sweep([
        rot("12D-12D 1. csoport", "100"),
        rot("12D-12D 2. csoport", "010"),
        rot("12D-12D 3. csoport", "001"),
      ]),
    );
    expect(catalog.classes[0].subjects[0].hours).toEqual([{ a: 2, b: 2 }]);
    //* A tanárnak is heti 2: mindig csak az egyik csoport van nála.
    expect(catalog.teachers[0].hours).toEqual({ a: 2, b: 2 });
  });

  test("az összevont óra a tanárnak egy óra", () => {
    const catalog = buildSubjectCatalog(
      sweep([card({ rightBottom: "11A" }), card({ rightBottom: "11B" })]),
    );
    const teacher = catalog.teachers[0];
    expect(teacher.hours).toEqual({ a: 1, b: 1 });
    expect(teacher.classes.map((c) => [c.short, c.hours])).toEqual([
      ["11A", { a: 1, b: 1 }],
      ["11B", { a: 1, b: 1 }],
    ]);
  });
});

describe("buildSubjectCatalog — a három lista", () => {
  test("tárgyanként a tanárok és az osztályok, rendezve", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({ rightBottom: "11A" }),
        card({ rightBottom: "09B" }),
        card({
          rightBottom: "10E",
          leftBottom: "AA",
          leftBottomTitle: "Anett Ágoston",
        }),
      ]),
    );
    expect(catalog.subjects).toHaveLength(1);
    const math = catalog.subjects[0];
    expect(math.name).toBe("Matematika");
    expect(math.short).toBe("mat");
    expect(math.teachers.map((t) => t.short)).toEqual(["AA", "CSG"]);
    expect(math.teachers[1].classes).toEqual(["09B", "11A"]);
    expect(math.classes.map((c) => c.short)).toEqual(["09B", "10E", "11A"]);
    expect(math.classes[1].teachers).toEqual(["AA"]);
    expect(catalog.classes.map((c) => c.short)).toEqual(["09B", "10E", "11A"]);
  });

  test("az azonos jelű, de más nevű tárgy külön marad", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({}),
        card({ textTitle: "Szakmai matematika", leftBottom: "BB" }),
      ]),
    );
    expect(catalog.subjects.map((s) => s.name)).toEqual([
      "Matematika",
      "Szakmai matematika",
    ]);
    expect(catalog.subjects[1].teachers.map((t) => t.short)).toEqual(["BB"]);
  });

  test("osztályonként a nagyobb tárgy elöl, aztán a név", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({ textTitle: "Fizika", text: "fiz", fromPeriod: 1 }),
        card({ textTitle: "Angol nyelv", text: "ang", fromPeriod: 2 }),
        card({ fromPeriod: 3 }),
        card({ fromPeriod: 4 }),
      ]),
    );
    expect(catalog.classes[0].subjects.map((s) => s.name)).toEqual([
      "Matematika",
      "Angol nyelv",
      "Fizika",
    ]);
  });

  test("a szakkör tanára osztály nélkül is ott van, a végén", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({
          textTitle: "Tehetséggondozó szakkör",
          text: "tgsz",
          rightBottom: "",
          groupName: "",
          fromPeriod: 8,
        }),
        card({}),
      ]),
    );
    const club = catalog.subjects.find(
      (s) => s.name === "Tehetséggondozó szakkör",
    );
    expect(club?.teachers.map((t) => t.short)).toEqual(["CSG"]);
    expect(club?.teachers[0].classes).toEqual([]);
    expect(club?.classes).toEqual([]);
    //* Az osztályok listáján nincs „üres" osztály.
    expect(catalog.classes.map((c) => c.short)).toEqual(["10A"]);
    expect(catalog.teachers[0].classes.map((c) => c.short)).toEqual([
      "10A",
      "",
    ]);
  });

  test("se tanár, se osztály, se tárgy, se idő: kimarad", () => {
    const catalog = buildSubjectCatalog(
      sweep([
        card({ rightBottom: "", leftBottom: "", leftBottomTitle: "" }),
        card({ textTitle: "", text: "" }),
        card({ fromPeriod: undefined }),
      ]),
    );
    expect(catalog.subjects).toEqual([]);
    expect(catalog.classes).toEqual([]);
    expect(catalog.teachers).toEqual([]);
  });

  test("a seprés adatai változatlanul mennek tovább", () => {
    const catalog = buildSubjectCatalog(
      sweep([card({})], { unknown: ["tor", "102"], fetchedAt: 42 }),
    );
    expect(catalog.validFrom).toBe("2026-10-12");
    expect(catalog.fetchedAt).toBe(42);
    expect(catalog.unknown).toEqual(["102", "tor"]);
  });
});

describe("listOrderName", () => {
  test("a diák neve a tanárlista alakjában, az osztállyal kezdve", () => {
    expect(listOrderName("Árpád 10A Szentgyörgyhegyi-Varga")).toBe(
      "10A Szentgyörgyhegyi-Varga Árpád",
    );
    expect(listOrderName("Bálint 11A Buda")).toBe("11A Buda Bálint");
  });

  test("a tanár neve nem mozdul", () => {
    expect(listOrderName(" Anna  Balogh ")).toBe("Anna Balogh");
    expect(listOrderName("10A Rotter Kristóf")).toBe("10A Rotter Kristóf");
    expect(listOrderName("")).toBe("");
  });
});
