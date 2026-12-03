"use client";

import { memo } from "react";
import type { SchoolYear } from "@/lib/school-year";
import { cn } from "@/lib/utils";
import {
  dayNumberClass,
  monthName,
  rangeLabel,
  WEEKDAY_LETTERS,
} from "./format";
import { seasonClass, seasonOf } from "./season";
import { monthRows, rowSegments } from "./segments";
import { Weather } from "./weather";

//* ---------------------------------------------------------------------------
//* EGY HÓNAP AZ ÉVNÉZETBEN
//* ---------------------------------------------------------------------------
//! EGY HÓNAP, EGY KATTINTÁS — ÉS SEMMI NEM VÁLTOZIK RÁMUTATÁSRA. Ahogy a
//! Naptár évnézetében: a kis hónap egészében egy gomb, amire kattintva
//! kinagyítódik a havi nézetbe (lásd `utemterv-client.tsx`, View Transitions).
//! A nap, amire kattintottál, ott ki lesz jelölve.
//*
//! A SZÜNET EGY PIRULA SORONKÉNT, NEM NAPONKÉNTI FOLT. A sávdarab a rácsban
//! külön elem (`grid-column: span n`), így a benne zajló időjárás egy
//! összefüggő ablakban esik végig, nem cellánként szétvagdalva. Ehhez minden
//! cella KIFEJEZETT helyet kap a rácsban — az automatikus elhelyezés a sávot
//! kerülgetné.
//*
//! HAT SOR, MINDIG (több hasábban): a hónapok egy vonalban állnak. Az első
//! oszlop a hét hossza: hány tanítási napja van; az ötnapos halvány, a
//! rövidebb kék.

//* Egybetűs napnevek a kis hónapban — de a szerda és a szombat nem lehet
//* egyaránt „S": a magyar naptárak Sz-t és Cs-t írnak.
const MINI_LETTERS = ["H", "K", "Sz", "Cs", "P", "Sz", "V"];

type Props = {
  year: SchoolYear;
  ym: { year: number; month: number };
  today: string;
  /** Igaz, ha ebből a hónapból (vagy ebbe) nagyít a nézetváltás. */
  zoomTarget: boolean;
  onOpen: (prefix: string, dayKey: string | null, el: HTMLElement) => void;
};

export const YearMonth = memo(function YearMonth({
  year,
  ym,
  today,
  zoomTarget,
  onOpen,
}: Props) {
  const prefix = `${ym.year}-${String(ym.month).padStart(2, "0")}`;
  const name = monthName(ym.year, ym.month);
  const isCurrent = today.slice(0, 7) === prefix;
  const days = year.days.filter((d) => d.dateKey.startsWith(prefix));
  const teaching = days.filter((d) => d.kind === "teaching").length;
  const missing = year.missingMonths.includes(prefix);
  const rows = monthRows(prefix, true);
  const breaks = year.runs.filter(
    (r) =>
      r.tier !== "day" &&
      r.start.slice(0, 7) <= prefix &&
      r.end.slice(0, 7) >= prefix,
  );

  return (
    <button
      type="button"
      data-month={prefix}
      data-reveal
      onClick={(e) => {
        const day = (e.target as HTMLElement).closest<HTMLElement>("[data-day]")
          ?.dataset.day;
        onOpen(prefix, day ?? null, e.currentTarget);
      }}
      style={zoomTarget ? { viewTransitionName: "yr-month" } : undefined}
      aria-label={`${name}: ${missing ? "nincs adat" : `${teaching} tanítási nap`}${breaks
        .map((r) => `, ${r.name} ${rangeLabel(r.start, r.end)}`)
        .join("")} — megnyitás havi nézetben`}
      className="group flex min-h-0 min-w-0 cursor-pointer flex-col rounded-2xl p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-2"
    >
      <span className="mb-1 flex items-baseline justify-between gap-2 pl-[var(--wk)]">
        <span
          className={cn(
            "text-[13px] font-semibold tracking-tight sm:text-[15px]",
            isCurrent ? "yr-today" : "text-foreground",
          )}
        >
          {name}
        </span>
        <span className="hidden text-[11px] tabular-nums text-muted-foreground sm:inline">
          {missing ? "nem jött meg" : `${teaching} tanítási nap`}
        </span>
      </span>

      <span
        aria-hidden
        className="grid min-h-0 w-full grow grid-cols-[var(--wk)_repeat(7,minmax(0,1fr))] grid-rows-[auto_repeat(6,minmax(var(--cell),1fr))]"
      >
        {WEEKDAY_LETTERS.map((l, i) => (
          <span
            key={l}
            style={{ gridRow: 1, gridColumn: i + 2 }}
            className={cn(
              "pb-0.5 text-center text-[9px] font-medium sm:text-[10px]",
              i >= 5 ? "text-muted-foreground/60" : "text-muted-foreground",
            )}
          >
            {MINI_LETTERS[i]}
          </span>
        ))}

        {rows.map((row, r) => {
          const inMonth = row.some((k) => k.startsWith(prefix));
          const week = inMonth ? year.weeks.get(row[0]) : undefined;
          const segments = rowSegments(year, row, (k) => k.startsWith(prefix));
          return [
            week && (week.teaching > 0 || week.partial) && (
              <span
                key={`w${row[0]}`}
                style={{ gridRow: r + 2, gridColumn: 1 }}
                className="flex items-center justify-center pr-0.5 leading-none"
              >
                <span
                  className={cn(
                    "text-[9px] tabular-nums sm:text-[10px]",
                    week.teaching < 5
                      ? "font-bold text-primary"
                      : "font-medium text-muted-foreground/70",
                  )}
                >
                  {week.partial ? "?" : week.teaching}
                </span>
              </span>
            ),
            ...segments.map((s) => (
              <span
                key={`s${s.run.id}-${row[s.c0]}`}
                style={{
                  gridRow: r + 2,
                  gridColumn: `${s.c0 + 2} / span ${s.n}`,
                }}
                className={cn(
                  "yr-band relative my-[2px] overflow-hidden rounded-full",
                  seasonClass(s.run),
                )}
              >
                <Weather
                  season={seasonOf(s.run)}
                  cols={s.n}
                  size="mini"
                  seed={`${s.run.id}:${row[s.c0]}`}
                />
              </span>
            )),
            ...row.map((key, c) => {
              if (!key.startsWith(prefix)) return null;
              const day = year.byDate.get(key);
              const run = day?.runId != null ? year.runs[day.runId] : null;
              const isToday = key === today;
              return (
                <span
                  key={key}
                  data-day={key}
                  style={{ gridRow: r + 2, gridColumn: c + 2 }}
                  className="relative z-10 flex min-h-0 items-center justify-center"
                >
                  <span
                    className={cn(
                      "relative flex aspect-square h-[min(100%,1.6rem)] items-center justify-center text-[10px] tabular-nums sm:text-[12px]",
                      dayNumberClass(day, run, isToday),
                      key < today &&
                        !day?.shortened &&
                        day?.kind !== "free" &&
                        "opacity-45",
                    )}
                  >
                    {Number(key.slice(8))}
                    {(day?.notes.length ?? 0) > 0 && (
                      <span className="absolute bottom-[1px] left-1/2 size-[3px] -translate-x-1/2 rounded-full bg-foreground/50" />
                    )}
                  </span>
                </span>
              );
            }),
          ];
        })}
      </span>
    </button>
  );
});
