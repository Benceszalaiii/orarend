"use client";

import "./utemterv.css";
import { ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { CrestField, PAGE_CHROME } from "@/components/chrome/page-field";
import { SITE_BAR_MAX, StandingLine } from "@/components/chrome/standing-line";
import { ErrorPanel } from "@/components/ma/error-panel";
import { SiteFooter } from "@/components/site-footer";
import { addDaysKey, todayKey } from "@/components/timetable/shared";
import { JiLoader } from "@/components/ui/ji-loader";
import { loadRingSystemNames } from "@/lib/school-calendar";
import {
  cachedSchoolYear,
  type FreeRun,
  loadSchoolYear,
  type SchoolYear,
  schoolYearLabel,
  schoolYearMonths,
  schoolYearOf,
  yearNow,
} from "@/lib/school-year";
import { describeTimetableFailure, type TimetableError } from "@/lib/timetable";
import { cn } from "@/lib/utils";
import { BreakChips } from "./_components/break-chips";
import { BreakList } from "./_components/break-list";
import { DayPanel } from "./_components/day-panel";
import {
  daysBetween,
  monthName,
  rangeLabel,
  shortDate,
} from "./_components/format";
import { defaultDayOf, MonthView, shiftMonth } from "./_components/month-view";
import {
  GoogleCalendarView,
  readSource,
  SOURCE_PARAM,
  SourceToggle,
  type UtemtervSource,
} from "./_components/source-toggle";
import { YearMonth } from "./_components/year-month";
import { YearRibbon } from "./_components/year-ribbon";

//* ---------------------------------------------------------------------------
//* ÜTEMTERV — A TANÉV EGY KÉPERNYŐN (JDLK-56)
//* ---------------------------------------------------------------------------
//! A NAPTÁR KÉT NÉZETE, A DIÁK KÉRDÉSÉRE ÁTSZABVA.
//!  • ÉV: tizenkét hónap a teljes szélességen, ahogy a Naptár évnézete. A lap
//!    teteje egy mondattal megválaszolja, amiért a legtöbben jönnek (mennyi van
//!    még a következő szünetig), alatta a tanév szalagja és a szünetek sora. A
//!    szünetek évszakszínű sávok, bennük az évszak időjárásával.
//!  • HÓNAP: egy hónapra kattintva az a hónap a helyéből kinagyítódik (View
//!    Transitions), nagy cellákkal, a napok bejegyzéseivel, a szünet egész
//!    napos címkés sávjával. Görgetéssel vagy a ‹ › gombokkal lehet hónapot
//!    váltani; a „‹ 2026/27" visszakicsinyít.
//*
//! RÁMUTATÁSRA SEMMI NEM VÁLTOZIK. Minden nézetváltás és kijelölés
//! kattintásra (koppintásra) történik — egérrel, ujjal és billentyűzettel
//! ugyanaz a lap.
//*
//! A HÓNAP A CÍMBEN ÁLL (`?honap=2026-10`), és a böngésző Vissza gombja
//! ugyanúgy kicsinyít, mint a lap saját „‹ 2026/27" gombja.

const YEAR_PARAM = "tanev";
const MONTH_PARAM = "honap";

type View = { kind: "year" } | { kind: "month"; prefix: string };

function readParams(fallbackYear: number): {
  startYear: number;
  month: string | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get(YEAR_PARAM);
    const n = raw ? Number(raw.slice(0, 4)) : Number.NaN;
    const startYear =
      Number.isInteger(n) && Math.abs(n - fallbackYear) <= 1 ? n : fallbackYear;
    const m = params.get(MONTH_PARAM);
    const month = m && /^\d{4}-\d{2}$/.test(m) ? m : null;
    return { startYear, month };
  } catch {
    return { startYear: fallbackYear, month: null };
  }
}

//! A HAVI NÉZET NAP-PANELJE EGYSZER ÉL, NEM KÉTSZER. Asztalon a jobb hasábban
//! áll, keskenyebben a rács alatt — eddig mindkettő megszületett, és CSS
//! rejtette el az egyiket, így minden kattintás két panelt (és két láblécet)
//! rajzolt újra. A küszöb a Tailwind `lg`-je (64rem), ugyanaz, ami a hasábot
//! kirakja. `useSyncExternalStore`, hogy az első rajz már a valódi alakkal
//! menjen (a lap csak kliensoldalon él, lásd `utemterv-loader.tsx`).
const WIDE = "(min-width: 64rem)";

