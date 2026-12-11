import { buildWeekModel } from "@/components/ma/week";
import type { DualSchedule } from "@/lib/dual-schedule";
import type { TimetableError, TimetableView } from "@/lib/timetable";
import type { MergePreference } from "@/lib/timetable-merge";

//* ---------------------------------------------------------------------------
//* A WRAPPED KAPUJA — csak eldöntött órarenddel
//* ---------------------------------------------------------------------------
//! A WRAPPED AZ ÓRARENDBŐL SZÁMOL, ÉS AZ ÓRARENDNEK A DIÁKÉNAK KELL LENNIE. Egy
//! eldöntetlen csoportbontásnál a rács KÉT órát mutat ugyanarra a percre: ha
//! erre számolnánk, a „legtöbbet látott tanár" és a „kedvenc tantárgy" egy
//! olyan csoport óráiból is jöhetne, amelyikbe a diák be sem jár. Ezért a lap
//! csak akkor nyílik ki, ha egyetlen bontás sem vár döntésre.
//!
//! UGYANAZ A SZÁMLÁLÁS, MINT A `/ma` FIGYELMEZTETÉSÉÉ. Nem saját szabály: a
//! `buildWeekModel` `undecided` mezője az, amit a heti panel „N csoportbontás
//! eldöntetlen" sora is kiír — a kettő soha nem mondhat mást. A duális napok
//! ott sem kérnek döntést, itt sem.

export type WrappedGate =
  | { state: "loading" }
  | { state: "no-class" }
  | { state: "error"; error: TimetableError }
  | { state: "locked"; classShort: string; undecided: number }
  | { state: "open"; classShort: string };

export function gateFromWeek(
  classShort: string,
  view: TimetableView,
  prefs: MergePreference[],
  dual: DualSchedule | null,
): WrappedGate {
  const { undecided } = buildWeekModel(view, prefs, dual);
  return undecided > 0
    ? { state: "locked", classShort, undecided }
    : { state: "open", classShort };
}
