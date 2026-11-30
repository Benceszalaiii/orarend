import { describe, expect, test } from "bun:test";
import { day, lesson } from "@/test/fixtures";
import {
  applyEmbedChanges,
  DEFAULT_EMBED_CONFIG,
  EMBED_MAX_CHANGES,
  EMBED_SOURCE,
  mergeEmbedConfig,
  parseEmbedMessage,
  parseEmbedParams,
  publicEmbedLesson,
} from "./embed";
import type { TimetableView } from "./timetable";
import { resolveDay } from "./timetable-merge";

//* Egy kétnapos hét: hétfőn 1–3. óra, kedden egy bontott 2. óra.
function view(): TimetableView {
  return {
    ok: true,
    kind: "class",
    subject: { short: "13C", name: "13.C" },
    weekStart: "2026-09-14",
    days: [
      day({ dateKey: "2026-09-14", dayOfWeek: 1, name: "Hétfő" }),
      day({ dateKey: "2026-09-15", dayOfWeek: 2, name: "Kedd" }),
    ],
    periods: [
      { number: 1, startMin: 480, endMin: 525 },
      { number: 2, startMin: 535, endMin: 580 },
      { number: 3, startMin: 590, endMin: 635 },
    ],
    lessons: [
      lesson({ startMin: 480, endMin: 525 }),
      lesson({ startMin: 535, endMin: 580 }),
      lesson({
        startMin: 590,
        endMin: 635,
        subject: "Fizika",
        subjectShort: "fiz",
      }),
      lesson({
        dateKey: "2026-09-15",
        dayOfWeek: 2,
        startMin: 535,
        endMin: 580,
        subject: "Angol nyelv",
        subjectShort: "ang",
        group: "1. csoport",
        groupColumn: 0,
        groupCount: 2,
        wholeClass: false,
      }),
      lesson({
        dateKey: "2026-09-15",
        dayOfWeek: 2,
        startMin: 535,
        endMin: 580,
        subject: "Német nyelv",
        subjectShort: "nem",
        group: "2. csoport",
        groupColumn: 1,
        groupCount: 2,
        wholeClass: false,
      }),
    ],
    events: [],
    prefs: [],
    persistence: "local",
  };
}

describe("parseEmbedParams", () => {
  test("alapértelmezés üres címnél", () => {
    const { config, errors } = parseEmbedParams(new URLSearchParams());
    expect(config).toEqual(DEFAULT_EMBED_CONFIG);
    expect(errors).toEqual([]);
  });

  test("mindhárom alanyfajta, ugyanazokkal a nevekkel, mint a lap linkjei", () => {
    expect(
      parseEmbedParams(new URLSearchParams("class=13C")).config.subject,
    ).toEqual({ kind: "class", short: "13C" });
    expect(
      parseEmbedParams(new URLSearchParams("teacher=AA")).config.subject,
    ).toEqual({ kind: "teacher", short: "AA" });
    expect(
      parseEmbedParams(new URLSearchParams("classroom=102")).config.subject,
    ).toEqual({ kind: "classroom", short: "102" });
  });

  test("két alany hiba, az első marad", () => {
    const { config, errors } = parseEmbedParams(
      new URLSearchParams("class=13C&teacher=AA"),
    );
    expect(config.subject?.short).toBe("13C");
    expect(errors).toHaveLength(1);
  });

  test("a hét bármelyik napja a hétfőre fordul, a hibás dátum kimarad", () => {
    expect(
      parseEmbedParams(new URLSearchParams("week=2026-09-17")).config.week,
    ).toBe("2026-09-14");
    const bad = parseEmbedParams(new URLSearchParams("week=jövő hét"));
    expect(bad.config.week).toBeNull();
    expect(bad.errors).toHaveLength(1);
  });

  test("téma, kapcsolók, eredet", () => {
    const { config, errors } = parseEmbedParams(
      new URLSearchParams(
        "theme=system&toolbar=0&themePicker=false&origin=https://pelda.hu/oldal?x=1",
      ),
    );
    expect(config.theme).toBe("auto");
    expect(config.toolbar).toBe(false);
    expect(config.themePicker).toBe(false);
    expect(config.origin).toBe("https://pelda.hu");
    expect(errors).toEqual([]);
    expect(
      parseEmbedParams(new URLSearchParams("theme=pink")).errors,
    ).toHaveLength(1);
    expect(
      parseEmbedParams(new URLSearchParams("origin=javascript:alert(1)")).config
        .origin,
    ).toBeNull();
  });

  test("változáslista a címben", () => {
    const changes = JSON.stringify([
      { type: "cancel", match: { date: "2026-09-14", period: 1 } },
    ]);
    const ok = parseEmbedParams(new URLSearchParams({ changes }));
    expect(ok.config.changes).toHaveLength(1);
    const broken = parseEmbedParams(new URLSearchParams({ changes: "[{" }));
    expect(broken.config.changes).toEqual([]);
    expect(broken.errors).toHaveLength(1);
    const invalid = parseEmbedParams(
      new URLSearchParams({
        changes: JSON.stringify([
          { type: "add", date: "2026-09-14", subject: "X" },
        ]),
      }),
    );
    expect(invalid.config.changes).toEqual([]);
    expect(invalid.errors).toHaveLength(1);
  });
});

