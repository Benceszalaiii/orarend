"use client";

import type { FreeRun, SchoolYear } from "@/lib/school-year";
import { cn } from "@/lib/utils";
import { daysBetween, rangeLabel } from "./format";
import { seasonClass } from "./season";

//* ---------------------------------------------------------------------------
//* A SZÜNETEK SORA AZ ÉVNÉZETBEN
//* ---------------------------------------------------------------------------
//! AZ ÉVNÉZETBEN NINCS OLDALSÁV — a hónapok kapják a teljes szélességet, ahogy
//! a Naptárban. A szünetek jegyzéke ezért egy sorba sűrűsödik a szalag alatt:
//! évszakszín, név, dátum, hossz. Rákattintva a szünet hónapja nyílik meg.
//! Keskeny képernyőn a sor oldalra görget, nem tördel: a szem egy vonalon
//! fut végig az éven, ahogy a szalagon is.

export function BreakChips({
  year,
  today,
  onPick,
  className,
}: {
  year: SchoolYear;
  today: string;
  onPick: (run: FreeRun, el: HTMLElement | null) => void;
  className?: string;
}) {
  const runs = year.runs.filter((r) => r.tier !== "day");
  if (runs.length === 0) return null;
  const nextId = runs.find((r) => r.end >= today)?.id ?? null;

  return (
    <ol
      aria-label="Szünetek és hosszú hétvégék"
      className={cn(
        "-mx-4 flex snap-x gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:[mask-image:linear-gradient(90deg,#000_92%,transparent)]",
        className,
      )}
    >
      {runs.map((r) => {
        const past = r.end < today;
        const now = r.start <= today && r.end >= today;
        const until = daysBetween(today, r.start);
        return (
          <li key={r.id} className="shrink-0 snap-start">
            <button
              type="button"
              onClick={() =>
                onPick(
                  r,
                  document.querySelector<HTMLElement>(
                    `[data-month="${r.start.slice(0, 7)}"]`,
                  ),
                )
              }
              className={cn(
                "flex items-center rounded-full border border-border/70 px-3 py-1 text-left transition-colors hover:bg-foreground/[0.04]",
                r.id === nextId && "border-foreground/25 bg-foreground/[0.04]",
                past && "opacity-45",
              )}
            >
              <span className="flex items-baseline gap-1.5 leading-tight">
                <span
                  className={cn(
                    "yr-season-text text-[13px] whitespace-nowrap",
                    seasonClass(r),
                    r.tier === "break" ? "font-semibold" : "font-medium",
                  )}
                >
                  {r.name}
                </span>
                <span className="text-[11px] whitespace-nowrap tabular-nums text-muted-foreground">
                  {rangeLabel(r.start, r.end)} · {r.length} nap
                  {now
                    ? " · most"
                    : !past && r.id === nextId
                      ? until === 1
                        ? " · holnap"
                        : ` · ${until} nap múlva`
                      : ""}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
