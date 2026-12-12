import { describe, expect, test } from "bun:test";
import type { TimetableLesson } from "./timetable";
import { clusterKeyOf, lessonIdentity } from "./timetable-merge";
import {
  computeWrapped,
  isMiscLesson,
  teacherNameMap,
  type WrappedYear,
} from "./wrapped-year";

//* Rendes rend: 0. óra 7:10, 1. óra 8:00, utána 45 perces órák.
const NORMAL = [
  { number: 0, startMin: 430, endMin: 475 },
  { number: 1, startMin: 480, endMin: 525 },
  { number: 2, startMin: 535, endMin: 580 },
  { number: 3, startMin: 590, endMin: 635 },
  { number: 4, startMin: 650, endMin: 695 },
];
//* Rövidített nap: 40 perces órák.
const SHORT = [
  { number: 1, startMin: 480, endMin: 520 },
  { number: 2, startMin: 530, endMin: 570 },
  { number: 3, startMin: 580, endMin: 620 },
];

function lesson(
  dayOfWeek: number,
  startMin: number,
  endMin: number,
  subject: string,
  extra: Partial<TimetableLesson> = {},
): TimetableLesson {
  return {
    key: `${dayOfWeek}-${startMin}-${subject}`,
    dateKey: "",
    dayOfWeek,
    startMin,
    endMin,
    subject,
    subjectShort: subject.slice(0, 3),
    teacher: "Tanár Teodóra",
    teacherShort: "TT",
    classShort: "",
    className: "",
    room: "101",
    group: "Egész osztály",
    groupColumn: 0,
    groupCount: 1,
    wholeClass: true,
    week: "AB",
    moved: false,
    kind: "class",
    ...extra,
  };
}

const angolA = lesson(1, 535, 580, "Angol", {
  group: "13C-A",
  groupColumn: 0,
  groupCount: 2,
  wholeClass: false,
  teacherShort: "AA",
  teacher: "Angol Anna",
  room: "201",
});
const nemetB = lesson(1, 535, 580, "Német", {
  group: "13C-B",
  groupColumn: 1,
  groupCount: 2,
  wholeClass: false,
  teacherShort: "NN",
  teacher: "Német Nándor",
  room: "202",
});

const YEAR: WrappedYear = {
  v: 1,
  classShort: "13C",
  schoolYear: "2026/27",
  from: "2026-09-01",
  to: "2026-09-30",
  generatedAt: "",
  earliestBell: 430,
  days: [
    {
      //* Hétfő: dupla matek (szünettel), lyukas 3. óra, csoportbontás a 2.-ban.
      date: "2026-09-07",
      dayOfWeek: 1,
      week: "A",
      periods: NORMAL,
      lessons: [
        lesson(1, 430, 525, "Matematika"),
        angolA,
        nemetB,
        lesson(1, 650, 695, "Matematika"),
      ],
    },
    {
      //* Kedd, rövidített nap: két 40 perces óra.
      date: "2026-09-08",
      dayOfWeek: 2,
      week: "A",
      periods: SHORT,
      lessons: [lesson(2, 480, 520, "Fizika"), lesson(2, 530, 570, "Fizika")],
    },
    {
      //* Szerda — még nem jött el.
      date: "2026-09-09",
      dayOfWeek: 3,
      week: "A",
      periods: NORMAL,
      lessons: [lesson(3, 480, 525, "Fizika")],
    },
  ],
};

const chooseAngol = [
  {
    clusterKey: clusterKeyOf([lessonIdentity(angolA), lessonIdentity(nemetB)]),
    chosen: clusterKeyOf([lessonIdentity(angolA)]),
  },
];

