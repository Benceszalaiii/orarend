import { addDaysKey, mondayKey } from "@/components/timetable/shared";
import type { FreeRun, SchoolYear } from "@/lib/school-year";

//* Egy hét-sor szünetsávjai: hol kezdődik a sávdarab, hány nap széles, és
//* hogy itt van-e a szakasz igazi eleje és vége (a havi nézet címkéje csak
//* ott kap kerek végét — a sorvégen a sáv a következő sorban folytatódik).
export type RowSegment = {
  run: FreeRun;
  c0: number;
  n: number;
  startsHere: boolean;
  endsHere: boolean;
};

export function rowSegments(
  year: SchoolYear,
  keys: readonly string[],
  inScope: (key: string) => boolean,
): RowSegment[] {
  const out: RowSegment[] = [];
  keys.forEach((key, c) => {
    const runId = inScope(key) ? year.byDate.get(key)?.runId : null;
    if (runId == null) return;
    const run = year.runs[runId];
    if (run?.tier !== "break") return;
    const last = out.at(-1);
    if (last && last.run.id === run.id && last.c0 + last.n === c) {
      last.n++;
      last.endsHere = key === run.end;
      return;
    }
    out.push({
      run,
      c0: c,
      n: 1,
      startsHere: key === run.start,
      endsHere: key === run.end,
    });
  });
  return out;
}

/** A hónap hét-sorai (hétfőtől), annyi, amennyi kell — vagy fixen hat. */
export function monthRows(prefix: string, fixedSix: boolean): string[][] {
  const first = `${prefix}-01`;
  const start = mondayKey(first);
  const rows: string[][] = [];
  for (let r = 0; r < 6; r++) {
    const row = Array.from({ length: 7 }, (_, c) =>
      addDaysKey(start, r * 7 + c),
    );
    if (!fixedSix && r > 0 && !row[0].startsWith(prefix)) break;
    rows.push(row);
  }
  return rows;
}
