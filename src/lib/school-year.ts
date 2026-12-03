//* ---------------------------------------------------------------------------
//* A TANÉV EGY KÉPERNYŐN — AZ ÜTEMTERV ADATA (`/utemterv`, JDLK-56)
//* ---------------------------------------------------------------------------
//! EGY KÉRDÉSRE FELEL: HOL A KÖVETKEZŐ SZÜNET, ÉS MEDDIG TART. A tanév rendje
//! (`timetable/calendarplan`) naponként mondja meg, van-e tanítás — a szünetet
//! viszont nem tárolja külön: az csak a tanítás nélküli napok egymás utáni
//! sora, amire a forrás jó esetben ráírja a nevét („Őszi szünet").
//! Ez a modul ebből rakja össze a tanévet: minden nap, minden hét, minden
//! szabad szakasz, névvel és hosszal.
//*
//! EZ NEM KIEGÉSZÍTÉS, HANEM A LAP MAGA. A `school-calendar.ts` a rácsnak ad
//! jelöléseket, és ott a hiba csendben elnyelődik — itt nincs mit mutatni
//! nélküle, ezért a hiba nevesített `TimetableError`, ugyanabból a szótárból,
//! mint az órarendé (lásd PRODUCT.md, 1. elv).

import {
  addDaysKey,
  dateFromKey,
  mondayKey,
} from "@/components/timetable/shared";
import { API_BASE, SIDE_FETCH_TIMEOUT_MS } from "./jedlik-api";
import {
  parsePlanDay,
  type RawPlanDay,
  type SchoolDayPlan,
} from "./school-calendar";
import {
  describeTimetableFailure,
  type TimetableError,
  timetableHttp,
  timetableOffline,
  timetablePayload,
} from "./timetable";

/** Egy nap a tanévben. */
export type YearDay = {
  dateKey: string;
  /** 0 = hétfő … 6 = vasárnap. */
  dow: number;
  /** `"teaching"` tanítási nap, `"weekend"` sima hétvége, `"free"` tanítás
   *  nélküli nap egy szabad szakaszban, `"unknown"` ha a hónap nem jött meg. */
  kind: "teaching" | "weekend" | "free" | "unknown";
  week: string;
  /** Más csengetési renden megy, mint a tanév többi napja (rövidített órák). */
  shortened: boolean;
  ringSystemId: number | null;
  notes: string[];
  /** A szabad szakasz azonosítója, ha a nap része egynek. */
  runId: number | null;
};

export type FreeRunTier = "break" | "long" | "day";

/** Egymás utáni tanítás nélküli napok, amelyek közt legalább egy hétköznap van. */
export type FreeRun = {
  id: number;
  start: string;
  end: string;
  /** Naptári napok száma, hétvégével együtt. */
  length: number;
  /** Ebből hány hétköznap — ennyi tanítás marad el. */
  weekdays: number;
  name: string;
  /** Miért szabad, ha a név nem mondja meg (hosszú hétvégén: „Pünkösd hétfő"). */
  reason: string | null;
  tier: FreeRunTier;
};

export type YearWeek = {
  monday: string;
  /** A hét betűje (`A`/`B`), ha bármelyik napja kimondja. */
  letter: string;
  /** Hány tanítási nap van a héten. */
  teaching: number;
  /** Ismeretlen napot is tartalmaz-e (elbukott hónap). */
  partial: boolean;
};

export type SchoolYear = {
  /** A tanév kezdő éve: 2026 → 2026/27. */
  startYear: number;
  days: YearDay[];
  byDate: Map<string, YearDay>;
  runs: FreeRun[];
  weeks: Map<string, YearWeek>;
  teachingTotal: number;
  /** A hónapok (`YYYY-MM`), amelyek nem jöttek meg. */
  missingMonths: string[];
};

//* ---------------------------------------------------------------------------
//* A TANÉV HATÁRAI
//* ---------------------------------------------------------------------------

//! A TANÉV SZEPTEMBER 1-JÉN FORDUL, NEM JANUÁRBAN. Augusztusban még az előző
//! tanév nyári szünete tart — aki ilyenkor nyitja meg, annak a nyár a „most",
//! a következő tanév egy lépésre van.
export function schoolYearOf(dateKey: string): number {
  const [y, m] = dateKey.split("-").map(Number);
  return m >= 9 ? y : y - 1;
}