describe("isMiscLesson", () => {
  const card = (subject: string, subjectShort: string) => ({
    subject,
    subjectShort,
  });
  test("az alkalmi programok nem tanórák", () => {
    expect(isMiscLesson(card("Szülői értekezlet", "Szülői értekezlet"))).toBe(
      true,
    );
    expect(isMiscLesson(card("Táncpróba", "Táncpróba"))).toBe(true);
    expect(isMiscLesson(card("Szalagavató próba ", "Szalagavató"))).toBe(true);
    expect(isMiscLesson(card("A függőségeink előadás", "Előadás"))).toBe(true);
    expect(isMiscLesson(card("Bemeneti mérés", "Bemeneti mérés"))).toBe(true);
  });
  test("a rendes óra marad, akkor is, ha a rövid jele a teljes neve", () => {
    expect(isMiscLesson(card("Matematika", "mat"))).toBe(false);
    expect(isMiscLesson(card("Fizika", "Fizika"))).toBe(false);
    expect(isMiscLesson(card("Felvételi felkészítő", "FF"))).toBe(false);
  });
  test("a Wrapped nem számolja bele", () => {
    const year: WrappedYear = {
      ...YEAR,
      days: [
        {
          ...YEAR.days[1],
          lessons: [
            ...YEAR.days[1].lessons,
            lesson(2, 590, 635, "Szülői értekezlet", {
              subjectShort: "Szülői értekezlet",
            }),
          ],
        },
      ],
    };
    const { data } = computeWrapped(year, [], null, "2026-09-30");
    expect(data.totals).toEqual({ lessons: 2, minutes: 80, schoolDays: 1 });
    expect(data.topSubjects.map((s) => s.name)).toEqual(["Fizika"]);
  });
});

describe("computeWrapped", () => {
  test("a diák döntése szerint számol, a percek a csengetésből jönnek", () => {
    const { data, undecidedClusters } = computeWrapped(
      YEAR,
      chooseAngol,
      null,
      "2026-09-08",
    );
    expect(undecidedClusters).toBe(0);
    //* Hétfő: 0., 1. (matek) + 2. (angol) + 4. (matek) = 4 óra, 180 perc.
    //* Kedd: 2 × 40 perc. A szerda még nem számít.
    expect(data.totals).toEqual({ lessons: 6, minutes: 260, schoolDays: 2 });
    //* Matek: 0.+1. óra (2 × 45, a köztük lévő 5 perc szünet nem) + 4. óra.
    expect(data.topSubjects).toEqual([
      { name: "Matematika", lessons: 3, minutes: 135 },
      { name: "Fizika", lessons: 2, minutes: 80 },
      { name: "Angol", lessons: 1, minutes: 45 },
    ]);
    expect(data.topTeacher).toMatchObject({
      name: "Tanár Teodóra",
      lessons: 5,
      minutes: 215,
    });
    expect(data.topRoom).toMatchObject({
      name: "101",
      lessons: 5,
      minutes: 215,
    });
    expect(data.freePeriods).toBe(1);
    expect(data.freeMinutes).toBe(45);
    expect(data.longestDay.minutes).toBe(180);
    expect(data.weekdays.map((d) => d.minutes)).toEqual([180, 80, 0, 0, 0]);
    expect(data.earlyMornings.days).toBe(1);
    expect(data.longestDay).toMatchObject({
      lessons: 4,
      start: "7:10",
      end: "11:35",
    });
    expect(data.longestDay.label).toBe("szeptember 7., hétfő");
    expect(data.weekdays.map((d) => d.lessons)).toEqual([4, 2, 0, 0, 0]);
    //* Az átlaghoz: hány tanítási nap esett az adott hétnapra.
    expect(data.weekdays.map((d) => d.days)).toEqual([1, 1, 0, 0, 0]);
    //* Bent töltött idő: 7:10-től 11:35-ig, a lyukasórával együtt.
    expect(data.longestDay.spanMinutes).toBe(265);
    expect(data.sample).toBe(false);
  });

  test("eldöntetlen bontás: az idő egyszer számít, a toplistába nem kerül", () => {
    const { data, undecidedClusters } = computeWrapped(
      YEAR,
      [],
      null,
      "2026-09-07",
    );
    expect(undecidedClusters).toBe(1);
    expect(data.totals.lessons).toBe(4);
    expect(data.topSubjects.map((s) => s.name)).toEqual(["Matematika"]);
  });

  test("a duális nap órát nem ad, időt igen (alapértelmezés: 8:00–15:00)", () => {
    const { data } = computeWrapped(
      YEAR,
      chooseAngol,
      { A: [2], B: [] },
      "2026-09-08",
    );
    expect(data.totals.schoolDays).toBe(1);
    expect(data.totals.lessons).toBe(4);
    expect(data.topSubjects.some((s) => s.name === "Fizika")).toBe(false);
    expect(data.dual).toEqual({ days: 1, minutes: 420 });
    //* Hétfő 180 perc iskola + kedd 420 perc duális.
    expect(data.totals.minutes).toBe(600);
  });

  test("a duális nap a diák beállított idejével számít", () => {
    const { data } = computeWrapped(
      YEAR,
      chooseAngol,
      { A: [2], B: [], times: { A2: { start: 7 * 60, end: 15 * 60 + 30 } } },
      "2026-09-08",
    );
    expect(data.dual).toEqual({ days: 1, minutes: 510 });
    expect(data.totals.minutes).toBe(180 + 510);
  });

  test("nem duális diáknál nincs duális idő", () => {
    const { data } = computeWrapped(YEAR, chooseAngol, null, "2026-09-08");
    expect(data.dual).toEqual({ days: 0, minutes: 0 });
  });
});

