"use client";

import { addDaysKey, mondayKey } from "@/components/timetable/shared";
import { breakNameOf, type SchoolYear, splitNote } from "@/lib/school-year";
import { cn } from "@/lib/utils";
import {
  dayNumberClass,
  daysBetween,
  longDate,
  rangeLabel,
  shortDate,
  untilLabel,
  WEEKDAY_LETTERS,
} from "./format";
import { seasonClass } from "./season";

//* ---------------------------------------------------------------------------
//* EGY NAP, ÉS A HETE
//* ---------------------------------------------------------------------------
//! A HÓNAPRÁCS CELLÁJÁBA NEM FÉR SZÖVEG — egy pont jelzi, hogy van bejegyzés.
//! Hogy MI történik aznap, azt ez a panel mondja ki: asztalon a jobb hasábban,
//! egérrel a napokon végighúzva élőben; telefonon alul, koppintásra.
//! Alatta a nap egész hete, mert a „mi van csütörtökön" kérdés mellé szinte
//! mindig odakerül a „és pénteken?".

export function DayPanel({
  year,
  dateKey,
  today,
  ringNames,
  onSelect,
  className,
}: {
  year: SchoolYear;
  dateKey: string;
  today: string;
  ringNames: Map<number, string>;
  onSelect: (key: string) => void;
  className?: string;
}) {
  const day = year.byDate.get(dateKey);
  const run = day?.runId != null ? year.runs[day.runId] : undefined;
  const monday = mondayKey(dateKey);
  const week = year.weeks.get(monday);

  let status: string;
  let detail: string | null = null;
  if (!day || day.kind === "unknown") {
    status = "Nincs adat";
    detail = "Ennek a hónapnak a rendje nem jött meg a Jedlikinfóból.";
  } else if (day.kind === "teaching") {
    status = "Tanítási nap";
    detail = day.shortened
      ? `Rövidített órák: ${ringNames.get(day.ringSystemId ?? -1) ?? "más csengetési rend"}`
      : null;
  } else if (run) {
    status = run.name;
    const nth = daysBetween(run.start, dateKey) + 1;
    const back = year.days.find(
      (d) => d.dateKey > run.end && d.kind === "teaching",
    );
    detail = [
      `${rangeLabel(run.start, run.end)} · ${run.length} napos, ez a ${nth}. napja`,
      run.reason,
      back ? `Újra tanítás: ${shortDate(back.dateKey)}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  } else {
    status = "Hétvége";
  }

  //* A szünet nevét a címke már kimondja — a forrás ugyanezt a sort minden
  //* szünetnapra ráírja, a listában csak ismétlés volna.
  const notes = (day?.notes ?? []).filter(
    (line) => !run || breakNameOf(line) !== run.name,
  );
  //* Időoszlop csak akkor, ha a nap valamelyik bejegyzésének van ideje — egy
  //* üres oszlop a szöveget behúzná, és semmit nem igazítana.
  const timed = notes.some((line) => splitNote(line).time !== null);

  return (
    <section aria-live="polite" className={cn("min-w-0", className)}>
      <p
        className={cn(
          "text-[12px] first-letter:uppercase",
          dateKey === today
            ? "yr-today font-semibold"
            : "text-muted-foreground",
        )}
      >
        {untilLabel(today, dateKey)}
      </p>
      <h2 className="mt-0.5 text-xl font-bold tracking-tight text-balance first-letter:uppercase">
        {longDate(dateKey)}
      </h2>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={cn(
            "text-[12px] font-semibold",
            run
              ? cn("yr-season-text", seasonClass(run))
              : day?.kind === "teaching"
                ? "text-foreground"
                : "text-muted-foreground",
          )}
        >
          {status}
        </span>
        {day?.week && (
          <span className="text-[12px] font-medium text-muted-strong">
            {day.week} hét
          </span>
        )}
        {day?.shortened && (
          <span className="yr-shortened text-[12px] font-semibold">
            Rövidített órák
          </span>
        )}
      </div>

      {detail && (
        <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-muted-strong">
          {detail}
        </p>
      )}

      {notes.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2 border-t border-border/70 pt-4">
          {notes.map((line, i) => {
            const { time, text } = splitNote(line);
            return (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a bejegyzések sorrendje a forrásé, ismétlődhetnek
                key={i}
                className={cn(
                  "text-[13px] leading-snug",
                  timed && "grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2",
                )}
              >
                {timed && (
                  <span className="pt-px text-[11px] font-medium tabular-nums text-muted-foreground">
                    {time ?? ""}
                  </span>
                )}
                <span className="text-pretty text-foreground">{text}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        day &&
        day.kind !== "unknown" && (
          <p className="mt-4 border-t border-border/70 pt-4 text-[13px] text-muted-foreground">
            Erre a napra nincs bejegyzés.
          </p>
        )
      )}

      <div className="mt-6">
        <h3 className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
          A hét
          {week && (
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
              {week.letter ? `${week.letter} hét · ` : ""}
              {week.teaching} tanítási nap
            </span>
          )}
        </h3>
        <ol className="mt-2 flex flex-col">
          {Array.from({ length: 7 }, (_, i) => {
            const key = addDaysKey(monday, i);
            const d = year.byDate.get(key);
            const r = d?.runId != null ? year.runs[d.runId] : undefined;
            const own = (d?.notes ?? []).filter(
              (line) => !r || breakNameOf(line) !== r.name,
            );
            const first = own[0];
            const label =
              first !== undefined
                ? splitNote(first).text
                : d?.kind === "free"
                  ? (r?.name ?? "")
                  : "";
            const more = own.length - 1;
            const active = key === dateKey;
            return (
              <li key={key}>
                <button
                  type="button"
                  disabled={!d}
                  aria-current={key === today ? "date" : undefined}
                  aria-pressed={active}
                  onClick={() => onSelect(key)}
                  className={cn(
                    "grid w-full grid-cols-[1.75rem_1.25rem_minmax(0,1fr)] items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12px] transition-colors",
                    "hover:bg-foreground/[0.05]",
                    !d && "opacity-40",
                  )}
                >
                  <span
                    className={cn(
                      "font-medium",
                      i >= 5 ? "text-muted-foreground" : "text-muted-strong",
                    )}
                  >
                    {WEEKDAY_LETTERS[i]}
                  </span>
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center text-[11px] tabular-nums",
                      dayNumberClass(d, r, key === today),
                      r?.tier === "break" &&
                        key !== today &&
                        cn("yr-season-text", seasonClass(r)),
                      active &&
                        "font-semibold underline decoration-2 underline-offset-2",
                    )}
                  >
                    {Number(key.slice(8))}
                  </span>
                  <span className="truncate text-muted-strong">
                    {label || (d?.shortened ? "Rövidített órák" : "")}
                    {more > 0 && (
                      <span className="text-muted-foreground"> +{more}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
