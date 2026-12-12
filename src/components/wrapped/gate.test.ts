import { describe, expect, test } from "bun:test";
import type { TimetableView } from "@/lib/timetable";
import { clusterKeyOf, lessonIdentity } from "@/lib/timetable-merge";
import { lesson, week } from "@/test/fixtures";
import { gateFromWeek } from "./gate";

function view(over: Partial<TimetableView> = {}): TimetableView {
  return { ...week(), events: [], prefs: [], persistence: "local", ...over };
}

const a = lesson({
  subjectShort: "ang",
  group: "1",
  groupColumn: 0,
  groupCount: 2,
  wholeClass: false,
  teacherShort: "AA",
});
const b = lesson({
  subjectShort: "ném",
  group: "2",
  groupColumn: 1,
  groupCount: 2,
  wholeClass: false,
  teacherShort: "BB",
});

describe("gateFromWeek", () => {
  test("eldöntetlen csoportbontás → zárva, a számukkal", () => {
    expect(gateFromWeek("13C", view({ lessons: [a, b] }), [], null)).toEqual({
      state: "locked",
      classShort: "13C",
      undecided: 1,
    });
  });

  test("minden bontás eldöntve → nyitva", () => {
    const key = clusterKeyOf([lessonIdentity(a), lessonIdentity(b)]);
    const prefs = [{ clusterKey: key, chosen: lessonIdentity(a) }];
    expect(gateFromWeek("13C", view({ lessons: [a, b] }), prefs, null)).toEqual(
      { state: "open", classShort: "13C" },
    );
  });

  test("bontás nélküli hét → nyitva", () => {
    expect(
      gateFromWeek("13C", view({ lessons: [lesson()] }), [], null),
    ).toEqual({ state: "open", classShort: "13C" });
  });
});

test("az alkalmi programmal átfedő tanóra nem zárja le a Wrappedet", () => {
  const event = lesson({
    subject: "Szalagavató próba",
    subjectShort: "Szalagavató",
  });
  expect(
    gateFromWeek("13C", view({ lessons: [a, event] }), [], null).state,
  ).toBe("open");
  expect(
    gateFromWeek("13C", view({ lessons: [a, b, event] }), [], null).state,
  ).toBe("locked");
});
