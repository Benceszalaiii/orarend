"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";
import { addDaysKey } from "@/components/timetable/shared";
import {
  breakNameOf,
  type SchoolYear,
  schoolYearLabel,
  splitNote,
} from "@/lib/school-year";
import { cn } from "@/lib/utils";
import { dayNumberClass, longDate, monthName } from "./format";
import { seasonClass, seasonOf } from "./season";
import { monthRows, rowSegments } from "./segments";
import { Weather } from "./weather";

//* ---------------------------------------------------------------------------
//* A HAVI NÉZET — A NAPTÁR HÓNAPJA
//* ---------------------------------------------------------------------------
//! AMI AZ ÉVNÉZETBE NEM FÉR, AZ ITT KI VAN ÍRVA. Nagy cellák, a nap száma a
//! jobb felső sarokban (a mai nap piros, a kijelölt aláhúzott), alatta a nap bejegyzései
//! időponttal, ahogy a Naptár havi nézete írja az eseményeket. A szünet egész
//! napos esemény: egy címkés sáv, ami átfut a napjain, és a cellák mögött az
//! évszak időjárása zajlik — itt, a nagy felületen, teljes erővel.
//*
//! TELEFONON a cellákba nem fér szöveg: ott a nap száma alatt pöttyök jelzik
//! a bejegyzéseket, és a kijelölt nap részletei a rács alatt állnak (ahogy az
//! iOS Naptár havi nézete a lista-módban).
//*
//! A SZOMSZÉD HÓNAPOK NAPJAI halványan látszanak, és rájuk kattintva a nézet
//! átlapoz oda. A tanéven kívüli napokhoz nincs adat — azok nem gombok.

const WEEKDAY_LONG = [
  "Hétfő",
  "Kedd",
  "Szerda",
  "Csütörtök",
  "Péntek",
  "Szombat",
  "Vasárnap",
];
const WEEKDAY_SHORT = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const MAX_LINES = 3;