export function schoolYearLabel(startYear: number): string {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** A tanév 12 hónapja sorban: szeptembertől augusztusig. */
export function schoolYearMonths(
  startYear: number,
): { year: number; month: number }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = ((8 + i) % 12) + 1;
    return { year: m >= 9 ? startYear : startYear + 1, month: m };
  });
}

//* ---------------------------------------------------------------------------
//* A SZÜNET NEVE
//* ---------------------------------------------------------------------------

//! CSAK A TELJES SOR SZÁMÍT. A forrás a szünet napjaira egy önálló sort ír
//! („Őszi szünet"), de a „szünet" szó máshol is előfordul: „Szünet előtti
//! utolsó tanítási nap.", „Tavaszi szünet előtti utolsó nap.", „nagyszünet".
//! Egyik sem szünet — ezért csak az a sor név, ami „szünet"-re VÉGZŐDIK, és
//! legfeljebb egy szó áll előtte.
const BREAK_LINE = /^(?:[\p{L}-]+\s+)?szünet\.?$/iu;

export function breakNameOf(line: string): string | null {
  const t = line.trim();
  if (!BREAK_LINE.test(t)) return null;
  const clean = t.replace(/\.$/, "");
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

//! A NYÁRNAK NINCS NEVE A FORRÁSBAN. Júniustól a napok üresen jönnek (néha egy
//! vizsga vagy értekezlet sorával) — egy két hónapos szabad szakasz attól még
//! nyári szünet, hogy senki nem írta rá.
const SUMMER_MIN_DAYS = 21;

//* Egy bejegyzés első tagja: „Nemzeti ünnep: 1848/49-es…" → „Nemzeti ünnep".
function headOf(line: string): string {
  return line.split(/:\s/)[0].trim();
}

function nameRun(days: YearDay[]): {
  name: string;
  reason: string | null;
  tier: FreeRunTier;
} {
  const counts = new Map<string, number>();
  for (const day of days) {
    for (const line of day.notes) {
      const name = breakNameOf(line);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const named = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (named) return { name: named, reason: null, tier: "break" };

  if (days.length >= SUMMER_MIN_DAYS) {
    const summer = days.some((d) => d.dateKey.slice(5, 7) === "07");
    return {
      name: summer ? "Nyári szünet" : "Szünet",
      reason: null,
      tier: "break",
    };
  }

  //* A szabad hétköznap(ok) első bejegyzése mondja meg, miért szabad (ünnep,
  //* kirándulás) — a hétvége bejegyzése ehhez nem tartozik.
  const reason =
    days
      .filter((d) => d.dow < 5)
      .flatMap((d) => d.notes)
      .map(headOf)
      .find(Boolean) ?? null;
  if (days.length >= 3) return { name: "Hosszú hétvége", reason, tier: "long" };
  return { name: reason ?? "Tanítás nélküli nap", reason: null, tier: "day" };
}

//* ---------------------------------------------------------------------------
//* AZ ÉV ÖSSZERAKÁSA
//* ---------------------------------------------------------------------------

export function buildSchoolYear(
  startYear: number,
  plans: readonly SchoolDayPlan[],
  missingMonths: readonly string[] = [],
): SchoolYear {
  const plan = new Map(plans.map((p) => [p.dateKey, p]));
  const missing = new Set(missingMonths);

  //! A „SZOKÁSOS" CSENGETÉS A LEGGYAKORIBB, NEM AZ 1-ES. Ugyanaz a szabály,
  //! mint a heti rácson (`timetable.ts`): egy azonosítóra nem kötjük magunkat,
  //! a tanév maga mondja meg, melyik a rendes rendje.
  const ringCounts = new Map<number, number>();
  for (const p of plans) {
    if (p.teaching && p.ringSystemId !== null) {
      ringCounts.set(p.ringSystemId, (ringCounts.get(p.ringSystemId) ?? 0) + 1);
    }
  }
  const baseline =
    [...ringCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0] - b[0],
    )[0]?.[0] ?? null;

  const first = `${startYear}-09-01`;
  const last = `${startYear + 1}-08-31`;
  const days: YearDay[] = [];
  for (let key = first; key <= last; key = addDaysKey(key, 1)) {
    const dow = (dateFromKey(key).getDay() + 6) % 7;
    const p = plan.get(key);
    const unknown = !p && missing.has(key.slice(0, 7));
    days.push({
      dateKey: key,
      dow,
      kind: unknown
        ? "unknown"
        : p?.teaching
          ? "teaching"
          : dow >= 5
            ? "weekend"
            : "free",
      week: p?.week ?? "",
      shortened: Boolean(
        p?.teaching &&
          p.ringSystemId !== null &&
          baseline !== null &&
          p.ringSystemId !== baseline,
      ),
      ringSystemId: p?.ringSystemId ?? null,
      notes: p?.notes ?? [],
      runId: null,
    });
  }

  //! A SZABAD SZAKASZ: EGYMÁS UTÁNI TANÍTÁS NÉLKÜLI NAPOK, legalább egy
  //! hétköznappal. Egy sima szombat–vasárnap nem szakasz (az minden héten
  //! jár), de egy pénteki szabadnap a hétvégével már hosszú hétvége — és a
  //! szünetet szegélyező hétvégék is a szünethez tartoznak: a diák nem
  //! október 26-tól számolja az őszi szünetet, hanem attól a naptól, amikor
  //! utoljára ki kell mennie.
  const runs: FreeRun[] = [];
  let i = 0;
  while (i < days.length) {
    const d = days[i];
    if (d.kind !== "free" && d.kind !== "weekend") {
      i++;
      continue;
    }
    let j = i;
    while (
      j + 1 < days.length &&
      (days[j + 1].kind === "free" || days[j + 1].kind === "weekend")
    ) {
      j++;
    }
    const span = days.slice(i, j + 1);
    const weekdays = span.filter((x) => x.dow < 5).length;
    if (weekdays > 0) {
      const id = runs.length;
      const { name, reason, tier } = nameRun(span);
      runs.push({
        id,
        start: span[0].dateKey,
        end: span[span.length - 1].dateKey,
        length: span.length,
        weekdays,
        name,
        reason,
        tier,
      });
      for (const x of span) {
        x.runId = id;
        //* A szakaszba eső hétvége is szabad nap — a rács egy sávként rajzolja.
        x.kind = "free";
      }
    }
    i = j + 1;
  }

  const weeks = new Map<string, YearWeek>();
  for (const d of days) {
    const monday = mondayKey(d.dateKey);
    const w = weeks.get(monday) ?? {
      monday,
      letter: "",
      teaching: 0,
      partial: false,
    };
    if (d.kind === "teaching") w.teaching++;
    if (d.kind === "unknown") w.partial = true;
    if (!w.letter && d.week) w.letter = d.week;
    weeks.set(monday, w);
  }

  return {
    startYear,
    days,
    byDate: new Map(days.map((d) => [d.dateKey, d])),
    runs,
    weeks,
    teachingTotal: days.filter((d) => d.kind === "teaching").length,
    missingMonths: [...missing].sort(),
  };
}

//* ---------------------------------------------------------------------------
//* MI VAN MOST
//* ---------------------------------------------------------------------------

export type YearNow = {
  /** A szakasz, amiben ma vagyunk (ha szabad nap van). */
  current: FreeRun | null;
  /** A következő igazi szünet (`break` szint), ami még nem kezdődött el. */
  nextBreak: FreeRun | null;
  /** A következő bármilyen szabad szakasz (hosszú hétvége is). */
  nextFree: FreeRun | null;
  /** Hány tanítási nap van még a következő szünetig (a mait is beleértve). */
  teachingUntilBreak: number | null;
  teachingDone: number;
};

export function yearNow(year: SchoolYear, today: string): YearNow {
  const current =
    year.runs.find((r) => r.start <= today && r.end >= today) ?? null;
  const upcoming = year.runs.filter((r) => r.start > today);
  const nextBreak = upcoming.find((r) => r.tier === "break") ?? null;
  const nextFree = upcoming.find((r) => r.tier !== "day") ?? null;
  const teachingUntilBreak = nextBreak
    ? year.days.filter(
        (d) =>
          d.kind === "teaching" &&
          d.dateKey >= today &&
          d.dateKey < nextBreak.start,
      ).length
    : null;
  const teachingDone = year.days.filter(
    (d) => d.kind === "teaching" && d.dateKey < today,
  ).length;
  return { current, nextBreak, nextFree, teachingUntilBreak, teachingDone };
}

//* ---------------------------------------------------------------------------
//* A BEJEGYZÉS IDEJE
//* ---------------------------------------------------------------------------

//! „08:00 Tanévnyitó ünnepség", „09:00-tól Tankönyvosztás", „09:00-13:00
//! Gépészeti alapvizsga" — az idő a sor elején áll, ha egyáltalán. Külön
//! oszlopba tesszük, hogy a szövegek egy vonalban kezdődjenek.
const TIMED = /^(\d{1,2}:\d{2}(?:\s*-\s*\d{1,2}:\d{2})?(?:-t[óő]l)?)\s+(.+)$/;

export function splitNote(line: string): { time: string | null; text: string } {
  const m = TIMED.exec(line.trim());
  if (!m) return { time: null, text: line.trim() };
  return { time: m[1].replace(/\s+/g, ""), text: m[2] };
}

//* ---------------------------------------------------------------------------
//* LEKÉRÉS
//* ---------------------------------------------------------------------------

export type YearLoad =
  | { ok: true; year: SchoolYear }
  | { ok: false; error: TimetableError };

//! EGY TANÉV EGYSZER, FÉL ÓRÁRA. A ‹ › tanévlépés eddig minden lépésnél
//! tizenkét kérést indított — az idei tanévre visszalépve is, amit egy
//! perccel korábban már letöltöttünk. A tanév rendje ennyi idő alatt nem
//! változik (ugyanaz a határidő, mint a `school-calendar.ts` havi tárában).
//*
//! CSAK A TELJES TANÉV KERÜL BE. Ha egy hónap elbukott, a következő
//! megnyitás (vagy az Újra gomb) újra próbálja — egy hiányos évet nem
//! tartunk meg fél órára.
const YEAR_TTL_MS = 30 * 60_000;
const yearCache = new Map<number, { at: number; year: SchoolYear }>();

/** A már letöltött, hiánytalan tanév, ha még friss — különben `null`. */
export function cachedSchoolYear(startYear: number): SchoolYear | null {
  const hit = yearCache.get(startYear);
  if (!hit) return null;
  if (Date.now() - hit.at >= YEAR_TTL_MS) {
    yearCache.delete(startYear);
    return null;
  }
  return hit.year;
}

//! TIZENKÉT KÉRÉS PÁRHUZAMOSAN, ÉS EGY ELBUKOTT HÓNAP NEM VISZI EL A TÖBBIT.
//! A végpont csak hónapot ismer. Ha egy hónap nem jön meg, a többi tizenegy
//! attól igaz marad: a hiányzó hónap napjai „ismeretlen"-ként rajzolódnak, és
//! a lap kimondja, melyik hónap hiányzik. Csak ha MIND elbukik, akkor hiba.
export async function loadSchoolYear(
  startYear: number,
  signal?: AbortSignal,
): Promise<YearLoad> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ok: false, error: timetableOffline() };
  }

  const months = schoolYearMonths(startYear);
  const results = await Promise.all(
    months.map(async ({ year, month }) => {
      const key = `${year}-${String(month).padStart(2, "0")}`;
      try {
        const res = await fetch(
          `${API_BASE}/timetable/calendarplan?year=${year}&month=${month}`,
          {
            signal: signal
              ? AbortSignal.any([
                  signal,
                  AbortSignal.timeout(SIDE_FETCH_TIMEOUT_MS * 2),
                ])
              : AbortSignal.timeout(SIDE_FETCH_TIMEOUT_MS * 2),
          },
        );
        if (!res.ok) {
          return { key, error: timetableHttp(res.status, res.statusText) };
        }
        const data: unknown = await res.json();
        if (!Array.isArray(data)) {
          return { key, error: timetablePayload("a válasz nem lista") };
        }
        const days = data
          .map((row) => parsePlanDay((row ?? {}) as RawPlanDay))
          .filter((d): d is SchoolDayPlan => d !== null);
        return { key, days };
      } catch (err) {
        if (signal?.aborted) throw err;
        return { key, error: describeTimetableFailure(err) };
      }
    }),
  );

  const failed = results.filter((r) => "error" in r);
  if (failed.length === results.length) {
    const first = failed[0];
    return {
      ok: false,
      error:
        first && "error" in first && first.error
          ? first.error
          : timetablePayload(),
    };
  }

  const plans = results.flatMap((r) => ("days" in r ? (r.days ?? []) : []));
  const year = buildSchoolYear(
    startYear,
    plans,
    failed.map((r) => r.key),
  );
  if (failed.length === 0) yearCache.set(startYear, { at: Date.now(), year });
  return { ok: true, year };
}