function subscribeWide(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function useWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}

function inYear(startYear: number, prefix: string): boolean {
  return schoolYearMonths(startYear).some(
    ({ year, month }) => `${year}-${String(month).padStart(2, "0")}` === prefix,
  );
}

//! ─── A NÉZETVÁLTÁS ───────────────────────────────────────────────────────
//! A View Transitions API pillanatképet vesz a régi és az új állapotról, és
//! a `yr-month` nevű elemet a kettő között átúsztatja (lásd `utemterv.css`).
//! A React állapotfrissítése a visszahívásban `flushSync`-kel fut le, hogy az
//! új pillanatkép már az új nézetet lássa. Ahol nincs API, vagy a felhasználó
//! kevesebb mozgást kér, a váltás azonnali.
type DocWithVT = Document & {
  startViewTransition?: (cb: () => void) => { finished: Promise<void> };
};

function transition(
  update: () => void,
  from?: HTMLElement | null,
): Promise<void> {
  const doc = document as DocWithVT;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduce) {
    flushSync(update);
    return Promise.resolve();
  }
  if (from) from.style.viewTransitionName = "yr-month";
  const t = doc.startViewTransition(() => flushSync(update)) as {
    finished: Promise<void>;
    ready?: Promise<void>;
  };
  //* Egy gyors második kattintás az előző átmenetet átugratja — az nem hiba,
  //* a nézet attól a helyén van.
  t.ready?.catch(() => {});
  return t.finished
    .catch(() => {})
    .finally(() => {
      if (from) from.style.viewTransitionName = "";
    });
}

