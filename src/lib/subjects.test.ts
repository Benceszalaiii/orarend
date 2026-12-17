import { describe, expect, test } from "bun:test";
import {
  type ClassEntry,
  classMatchKey,
  filterSubjects,
  findClass,
  findSubject,
  findTeacher,
  foldSearch,
  hoursLabel,
  rankSubjects,
  type SubjectEntry,
  type TeacherEntry,
  weeklyLoad,
} from "./subjects";

const subject = (
  name: string,
  short: string,
  teachers = 1,
  classes = 1,
): SubjectEntry => ({
  name,
  short,
  teachers: Array.from({ length: teachers }, (_, i) => ({
    short: `${short}${i}`,
    name: `${name} tanár ${i}`,
    classes: [],
  })),
  classes: Array.from({ length: classes }, (_, i) => ({
    short: `9${"ABCDE"[i]}`,
    teachers: [],
    hours: [],
  })),
});

describe("keresés", () => {
  const subjects = [subject("Matematika", "mat"), subject("Történelem", "tör")];

  test("ékezet és kisbetű nélkül is talál", () => {
    expect(foldSearch("  Történelem ")).toBe("tortenelem");
    expect(filterSubjects(subjects, "tortenel").map((s) => s.name)).toEqual([
      "Történelem",
    ]);
    expect(filterSubjects(subjects, "MAT").map((s) => s.name)).toEqual([
      "Matematika",
    ]);
    expect(filterSubjects(subjects, "")).toHaveLength(2);
  });

  test("a pontos név megbocsátóan", () => {
    expect(findSubject(subjects, "tortenelem")?.name).toBe("Történelem");
    expect(findSubject(subjects, "torte")).toBeNull();
    expect(findSubject(subjects, " ")).toBeNull();
  });
});

describe("rangsor", () => {
  test("több tanár előre, egyenlőnél több osztály, aztán a név", () => {
    const subjects = [
      subject("Angol", "ang", 1, 1),
      subject("Biológia", "bio", 1, 2),
      subject("Kémia", "kem", 1, 1),
      subject("Matematika", "mat", 2, 0),
    ];
    expect(rankSubjects(subjects).map((s) => s.name)).toEqual([
      "Matematika",
      "Biológia",
      "Angol",
      "Kémia",
    ]);
    //* Az eredeti tömb nem mozdul — az API ábécérendje megmarad.
    expect(subjects.map((s) => s.name)).toEqual([
      "Angol",
      "Biológia",
      "Kémia",
      "Matematika",
    ]);
  });
});

describe("osztály és tanár keresése", () => {
  const classes: ClassEntry[] = [
    { short: "09A", subjects: [] },
    { short: "13.KE", subjects: [] },
  ];
  const teachers: TeacherEntry[] = [
    { short: "BA", name: "Balogh Anna", hours: { a: 1, b: 1 }, classes: [] },
    { short: "ÁA", name: "Ágoston Anett", hours: { a: 1, b: 1 }, classes: [] },
  ];

  test("az osztály jele megbocsátóan", () => {
    expect(classMatchKey(" 09a ")).toBe("9A");
    expect(findClass(classes, "9a")?.short).toBe("09A");
    expect(findClass(classes, "13 ke")?.short).toBe("13.KE");
    expect(findClass(classes, "10A")).toBeNull();
    expect(findClass(classes, "")).toBeNull();
  });

  test("a tanár jele vagy neve, ékezet nélkül is", () => {
    expect(findTeacher(teachers, "ba")?.name).toBe("Balogh Anna");
    expect(findTeacher(teachers, "aa")?.name).toBe("Ágoston Anett");
    expect(findTeacher(teachers, "agoston anett")?.short).toBe("ÁA");
    expect(findTeacher(teachers, "Balogh")).toBeNull();
  });
});

describe("a heti óraszám kiírása", () => {
  test("minden héten ugyanannyi", () => {
    expect(hoursLabel([{ a: 4, b: 4 }])).toEqual({
      value: "4",
      caption: "óra/hét",
      text: "heti 4 óra",
    });
  });

  test("csak az egyik héten", () => {
    expect(hoursLabel([{ a: 0, b: 6 }])).toMatchObject({
      value: "6",
      caption: "csak B héten",
    });
    expect(hoursLabel([{ a: 2, b: 0 }]).caption).toBe("csak A héten");
  });

  test("a két héten más", () => {
    expect(hoursLabel([{ a: 4, b: 2 }])).toMatchObject({
      value: "4 / 2",
      caption: "A / B hét",
      text: "A héten 4, B héten 2 óra",
    });
  });

  test("csoportonként más hetekben, ugyanannyi: kéthetente", () => {
    expect(
      hoursLabel([
        { a: 1, b: 0 },
        { a: 0, b: 1 },
      ]),
    ).toMatchObject({ value: "1", caption: "kéthetente" });
  });

  test("csoportonként más: a tartomány, átlag nélkül", () => {
    const label = hoursLabel([
      { a: 4, b: 3 },
      { a: 3, b: 4 },
    ]);
    expect(label.value).toBe("3–4");
    expect(label.caption).toBe("csoportonként");
    expect(
      hoursLabel([
        { a: 0, b: 6 },
        { a: 3, b: 3 },
      ]).value,
    ).toBe("3–6");
  });

  test("a rendezés a legtöbbet kapó csoport átlaga", () => {
    expect(
      weeklyLoad([
        { a: 0, b: 6 },
        { a: 2, b: 2 },
      ]),
    ).toBe(3);
    expect(weeklyLoad([])).toBe(0);
  });
});
