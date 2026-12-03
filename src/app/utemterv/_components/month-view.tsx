"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";
import { addDaysKey } from "@/components/timetable/shared";
import {
  breakNameOf,
  type SchoolYear,
  schoolYearLabel,
  schoolYearMonths,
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
//! FÜGGŐLEGES GÖRGETÉSKOR A RÁCS EGÉSZ HÓNAPRA IGAZODIK.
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
const COLUMNS =
  "grid-cols-[1.25rem_repeat(7,minmax(0,1fr))] sm:grid-cols-[2.5rem_repeat(7,minmax(0,1fr))]";

export function MonthView({
  year,
  prefix,
  today,
  selected,
  canPrev,
  canNext,
  onSelect,
  onSnap,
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
  onSnap: (prefix: string) => void;
  onStep: (dir: -1 | 1) => void;
  onToday: (() => void) | null;
  onBack: () => void;
  onKeyNav: (from: string, e: React.KeyboardEvent) => void;
}) {
  const [y, m] = prefix.split("-").map(Number);
  const calendarRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  //! EGY KATTINTÁS EGY HÓNAPOT RAJZOL ÚJRA, NEM TIZENKETTŐT. A görgető mind a
  //! tizenkét hónapot tartja (kb. 430 nap-gomb, 4500 elem), és egy nap
  //! kijelölése korábban mindet újrarajzolta. A rács ezért `memo`, a kijelölt
  //! napot csak az a hónap kapja, amelyikbe esik, a kezelők pedig állandó
  //! függvények, amelyek mindig a legfrissebbet hívják — így egy kattintás
  //! után csak a régi és az új kijelölés hónapja rajzolódik.
  const handlers = useRef({ onSelect, onKeyNav });
  useLayoutEffect(() => {
    handlers.current = { onSelect, onKeyNav };
  });
  const select = useCallback(
    (key: string) => handlers.current.onSelect(key),
    [],
  );
  const keyNav = useCallback(
    (from: string, e: React.KeyboardEvent) =>
      handlers.current.onKeyNav(from, e),
    [],
  );

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const target = viewport?.querySelector<HTMLElement>(
      `[data-calendar-month="${prefix}"]`,
    );
    if (
      viewport &&
      target &&
      Math.abs(viewport.scrollTop - target.offsetTop) > 1
    ) {
      viewport.scrollTop = target.offsetTop;
    }
  }, [prefix]);

  const syncSnap = useEffectEvent(
    (viewport: HTMLElement, target?: Element | null) => {
      const top = viewport.scrollTop;
      const panel =
        target instanceof HTMLElement
          ? target
          : Array.from(
              viewport.querySelectorAll<HTMLElement>("[data-calendar-month]"),
            ).find((month) => Math.abs(top - month.offsetTop) <= 1);
      const settledMonth = panel?.dataset.calendarMonth;
      if (
        settledMonth &&
        settledMonth !== prefix &&
        Math.abs(top - panel.offsetTop) <= 1
      ) {
        onSnap(settledMonth);
      }
    },
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    if (Reflect.has(viewport, "onscrollsnapchange")) {
      const onSnapChange = (event: Event) => {
        const { snapTargetBlock } = event as Event & {
          snapTargetBlock?: Element | null;
        };
        syncSnap(viewport, snapTargetBlock);
      };
      viewport.addEventListener("scrollsnapchange", onSnapChange);
      return () =>
        viewport.removeEventListener("scrollsnapchange", onSnapChange);
    }

    const settle = () => syncSnap(viewport);
    if (Reflect.has(viewport, "onscrollend")) {
      viewport.addEventListener("scrollend", settle);
      return () => viewport.removeEventListener("scrollend", settle);
    }

    //* Régebbi böngészőknél csak akkor váltunk címet, ha a görgetés megállt.
    let timer: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 160);
    };
    viewport.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      viewport.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const calendar = calendarRef.current;
    const viewport = viewportRef.current;
    if (!calendar || !viewport) return;
    let direction = 0;
    let lastWheel = 0;
    let gestureStart = 0;
    let lastDelta = 0;
    let peakDelta = 0;
    let origin: Element | null = null;
    let target: HTMLElement | null = null;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const onWheel = (event: WheelEvent) => {
      const { deltaX, deltaY, timeStamp } = event;
      const magnitude = Math.abs(deltaY);
      if (event.ctrlKey || magnitude <= Math.abs(deltaX)) return;
      if (event.cancelable) event.preventDefault();

      const nextDirection = Math.sign(deltaY);
      const sameGesture =
        nextDirection === direction && timeStamp - lastWheel < 95;
      //* A lendület még küldhet apró jeleket, amikor a következő húzás elindul.
      const renewedGesture =
        timeStamp - gestureStart >= 150 &&
        lastDelta <= peakDelta / 2 &&
        magnitude >= Math.max(2, lastDelta * 2);
      lastWheel = timeStamp;
      lastDelta = magnitude;
      if (sameGesture && !renewedGesture) {
        peakDelta = Math.max(peakDelta, magnitude);
        return;
      }

      direction = nextDirection;
      gestureStart = timeStamp;
      peakDelta = magnitude;
      const active = viewport.querySelector(
        "[data-calendar-month]:not([inert])",
      );
      const current = active === origin ? (target ?? active) : active;
      const adjacent =
        direction > 0
          ? current?.nextElementSibling
          : current?.previousElementSibling;
      if (!(adjacent instanceof HTMLElement)) return;
      origin = active;
      target = adjacent;
      viewport.scrollTo({
        top: adjacent.offsetTop,
        behavior: reduceMotion.matches ? "auto" : "smooth",
      });
    };
    calendar.addEventListener("wheel", onWheel, { passive: false });
    return () => calendar.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <section
      ref={calendarRef}
      aria-labelledby="yr-month-heading"
      style={{ viewTransitionName: "yr-month" }}
      className="flex h-[clamp(23rem,64dvh,38rem)] min-h-0 flex-col lg:h-auto lg:grow"
    >
      <header className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 pb-3 sm:pb-4">
        <button
          type="button"
          onClick={onBack}
          className="-ml-1.5 flex touch-target items-center justify-self-start gap-0.5 rounded-full py-1 pr-2.5 pl-1 text-[14px] font-medium text-primary transition-colors hover:bg-primary/10"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {schoolYearLabel(year.startYear)}
        </button>
        <h1
          id="yr-month-heading"
          aria-live="polite"
          className="col-start-1 row-start-2 mt-1 whitespace-nowrap text-[1.5rem] font-bold leading-none tracking-tight max-[380px]:col-span-2 sm:text-[2.25rem]"
        >
          {monthName(y, m)}{" "}
          <span className="font-normal text-muted-foreground">{y}</span>
        </h1>
        <nav
          aria-label="Hónap"
          className="col-start-2 row-span-2 row-start-1 flex items-center gap-1 self-end rounded-full bg-foreground/[0.05] p-1 max-[380px]:row-span-1 max-[380px]:self-center"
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
        aria-hidden
        className={cn(
          "yr-month-weekdays grid shrink-0 overflow-hidden",
          COLUMNS,
        )}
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
      </div>

      <section
        onTouchStart={(e) => {
          const t = e.touches.length === 1 ? e.touches[0] : null;
          touch.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const s = touch.current;
          const t = e.changedTouches[0];
          touch.current = null;
          if (!s || !t) return;
          const dx = t.clientX - s.x;
          const dy = t.clientY - s.y;
          //* A függőleges lapozást a böngésző görgeti.
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx < 0 && canNext) onStep(1);
          if (dx > 0 && canPrev) onStep(-1);
        }}
        ref={viewportRef}
        onTouchCancel={() => {
          touch.current = null;
        }}
        aria-label="Naptárrács"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a görgethető naptárrács billentyűzettel is használható
        tabIndex={0}
        className="yr-month-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {schoolYearMonths(year.startYear).map(({ year: y, month }) => {
          const monthPrefix = `${y}-${String(month).padStart(2, "0")}`;
          return (
            <MonthGrid
              key={monthPrefix}
              year={year}
              prefix={monthPrefix}
              active={prefix === monthPrefix}
              today={today}
              selected={selected.startsWith(monthPrefix) ? selected : null}
              onSelect={select}
              onKeyNav={keyNav}
            />
          );
        })}
      </section>
    </section>
  );
}

