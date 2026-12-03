"use client";

import type { FreeRun, SchoolYear } from "@/lib/school-year";
import { cn } from "@/lib/utils";
import { daysBetween, rangeLabel } from "./format";
import { seasonClass } from "./season";

//* ---------------------------------------------------------------------------
//* A SZÜNETEK JEGYZÉKE
//* ---------------------------------------------------------------------------
//! EZÉRT NYITJÁK MEG A LAPOT. A rács megmutatja, hol vannak a szünetek — ez a
//! lista kimondja: mi a neve, mettől meddig, hány nap, és mennyi van még
//! odáig. A hosszú hétvége is ide tartozik (egy pénteki szabadnap a diáknak
//! három nap), az egynapos szabadnap viszont csak a rácsban él: ha mind itt
//! állna, a lista elveszítené a lényegét.

export function BreakList({
  year,
  today,
  onPickRun,
  className,
}: {
  year: SchoolYear;
  today: string;
  onPickRun: (run: FreeRun) => void;
  className?: string;
}) {
  const runs = year.runs.filter((r) => r.tier !== "day");
  const singles = year.runs.filter((r) => r.tier === "day").length;
  const nextId = runs.find((r) => r.end >= today)?.id ?? null;

  return (
    <section aria-label="Szünetek" className={cn("min-w-0", className)}>
      <h2 className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
        Szünetek
        <span className="text-[11px] font-medium text-muted-foreground">
          {runs.filter((r) => r.tier === "break").length} szünet ·{" "}
          {runs.filter((r) => r.tier === "long").length} hosszú hétvége
        </span>
      </h2>

      {runs.length === 0 ? (
        <p className="mt-3 text-[13px] text-muted-foreground">
          Ebben a tanévben a forrás még nem jelöl szünetet.
        </p>
      ) : (
        <ol className="mt-2 flex flex-col">
          {runs.map((r) => {
            const past = r.end < today;
            const now = r.start <= today && r.end >= today;
            const until = daysBetween(today, r.start);
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onPickRun(r)}
                  className={cn(
                    "group grid w-full touch-target grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2 text-left transition-colors",
                    "hover:bg-foreground/[0.05]",
                    past && "opacity-50",
                  )}
                >
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "yr-season-text block truncate text-[14px] leading-tight",
                        seasonClass(r),
                        r.tier === "break" ? "font-semibold" : "font-medium",
                      )}
                    >
                      {r.name}
                      {r.reason && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {r.reason}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[12px] tabular-nums text-muted-strong">
                      {rangeLabel(r.start, r.end)} · {r.length} nap
                    </span>
                  </span>
                  <span
                    className={cn(
                      "text-right text-[11px] font-medium tabular-nums",
                      now
                        ? "yr-today"
                        : r.id === nextId
                          ? "text-foreground"
                          : "text-muted-foreground",
                    )}
                  >
                    {now
                      ? "most"
                      : past
                        ? "elmúlt"
                        : until === 1
                          ? "holnap"
                          : `${until} nap múlva`}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {singles > 0 && (
        <p className="mt-3 px-2 text-[12px] text-muted-foreground">
          Ezen felül {singles} egyedi tanítás nélküli nap, a rácsban kék
          dátummal.
        </p>
      )}
    </section>
  );
}
