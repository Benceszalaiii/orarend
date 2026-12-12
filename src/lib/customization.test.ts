import { describe, expect, test } from "bun:test";
import { lesson } from "@/test/fixtures";
import {
  applyShortcut,
  groupQuestions,
  type SetupDay,
  setupQuestions,
} from "./customization";
import { CLASSIC_DUAL_SCHEDULE } from "./dual-schedule";
import {
  hideIdentity,
  lessonIdentity,
  resolveDay,
  upsertPreference,
} from "./timetable-merge";

function pair(
  code: string,
  subject = code,
  groups = ["A csoport", "B csoport"],
) {
  return groups.map((group, i) =>
    lesson({
      subject,
      subjectShort: code,
      group: `10A-10A ${group}`,
      teacherShort: i ? "BB" : "AA",
      wholeClass: false,
      groupColumn: i,
      groupCount: groups.length,
    }),
  );
}
function day(
  lessons: SetupDay["lessons"],
  over: Partial<SetupDay> = {},
): SetupDay {
  return {
    date: "2026-09-14",
    dayOfWeek: 1,
    week: "B",
    lessons,
    periods: [],
    live: true,
    ...over,
  };
}
const days = [day(pair("prog")), day(pair("dig"))];
describe("optional timetable customization", () => {
  test("A/B shortcuts exclude language, vocational language, math and ambiguous alternatives", () => {
    const questions = setupQuestions(
      [
        ...days,
        day(pair("ang")),
        day(pair("Szang", "Szakmai angol nyelv")),
        day(pair("mat")),
        day([...pair("prog"), pair("web")[0]]),
      ],
      [],
      null,
    );
    const groups = groupQuestions(questions);
    expect(groups.map((g) => g.length)).toEqual([2, 1, 1, 1, 1]);
    expect(questions.slice(2).every((q) => q.shortcut === null)).toBe(true);
  });
  test("specialization, explicit language groups and numbered English stay separate", () => {
    const tracks = [
      "Szoftverfejlesztő - iskolai hét",
      "Informatikai rendszerüzemeltető - iskolai hét",
    ];
    const languages = [
      "idegennyelvi csoport HBD, PZS",
      "idegennyelvi csoport KJ, TSZ",
    ];
    const numbers = ["Angol nyelv 1", "Angol nyelv 2"];
    const groups = groupQuestions(
      setupQuestions(
        [
          day(pair("iot", "IoT", tracks)),
          day(pair("Szang", "Szakmai angol nyelv", languages)),
          day(pair("német", "Német nyelv", languages)),
          day(pair("ang", "Angol nyelv", numbers)),
        ],
        [],
        null,
      ),
    );
    expect(groups.map((g) => g.length)).toEqual([1, 2, 1]);
    expect(groups[0][0].shortcut?.family).toBe("track");
    expect(groups[1][0].shortcut?.sides).toEqual(["HBD · PZS", "KJ · TSZ"]);
  });
  test("a group keeps both compatible lessons opposite a double period", () => {
    const [a, b] = pair("dig");
    const c = pair("prog")[0];
    const d = day([
      a,
      { ...b, endMin: 580 },
      { ...c, startMin: 535, endMin: 580 },
    ]);
    const qs = setupQuestions([d], [], null);
    const next = applyShortcut(qs, 0, [], new Set());
    expect(next?.prefs[0].chosen.split("+")).toEqual([
      lessonIdentity(a),
      lessonIdentity(c),
    ]);
    expect(resolveDay(d.lessons, next?.prefs ?? []).conflicts).toHaveLength(0);
  });
  test("existing selections and unrelated hidden lessons survive a shortcut", () => {
    const qs = setupQuestions(days, [], null);
    const saved = { clusterKey: qs[0].key, chosen: qs[0].answers[1].key };
    const original = hideIdentity([saved], "old||AA");
    const next = applyShortcut(
      setupQuestions(days, original, null),
      0,
      original,
      new Set(),
    );
    expect(next?.prefs.slice(1)).toEqual(original);
    expect(next?.automatic).toEqual(new Set([qs[1].key]));
    expect(
      applyShortcut(
        qs,
        0,
        hideIdentity([], qs[0].answers[0].key),
        new Set(),
      )?.prefs.some((p) => p.clusterKey === qs[0].key),
    ).toBe(false);
  });
  test("changing a shortcut replaces its own answers and respects a manual exception", () => {
    const ds = [...days, day(pair("ita"))];
    const qs = setupQuestions(ds, [], null);
    const first = applyShortcut(qs, 0, [], new Set());
    if (!first) throw Error();
    const manual = { clusterKey: qs[0].key, chosen: qs[0].answers[1].key };
    first.automatic.delete(manual.clusterKey);
    const edited = upsertPreference(first.prefs, manual);
    const changed = applyShortcut(
      setupQuestions(ds, edited, null),
      1,
      edited,
      first.automatic,
    );
    if (!changed) throw Error();
    expect(changed.automatic.has(manual.clusterKey)).toBe(false);
    const back = applyShortcut(
      setupQuestions(ds, changed.prefs, null),
      0,
      changed.prefs,
      changed.automatic,
    );
    expect(back?.prefs).toContainEqual(manual);
    expect(back?.prefs).toHaveLength(3);
  });
  test("dual days and events never become questions, historical splits must repeat on distinct dates", () => {
    const past = day(pair("dig"), { live: false });
    const event = day([
      pair("prog")[0],
      lesson({ subject: "Szalagavató próba" }),
    ]);
    expect(setupQuestions(days, [], CLASSIC_DUAL_SCHEDULE)).toEqual([]);
    expect(setupQuestions([past, past, event], [], null)).toEqual([]);
    const qs = setupQuestions(
      [
        past,
        { ...past, date: "2026-09-21" },
        day(pair("prog"), { upcoming: true }),
      ],
      [],
      null,
    );
    expect(qs.map((q) => [q.current, q.required])).toEqual([
      [true, false],
      [false, false],
    ]);
  });
  test("partially suppressed conflicts only offer lessons still visible", () => {
    const [a, b, c] = pair("mér", "Műszaki mérés", [
      "1. csoport",
      "2. csoport",
      "3. csoport",
    ]);
    const qs = setupQuestions(
      [day([a, b, c])],
      hideIdentity([], lessonIdentity(b)),
      null,
    );
    expect(qs[0].answers.map((a) => a.workshop)).toEqual([
      "1. csoport",
      "3. csoport",
    ]);
    expect(qs[0].shortcut).toBeNull();
  });
});
