import { dateFromKey } from "@/components/timetable/shared";
import type { FreeRun, YearDay } from "@/lib/school-year";

//* A lap magyar dátumai egy helyen. A toldalékot („18-tól") szándékosan
//* kerüljük: a magyar ragozás a szám kiejtésén múlik, és egy rossz rag
//* rosszabb, mint egy kötőjel.

const MONTH_LONG = new Intl.DateTimeFormat("hu-HU", { month: "long" });
const SHORT = new Intl.DateTimeFormat("hu-HU", {
  month: "short",
  day: "numeric",
});
const WEEKDAY = new Intl.DateTimeFormat("hu-HU", { weekday: "long" });

export const WEEKDAY_LETTERS = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];

export function dayNumberClass(
  day: YearDay | undefined,
  run: FreeRun | null | undefined,
  isToday: boolean,
): string {
  if (isToday) return "yr-today font-semibold";
  if (day?.shortened) return "yr-shortened font-semibold";
  if (day?.kind === "free") {
    return run?.tier === "break"
      ? "font-medium text-foreground"
      : "font-medium text-primary";
  }
  return day?.kind === "teaching" ? "text-foreground" : "text-muted-foreground";
}

export function monthName(year: number, month: number): string {
  const name = MONTH_LONG.format(new Date(year, month - 1, 15));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** „dec. 18." */
export function shortDate(key: string): string {
  return SHORT.format(dateFromKey(key));
}

/** „okt. 23. – nov. 1." vagy egy hónapon belül „dec. 18–31." */
export function rangeLabel(start: string, end: string): string {
  if (start === end) return shortDate(start);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${shortDate(start).replace(/\.$/, "")}–${Number(end.slice(8))}.`;
  }
  return `${shortDate(start)} – ${shortDate(end)}`;
}

/** „kedd, december 1." */
export function longDate(key: string): string {
  const d = dateFromKey(key);
  return `${WEEKDAY.format(d)}, ${MONTH_LONG.format(d)} ${d.getDate()}.`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** „ma", „holnap", „3 nap múlva" */
export function untilLabel(today: string, key: string): string {
  const n = daysBetween(today, key);
  if (n === 0) return "ma";
  if (n === 1) return "holnap";
  if (n < 0) return `${-n} napja`;
  return `${n} nap múlva`;
}