describe("a befogadó színei", () => {
  function params(query: Record<string, string>) {
    return parseEmbedParams(new URLSearchParams(query));
  }

  test("színek, paletta és lekerekítés a címből", () => {
    const { config, errors } = params({
      colors: JSON.stringify({
        background: "transparent",
        card: "oklch(0.2 0.02 280 / 0.6)",
        border: "#FF7A3D",
        primary: "color(srgb 1 0.47 0.24)",
      }),
      palette: "Mandarin",
      radius: "1.25rem",
    });
    expect(errors).toEqual([]);
    expect(config.colors).toEqual({
      background: "transparent",
      card: "oklch(0.2 0.02 280 / 0.6)",
      border: "#FF7A3D",
      primary: "color(srgb 1 0.47 0.24)",
    });
    expect(config.palette).toBe("mandarin");
    expect(config.radius).toBe("1.25rem");
  });

  test("csak szín jöhet: változó, url, kifejezés, ismeretlen kulcs hiba", () => {
    for (const bad of [
      { card: "var(--primary)" },
      { card: "url(https://x.hu/a.png)" },
      { card: "red; background: url(x)" },
      { card: "rgb(calc(1) 0 0)" },
      { card: "#12" },
      { cardd: "#fff" },
    ]) {
      const { config, errors } = params({ colors: JSON.stringify(bad) });
      expect(config.colors).toEqual({});
      expect(errors[0]).toStartWith("colors:");
    }
    expect(params({ colors: "{nem json" }).errors).toEqual([
      "colors: érvénytelen JSON",
    ]);
  });

  test("hibás paletta és lekerekítés kimarad, a többi érvényes", () => {
    const { config, errors } = params({
      palette: "szivarvany",
      radius: "calc(1px)",
      class: "13C",
    });
    expect(config.palette).toBeNull();
    expect(config.radius).toBeNull();
    expect(config.subject?.short).toBe("13C");
    expect(errors).toHaveLength(2);
  });

  test("üzenetben is, és a lista egészben cserélődik", () => {
    const res = parseEmbedMessage({
      source: EMBED_SOURCE,
      type: "set",
      config: { colors: { card: "#111" }, palette: "nyar" },
    });
    expect(res).toEqual({
      ok: true,
      patch: { colors: { card: "#111" }, palette: "nyar" },
    });
    expect(
      parseEmbedMessage({
        source: EMBED_SOURCE,
        type: "set",
        config: { colors: { card: "expression(alert(1))" } },
      })?.ok,
    ).toBe(false);

    const base = {
      ...DEFAULT_EMBED_CONFIG,
      colors: { card: "#111", border: "#222" },
    };
    expect(mergeEmbedConfig(base, { colors: { card: "#333" } }).colors).toEqual(
      { card: "#333" },
    );
    expect(mergeEmbedConfig(base, { colors: {} }).colors).toEqual({});
    expect(mergeEmbedConfig(base, { theme: "dark" }).colors).toBe(base.colors);
  });
});

