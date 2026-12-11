//! ─── A DIÁK SAJÁT DUÁLIS BEOSZTÁSA ─────────────────────────────────────────
//! A `dualis.ts` egy KÖNYVSZERINTI blokkot fordít le (B hét szerda–péntek + A
//! hét hétfő–kedd). Ez a beosztás a Jedlik duális osztályainak többségére igaz,
//! de nem mindenkire: a cég, a szak és az évfolyam is eltolhatja, és egy nem
//! duális osztályra egyáltalán nem érvényes.
//!
//! EGY ÓRAREND-NÉZŐ NEM TALÁLGATHAT ARRÓL, HOGY A DIÁK HOL VAN. Ha rosszul
//! tippel, két irányban is árt: vagy elrejti a mai órákat egy iskolai napon,
//! vagy órarendet mutat egy olyan napra, amit a munkahelyen tölt. Ezért a
//! beosztást NEM kitaláljuk, hanem MEGKÉRDEZZÜK — a diák egy 2×5-ös rácson
//! (A hét / B hét × hétfő–péntek) bejelöli, mely napokon van duálison.
//!
//! A CIKLUS FÁZISÁT TOVÁBBRA IS A SULI ADJA. Csak azt tároljuk, hogy egy A és
//! egy B héten mely napok duálisak; hogy az adott hét A vagy B, azt a
//! Jedlikinfo hét-jelöléséből olvassuk ki. Így egy szünet miatti eltolódás
//! nem rontja el a beosztást — pont úgy, ahogy a `dualis.ts` is csinálja.

import {
  DUAL_DAY_END_MIN,
  DUAL_DAY_START_MIN,
  type DualStatus,
} from "./dualis";
import { notifyPrefsChanged } from "./prefs-events";

export const DUAL_SCHEDULE_STORAGE_KEY = "orarend:dual-schedule:v1";

/** ISO nap-sorszámok (1 = hétfő … 5 = péntek) hetenként. */
export type DualSchedule = {
  /** Az A héten duálison töltött napok. */
  A: number[];
  /** A B héten duálison töltött napok. */
  B: number[];
  //! MIKORTÓL MEDDIG — NAPONKÉNT, ÉS NEM KÖTELEZŐ. A kulcs a hét jele és a nap
  //! sorszáma (`"A1"` … `"B5"`), az érték perc éjféltől. Ami nincs megadva, az
  //! a `DUAL_DEFAULT_TIME` szerint számít. A régi (idő nélküli) mentések így
  //! változatlanul érvényesek maradnak.
  times?: Partial<Record<DualDayKey, DualTime>>;
};

export type DualDayKey = `${DualWeekLetter}${number}`;

/** Egy duális nap kezdete és vége, perc éjféltől. */
export type DualTime = { start: number; end: number };

//! AZ ALAPÉRTELMEZETT MUNKANAP — UGYANAZ, AMIT A RÁCS ÉS A `/ma` EDDIG IS
//! RAJZOLT (`dualis.ts`). Ha a diák nem adta meg, ez számít; a felületen ki is
//! írjuk, hogy ne egy rejtett szám döntsön.
export const DUAL_DEFAULT_TIME: DualTime = {
  start: DUAL_DAY_START_MIN,
  end: DUAL_DAY_END_MIN,
};

export function dualDayKey(
  weekLetter: DualWeekLetter,
  dayOfWeek: number,
): DualDayKey {
  return `${weekLetter}${dayOfWeek}`;
}

/** Egy duális nap ideje: a diák beállítása, vagy az alapértelmezés. */
export function dualTimeFor(
  schedule: DualSchedule | null,
  weekLetter: string,
  dayOfWeek: number,
): DualTime {
  if (!schedule || (weekLetter !== "A" && weekLetter !== "B")) {
    return DUAL_DEFAULT_TIME;
  }
  return (
    schedule.times?.[dualDayKey(weekLetter, dayOfWeek)] ?? DUAL_DEFAULT_TIME
  );
}

