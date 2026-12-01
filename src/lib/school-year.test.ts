import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { addDaysKey, dateFromKey } from "@/components/timetable/shared";
import type { SchoolDayPlan } from "./school-calendar";
import {
  breakNameOf,
  buildSchoolYear,
  loadSchoolYear,
  schoolYearLabel,
  schoolYearMonths,
  schoolYearOf,
  splitNote,
  yearNow,
} from "./school-year";

//* Egy tanév napjai: hétköznap tanítás, hétvégén nem — a kivételeket a teszt
//* írja felül. Az A/B hét itt mindig „A", a csengetés az 1-es.
function plainYear(
  startYear: number,
  overrides: Record<string, Partial<SchoolDayPlan>> = {},
): SchoolDayPlan[] {
  const out: SchoolDayPlan[] = [];
  for (
    let key = `${startYear}-09-01`;
    key <= `${startYear + 1}-08-31`;
    key = addDaysKey(key, 1)
  ) {
    const dow = (dateFromKey(key).getDay() + 6) % 7;
    const teaching = dow < 5;
    out.push({
      dateKey: key,
      teaching,
      ringSystemId: teaching ? 1 : null,
      week: teaching ? "A" : "",
      notes: [],
      ...overrides[key],
    });
  }
  return out;
}

function off(notes: string[] = []): Partial<SchoolDayPlan> {
  return { teaching: false, ringSystemId: null, week: "", notes };
}

describe("a tanév határai", () => {
  test("szeptember 1-jén fordul", () => {
    expect(schoolYearOf("2026-09-01")).toBe(2026);
    expect(schoolYearOf("2026-08-31")).toBe(2025);
    expect(schoolYearOf("2027-01-15")).toBe(2026);
    expect(schoolYearLabel(2026)).toBe("2026/27");
    expect(schoolYearLabel(2099)).toBe("2099/00");
  });

  test("szeptembertől augusztusig, a fordulón évet vált", () => {
    const months = schoolYearMonths(2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ year: 2026, month: 9 });
    expect(months[3]).toEqual({ year: 2026, month: 12 });
    expect(months[4]).toEqual({ year: 2027, month: 1 });
    expect(months[11]).toEqual({ year: 2027, month: 8 });
  });
});

describe("breakNameOf", () => {
  test("csak a teljes „… szünet” sor név", () => {
    expect(breakNameOf("Őszi szünet")).toBe("Őszi szünet");
    expect(breakNameOf("TÉLI SZÜNET")).toBe("Téli szünet");
    expect(breakNameOf("Tavaszi szünet.")).toBe("Tavaszi szünet");
    expect(breakNameOf("Szünet előtti utolsó tanítási nap.")).toBeNull();
    expect(breakNameOf("Tavaszi szünet előtti utolsó nap.")).toBeNull();
    expect(breakNameOf("10:35 Nőnapi ünnepség, nagyszünet (110)")).toBeNull();
  });
});