describe("parseEmbedMessage", () => {
  test("más szkript üzenete nem nekünk szól", () => {
    expect(parseEmbedMessage("hello")).toBeNull();
    expect(parseEmbedMessage({ type: "set" })).toBeNull();
    expect(parseEmbedMessage(null)).toBeNull();
  });

  test("érvényes beállítás", () => {
    const res = parseEmbedMessage({
      source: EMBED_SOURCE,
      type: "set",
      config: { teacher: "AA", theme: "dark" },
    });
    expect(res).toEqual({ ok: true, patch: { teacher: "AA", theme: "dark" } });
  });

  test("hibás üzenet: ismeretlen típus, két alany, túl sok változás, túl nagy", () => {
    expect(
      parseEmbedMessage({ source: EMBED_SOURCE, type: "boom", config: {} })?.ok,
    ).toBe(false);
    expect(
      parseEmbedMessage({
        source: EMBED_SOURCE,
        type: "set",
        config: { class: "13C", teacher: "AA" },
      })?.ok,
    ).toBe(false);
    const many = Array.from({ length: EMBED_MAX_CHANGES + 1 }, () => ({
      type: "cancel",
      match: { date: "2026-09-14" },
    }));
    expect(
      parseEmbedMessage({
        source: EMBED_SOURCE,
        type: "set",
        config: { changes: many },
      })?.ok,
    ).toBe(false);
    const huge = {
      source: EMBED_SOURCE,
      type: "set",
      config: { class: "x".repeat(70_000) },
    };
    const res = parseEmbedMessage(huge);
    expect(res?.ok).toBe(false);
    expect(res && !res.ok && res.error).toContain("túl nagy");
  });
});

describe("mergeEmbedConfig", () => {
  test("az alany cserélődik, a lista egészben", () => {
    const base = {
      ...DEFAULT_EMBED_CONFIG,
      subject: { kind: "class" as const, short: "13C" },
    };
    const next = mergeEmbedConfig(base, {
      classroom: "102",
      week: "2026-09-16",
      changes: [],
    });
    expect(next.subject).toEqual({ kind: "classroom", short: "102" });
    expect(next.week).toBe("2026-09-14");
    expect(next.theme).toBe("auto");
  });
});