export function setDualTime(
  schedule: DualSchedule,
  weekLetter: DualWeekLetter,
  dayOfWeek: number,
  time: DualTime,
): DualSchedule {
  return {
    ...schedule,
    times: { ...schedule.times, [dualDayKey(weekLetter, dayOfWeek)]: time },
  };
}

//* Ugyanaz az idő MINDEN bejelölt duális napra — a gyakori eset egy koppintás.
export function setAllDualTimes(
  schedule: DualSchedule,
  time: DualTime,
): DualSchedule {
  const times: Partial<Record<DualDayKey, DualTime>> = { ...schedule.times };
  for (const letter of DUAL_WEEK_LETTERS) {
    for (const dow of schedule[letter]) times[dualDayKey(letter, dow)] = time;
  }
  return { ...schedule, times };
}

//! A TÁROLT IDŐ IDEGEN ADAT (készülékről, szinkronból). Csak a hétköznapi
//! kulcsok, egész percek a napon belül, és a vég a kezdet után.
export function sanitizeDualTimes(
  value: unknown,
): Partial<Record<DualDayKey, DualTime>> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const out: Partial<Record<DualDayKey, DualTime>> = {};
  for (const [key, raw] of Object.entries(value as object)) {
    if (!/^[AB][1-5]$/.test(key) || !raw || typeof raw !== "object") continue;
    const { start, end } = raw as { start?: unknown; end?: unknown };
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      (start as number) < 0 ||
      (end as number) > 24 * 60 ||
      (end as number) <= (start as number)
    ) {
      continue;
    }
    out[key as DualDayKey] = { start: start as number, end: end as number };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export type DualWeekLetter = "A" | "B";

export const DUAL_WEEK_LETTERS: DualWeekLetter[] = ["A", "B"];
export const DUAL_WEEKDAYS = [1, 2, 3, 4, 5];

//! A SZOKÁSOS BEOSZTÁS CSAK AJÁNLAT, NEM ALAPÉRTELMEZÉS. Egy teljes B hét a
//! munkahelyen, az A hét végig iskolában — a Jedlik duális osztályainak
//! többsége így jár. Egy koppintással kitölthető, de csak akkor lép életbe, ha
//! a diák rákoppintott; akinek másképp esik, annak ott a rács.
export const CLASSIC_DUAL_SCHEDULE: DualSchedule = {
  A: [],
  B: [1, 2, 3, 4, 5],
};

export const EMPTY_DUAL_SCHEDULE: DualSchedule = { A: [], B: [] };

export function isDualDay(
  schedule: DualSchedule,
  weekLetter: string,
  dayOfWeek: number,
): boolean {
  if (weekLetter !== "A" && weekLetter !== "B") return false;
  return schedule[weekLetter].includes(dayOfWeek);
}

export function hasAnyDualDay(schedule: DualSchedule): boolean {
  return schedule.A.length > 0 || schedule.B.length > 0;
}

/**
 * Egy nap duális állapota a diák SAJÁT beosztásából.
 *
 * @param schedule `null`, ha ez az osztály még nincs beállítva — ilyenkor a lap
 *   nem állít semmit: minden nap iskolai nap, ahogy egy nem duális osztálynál.
 * @param weekLetter a HÉT jelölése a forrásból (`"A"` / `"B"`). Ha hiányzik
 *   (szünet, tanévkezdés), a beosztás nem alkalmazható — `"unknown"`.
 */
export function dualStatusFor(
  schedule: DualSchedule | null,
  dayOfWeek: number,
  weekLetter: string,
): DualStatus {
  //! BEÁLLÍTÁS NÉLKÜL NINCS DUÁLIS NAP. A 09A diákja soha nem járt duálisra, és
  //! egy „ma a munkahelyen vagy" neki egyszerűen hazugság.
  if (!schedule || !hasAnyDualDay(schedule)) return "school";
  if (weekLetter !== "A" && weekLetter !== "B") return "unknown";
  return isDualDay(schedule, weekLetter, dayOfWeek) ? "dual" : "school";
}