describe("buildSchoolYear", () => {
  test("a szünetet a szegélyező hétvégékkel együtt egy szakasznak veszi", () => {
    //* 2026. okt. 23. péntek – nov. 1. vasárnap: a valódi őszi szünet alakja.
    const overrides: Record<string, Partial<SchoolDayPlan>> = {
      "2026-10-23": off(["Nemzeti ünnep: 1956", "Őszi szünet"]),
    };
    for (const k of [
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
    ]) {
      overrides[k] = off(["Őszi szünet"]);
    }
    const year = buildSchoolYear(2026, plainYear(2026, overrides));
    const autumn = year.runs.find((r) => r.name === "Őszi szünet");
    expect(autumn).toMatchObject({
      start: "2026-10-23",
      end: "2026-11-01",
      length: 10,
      weekdays: 6,
      tier: "break",
    });
    expect(year.byDate.get("2026-10-24")?.kind).toBe("free");
    expect(year.byDate.get("2026-10-24")?.runId).toBe(autumn?.id ?? -1);
    //* A sima hétvége nem szakasz.
    expect(year.byDate.get("2026-10-17")?.kind).toBe("weekend");
    expect(year.byDate.get("2026-10-17")?.runId).toBeNull();
  });

  test("egy pénteki szabadnap hosszú hétvége, egy keddi egy nap", () => {
    const year = buildSchoolYear(
      2026,
      plainYear(2026, {
        "2026-09-18": off(["Tantestületi kirándulás"]),
        "2026-11-10": off(["Nemzeti ünnep: valami"]),
      }),
    );
    expect(year.runs.find((r) => r.start === "2026-09-18")).toMatchObject({
      end: "2026-09-20",
      name: "Hosszú hétvége",
      reason: "Tantestületi kirándulás",
      tier: "long",
    });
    expect(year.runs.find((r) => r.start === "2026-11-10")).toMatchObject({
      length: 1,
      name: "Nemzeti ünnep",
      tier: "day",
    });
  });

  test("a névtelen nyár is nyári szünet", () => {
    const overrides: Record<string, Partial<SchoolDayPlan>> = {};
    for (let k = "2027-06-16"; k <= "2027-08-31"; k = addDaysKey(k, 1)) {
      overrides[k] = off(
        k === "2027-07-02" ? ["10:00 Tanévzáró értekezlet"] : [],
      );
    }
    const year = buildSchoolYear(2026, plainYear(2026, overrides));
    const summer = year.runs.at(-1);
    expect(summer).toMatchObject({
      start: "2027-06-16",
      end: "2027-08-31",
      name: "Nyári szünet",
      tier: "break",
    });
  });

  test("a hét hossza és betűje, rövidített nap a szokásostól eltérő renden", () => {
    const year = buildSchoolYear(
      2026,
      plainYear(2026, {
        "2026-09-18": off(),
        "2026-09-16": { ringSystemId: 3, week: "B" },
      }),
    );
    const week = year.weeks.get("2026-09-14");
    expect(week).toMatchObject({ teaching: 4, letter: "A", partial: false });
    expect(year.byDate.get("2026-09-16")?.shortened).toBe(true);
    expect(year.byDate.get("2026-09-15")?.shortened).toBe(false);
  });

  test("az elbukott hónap napjai ismeretlenek, nem szabadok", () => {
    const plans = plainYear(2026).filter(
      (p) => !p.dateKey.startsWith("2026-11"),
    );
    const year = buildSchoolYear(2026, plans, ["2026-11"]);
    expect(year.byDate.get("2026-11-10")?.kind).toBe("unknown");
    expect(year.runs.some((r) => r.start.startsWith("2026-11"))).toBe(false);
    expect(year.weeks.get("2026-11-09")?.partial).toBe(true);
    expect(year.missingMonths).toEqual(["2026-11"]);
  });
});

describe("yearNow", () => {
  const overrides: Record<string, Partial<SchoolDayPlan>> = {
    "2026-09-18": off(),
  };
  for (const k of [
    "2026-10-26",
    "2026-10-27",
    "2026-10-28",
    "2026-10-29",
    "2026-10-30",
  ]) {
    overrides[k] = off(["Őszi szünet"]);
  }
  const year = buildSchoolYear(2026, plainYear(2026, overrides));

  test("a következő szünet és a tanítási napok odáig", () => {
    const now = yearNow(year, "2026-10-19");
    expect(now.current).toBeNull();
    expect(now.nextBreak?.name).toBe("Őszi szünet");
    //* okt. 19–23: öt tanítási nap, a mai is.
    expect(now.teachingUntilBreak).toBe(5);
  });

  test("szünet közben a jelenlegi szakasz", () => {
    const now = yearNow(year, "2026-10-28");
    expect(now.current?.name).toBe("Őszi szünet");
  });
});

describe("splitNote", () => {
  test("az idő külön oszlopba megy", () => {
    expect(splitNote("08:00 Tanévnyitó ünnepség")).toEqual({
      time: "08:00",
      text: "Tanévnyitó ünnepség",
    });
    expect(splitNote("09:00-tól Tankönyvosztás")).toEqual({
      time: "09:00-tól",
      text: "Tankönyvosztás",
    });
    expect(splitNote("09:00-13:00 Gépészeti alapvizsga")).toEqual({
      time: "09:00-13:00",
      text: "Gépészeti alapvizsga",
    });
    expect(splitNote("Őszi szünet")).toEqual({
      time: null,
      text: "Őszi szünet",
    });
  });
});

describe("loadSchoolYear", () => {
  let fetchSpy: ReturnType<typeof spyOn> | null = null;
  afterEach(() => {
    fetchSpy?.mockRestore();
    fetchSpy = null;
  });

  test("egy elbukott hónap nem viszi el a többit", async () => {
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
      input: string | URL | Request,
    ) => {
      const url = String(input);
      if (url.includes("month=11")) {
        return new Response("hiba", { status: 503 });
      }
      return Response.json([
        { date: "2026-09-01", teachingDay: true, week: "B", ringSystemId: 1 },
      ]);
    }) as typeof fetch);
    const load = await loadSchoolYear(2026);
    expect(load.ok).toBe(true);
    if (load.ok) {
      expect(load.year.missingMonths).toEqual(["2026-11"]);
      expect(load.year.byDate.get("2026-09-01")?.kind).toBe("teaching");
    }
  });

  test("ha mind elbukik, nevesített hiba", async () => {
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      (async () =>
        new Response("hiba", { status: 502 })) as unknown as typeof fetch,
    );
    const load = await loadSchoolYear(2026);
    expect(load.ok).toBe(false);
    if (!load.ok) expect(load.error.kind).toBe("server");
  });
});