export function MonthView({
  year,
  prefix,
  today,
  selected,
  canPrev,
  canNext,
  onSelect,
  onStep,
  onToday,
  onBack,
  onKeyNav,
}: {
  year: SchoolYear;
  prefix: string;
  today: string;
  selected: string;
  canPrev: boolean;
  canNext: boolean;
  onSelect: (key: string) => void;
  onStep: (dir: -1 | 1) => void;
  onToday: (() => void) | null;
  onBack: () => void;
  onKeyNav: (from: string, e: React.KeyboardEvent) => void;
}) {
  const [y, m] = prefix.split("-").map(Number);
  const rows = monthRows(prefix, false);
  const first = year.days[0]?.dateKey ?? "";
  const last = year.days.at(-1)?.dateKey ?? "";
  const touch = useRef<{ x: number; y: number } | null>(null);

  return (
    <section
      aria-label={`${monthName(y, m)} ${y}`}
      style={{ viewTransitionName: "yr-month" }}
      className="flex min-h-0 grow flex-col"
    >
      <header className="flex items-end justify-between gap-3 pb-3 sm:pb-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="-ml-1.5 flex touch-target items-center gap-0.5 rounded-full py-1 pr-2.5 pl-1 text-[14px] font-medium text-primary transition-colors hover:bg-primary/10"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {schoolYearLabel(year.startYear)}
          </button>
          <h1 className="mt-1 whitespace-nowrap text-[1.5rem] font-bold leading-none tracking-tight sm:text-[2.25rem]">
            {monthName(y, m)}{" "}
            <span className="font-normal text-muted-foreground">{y}</span>
          </h1>
        </div>
        <nav
          aria-label="Hónap"
          className="flex shrink-0 items-center gap-1 rounded-full bg-foreground/[0.05] p-1"
        >
          <button
            type="button"
            onClick={() => onStep(-1)}
            disabled={!canPrev}
            aria-label="Előző hónap"
            className="flex size-8 touch-target items-center justify-center rounded-full text-muted-strong transition-colors hover:bg-foreground/10 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onToday ?? undefined}
            disabled={!onToday}
            className="h-8 touch-target rounded-full px-3 text-[13px] font-semibold transition-colors hover:bg-foreground/10 disabled:text-muted-foreground disabled:hover:bg-transparent"
          >
            Ma
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            disabled={!canNext}
            aria-label="Következő hónap"
            className="flex size-8 touch-target items-center justify-center rounded-full text-muted-strong transition-colors hover:bg-foreground/10 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      </header>

      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          const t = e.changedTouches[0];
          touch.current = null;
          if (!s || !t) return;
          const dx = t.clientX - s.x;
          const dy = t.clientY - s.y;
          //* Vízszintes húzás lapoz; a függőleges a lap görgetése marad.
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx < 0 && canNext) onStep(1);
          if (dx > 0 && canPrev) onStep(-1);
        }}
        className="grid min-h-0 grow grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] sm:grid-cols-[2.5rem_repeat(7,minmax(0,1fr))]"
        style={{
          gridTemplateRows: `auto repeat(${rows.length}, minmax(var(--mcell), 1fr))`,
        }}
      >
        {WEEKDAY_LONG.map((d, i) => (
          <span
            key={d}
            style={{ gridRow: 1, gridColumn: i + 2 }}
            className={cn(
              "pb-1.5 text-right text-[11px] font-medium sm:pr-2 sm:text-[12px]",
              i >= 5 ? "text-muted-foreground/70" : "text-muted-foreground",
            )}
          >
            <span className="hidden lg:inline">{d}</span>
            <span className="block text-center lg:hidden">
              {WEEKDAY_SHORT[i]}
            </span>
          </span>
        ))}

        {rows.map((row, r) => {
          const week = year.weeks.get(row[0]);
          const segments = rowSegments(
            year,
            row,
            (k) => k >= first && k <= last,
          );
          const barred = new Set<number>();
          for (const s of segments) {
            for (let c = s.c0; c < s.c0 + s.n; c++) barred.add(c);
          }
          return [
            <span
              key={`w${row[0]}`}
              style={{ gridRow: r + 2, gridColumn: 1 }}
              className="flex flex-col items-center gap-0.5 border-t border-border/70 pt-2 leading-none"
            >
              {week && (week.teaching > 0 || week.partial) && (
                <>
                  <span
                    className={cn(
                      "text-[11px] tabular-nums sm:text-[13px]",
                      week.teaching < 5
                        ? "font-bold text-primary"
                        : "font-medium text-muted-foreground",
                    )}
                  >
                    {week.partial ? "?" : week.teaching}
                  </span>
                  <span className="hidden text-[9px] font-medium text-muted-foreground/70 sm:block">
                    nap
                  </span>
                  {week.letter && (
                    <span className="mt-0.5 text-[9px] font-semibold text-muted-foreground/70 sm:text-[10px]">
                      {week.letter}
                    </span>
                  )}
                </>
              )}
            </span>,
            ...segments.map((s) => (
              <span
                key={`s${s.run.id}-${row[s.c0]}`}
                aria-hidden
                style={{
                  gridRow: r + 2,
                  gridColumn: `${s.c0 + 2} / span ${s.n}`,
                }}
                className={cn(
                  "relative z-0 border-t border-border/70",
                  seasonClass(s.run),
                )}
              >
                <span className="yr-wash absolute inset-0" />
                <Weather
                  season={seasonOf(s.run)}
                  cols={s.n}
                  size="full"
                  seed={`m${s.run.id}:${row[s.c0]}`}
                />
                <span
                  className={cn(
                    "yr-bar absolute top-[2.125rem] h-[5px] overflow-hidden whitespace-nowrap sm:top-9 lg:h-5 lg:px-2 lg:text-[11px] lg:leading-5 lg:font-semibold",
                    s.startsHere
                      ? "left-1 rounded-l-full lg:left-1.5"
                      : "left-0",
                    s.endsHere
                      ? "right-1 rounded-r-full lg:right-1.5"
                      : "right-0",
                    seasonClass(s.run),
                  )}
                >
                  <span className="hidden lg:inline">
                    {s.run.name}
                    {s.run.reason && (
                      <span className="font-normal opacity-75">
                        {" "}
                        · {s.run.reason}
                      </span>
                    )}
                  </span>
                </span>
              </span>
            )),
            ...row.map((key, c) => {
              const inMonth = key.startsWith(prefix);
              const inYear = key >= first && key <= last;
              const day = year.byDate.get(key);
              const run = day?.runId != null ? year.runs[day.runId] : null;
              const notes = (day?.notes ?? []).filter(
                (line) => !run || breakNameOf(line) !== run.name,
              );
              const isToday = key === today;
              const isSel = key === selected && inMonth;
              const shown = notes.slice(0, MAX_LINES);
              const more = notes.length - shown.length;
              return (
                <button
                  key={key}
                  type="button"
                  data-mday={key}
                  disabled={!inYear}
                  tabIndex={isSel ? 0 : -1}
                  aria-pressed={isSel}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`${longDate(key)}${run ? `, ${run.name}` : day?.kind === "teaching" ? ", tanítási nap" : ""}${day?.shortened ? ", rövidített órák" : ""}${notes.length ? `, ${notes.length} bejegyzés` : ""}`}
                  onClick={() => onSelect(key)}
                  onKeyDown={(e) => onKeyNav(key, e)}
                  style={{ gridRow: r + 2, gridColumn: c + 2 }}
                  className={cn(
                    "relative z-10 flex min-h-0 min-w-0 flex-col items-stretch overflow-hidden border-t border-border/70 px-0.5 pt-1 pb-1 text-left outline-none transition-colors sm:px-1.5",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    c >= 5 && !barred.has(c) && "bg-foreground/[0.025]",
                    !inYear && "cursor-default",
                  )}
                >
                  <span className="flex justify-center lg:justify-end">
                    <span
                      className={cn(
                        "flex size-7 items-center justify-center text-[14px] tabular-nums sm:text-[15px]",
                        inMonth || isToday
                          ? dayNumberClass(day, run, isToday)
                          : "text-muted-foreground/45",
                        isSel &&
                          "font-semibold underline decoration-2 underline-offset-4",
                      )}
                    >
                      {Number(key.slice(8))}
                    </span>
                  </span>

                  {inMonth && (
                    <>
                      {/*//* Telefonon pöttyök — a bejegyzések száma, legfeljebb három. */}
                      <span className="mt-1 flex justify-center gap-[3px] lg:hidden">
                        {notes.slice(0, 3).map((_, i) => (
                          <span
                            // biome-ignore lint/suspicious/noArrayIndexKey: csak darabszám, nincs saját azonosítója
                            key={i}
                            className="size-[4px] rounded-full bg-foreground/55"
                          />
                        ))}
                      </span>
                      <span
                        className={cn(
                          "hidden min-h-0 flex-col gap-[3px] lg:flex",
                          barred.has(c) ? "mt-7" : "mt-1",
                        )}
                      >
                        {day?.shortened && (
                          <span className="yr-shortened text-[10px] leading-[15px] font-semibold">
                            Rövidített órák
                          </span>
                        )}
                        {shown.map((line, i) => {
                          const { time, text } = splitNote(line);
                          return (
                            <span
                              // biome-ignore lint/suspicious/noArrayIndexKey: a forrás sorrendje, ismétlődhet
                              key={i}
                              className="flex min-w-0 items-baseline gap-1 text-[11px] leading-[15px]"
                            >
                              <span className="size-[6px] shrink-0 translate-y-[-1px] self-center rounded-full bg-primary" />
                              {time && (
                                <span className="shrink-0 tabular-nums text-muted-foreground">
                                  {time.replace(/-t[óő]l$/, "")}
                                </span>
                              )}
                              <span className="truncate text-foreground/90">
                                {text}
                              </span>
                            </span>
                          );
                        })}
                        {more > 0 && (
                          <span className="pl-[10px] text-[11px] leading-[15px] text-muted-foreground">
                            +{more} további
                          </span>
                        )}
                      </span>
                    </>
                  )}
                </button>
              );
            }),
          ];
        })}
      </div>
    </section>
  );
}

/** A nap, ahova egy hónap megnyitásakor a kijelölés kerül. */
export function defaultDayOf(
  year: SchoolYear,
  prefix: string,
  today: string,
): string {
  if (today.startsWith(prefix)) return today;
  const days = year.days.filter((d) => d.dateKey.startsWith(prefix));
  return (
    days.find((d) => d.kind === "teaching")?.dateKey ??
    days[0]?.dateKey ??
    `${prefix}-01`
  );
}

export function shiftMonth(prefix: string, dir: -1 | 1): string {
  return addDaysKey(`${prefix}-15`, dir * 30).slice(0, 7);
}