const MonthGrid = memo(function MonthGrid({
  year,
  prefix,
  active,
  today,
  selected,
  onSelect,
  onKeyNav,
}: {
  year: SchoolYear;
  prefix: string;
  active: boolean;
  today: string;
  /** A kijelölt nap, ha ebbe a hónapba esik — különben `null`. */
  selected: string | null;
  onSelect: (key: string) => void;
  onKeyNav: (from: string, e: React.KeyboardEvent) => void;
}) {
  const rows = monthRows(prefix, false);
  const first = year.days[0]?.dateKey ?? "";
  const last = year.days.at(-1)?.dateKey ?? "";

  return (
    <div
      data-calendar-month={prefix}
      inert={!active}
      className={cn("yr-month-grid grid h-full", COLUMNS)}
      style={{ gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))` }}
    >
      {rows.map((row, r) => {
        const week = year.weeks.get(row[0]);
        const segments = rowSegments(year, row, (k) => k >= first && k <= last);
        const barred = new Set<number>();
        for (const s of segments) {
          for (let c = s.c0; c < s.c0 + s.n; c++) barred.add(c);
        }
        return [
          <span
            key={`w${row[0]}`}
            style={{ gridRow: r + 1, gridColumn: 1 }}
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
                gridRow: r + 1,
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
                  s.startsHere ? "left-1 rounded-l-full lg:left-1.5" : "left-0",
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
                style={{ gridRow: r + 1, gridColumn: c + 2 }}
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
                    <span
                      className={cn(
                        "flex justify-center gap-[3px] lg:hidden",
                        barred.has(c) ? "mt-2.5" : "mt-1",
                      )}
                    >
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
  );
});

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
