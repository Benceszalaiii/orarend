import { describe, expect, test } from "bun:test";
import {
  classGrid,
  initialOf,
  shortTeacherName,
  sortTeachers,
  teacherGrid,
} from "./first-pick";

const s = (short: string, name = short) => ({ short, name });

//* A Jedlikinfo listája 2026-12-06-án, ahogy a forrás adja (rövidítve).
const LIVE = [
  "09A",
  "09B",
  "09C",
  "09D",
  "09E",
  "09KNY",
  "09NY",
  "10A",
  "10B",
  "10C",
  "10D",
  "10E",
  "13A",
  "13C",
  "Nagyinet",
  "Nyolcadikosok",
  "13.KE",
  "14.LE",
].map((c) => s(c));

const labels = (cells: ({ label: string } | null)[]) =>
  cells.map((c) => c?.label ?? null);

describe("classGrid", () => {
  test("öt oszlop, sor = évfolyam, minden cellán a teljes név", () => {
    const grid = classGrid(LIVE);
    expect(grid.columns).toBe(5);
    expect(grid.rows.map((r) => r.year)).toEqual(["9", "10", "13"]);
    expect(labels(grid.rows[0].cells)).toEqual(["9A", "9B", "9C", "9D", "9E"]);
  });

  test("a hiányzó betű üres hely, az oszlop nem csúszik el", () => {
    const thirteen = classGrid(LIVE).rows[2];
    expect(labels(thirteen.cells)).toEqual(["13A", null, "13C", null, null]);
  });

  test("a többi csoport évfolyam szerint, a nevek a végén", () => {
    const { extras } = classGrid(LIVE);
    expect(extras.map((e) => e.label)).toEqual([
      "9KNY",
      "9NY",
      "13KE",
      "14LE",
      "Nagyinet",
      "Nyolcadikosok",
    ]);
    //* A link a forrás saját jelére mutat, nem a kiírt alakra.
    expect(extras[2].subject.short).toBe("13.KE");
  });

  test("a rövid jel egy cella, a hosszú név több", () => {
    const span = Object.fromEntries(
      classGrid(LIVE).extras.map((e) => [e.label, e.span]),
    );
    expect(span["9KNY"]).toBe(1);
    expect(span.Nagyinet).toBe(2);
    expect(span.Nyolcadikosok).toBe(3);
  });

  test("üres lista: üres rács, nem hiba", () => {
    expect(classGrid([])).toEqual({ columns: 3, rows: [], extras: [] });
  });
});

test("sortTeachers: magyar ábécé szerint", () => {
  const sorted = sortTeachers([
    s("ZS", "Zsoldos Péter"),
    s("CS", "Csizmadia Éva"),
    s("CA", "Czakó Ágnes"),
  ]);
  expect(sorted.map((t) => t.short)).toEqual(["CA", "CS", "ZS"]);
});

describe("teacherGrid", () => {
  //* A Jedlikinfo tanárlistája 2026-12-07-én, rövidítve: a diákok elöl állnak.
  const LIST = [
    s("DRKF", "10A Rotter Kristóf Ferdinánd"),
    s("DNB", "11A Nagy Bence"),
    s("AA", "Ágoston Anett"),
    s("BA", "Balogh Anna"),
    s("BB", "Balogh Bence"),
    s("CSP", "Cziczó Csaba Péter"),
    s("CSI", "Csicsay Imrich"),
    s("ET", "Élő Tamás"),
  ];

  test("a diákok a tanárok után, külön", () => {
    const grid = teacherGrid(LIST);
    expect(grid.teachers.map((t) => t.subject.short)).toEqual([
      "AA",
      "BA",
      "BB",
      "CSP",
      "CSI",
      "ET",
    ]);
    expect(grid.students.map((t) => t.label)).toEqual([
      "10A Rotter Kristóf Ferdinánd",
      "11A Nagy Bence",
    ]);
  });

  test("új kezdőbetűnél a cella a betűt viseli, a Cs külön betű", () => {
    const initials = teacherGrid(LIST).teachers.map((t) => t.initial ?? null);
    expect(initials).toEqual(["A", "B", null, "C", "Cs", "E"]);
  });

  test("a kezdőbetű a magyar névsor szerint", () => {
    expect(initialOf("Zsoldos Péter")).toBe("Zs");
    expect(initialOf("Ágoston Anett")).toBe("A");
    expect(initialOf("Őri Gábor")).toBe("Ö");
    expect(initialOf("Dzsida Jenő")).toBe("Dzs");
  });

  test("a sor rövid neve", () => {
    expect(shortTeacherName("Balogh Anna")).toBe("Balogh A.");
    expect(shortTeacherName("Horváth Norbert (1979.04.09.)")).toBe(
      "Horváth N.",
    );
    expect(shortTeacherName("LM")).toBe("LM");
  });
});