describe("tanárnév sorrendje", () => {
  test("a rövid jel a tanárlista magyar sorrendű nevét adja", () => {
    const names = teacherNameMap([
      { short: "TT", name: "Teodóra Tanár" },
      { short: "HN", name: "Horváth Norbert (1979.04.09.)" },
    ]);
    expect(names.get("HN")).toBe("Horváth Norbert");
    const { data } = computeWrapped(
      YEAR,
      chooseAngol,
      null,
      "2026-09-08",
      names,
    );
    expect(data.topTeacher.name).toBe("Teodóra Tanár");
  });

  test("lista nélkül a fájlban tárolt név marad", () => {
    const { data } = computeWrapped(YEAR, chooseAngol, null, "2026-09-08");
    expect(data.topTeacher.name).toBe("Tanár Teodóra");
  });
});

describe("Wrapped megjelenítés", () => {
  test("a régi exportból sem kerül dátum a névbe, a projektek sorszáma megmarad", () => {
    const year = {
      ...YEAR,
      days: [
        {
          ...YEAR.days[0],
          lessons: [
            lesson(1, 430, 475, "Gépelemek projekt altantárgy 2", {
              teacher: "Példa (1980.01.01.) Péter",
            }),
          ],
        },
      ],
    };
    const { data } = computeWrapped(year, [], null, "2026-12-01");
    expect(data.topTeacher.name).toBe("Példa Péter");
    expect(data.topSubjects[0].name).toBe("Gépelemek projekt 2");
    expect(data.period).toBe("09. 01. – 09. 30.");
    expect(computeWrapped(year, [], null, "2026-09-10").data.period).toBe(
      "09. 01. – 09. 10.",
    );
  });

  test("a nyilvános osztályfájlokban nincs születési dátum", async () => {
    let files = 0;
    for (const file of new Bun.Glob("public/wrapped-data/*.json").scanSync(
      ".",
    )) {
      const year: WrappedYear = await Bun.file(file).json();
      expect(
        year.days.some((day) =>
          day.lessons.some((l) =>
            /\d{4}\.\s*\d{1,2}\.\s*\d{1,2}/.test(l.teacher),
          ),
        ),
      ).toBe(false);
      files++;
    }
    expect(files).toBeGreaterThan(0);
  });
});
