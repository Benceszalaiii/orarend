import { describe, expect, test } from "bun:test";
import {
  bellNow,
  boardDay,
  buildClassBoard,
  classNow,
  classNowKey,
  daySpan,
  isClassBoard,
  upcomingChanges,
} from "./class-board";
import type { RoomBooking, WeekOccupancy } from "./free-rooms";

//! ═══════════════════════════════════════════════════════════════════════════
//! REGRESSZIÓS TESZT — MIÉRT ÉPP EZ
//! ═══════════════════════════════════════════════════════════════════════════
//!  • A CSOPORTBONTÁS KÉT TEREM. Ugyanabban a sávban két kártya, két
//!    teremben: mindkettő az osztály órája, egyik sem nyelheti el a másikat.
//!  • A FÉLIG NYITOTT SÁV. A 8:45-kor végződő óra 8:45-kor már nem fut — a
//!    csempe ekkor a következő termet mutatja, nem a régit.
//!  • A FEJ AZ ÓRÁKBÓL DÖNT, NEM A CSENGŐBŐL. Ha a periódusok este 8-ig
//!    tartanak, de már senkinek nincs órája, a tábla azt mondja: mára vége.
//!  • A TANÁR TÁBLÁJÁN AZ OSZTÁLY IS OTT ÁLL. Ugyanaz az óra két osztálynak
//!    két kártyán: a tanárnál EGY sor, mindkét osztállyal — nem két óra.
//! ═══════════════════════════════════════════════════════════════════════════

const booking = (over: Partial<RoomBooking>): RoomBooking => ({
  dateKey: "2026-12-07",
  dayOfWeek: 1,
  startMin: 480,
  endMin: 525,
  subject: "Matematika",
  subjectShort: "mat",
  classShort: "10B",
  teacher: "",
  teacherShort: "",
  week: "AB",
  ...over,
});

const occupancy = (
  rooms: { short: string; bookings: RoomBooking[] }[],
): WeekOccupancy => ({
  weekStart: "2026-12-07",
  fetchedAt: 1_000,
  days: [
    {
      dateKey: "2026-12-07",
      name: "Hétfő",
      dayOfWeek: 1,
      week: "A",
      teaching: true,
    },
    {
      dateKey: "2026-12-08",
      name: "Kedd",
      dayOfWeek: 2,
      week: "A",
      teaching: true,
    },
  ],
  periods: [
    { number: 1, startMin: 480, endMin: 525 },
    { number: 2, startMin: 535, endMin: 580 },
    { number: 12, startMin: 1140, endMin: 1185 },
  ],
  rooms: rooms.map((r) => ({ ...r, name: r.short })),
  unknown: ["B1"],
});

const board = buildClassBoard(
  occupancy([
    {
      short: "205",
      bookings: [
        booking({}),
        booking({
          startMin: 535,
          endMin: 580,
          subject: "Angol nyelv",
          subjectShort: "ang",
        }),
        booking({ dateKey: "2026-12-08", classShort: "11A, 11B" }),
      ],
    },
    {
      short: "210",
      bookings: [
        booking({
          startMin: 535,
          endMin: 580,
          subject: "Német nyelv",
          subjectShort: "ném",
        }),
        //* Osztály nélküli kártya (értekezlet): nem kerül egyik táblára sem.
        booking({ classShort: "", subject: "Értekezlet" }),
      ],
    },
  ]),
);

describe("buildClassBoard", () => {
  test("osztályonként, időrendben, a bontott sáv mindkét termével", () => {
    expect(Object.keys(board.classes)).toEqual(["10B", "11A", "11B"]);
    expect(board.classes["10B"]).toEqual([
      { d: 0, s: 480, e: 525, k: "mat", n: "Matematika", r: "205" },
      { d: 0, s: 535, e: 580, k: "ang", n: "Angol nyelv", r: "205" },
      { d: 0, s: 535, e: 580, k: "ném", n: "Német nyelv", r: "210" },
    ]);
  });

  test("az összevont óra minden osztály tábláján ott van", () => {
    expect(board.classes["11A"]).toEqual([
      { d: 1, s: 480, e: 525, k: "mat", n: "Matematika", r: "205" },
    ]);
    expect(board.classes["11B"]).toEqual(board.classes["11A"]);
  });

  test("a nem válaszoló termek száma utazik, a nevük nem", () => {
    expect(board.unknownRooms).toBe(1);
    expect(isClassBoard(board)).toBe(true);
    expect(isClassBoard({ classes: {} })).toBe(false);
  });
});