export function UtemtervPage() {
  const today = useMemo(() => todayKey(), []);
  const wide = useWide();
  const currentYear = schoolYearOf(today);
  const initial = useMemo(() => readParams(currentYear), [currentYear]);
  const [startYear, setStartYear] = useState(initial.startYear);
  const [view, setView] = useState<View>(() =>
    initial.month && inYear(initial.startYear, initial.month)
      ? { kind: "month", prefix: initial.month }
      : { kind: "year" },
  );
  const [year, setYear] = useState<SchoolYear | null>(null);
  const [error, setError] = useState<TimetableError | null>(null);
  const [pending, setPending] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [ringNames, setRingNames] = useState<Map<number, string>>(new Map());
  const [selected, setSelected] = useState(today);
  const [source, setSourceState] = useState<UtemtervSource>(readSource);
  const setSource = useCallback((next: UtemtervSource) => {
    setSourceState(next);
    try {
      const url = new URL(window.location.href);
      if (next === "google") url.searchParams.set(SOURCE_PARAM, "google");
      else url.searchParams.delete(SOURCE_PARAM);
      window.history.replaceState(window.history.state, "", url);
    } catch {
      /* a cím frissítése kényelmi funkció */
    }
  }, []);
  //* A hónap, amibe a visszakicsinyítés érkezik — ennek a kis hónapnak kell
  //* a `yr-month` név az új pillanatképben.
  const [zoomTo, setZoomTo] = useState<string | null>(null);
  const focusNext = useRef(false);
  //* A saját „‹ 2026/27" gombunk is `history.back()`-et hív — az ebből jövő
  //* `popstate` már kész nézetet talál, nem indíthat még egy kicsinyítést.
  const ownPop = useRef(false);
  //* A `popstate` kezelője a legfrissebb tanévet olvassa, nem a feliratkozáskorit.
  const startYearRef = useRef(startYear);
  useEffect(() => {
    startYearRef.current = startYear;
  }, [startYear]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: az `attempt` szándékos újrafuttató jel (Újra gomb)
  useEffect(() => {
    //* Egy már betöltött tanévre visszalépve nincs mit várni: tizenkét kérés
    //* helyett azonnal ott van (lásd `cachedSchoolYear`).
    const hit = cachedSchoolYear(startYear);
    if (hit) {
      setYear(hit);
      setError(null);
      setPending(false);
      return;
    }
    const ctrl = new AbortController();
    setPending(true);
    void loadSchoolYear(startYear, ctrl.signal)
      .then((res) => {
        if (ctrl.signal.aborted) return;
        if (res.ok) {
          setYear(res.year);
          setError(null);
        } else {
          setError(res.error);
        }
        setPending(false);
      })
      .catch((err: unknown) => {
        //! A MEGSZAKÍTÁS NEM HIBA, MINDEN MÁS AZ. Ha itt csak elnyelnénk, a
        //! lap örökké töltene — a hibát meg kell nevezni, és az Újra gombot
        //! oda kell adni (PRODUCT.md, 1. elv).
        if (ctrl.signal.aborted) return;
        setError(describeTimetableFailure(err));
        setPending(false);
      });
    return () => ctrl.abort();
  }, [startYear, attempt]);

  useEffect(() => {
    void loadRingSystemNames().then(setRingNames);
  }, []);

  //! A CÍM KÖVETI A NÉZETET. A tanévváltás csak átírja (`replaceState`), a
  //! hónap megnyitása viszont ÚJ bejegyzés (`pushState`) — így a böngésző
  //! Vissza gombja a hónapból az évbe visz, nem el a lapról.
  const writeUrl = useCallback(
    (sy: number, month: string | null, mode: "push" | "replace") => {
      try {
        const url = new URL(window.location.href);
        if (sy === currentYear) url.searchParams.delete(YEAR_PARAM);
        else url.searchParams.set(YEAR_PARAM, String(sy));
        if (month) url.searchParams.set(MONTH_PARAM, month);
        else url.searchParams.delete(MONTH_PARAM);
        if (url.href === window.location.href) return;
        if (mode === "push") {
          window.history.pushState({ utemterv: month }, "", url);
        } else {
          window.history.replaceState(window.history.state, "", url);
        }
      } catch {
        /* a cím frissítése kényelmi funkció */
      }
    },
    [currentYear],
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: csak a tanévváltás írja át a címet; a hónap a saját lépésében kerül bele
  useEffect(() => {
    writeUrl(startYear, view.kind === "month" ? view.prefix : null, "replace");
  }, [startYear]);

  const stale = year !== null && year.startYear !== startYear;

  //* Tanévet váltva a kijelölés a tanévben marad.
  useEffect(() => {
    if (!year || year.startYear !== startYear) return;
    setSelected((prev) => {
      if (year.byDate.has(prev)) return prev;
      if (year.byDate.has(today)) return today;
      return (
        year.days.find((d) => d.kind === "teaching")?.dateKey ??
        year.days[0].dateKey
      );
    });
  }, [year, startYear, today]);

  //* Közvetlen hivatkozással (`?honap=`) nyitva a kijelölés a hónapba kerül.
  useEffect(() => {
    if (!year || view.kind !== "month") return;
    if (!selected.startsWith(view.prefix)) {
      setSelected(defaultDayOf(year, view.prefix, today));
    }
  }, [year, view, selected, today]);

  //* ─── NÉZETVÁLTÁSOK ─────────────────────────────────────────────────────
  const openMonth = useCallback(
    (prefix: string, day: string | null, el: HTMLElement | null) => {
      const y = year;
      if (!y) return;
      void transition(() => {
        setView({ kind: "month", prefix });
        setSelected(day ?? defaultDayOf(y, prefix, today));
        window.scrollTo(0, 0);
      }, el);
      writeUrl(y.startYear, prefix, "push");
    },
    [year, today, writeUrl],
  );

  const backToYear = useCallback(
    (fromHistory = false) => {
      if (view.kind !== "month") return;
      const prefix = view.prefix;
      void transition(() => {
        setView({ kind: "year" });
        setZoomTo(prefix);
      }).then(() => setZoomTo(null));
      //* A kicsinyítés után a kis hónap legyen szem előtt (telefonon a lap
      //* görgetve van) — a pillanatkép előtt, egy képkockával később.
      requestAnimationFrame(() => {
        document
          .querySelector(`[data-month="${prefix}"]`)
          ?.scrollIntoView({ block: "nearest" });
      });
      if (!fromHistory) {
        const s = window.history.state as { utemterv?: string } | null;
        if (s?.utemterv) {
          ownPop.current = true;
          window.history.back();
        } else writeUrl(startYear, null, "replace");
      }
    },
    [view, startYear, writeUrl],
  );

  const showMonth = useCallback(
    (prefix: string, select?: string, focus = false) => {
      if (!year || !inYear(year.startYear, prefix)) return;
      focusNext.current = focus;
      setView({ kind: "month", prefix });
      setSelected(select ?? defaultDayOf(year, prefix, today));
      writeUrl(year.startYear, prefix, "replace");
    },
    [year, today, writeUrl],
  );

  const stepMonth = useCallback(
    (dir: -1 | 1, focus = false) => {
      if (view.kind === "month") {
        showMonth(shiftMonth(view.prefix, dir), undefined, focus);
      }
    },
    [view, showMonth],
  );

  //* A szomszéd hónapra eső nap a saját hónapját nyitja meg.
  const selectDay = useCallback(
    (key: string, focus = false) => {
      if (!year?.byDate.has(key)) return;
      const prefix = key.slice(0, 7);
      if (view.kind === "month" && prefix !== view.prefix) {
        showMonth(prefix, key, focus);
        return;
      }
      focusNext.current = focus;
      setSelected(key);
    },
    [year, view, showMonth],
  );

  const pickRun = useCallback(
    (run: FreeRun, el?: HTMLElement | null) => {
      const prefix = run.start.slice(0, 7);
      if (view.kind === "month") {
        showMonth(prefix, run.start);
        return;
      }
      openMonth(
        prefix,
        run.start,
        el ?? document.querySelector<HTMLElement>(`[data-month="${prefix}"]`),
      );
    },
    [view, openMonth, showMonth],
  );

  //* A böngésző Vissza/Előre gombja.
  useEffect(() => {
    const onPop = () => {
      if (ownPop.current) {
        ownPop.current = false;
        //! A VISSZALÉPÉS KÖZBEN A TANÉV IS VÁLTHATOTT („Idei tanév" a havi
        //! nézetből). A `history.back()` aszinkron: mire ideér, az év-bejegyzés
        //! a RÉGI `?tanev=`-t hozza vissza, miközben a lap már az ideit mutatja.
        //! A cím a nézetet követi, nem azt a bejegyzést, ahová a Vissza ért.
        writeUrl(startYearRef.current, null, "replace");
        return;
      }
      const { month } = readParams(currentYear);
      if (month && year && inYear(year.startYear, month)) {
        if (view.kind === "year") {
          openMonth(
            month,
            null,
            document.querySelector<HTMLElement>(`[data-month="${month}"]`),
          );
        }
      } else if (view.kind === "month") {
        backToYear(true);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [currentYear, year, view, openMonth, backToYear, writeUrl]);

  const onKeyNav = useCallback(
    (from: string, e: React.KeyboardEvent) => {
      if (!year || view.kind !== "month") return;
      const dow = year.byDate.get(from)?.dow ?? 0;
      const step: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -7,
        ArrowDown: 7,
        Home: -dow,
        End: 6 - dow,
      };
      if (e.key === "Escape") {
        e.preventDefault();
        backToYear();
        return;
      }
      if (e.key === "PageUp" || e.key === "PageDown") {
        e.preventDefault();
        stepMonth(e.key === "PageUp" ? -1 : 1, true);
        return;
      }
      const delta = step[e.key];
      if (delta === undefined) return;
      e.preventDefault();
      const next = addDaysKey(from, delta);
      if (next !== from) selectDay(next, true);
    },
    [year, view, selectDay, stepMonth, backToYear],
  );

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    document
      .querySelector<HTMLElement>(
        `[data-calendar-month]:not([inert]) [data-mday="${selected}"]`,
      )
      ?.focus({ preventScroll: true });
  }, [selected]);

  const minYear = currentYear - 1;
  const maxYear = currentYear + 1;

  const line = (
    <StandingLine
      line={{
        subject: "Ütemterv",
        context:
          view.kind === "month"
            ? `${monthName(Number(view.prefix.slice(0, 4)), Number(view.prefix.slice(5)))} · ${schoolYearLabel(startYear)}`
            : `${schoolYearLabel(startYear)} tanév`,
        weekLetter:
          startYear === currentYear
            ? (year?.byDate.get(today)?.week ?? "")
            : "",
        offCurrent: startYear !== currentYear,
        onReturn: () => {
          if (view.kind === "month") backToYear();
          setStartYear(currentYear);
        },
        returnLabel: "Idei tanév",
        returnTitle: "Vissza az idei tanévre",
      }}
    />
  );

  const monthView = view.kind === "month" && year ? view : null;
  const google = source === "google";

  return (
    <main
      className={cn(
        "relative flex min-h-[100dvh] flex-col bg-background tt-safe lg:h-[100dvh] lg:overflow-hidden",
      )}
    >
      <CrestField />

      <div
        className={PAGE_CHROME}
        style={{ viewTransitionName: "utemterv-chrome" }}
      >
        <div className={cn("mx-auto w-full", SITE_BAR_MAX)}>{line}</div>
      </div>

      {google ? (
        <div
          className={cn(
            "relative z-10 mx-auto flex w-full grow flex-col gap-4 px-4 pt-5 pb-6 sm:px-6 lg:min-h-0 lg:px-8 lg:pt-4 lg:pb-5",
            SITE_BAR_MAX,
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[1.375rem] font-bold tracking-tight">
              Az iskola naptára
            </h1>
            <SourceToggle value={source} onChange={setSource} />
          </div>
          <GoogleCalendarView />
        </div>
      ) : !year ? (
        <div className="relative z-10 flex grow items-start justify-center px-4 pt-16">
          {error ? (
            <div className="w-full max-w-lg">
              <ErrorPanel
                error={error}
                pending={pending}
                onRetry={() => setAttempt((n) => n + 1)}
              />
            </div>
          ) : (
            <JiLoader className="w-16" />
          )}
        </div>
      ) : monthView ? (
        <div
          className={cn(
            "relative z-10 mx-auto flex w-full grow flex-col",
            SITE_BAR_MAX,
            "lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_21rem] xl:grid-cols-[minmax(0,1fr)_23rem]",
          )}
        >
          <div className="flex min-h-0 min-w-0 flex-col px-3 pt-4 pb-6 sm:px-6 lg:pt-5 lg:pr-6 lg:pb-5 lg:pl-8">
            <MonthView
              year={year}
              prefix={monthView.prefix}
              today={today}
              selected={selected}
              canPrev={inYear(year.startYear, shiftMonth(monthView.prefix, -1))}
              canNext={inYear(year.startYear, shiftMonth(monthView.prefix, 1))}
              onSelect={selectDay}
              onSnap={showMonth}
              onStep={stepMonth}
              onToday={
                year.byDate.has(today) && selected !== today
                  ? () => showMonth(today.slice(0, 7), today)
                  : null
              }
              onBack={() => backToYear()}
              onKeyNav={onKeyNav}
            />
            {!wide && (
              <DayPanel
                year={year}
                dateKey={selected}
                today={today}
                ringNames={ringNames}
                onSelect={selectDay}
                className="mt-6 border-t border-border/70 pt-5"
              />
            )}
          </div>

          {wide && (
            <aside
              aria-label="A kijelölt nap és a szünetek"
              className="flex min-h-0 flex-col overflow-y-auto border-l border-border/60 bg-card/40"
            >
              <div className="flex flex-col gap-9 px-5 pt-6 pb-8">
                <DayPanel
                  year={year}
                  dateKey={selected}
                  today={today}
                  ringNames={ringNames}
                  onSelect={selectDay}
                />
                <BreakList year={year} today={today} onPickRun={pickRun} />
              </div>
              <SiteFooter className="mt-auto" />
            </aside>
          )}
        </div>
      ) : (
        <div
          className={cn(
            "relative z-10 flex min-h-0 w-full grow flex-col lg:overflow-y-auto",
          )}
        >
          {/*//! A NAPTÁR ÉVNÉZETE EGY KÉPERNYŐ. A belső doboz legalább akkora,
              //! mint a görgető (`min-h-full`), és a hónapok kitöltik, ami a
              //! fejrész alatt marad — a lábléc így a hajtás ALATT áll, nem a
              //! hónapok helyéből vesz el. */}
          <div
            className={cn(
              "mx-auto flex w-full flex-col px-4 pt-5 pb-8 sm:px-6 lg:min-h-full lg:px-8 lg:pt-4 lg:pb-5",
              SITE_BAR_MAX,
            )}
          >
            <Summary
              year={year}
              startYear={startYear}
              currentYear={currentYear}
              today={today}
              stale={stale}
              pending={pending}
              canBack={startYear > minYear}
              canForward={startYear < maxYear}
              onStep={(d) => setStartYear((y) => y + d)}
              onRetry={() => setAttempt((n) => n + 1)}
              error={error}
              source={source}
              onSource={setSource}
            />

            <div
              className={cn(
                "transition-opacity duration-300",
                stale && "opacity-40",
              )}
            >
              <div className="mt-5 lg:mt-4">
                <YearRibbon year={year} today={today} onPickRun={pickRun} />
              </div>
              <BreakChips
                year={year}
                today={today}
                onPick={pickRun}
                className="mt-4"
              />
              <Legend className="mt-3" />
            </div>

            <h2 className="sr-only">Hónapok</h2>
            <div
              className={cn(
                "mt-6 grid min-h-0 grow gap-x-3 gap-y-4 transition-opacity duration-300 sm:gap-x-5 lg:mt-4 lg:gap-x-6 lg:gap-y-2",
                "[--cell:1.4rem] [--wk:0.875rem] sm:[--cell:1.75rem] sm:[--wk:1.25rem] lg:[--cell:1.1rem] lg:[--wk:1.375rem]",
                "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 lg:grid-rows-[repeat(3,minmax(9.75rem,1fr))]",
                stale && "pointer-events-none opacity-40",
              )}
            >
              {schoolYearMonths(year.startYear).map((ym) => {
                const prefix = `${ym.year}-${String(ym.month).padStart(2, "0")}`;
                return (
                  <YearMonth
                    key={prefix}
                    year={year}
                    ym={ym}
                    today={today}
                    zoomTarget={zoomTo === prefix}
                    onOpen={openMonth}
                  />
                );
              })}
            </div>
          </div>
          {wide && <SiteFooter className="relative z-10" />}
        </div>
      )}

      {!wide && <SiteFooter className="relative z-10" />}
    </main>
  );
}

//* ---------------------------------------------------------------------------
//* A VÁLASZ — EGY MONDAT A LAP TETEJÉN
//* ---------------------------------------------------------------------------

function article(word: string): string {
  return /^[aáeéiíoóöőuúüű]/i.test(word) ? "az" : "a";
}

function Summary({
  year,
  startYear,
  currentYear,
  today,
  stale,
  pending,
  canBack,
  canForward,
  onStep,
  onRetry,
  error,
  source,
  onSource,
}: {
  year: SchoolYear;
  startYear: number;
  currentYear: number;
  today: string;
  stale: boolean;
  pending: boolean;
  canBack: boolean;
  canForward: boolean;
  onStep: (d: -1 | 1) => void;
  onRetry: () => void;
  error: TimetableError | null;
  source: UtemtervSource;
  onSource: (next: UtemtervSource) => void;
}) {
  const now = yearNow(year, today);
  const isCurrent = year.startYear === currentYear;
  const firstTeaching = year.days.find((d) => d.kind === "teaching")?.dateKey;
  const breaks = year.runs.filter((r) => r.tier === "break").length;

  let headline: React.ReactNode;
  let sub: string | null = null;

  if (isCurrent && now.current && now.current.tier !== "day") {
    const back = year.days.find(
      (d) => d.dateKey > (now.current?.end ?? "") && d.kind === "teaching",
    );
    const left = daysBetween(today, now.current.end) + 1;
    headline = (
      <>
        <span className="text-primary">{now.current.name}</span> — még{" "}
        <span className="tabular-nums">{left}</span> nap szabad.
      </>
    );
    sub = [
      rangeLabel(now.current.start, now.current.end),
      back ? `Újra tanítás: ${shortDate(back.dateKey)}` : null,
    ]
      .filter(Boolean)
      .join(" · ");
  } else if (isCurrent && now.nextBreak && now.teachingUntilBreak !== null) {
    const name = now.nextBreak.name.toLowerCase();
    headline = (
      <>
        Még{" "}
        <span className="tabular-nums text-primary">
          {now.teachingUntilBreak}
        </span>{" "}
        tanítási nap {article(name)} {name}ig.
      </>
    );
    const parts = [
      `${now.nextBreak.name}: ${rangeLabel(now.nextBreak.start, now.nextBreak.end)}, ${now.nextBreak.length} nap`,
    ];
    if (now.nextFree && now.nextFree.id !== now.nextBreak.id) {
      parts.push(
        `előtte ${now.nextFree.name.toLowerCase()}: ${rangeLabel(now.nextFree.start, now.nextFree.end)}`,
      );
    }
    sub = parts.join(" · ");
  } else {
    headline = (
      <>
        <span className="tabular-nums">{year.teachingTotal}</span> tanítási nap,{" "}
        <span className="tabular-nums">{breaks}</span> szünet.
      </>
    );
    //! A JÖVŐ TANÉV RENDJE ELŐBB A TANÍTÁSI NAPOKKAL JELENIK MEG, A SZÜNETEK
    //! KÉSŐBB KERÜLNEK BELE. Ilyenkor a „205 tanítási nap, 1 szünet" igaz arra,
    //! ami a forrásban áll, de hamis arra, ami lesz — kimondjuk, hogy a rend
    //! még nem végleges, ahelyett hogy egy szünet nélküli évet ígérnénk.
    const provisional = !year.runs.some(
      (r) => r.tier === "break" && r.length < 21,
    );
    sub = [
      firstTeaching ? `Első tanítási nap: ${shortDate(firstTeaching)}` : null,
      provisional
        ? "A Jedlikinfo ennek a tanévnek a szüneteit még nem írta be — a rend nem végleges."
        : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
      )}
    >
      <div className={cn("min-w-0 transition-opacity", stale && "opacity-40")}>
        <h1 className="max-w-[28ch] text-[1.75rem] font-bold leading-[1.1] tracking-tight text-balance sm:text-[2.125rem]">
          {headline}
        </h1>
        {sub && (
          <p className="mt-1.5 text-[14px] text-pretty text-muted-strong first-letter:uppercase">
            {sub}
          </p>
        )}
        {isCurrent && (
          <p className="mt-0.5 text-[13px] tabular-nums text-muted-foreground">
            {now.teachingDone} / {year.teachingTotal} tanítási nap mögötted
          </p>
        )}
        {year.missingMonths.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-strong">
            Nem jött meg a Jedlikinfóból:{" "}
            {year.missingMonths
              .map((m) =>
                monthName(
                  Number(m.slice(0, 4)),
                  Number(m.slice(5)),
                ).toLowerCase(),
              )
              .join(", ")}
            .
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-full bg-foreground/[0.07] px-2.5 py-0.5 text-[12px] font-medium hover:bg-foreground/[0.12]"
            >
              <RotateCw
                className={cn("size-3", pending && "animate-spin")}
                aria-hidden
              />
              Újra
            </button>
          </p>
        )}
        {error && (
          <p className="mt-3 text-[13px] text-muted-strong">
            {error.title}.{" "}
            <button
              type="button"
              onClick={onRetry}
              className="font-medium underline underline-offset-2"
            >
              Újra
            </button>
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:flex-col sm:items-end">
        <SourceToggle value={source} onChange={onSource} />
        <nav
          aria-label="Tanév"
          className="flex shrink-0 items-center gap-1 rounded-full bg-foreground/[0.05] p-1"
        >
          <button
            type="button"
            onClick={() => onStep(-1)}
            disabled={!canBack}
            aria-label="Előző tanév"
            className="touch-target flex size-8 items-center justify-center rounded-full text-muted-strong transition-colors hover:bg-foreground/10 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span
            aria-live="polite"
            className="flex min-w-[5.5rem] items-center justify-center gap-1.5 px-1 text-[14px] font-semibold tabular-nums"
          >
            {pending && stale && (
              <RotateCw
                className="size-3 animate-spin text-muted-foreground"
                aria-hidden
              />
            )}
            {schoolYearLabel(startYear)}
          </span>
          <button
            type="button"
            onClick={() => onStep(1)}
            disabled={!canForward}
            aria-label="Következő tanév"
            className="touch-target flex size-8 items-center justify-center rounded-full text-muted-strong transition-colors hover:bg-foreground/10 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      </div>
    </div>
  );
}

//* ---------------------------------------------------------------------------
//* JELMAGYARÁZAT
//* ---------------------------------------------------------------------------

function Legend({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Jelmagyarázat"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground",
        className,
      )}
    >
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="flex -space-x-1">
          <span className="yr-swatch season-autumn size-3 rounded-full ring-1 ring-background" />
          <span className="yr-swatch season-winter size-3 rounded-full ring-1 ring-background" />
          <span className="yr-swatch season-spring size-3 rounded-full ring-1 ring-background" />
          <span className="yr-swatch season-summer size-3 rounded-full ring-1 ring-background" />
        </span>
        Szünet
      </li>
      <li className="font-medium text-primary">Hosszú hétvége, szabadnap</li>
      <li className="yr-today font-semibold">Ma</li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="size-[5px] rounded-full bg-foreground/55"
        />
        Bejegyzés
      </li>
      <li className="yr-shortened font-semibold">Rövidített órás nap</li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden
          className="text-[11px] font-bold tabular-nums text-primary"
        >
          4
        </span>
        Tanítási napok a héten
      </li>
    </ul>
  );
}