describe("applyEmbedChanges", () => {
  test("üres lista: ugyanaz a nézet", () => {
    const v = view();
    expect(applyEmbedChanges(v, []).view).toBe(v);
  });

  test("elmarad óraszám szerint, a bemenet érintetlen", () => {
    const v = view();
    const { view: out, unmatched } = applyEmbedChanges(v, [
      {
        type: "cancel",
        match: { date: "2026-09-14", period: 2 },
        note: "Tanár beteg",
      },
    ]);
    expect(unmatched).toEqual([]);
    expect(out.lessons[1].embed).toEqual({
      status: "cancelled",
      note: "Tanár beteg",
    });
    expect(out.lessons[0].embed).toBeUndefined();
    expect(v.lessons[1].embed).toBeUndefined();
  });

  test("időpont szerint, az óra közepére mutatva is", () => {
    const { view: out } = applyEmbedChanges(view(), [
      { type: "cancel", match: { date: "2026-09-14", start: "10:00" } },
    ]);
    expect(out.lessons[2].embed?.status).toBe("cancelled");
  });

  test("bontott órán a tárgy dönt, ékezet és kisbetű nélkül is", () => {
    const { view: out } = applyEmbedChanges(view(), [
      {
        type: "update",
        match: { date: "2026-09-15", period: 2, subject: "nemet NYELV" },
        set: { room: "214" },
      },
    ]);
    const [ang, nem] = out.lessons.slice(3);
    expect(ang.embed).toBeUndefined();
    expect(nem.room).toBe("214");
    expect(nem.embed?.status).toBe("changed");
  });

  test("módosításnál az új tárgynév mellől lekerül a régi rövid név", () => {
    const { view: out } = applyEmbedChanges(view(), [
      {
        type: "update",
        match: { date: "2026-09-14", period: 1 },
        set: { subject: "Kémia", teacher: "Kiss Péter" },
      },
    ]);
    expect(out.lessons[0].subject).toBe("Kémia");
    expect(out.lessons[0].subjectShort).toBe("");
    expect(out.lessons[0].teacher).toBe("Kiss Péter");
    expect(out.lessons[0].teacherShort).toBe("");
  });

  test("egész napos elmaradás egy sorban", () => {
    const { view: out } = applyEmbedChanges(view(), [
      { type: "cancel", match: { date: "2026-09-14" } },
    ]);
    expect(
      out.lessons.filter((l) => l.embed?.status === "cancelled"),
    ).toHaveLength(3);
  });

  test("új óra óraszámmal és időponttal", () => {
    const { view: out, unmatched } = applyEmbedChanges(view(), [
      {
        type: "add",
        date: "2026-09-15",
        period: 3,
        subject: "Osztályfőnöki",
        room: "102",
      },
      {
        type: "add",
        date: "2026-09-15",
        start: "14:00",
        end: "15:30",
        subject: "Szakkör",
      },
    ]);
    expect(unmatched).toEqual([]);
    const added = out.lessons.filter((l) => l.embed?.status === "added");
    expect(
      added.map((l) => [l.subject, l.startMin, l.endMin, l.dayOfWeek]),
    ).toEqual([
      ["Osztályfőnöki", 590, 635, 2],
      ["Szakkör", 840, 930, 2],
    ]);
    expect(new Set(added.map((l) => l.key)).size).toBe(2);
  });

  test("erre a hétre szóló, de órát nem találó változás jelentve; más hét csendben kimarad", () => {
    const { view: out, unmatched } = applyEmbedChanges(view(), [
      { type: "cancel", match: { date: "2026-09-14", period: 7 } },
      {
        type: "cancel",
        match: { date: "2026-09-14", period: 1, subject: "Biológia" },
      },
      { type: "cancel", match: { date: "2026-10-05", period: 1 } },
      {
        type: "add",
        date: "2026-09-14",
        start: "10:00",
        end: "09:00",
        subject: "X",
      },
    ]);
    expect(unmatched).toEqual([0, 1, 3]);
    expect(out.lessons.every((l) => !l.embed)).toBe(true);
  });

  test("az elmaradt óra nem olvad össze a szomszédjával egy dupla blokká", () => {
    const { view: out } = applyEmbedChanges(view(), [
      { type: "cancel", match: { date: "2026-09-14", period: 2 } },
    ]);
    const monday = out.lessons.filter((l) => l.dayOfWeek === 1);
    const runs = resolveDay(monday, [], out.periods).runs;
    const mat = runs.filter((r) => r.lesson.subjectShort === "mat");
    expect(mat).toHaveLength(2);
    expect(mat.map((r) => r.lesson.embed?.status ?? "normal")).toEqual([
      "normal",
      "cancelled",
    ]);
  });

  test("a kifelé adott óra nyilvános mezőkből áll", () => {
    const { view: out } = applyEmbedChanges(view(), [
      { type: "cancel", match: { date: "2026-09-14", period: 1 }, note: "x" },
    ]);
    const pub = publicEmbedLesson({
      lesson: out.lessons[0],
      startMin: 480,
      endMin: 525,
      rooms: ["102"],
      lessonCount: 1,
    });
    expect(pub.start).toBe("08:00");
    expect(pub.end).toBe("08:45");
    expect(pub.status).toBe("cancelled");
    expect(pub.note).toBe("x");
    expect("key" in pub).toBe(false);
  });
});