describe("a tanárok táblája", () => {
  const teacherBoard = buildClassBoard(
    occupancy([
      {
        short: "205",
        bookings: [
          booking({ teacherShort: "LM" }),
          //* Ugyanaz az óra a 10C-nek is, külön kártyán.
          booking({ teacherShort: "LM", classShort: "10C" }),
          booking({
            startMin: 535,
            endMin: 580,
            subject: "Angol nyelv",
            subjectShort: "ang",
            teacherShort: "KP, LM",
          }),
        ],
      },
      {
        short: "210",
        bookings: [
          booking({
            classShort: "",
            subject: "Értekezlet",
            subjectShort: "ért",
            teacherShort: "KP",
          }),
        ],
      },
    ]),
  );

  test("a tanár óráin az osztály is ott áll, az összevont kártya egy sor", () => {
    expect(Object.keys(teacherBoard.teachers ?? {})).toEqual(["KP", "LM"]);
    expect(teacherBoard.teachers?.LM).toEqual([
      {
        d: 0,
        s: 480,
        e: 525,
        k: "mat",
        n: "Matematika",
        r: "205",
        c: "10B, 10C",
      },
      { d: 0, s: 535, e: 580, k: "ang", n: "Angol nyelv", r: "205", c: "10B" },
    ]);
  });

  test("a közösen tartott óra mindkét tanárnál, az értekezlet osztály nélkül", () => {
    expect(teacherBoard.teachers?.KP).toEqual([
      { d: 0, s: 480, e: 525, k: "ért", n: "Értekezlet", r: "210", c: "" },
      { d: 0, s: 535, e: 580, k: "ang", n: "Angol nyelv", r: "205", c: "10B" },
    ]);
    //* Az osztály táblája ettől nem változik: a tanár nem kerül rá.
    expect(teacherBoard.classes["10B"]?.[0]).toEqual({
      d: 0,
      s: 480,
      e: 525,
      k: "mat",
      n: "Matematika",
      r: "205",
    });
  });

  test("más osztály = más állapot, a csempe átpörög", () => {
    const lm = teacherBoard.teachers?.LM ?? [];
    expect(classNowKey(classNow(lm, 0, 490))).toBe("in:480:mat@205/10B, 10C");
  });
});

describe("classNow", () => {
  const lessons = board.classes["10B"];

  test("órán: a futó óra és a vége", () => {
    const now = classNow(lessons, 0, 500);
    expect(now).toMatchObject({ kind: "in", from: 480, to: 525 });
  });

  test("a végpercben már a következő termet mutatja", () => {
    const now = classNow(lessons, 0, 525);
    expect(now.kind).toBe("next");
    if (now.kind !== "next") return;
    expect(now.at).toBe(535);
    expect(now.lessons.map((l) => l.r)).toEqual(["205", "210"]);
  });

  test("bontott órán mindkét csoport fut", () => {
    const now = classNow(lessons, 0, 540);
    expect(classNowKey(now)).toBe("in:535:ang@205,ném@210");
  });

  test("az utolsó óra után vége, órátlan napon és ismeretlen napon off", () => {
    expect(classNow(lessons, 0, 600)).toEqual({ kind: "done" });
    expect(classNow(lessons, 1, 500)).toEqual({ kind: "off" });
    expect(classNow(lessons, -1, 500)).toEqual({ kind: "off" });
    expect(classNow(undefined, 0, 500)).toEqual({ kind: "off" });
  });
});

describe("bellNow és daySpan", () => {
  test("első óra előtt, órán, szünetben", () => {
    expect(bellNow(board, 0, 400)).toEqual({
      kind: "before",
      period: 1,
      at: 480,
    });
    expect(bellNow(board, 0, 490)).toEqual({
      kind: "lesson",
      period: 1,
      to: 525,
    });
    expect(bellNow(board, 0, 530)).toEqual({
      kind: "break",
      period: 2,
      at: 535,
    });
  });

  test("ha senkinek nincs már órája, mára vége — az esti periódus ellenére", () => {
    expect(bellNow(board, 0, 600)).toEqual({ kind: "after" });
    expect(bellNow(board, -1, 600)).toEqual({ kind: "off" });
  });

  test("a nap sávja az első órától az utolsóig tart, rovátka a csengetésnél", () => {
    expect(daySpan(board, 0)).toEqual({ from: 480, to: 580, ticks: [535] });
    //* Esti óra a 12. periódusban: a sáv a nappali csengő végén (580) áll meg.
    const evening = buildClassBoard(
      occupancy([
        {
          short: "114",
          bookings: [
            booking({}),
            booking({ startMin: 535, endMin: 580 }),
            booking({ startMin: 1140, endMin: 1185, classShort: "Nagyinet" }),
          ],
        },
      ]),
    );
    expect(daySpan(evening, 0)).toEqual({ from: 480, to: 580, ticks: [535] });
    expect(bellNow(evening, 0, 1150)).toMatchObject({ kind: "lesson" });
    expect(boardDay(board, "2026-12-08")).toBe(1);
    expect(boardDay(board, "2026-12-12")).toBe(-1);
  });
});

describe("upcomingChanges", () => {
  test("a következő kezdések időrendben, osztályonként egy sor", () => {
    const changes = upcomingChanges(board.classes, 0, 500);
    expect(changes.map((c) => [c.at, c.key, c.lesson.r, c.more])).toEqual([
      [535, "10B", "205", 1],
    ]);
  });

  test("ami már elkezdődött vagy a láthatáron túl van, nincs rajta", () => {
    expect(upcomingChanges(board.classes, 0, 535)).toEqual([]);
    expect(upcomingChanges(board.classes, 0, 300, 60)).toEqual([]);
    expect(upcomingChanges(board.classes, -1, 500)).toEqual([]);
  });
});
