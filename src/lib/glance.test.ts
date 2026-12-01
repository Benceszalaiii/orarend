import { describe, expect, test } from "bun:test";
import { day, lesson, PERIODS } from "@/test/fixtures";
import {
  budapestNow,
  buildGlanceData,
  CLIENT_SCRIPT,
  clockLabel,
  dateLabel,
  gridRange,
  jsonForScript,
  renderGlanceDay,
} from "./glance";
import type { TimetableLesson } from "./timetable";
import { resolveDay, upsertPreference } from "./timetable-merge";

const SUBJECT = { short: "09A", name: "09A" };

function weekOf(lessons: TimetableLesson[]) {
  return { periods: PERIODS, lessons, subject: SUBJECT };
}

//* Hétfő: 1. óra egész osztály, 2. óra bontva (A: ital, B: dig), 3. óra
//* dupla matek a 4.-kel.
function monday(): TimetableLesson[] {
  const split = {
    wholeClass: false,
    groupCount: 2,
    startMin: 535,
    endMin: 580,
  };
  return [
    lesson({
      startMin: 480,
      endMin: 525,
      subject: "Magyar",
      subjectShort: "mnyelv",
    }),
    lesson({
      ...split,
      subject: "Informatika",
      subjectShort: "ital",
      group: "A csoport",
      groupColumn: 0,
      teacherShort: "SZG",
    }),
    lesson({
      ...split,
      subject: "Digitális kultúra",
      subjectShort: "dig",
      group: "B csoport",
      groupColumn: 1,
      teacherShort: "BB",
    }),
    lesson({ startMin: 590, endMin: 635, subjectShort: "mat" }),
    lesson({ startMin: 650, endMin: 695, subjectShort: "mat" }),
  ];
}

describe("idő", () => {
  //! A SZERVER UTC-BEN FUT: 23:30 UTC télen már a következő nap Budapesten.
  test("a napot Budapest órája dönti el, nem az UTC", () => {
    const now = budapestNow(new Date("2026-12-01T23:30:00Z"));
    expect(now.dateKey).toBe("2026-12-02");
    expect(now.minutes).toBe(30);
  });

  test("nyári időszámításban két óra az eltérés", () => {
    const now = budapestNow(new Date("2026-06-15T06:10:00Z"));
    expect(now).toEqual({ dateKey: "2026-06-15", minutes: 8 * 60 + 10 });
  });

  test("a napsáv alakja és a rács órája", () => {
    expect(dateLabel("2026-12-01")).toBe("Kedd · 12.01.");
    expect(clockLabel(480)).toBe("08:00");
  });
});

describe("buildGlanceData", () => {
  test("a rács tartománya a hété, az 1–7. sávval — mint az /orarend-en", () => {
    const tuesdayLate = lesson({ dayOfWeek: 2, startMin: 900, endMin: 945 });
    const range = gridRange(weekOf([...monday(), tuesdayLate]));
    expect(range).toEqual({ start: 480 - 6, end: 945 + 6 });
  });

  //! A KULCSNAK BETŰRE EGYEZNIE KELL A `resolveDay`-ÉVEL: a böngésző ezzel
  //! keres a tárolóban, amibe az /orarend írt.
  test("az ütközés kulcsa és választásai a resolveDay-éi", () => {
    const lessons = monday();
    const data = buildGlanceData(weekOf(lessons), day(), "2026-09-14");
    const { conflicts } = resolveDay(lessons, [], PERIODS);
    expect(data.cf.map((c) => c.key)).toEqual(conflicts.map((c) => c.key));
    expect(data.cf[0].ch).toHaveLength(2);
    expect(data.cl.some((c) => c.key === conflicts[0].key)).toBe(true);
  });

  test("a bontott óra tudja a saját felét, az egész osztályé nem", () => {
    const data = buildGlanceData(weekOf(monday()), day(), "2026-09-14");
    const half = Object.fromEntries(data.ids.map((i) => [i.sub, i.half]));
    expect(half).toMatchObject({ mnyelv: null, ital: 0, dig: 1 });
  });

  test("minden órának van csoportja, és a csoport kulcsa illik rá", () => {
    const data = buildGlanceData(weekOf(monday()), day(), "2026-09-14");
    expect(data.les).toHaveLength(5);
    for (const l of data.les) {
      expect(data.cl[l[5]].ids).toContain(l[0]);
    }
  });

  test("egy döntés után a resolveDay ugyanazt rejti el, amit a kulcs mond", () => {
    const lessons = monday();
    const data = buildGlanceData(weekOf(lessons), day(), "2026-09-14");
    const cf = data.cf[0];
    const dig = data.ids.findIndex((i) => i.sub === "dig");
    const chosen = data.ids[dig].id;
    const prefs = upsertPreference([], { clusterKey: cf.key, chosen });
    const resolved = resolveDay(lessons, prefs, PERIODS);
    expect(resolved.lessons.some((l) => l.subjectShort === "ital")).toBe(false);
  });

  test("hétvégén nincs nap — se rács, se óra", () => {
    const data = buildGlanceData(weekOf(monday()), null, "2026-09-19");
    expect(data.noDay).toBe(true);
    expect(data.les).toHaveLength(0);
  });
});

describe("HTML", () => {
  test("a JSON nem zárhatja le a szkriptet", () => {
    const out = jsonForScript({ s: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)).toEqual({
      s: "</script><script>alert(1)</script>",
    });
  });

  test("a böngésző-szkript önmagában is érvényes JavaScript", () => {
    expect(() => new Function(CLIENT_SCRIPT)).not.toThrow();
    //* Kívülről semmit nem hivatkozhat — a szöveggé alakított függvény magában áll.
    expect(CLIENT_SCRIPT).not.toContain("require(");
    expect(CLIENT_SCRIPT).not.toContain("import ");
  });

  test("egyetlen, magában teljes dokumentum, külső erőforrás nélkül", () => {
    const html = renderGlanceDay({
      week: weekOf(monday()),
      day: day(),
      dateKey: "2026-09-14",
      classShort: "09A",
      notes: ["<b>Szalagavató</b>"],
      fetchedAt: "08:05",
    });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).not.toMatch(/<link[^>]+rel="stylesheet"/);
    expect(html).not.toMatch(/<script[^>]+src=/);
    expect(html).toContain('id="gd"');
    expect(html).toContain("&lt;b&gt;Szalagavató&lt;/b&gt;");
    //* Az idősáv a szerveren készül: az 1–7. sáv sorszáma ott van.
    expect(html).toContain("<b>1</b><span>08:00</span>");
    //! EGY KÖRÚTBAN ÁTÉR. A TCP első ablaka ~14 kB: ha a tömörített lap
    //! ennél kisebb, a böngésző egyetlen körút után rajzolhat. (Élesben a
    //! szkript minifikálva is megy, ez itt a felső becslés.)
    expect(Bun.gzipSync(html).length).toBeLessThan(14_000);
  });
});