export function toggleDualDay(
  schedule: DualSchedule,
  weekLetter: DualWeekLetter,
  dayOfWeek: number,
): DualSchedule {
  const days = schedule[weekLetter];
  const next = days.includes(dayOfWeek)
    ? days.filter((d) => d !== dayOfWeek)
    : [...days, dayOfWeek].sort((a, b) => a - b);
  return { ...schedule, [weekLetter]: next };
}

//* ---------------------------------------------------------------------------
//* TÁROLÁS — osztályonként, mint a csoportbontás-beállítás
//* ---------------------------------------------------------------------------
//! OSZTÁLYONKÉNT, NEM KÉSZÜLÉKENKÉNT. Az osztályválasztóval bárki átnézhet egy
//! másik osztály órarendjére; a saját duális beosztását ilyenkor ráhúzni arra a
//! hétre értelmetlen. A beosztás ahhoz az osztályhoz tartozik, amelyikbe jár.

type DualScheduleStore = Record<string, DualSchedule>;

function readStore(): DualScheduleStore {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DUAL_SCHEDULE_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: DualScheduleStore = {};
    for (const [cls, value] of Object.entries(parsed as object)) {
      const schedule = sanitize(value);
      if (schedule) out[cls] = schedule;
    }
    return out;
  } catch {
    return {};
  }
}

//* A tárolt érték a felhasználó gépéről jön: bármi lehet benne. Csak a
//* hétköznapokat fogadjuk el, duplikátum nélkül, rendezve.
function sanitize(value: unknown): DualSchedule | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Record<DualWeekLetter, unknown>>;
  const days = (input: unknown): number[] =>
    Array.isArray(input)
      ? [
          ...new Set(
            input.filter((d): d is number =>
              DUAL_WEEKDAYS.includes(d as number),
            ),
          ),
        ].sort((a, b) => a - b)
      : [];
  const times = sanitizeDualTimes((raw as { times?: unknown }).times);
  return times
    ? { A: days(raw.A), B: days(raw.B), times }
    : { A: days(raw.A), B: days(raw.B) };
}

//! A SZINKRONNAK AZ EGÉSZ TÁROLÓ KELL, NEM EGY OSZTÁLY. A `loadDualSchedule`
//! osztályra kérdez, mert a rács is így kérdez — a beállítás-szinkron viszont
//! nem tudja előre, mely osztályokhoz van mentés, és épp az a dolga, hogy
//! MINDET átvigye a másik készülékre (lásd `prefs-local.ts`).
export function loadAllDualSchedules(): Record<string, DualSchedule> {
  return readStore();
}

/** `null` = ez az osztály még nincs beállítva (nem ugyanaz, mint „nincs duális nap"). */
export function loadDualSchedule(classShort: string): DualSchedule | null {
  if (!classShort) return null;
  return readStore()[classShort] ?? null;
}

export function saveDualSchedule(
  classShort: string,
  schedule: DualSchedule,
): void {
  if (typeof window === "undefined" || !classShort) return;
  try {
    const store = readStore();
    store[classShort] = schedule;
    window.localStorage.setItem(
      DUAL_SCHEDULE_STORAGE_KEY,
      JSON.stringify(store),
    );
    notifyPrefsChanged();
  } catch {}
}

/** Visszaáll a „még nincs beállítva" állapotba — a lap újra megkérdezi. */
export function forgetDualSchedule(classShort: string): void {
  if (typeof window === "undefined" || !classShort) return;
  try {
    const store = readStore();
    delete store[classShort];
    window.localStorage.setItem(
      DUAL_SCHEDULE_STORAGE_KEY,
      JSON.stringify(store),
    );
    notifyPrefsChanged();
  } catch {}
}
