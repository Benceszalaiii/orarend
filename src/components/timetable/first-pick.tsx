"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BrandLockup } from "@/components/brand/ji-mark";
import { spanFraction } from "@/components/timetable/now";
import { dateFromKey, minLabel } from "@/components/timetable/shared";
import {
  useClock,
  useClockDay,
  useClockMinute,
  useVisibilityEpoch,
} from "@/components/timetable/use-clock";
import { accentStyle } from "@/lib/accent";
import {
  type BellNow,
  type BoardChange,
  type BoardLesson,
  bellNow,
  boardDay,
  type ClassBoard,
  type ClassNow,
  classNow,
  classNowKey,
  type DaySpan,
  daySpan,
  isClassBoard,
  upcomingChanges,
} from "@/lib/class-board";
import {
  type ClassGrid,
  classGrid,
  shortTeacherName,
  type TeacherCell,
  type TeacherGrid,
  teacherGrid,
} from "@/lib/first-pick";
import { loadIdentity, saveIdentity } from "@/lib/identity";
import {
  fetchTimetableSubjects,
  SUBJECT_URL_PARAM,
  saveCachedSubject,
  type TimetableError,
  type TimetableSubject,
} from "@/lib/timetable";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ ELSŐ MEGNYITÁS LAPJA (JDLK-68) — AZ ISKOLA MOST
//! ═══════════════════════════════════════════════════════════════════════════
//! A `/` egyenesen az `/orarend`-re visz (`proxy.ts`). Aki itt még sosem
//! választott, az nem egy idegen osztály hetét kapja, hanem ezt a lapot.
//*
//! KÉT FÜL, EGY TÁBLA (a felhasználó döntése, 2026-12-07). „Osztályok" és
//! „Tanárok": a tanár NEM egy kinyitható névsort kap a diákok rácsa alatt,
//! hanem ugyanazt a táblát — egyforma cellák, a teljes név, egy koppintás,
//! és minden cella elárulja, hol tart most a gazdája.
//! - Osztályok: sor = évfolyam, oszlop = betű (A–E), minden cellán a teljes
//!   név („10B"); a többi csoport (9KNY, 13KE, Nagyinet) alatta, ugyanazokban
//!   az oszlopokban.
//! - Tanárok: ábécérend, és ahol új kezdőbetű jön, ott a betű a cella
//!   sarkában — keresőmező helyett ez a horgony a 90 név között.
//*
//! AMI A KORÁBBI VÁLTOZATOKBÓL KIESETT, ÉS MIÉRT (a felhasználó döntései):
//! - évfolyam-szegmens: két kattintás egy helyett;
//! - kereső: a rács egy koppintása elég, a mező csak zajt adott;
//! - a látható cím és utasítás (2026-12-07): azt magyarázták, amit egy rács
//!   nevekkel magától is elmond.
//*
//! MINDEN CELLA VALÓDI LINK (`?class=`, `/tanari?teacher=`). JavaScript
//! nélkül is működik, a kereső is követi, új lapon is megnyitható. A rejtett
//! fül is a HTML-ben áll (`hidden`), tehát a tanárok linkjeit is látja.
//*
//! A TÁBLA EGY ÉJSZAKAI INDULÁSI TÁBLA: fekete alap, 1 px-es vonalakkal
//! osztott, hézag nélküli mátrix, szögletes sarkok, színátmenet nélkül —
//! témától függetlenül (`.board-scope`, `globals.css`). A betű a lap saját
//! Geist-je, táblázatos számjegyekkel. A SZÍN AZ ADATÉ: a haladás-sáv viseli
//! a tantárgy színét (ugyanaz, mint a heti rácson), a piros pont a „most",
//! minden más három szürke szövegszerepből áll (`TEXT_2`, `TEXT_3`).
//*
//! AZ ADAT FÉLÓRÁNKÉNT EGY PILLANATKÉP (`/api/most`, a CDN tartja), a
//! „most"-ot a készülék órája számolja (`lib/class-board.ts`) — a tábla
//! másodpercre jár, a Jedlikinfo felé mégsem indul miatta egyetlen kérés.
//! ═══════════════════════════════════════════════════════════════════════════

//! A KIJELÖLÉS A PIRULA SZÍNE: címerkék alap. Az osztály cellája innen alakul
//! át a rács tetején álló pirulává (`orarend-client.tsx`), ugyanabban a kékben.
const FILL = "bg-primary text-ink-on-primary";

const FOCUS_RING =
  "outline-none focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ring";

//! HÁROM SZÖVEGSZEREP, NEM ÖT SZÜRKE: az elsődleges a `text-foreground` (név,
//! óra), a másodlagos a futó óra adata, a halvány minden meta (idő, „mára
//! vége", számok). Új szürkét ide kell felvenni, nem a helyszínen kikeverni.
const TEXT_2 = "text-foreground/70";
const TEXT_3 = "text-muted-foreground";

//! A CELLA KÉT SZINTES: fent a név, lent a műszer. A név a bal felső
//! sarokban áll akkor is, amikor alatta még nincs semmi (betöltés, hétvége)
//! — így az állapot megérkezése nem tolja el a feliratot, csak alá ír.
//! Telefonon 8 px a bélés: egy osztálycella ott ~67 px széles, és a
//! „Klub2 +1" 12 px-en is csak így fér ki. A vonalat a rács háttere adja.
const CELL =
  "relative flex min-w-0 flex-col justify-between overflow-hidden px-2 pt-3 pb-4 text-left transition-colors duration-150 select-none sm:px-3";
const CELL_IDLE = "bg-background hover:bg-foreground/5";
//* Az osztály neve egy sor (80 px), a tanáré kettő is lehet (104 px).
const CLASS_H = "h-20";
const TEACHER_H = "h-26";

//* A hullám lépésköze: ennyivel később pörög át a cella, mint a bal felső
//* szomszédja — így a csengetés kerete átlósan gördül végig a mátrixon.
const WAVE_STEP_MS = 46;

//* A panelek közös kerete és osztóvonala.
const RULE = "border-(--rule)";

type Tab = "class" | "teacher";

type PickHandler = (short: string, e: MouseEvent<HTMLAnchorElement>) => void;

/** Egy cella élő állapota: mi van most, és mikor pörögjön át. */
type CellLive = { now: ClassNow; key: string };
type LiveCells = Map<string, CellLive>;

export function FirstPick({
  classes: initialClasses,
  teachers: initialTeachers,
  onPickClass,
  live = true,
}: {
  /** A szerver által már betöltött osztálylista; üres, ha ott nem sikerült. */
  classes: TimetableSubject[];
  teachers: TimetableSubject[];
  /** Az osztály kiválasztása; a rács ugyanezen a címen nyílik ki. */
  onPickClass: (short: string, from: HTMLElement) => void;
  //! CSAK A LÁTHATÓ VÁLASZTÓ KÉRDEZ. A szerver-HTML-ben a választó annál is
  //! ott van, akinek már van osztálya (a CSS rejti el, lásd
  //! `orarend-client.tsx`) — neki a tábla adata fölösleges letöltés volna.
  live?: boolean;
}) {
  const [classes, setClasses] = useState(initialClasses);
  const [teachers, setTeachers] = useState(initialTeachers);
  const [classError, setClassError] = useState<TimetableError>();
  const [teacherError, setTeacherError] = useState<TimetableError>();
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("class");

  const grid = useMemo(() => classGrid(classes), [classes]);
  const roster = useMemo(() => teacherGrid(teachers), [teachers]);
  const classLabels = useMemo(() => gridLabels(grid), [grid]);
  const teacherLabels = useMemo(() => rosterLabels(roster), [roster]);
  const board = useClassBoard(live);

  //! A „MOST" PERCRE KELL, NEM MÁSODPERCRE. Az órák egész percben kezdődnek
  //! és végződnek, tehát a cellák csak percváltáskor rajzolódnak újra; a
  //! másodpercet egyedül a fej órája kéri.
  const minute = useClockMinute();
  const dayKey = useClockDay();
  const epoch = useVisibilityEpoch();
  const day = board.data && dayKey ? boardDay(board.data, dayKey) : -1;

  const classCells = useMemo(
    () => liveCells(board.data?.classes, classes, day, minute),
    [board.data, classes, day, minute],
  );
  const teacherCells = useMemo(
    () => liveCells(board.data?.teachers, teachers, day, minute),
    [board.data, teachers, day, minute],
  );

  const classScan = useBellScan(classCells);
  const teacherScan = useBellScan(teacherCells);

  //* Aki egyszer már tanárként nyitott meg valamit ezen a készüléken, annak
  //* a tanári fül nyílik. A hidratálás után dől el, hogy a szerver-HTML-lel
  //* ne vesszen össze.
  useEffect(() => {
    if (loadIdentity() === "teacher") setTab("teacher");
  }, []);

  //! A SZERVER CSAK GYORSÍT. Ha nála a Jedlikinfo nem válaszolt, a lista
  //! üresen érkezik — ilyenkor a böngésző kéri le, és ha ott is elbukik, a
  //! hiba a nevén szólal meg (`TimetableError`).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a `retry` az „Újra" gomb jele
  useEffect(() => {
    let cancelled = false;
    if (classes.length === 0) {
      fetchTimetableSubjects("class").then((list) => {
        if (cancelled) return;
        setClasses(list.subjects);
        setClassError(list.error);
      });
    }
    if (teachers.length === 0) {
      fetchTimetableSubjects("teacher").then((list) => {
        if (cancelled) return;
        setTeachers(list.subjects);
        setTeacherError(list.error);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const pickClass: PickHandler = (short, e) => {
    //* Módosítóval (új lap, új ablak) a böngészőé a kattintás.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    if (pending) return;
    setPending(`class:${short}`);
    onPickClass(short, e.currentTarget);
  };

  const pickTeacher: PickHandler = (short, e) => {
    //* Kimondott döntés: a tanári lap ezt nyitja meg legközelebb is, a `/ma`
    //* pedig tanári olvasatban áll — új lapon nyitva is.
    saveCachedSubject("teacher", short);
    saveIdentity("teacher");
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    if (pending) {
      e.preventDefault();
      return;
    }
    setPending(`teacher:${short}`);
  };

  const onRetry = () => setRetry((n) => n + 1);
  const shared = { minute, epoch };

  return (
    <main className="board-scope min-h-dvh bg-background pt-[env(safe-area-inset-top)] text-foreground tabular-nums">
      {/*//! TELEFONON A TÁBLA MAGA A LAP: széltől szélig, oldalsó keret és
          //! margó nélkül. Egy 375 px-es kijelzőn a 2×12 px-es margó és a két
          //! keretvonal egy osztálycella szélességének harmadát vitte el —
          //! épp azt a helyet, ahol a „Klub2 +1" elfért volna. A fej és a
          //! lábléc a saját 12 px-es beljével áll a tábla fölött és alatt;
          //! `sm`-től a tábla újra keretes panel a lap közepén.
          //! A biztonsági sáv (notch, lekerekített sarok) a szélekről a
          //! tartalom elé kerül, nem a tábla alá. */}
      <div className="mx-auto flex min-h-dvh w-full max-w-[42rem] flex-col pr-[env(safe-area-inset-right)] pb-[max(env(safe-area-inset-bottom),1rem)] pl-[env(safe-area-inset-left)] sm:px-5 lg:max-w-[56rem]">
        <header
          className={cn(
            "flex h-12 shrink-0 items-stretch justify-between gap-4 border-b px-3 sm:px-0",
            RULE,
          )}
        >
          <Link
            href="/terminal"
            //* A fej teljes magassága a koppintási felület (48 px), nem csak
            //* a felirat 20 px-e.
            className={cn("flex items-center text-[15px]", FOCUS_RING)}
            aria-label="Jedlik Info — a nyitólap"
          >
            <BrandLockup />
          </Link>
          <Link
            href="/terminal"
            className={cn(
              "flex items-center text-[13px] transition-colors duration-150 hover:text-foreground",
              TEXT_3,
              FOCUS_RING,
            )}
          >
            Mi ez az oldal?
          </Link>
        </header>

        {/*//! NINCS LÁTHATÓ CÍM ÉS NINCS UTASÍTÁS (a felhasználó döntése,
            //! 2026-12-07). A tábla rögtön a márkasor alatt kezdődik; a cím a
            //! képernyőolvasónak és a keresőnek megmarad, láthatatlanul. */}
        <div className="flex flex-1 flex-col pt-4 pb-12 sm:pt-8">
          <h1 className="sr-only">
            Jedlik órarend — válaszd ki az osztályod vagy a neved
          </h1>

          <section
            aria-label="Az iskola most"
            className={cn("border-y sm:border", RULE)}
          >
            <BoardTabs
              tab={tab}
              onTab={setTab}
              counts={{ class: classes.length, teacher: teachers.length }}
            />
            <StatusLine
              board={board}
              day={day}
              dayKey={dayKey}
              minute={minute}
            />
            <DayRail
              span={board.data ? daySpan(board.data, day) : null}
              minute={minute}
            />

            <div
              role="tabpanel"
              id="first-pick-panel-class"
              aria-labelledby="first-pick-tab-class"
              hidden={tab !== "class"}
            >
              {classes.length > 0 ? (
                <>
                  <ClassGridView
                    grid={grid}
                    pending={pending}
                    onPick={pickClass}
                    cells={classCells}
                    scan={classScan}
                    {...shared}
                  />
                  {board.data && minute !== null ? (
                    <NextRow
                      changes={upcomingChanges(board.data.classes, day, minute)}
                      labels={classLabels}
                    />
                  ) : null}
                  <StatusBar
                    board={board}
                    dayKey={dayKey}
                    cells={classCells}
                    noun="osztály"
                  />
                </>
              ) : classError ? (
                <ListFailure error={classError} onRetry={onRetry} />
              ) : (
                <GridSkeleton tab="class" />
              )}
            </div>

            <div
              role="tabpanel"
              id="first-pick-panel-teacher"
              aria-labelledby="first-pick-tab-teacher"
              hidden={tab !== "teacher"}
            >
              {teachers.length > 0 ? (
                <>
                  <TeacherGridView
                    roster={roster}
                    classLabels={classLabels}
                    pending={pending}
                    onPick={pickTeacher}
                    cells={teacherCells}
                    scan={teacherScan}
                    {...shared}
                  />
                  {board.data?.teachers && minute !== null ? (
                    <NextRow
                      changes={upcomingChanges(
                        board.data.teachers,
                        day,
                        minute,
                      ).filter((c) => teacherLabels.has(c.key))}
                      labels={teacherLabels}
                      classLabels={classLabels}
                    />
                  ) : null}
                  <StatusBar
                    board={board}
                    dayKey={dayKey}
                    cells={teacherCells}
                    noun="tanár"
                  />
                </>
              ) : teacherError ? (
                <ListFailure error={teacherError} onRetry={onRetry} />
              ) : (
                <GridSkeleton tab="teacher" />
              )}
            </div>
          </section>
        </div>

        <footer
          className={cn(
            "flex shrink-0 flex-wrap items-center justify-between gap-x-6 border-t px-3 pt-1 text-[12px] sm:px-0",
            TEXT_3,
            RULE,
          )}
        >
          <p className="py-2">
            Nem hivatalos, magánjellegű projekt. Az adatok a JedlikInfóból
            jönnek.
          </p>
          <Link
            href="/terem"
            className={cn(
              "flex min-h-11 items-center transition-colors duration-150 hover:text-foreground",
              FOCUS_RING,
            )}
          >
            Egy terem órarendje
          </Link>
        </footer>
      </div>
    </main>
  );
}

//* Egy lista minden tagjának élő állapota a tábla órái alapján; `null`, amíg
//* nincs tábla vagy óra (szerver, hidratálás, régi CDN-válasz tanárok nélkül).
function liveCells(
  lessonsBy: Record<string, BoardLesson[]> | undefined,
  subjects: readonly TimetableSubject[],
  day: number,
  minute: number | null,
): LiveCells | null {
  if (!lessonsBy || minute === null) return null;
  const out: LiveCells = new Map();
  for (const s of subjects) {
    const now = classNow(lessonsBy[s.short], day, minute);
    out.set(s.short, { now, key: classNowKey(now) });
  }
  return out;
}

//! ─── A FÜLEK ──────────────────────────────────────────────────────────────
//! A tábla első sora, a panel saját fejléce: a név mellett halványan, hány
//! cella van mögötte. Az aktív fület egy előtérszínű vonal köti a sor alsó
//! vonalára. Nyilakkal is lép (WAI-ARIA tablist): balra-jobbra, Home, End.
const TABS: { id: Tab; label: string }[] = [
  { id: "class", label: "Osztályok" },
  { id: "teacher", label: "Tanárok" },
];

function BoardTabs({
  tab,
  onTab,
  counts,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  counts: Record<Tab, number>;
}) {
  const refs = useRef<Record<Tab, HTMLButtonElement | null>>({
    class: null,
    teacher: null,
  });
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: Tab;
    if (e.key === "Home") next = "class";
    else if (e.key === "End") next = "teacher";
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
      next = tab === "class" ? "teacher" : "class";
    else return;
    e.preventDefault();
    onTab(next);
    refs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label="Kinek az órarendje"
      onKeyDown={onKeyDown}
      className={cn("flex h-11 items-stretch border-b", RULE)}
    >
      {TABS.map(({ id, label }) => {
        const active = tab === id;
        return (
          <button
            key={id}
            ref={(el) => {
              refs.current[id] = el;
            }}
            type="button"
            role="tab"
            id={`first-pick-tab-${id}`}
            aria-selected={active}
            aria-controls={`first-pick-panel-${id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onTab(id)}
            className={cn(
              "relative flex cursor-pointer items-center gap-2 px-3 text-[15px] font-medium transition-colors duration-150",
              active
                ? "text-foreground after:absolute after:inset-x-3 after:-bottom-px after:h-px after:bg-foreground"
                : cn(TEXT_3, "hover:text-foreground"),
              FOCUS_RING,
            )}
          >
            {label}
            {counts[id] > 0 ? (
              <span className={cn("text-[13px] font-normal", TEXT_3)}>
                {counts[id]}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

//* A nap neve és dátuma a fej bal oldalán, az óra mellett: „hétfő, dec. 7.".
const WEEKDAY_FMT = new Intl.DateTimeFormat("hu-HU", { weekday: "long" });
const MONTH_DAY_FMT = new Intl.DateTimeFormat("hu-HU", {
  month: "short",
  day: "numeric",
});

function dayLabel(dayKey: string): string {
  const d = dateFromKey(dayKey);
  return `${WEEKDAY_FMT.format(d)}, ${MONTH_DAY_FMT.format(d)}`;
}

//! ─── A FEJ: AZ ÓRA ÉS A NAP ÁLLÁSA ────────────────────────────────────────
//! A piros pont ÁLL. Hogy a tábla él, azt a másodpercre járó óra mondja el;
//! egy másodpercenként kipattanó gyűrű ugyanezt ismételte, csak hangosabban.
function StatusLine({
  board,
  day,
  dayKey,
  minute,
}: {
  board: BoardState;
  day: number;
  dayKey: string | null;
  minute: number | null;
}) {
  const bell =
    board.data && minute !== null ? bellNow(board.data, day, minute) : null;
  return (
    <div className="flex h-11 items-center justify-between gap-3 px-3">
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />
        <LiveClock />
        <span className={cn("hidden truncate text-[13px] sm:inline", TEXT_3)}>
          {dayKey ? dayLabel(dayKey) : ""}
        </span>
      </div>
      <p className={cn("min-w-0 truncate text-[13px]", TEXT_3)}>
        {bell && minute !== null
          ? bellText(bell, minute, dayKey)
          : board.status === "failed"
            ? "nincs adat"
            : ""}
      </p>
    </div>
  );
}

function bellText(bell: BellNow, minute: number, dayKey: string | null) {
  //! CSENGŐN KÍVÜLI ÓRÁNÁL NINCS SORSZÁM. Ilyenkor a mondat nem „óra · még 8
  //! perc" (melyik óra?), hanem azt mondja, amit tudunk: mikor vált valami.
  const nth = (p: number | null) =>
    p === null ? "következő óra" : `${p}. óra`;
  switch (bell.kind) {
    case "lesson": {
      const left = Math.max(1, bell.to - minute);
      return bell.period === null
        ? `csengetés ${left} perc múlva`
        : `${bell.period}. óra · még ${left} perc`;
    }
    case "break":
      return `szünet · ${nth(bell.period)} ${minLabel(bell.at)}`;
    case "before":
      return `első óra ${minLabel(bell.at)}`;
    case "after":
      return "mára vége";
    default: {
      const weekday = dayKey ? dateFromKey(dayKey).getDay() : 1;
      return weekday === 0 || weekday === 6 ? "hétvége" : "ma nincs tanítás";
    }
  }
}

//* Óra:perc:másodperc a készülék órájából. A szerveren és a hidratáláskor
//* nincs óra (`null`) — ugyanolyan széles helykitöltő áll a helyén.
function LiveClock() {
  const clock = useClock();
  return (
    <span className="text-[15px] font-medium text-foreground">
      {clock ? clockText(clock.sec) : "--:--:--"}
    </span>
  );
}

function clockText(sec: number): string {
  const s = Math.floor(sec);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

//! ─── A NAP SÁVJA = A FEJ ALSÓ VONALA ──────────────────────────────────────
//! A fej és a mátrix közti osztóvonal maga az idővonal: első órától az utolsó
//! nappali csengetésig, a csengetések rovátkáival. Világos, ameddig a nap
//! eltelt, és a piros pont ott, ahol most tart.
//*
//! A PONT `transform`-MAL MEGY, NEM `left`-TEL, és a mértéke a SÁV szélessége
//! (`cqw`: a sáv egy `@container`). Korábban egy teljes szélességű réteg
//! lépett jobbra a nap hányadával — csakhogy a réteg maga is kicsúszott a sáv
//! jobb szélén túl, és telefonon a lap 375 helyett 622 px széles lett: oldalra
//! görgett és kicsinyített. Most csak a 6 px-es pont mozdul.
const EASE = "ease-[cubic-bezier(0.16,1,0.3,1)]";

function DayRail({
  span,
  minute,
}: {
  span: DaySpan | null;
  minute: number | null;
}) {
  const at = (m: number) =>
    span
      ? Math.min(1, Math.max(0, (m - span.from) / (span.to - span.from)))
      : 0;
  const f = span && minute !== null ? at(minute) : 0;
  const inside =
    span !== null && minute !== null && minute >= span.from && minute < span.to;
  return (
    <div aria-hidden className="@container relative h-px bg-(--rule)">
      {span?.ticks.map((t) => (
        <span
          key={t}
          className="absolute top-0 h-1 w-px bg-foreground/30"
          style={{ left: `${at(t) * 100}%` }}
        />
      ))}
      <span
        className={cn(
          "absolute inset-0 origin-left bg-foreground/60 transition-transform duration-[560ms] motion-reduce:transition-none",
          EASE,
        )}
        style={{ transform: `scaleX(${f})` }}
      />
      {inside ? (
        <span
          className={cn(
            "absolute top-1/2 left-0 z-10 -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-brand transition-transform duration-[560ms] motion-reduce:transition-none",
            EASE,
          )}
          style={{ transform: `translateX(${f * 100}cqw)` }}
        />
      ) : null}
    </div>
  );
}

//! ─── AZ OSZTÁLYOK MÁTRIXA ─────────────────────────────────────────────────
//! Öt egyforma oszlop. A fő rácsban sor = évfolyam, oszlop = betű; ahol egy
//! évfolyamban nincs ilyen betű, ott üres cella marad, hogy az oszlop ne
//! csússzon el. A második rács ugyanezt az öt oszlopot használja: a rövid
//! jelek (9KNY, 13KE) egy cellát, a nevek (Nagyinet) annyit, amennyi kell.
//*
//! A VONALAKAT A HÁTTÉR ADJA: a rács `--rule` színű, a cellák feketék, és a
//! köztük hagyott 1 px a vonal. Ezért a sor végén NEM maradhat lyuk — ott a
//! háttér egy szürke tömbként látszana —, a hiányt üres fekete cellák töltik.
type CellShared = {
  pending: string | null;
  onPick: PickHandler;
  cells: LiveCells | null;
  minute: number | null;
  epoch: number;
  /** A csengetés sorszáma — ahányszor nő, annyiszor fut végig a keret. */
  scan: number;
};

type ExtraSlot =
  | { kind: "cell"; index: number; span: number; wave: number }
  | { kind: "gap"; span: number; key: string };

//* A második rács sorról sorra, a böngésző folyásával egyezően: ami nem fér
//* a sor végére, az új sorba kerül, és a maradék hely üres cellát kap.
function extraLayout(grid: ClassGrid): ExtraSlot[] {
  const slots: ExtraSlot[] = [];
  let col = 0;
  let row = grid.rows.length + 1;
  grid.extras.forEach((cell, index) => {
    if (col + cell.span > grid.columns) {
      //* Teli sor után nincs mit kitölteni — egy 0 széles „rés" a rácsban
      //* egy egész cellát foglalna el, és mindent eggyel arrébb tolna.
      if (col < grid.columns) {
        slots.push({ kind: "gap", span: grid.columns - col, key: `g${row}` });
      }
      col = 0;
      row += 1;
    }
    slots.push({
      kind: "cell",
      index,
      span: cell.span,
      wave: (row + col) * WAVE_STEP_MS,
    });
    col += cell.span;
  });
  if (col > 0 && col < grid.columns) {
    slots.push({ kind: "gap", span: grid.columns - col, key: `g${row}` });
  }
  return slots;
}

function ClassGridView({
  grid,
  ...shared
}: CellShared & {
  grid: ClassGrid;
}) {
  const cols = {
    gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`,
  };
  const extras = useMemo(() => extraLayout(grid), [grid]);

  return (
    <>
      {/*//! A HULLÁM ÁTLÓSAN MEGY: a cella késése a sor és az oszlop összege,
          //! így a bal felső sarokból a jobb alsó felé gördül végig. */}
      <ul
        aria-label="Osztályok"
        className="grid gap-px bg-(--rule)"
        style={cols}
      >
        {grid.rows.flatMap((row, r) =>
          row.cells.map((cell, i) =>
            cell ? (
              <li key={cell.subject.short} className="min-w-0">
                <ClassTile
                  subject={cell.subject}
                  label={cell.label}
                  wave={(r + i) * WAVE_STEP_MS}
                  {...shared}
                />
              </li>
            ) : (
              <li
                key={`${row.year}-${i}`}
                aria-hidden
                className="bg-background"
              />
            ),
          ),
        )}
      </ul>

      {grid.extras.length > 0 ? (
        <section aria-labelledby="first-pick-extras">
          <SubHead id="first-pick-extras">Más csoportok</SubHead>
          <ul
            className={cn("grid gap-px border-t bg-(--rule)", RULE)}
            style={cols}
          >
            {extras.map((slot) => {
              const span =
                slot.span > 1 ? { gridColumn: `span ${slot.span}` } : undefined;
              if (slot.kind === "gap") {
                return (
                  <li
                    key={slot.key}
                    aria-hidden
                    className="bg-background"
                    style={span}
                  />
                );
              }
              const cell = grid.extras[slot.index];
              return (
                <li key={cell.subject.short} className="min-w-0" style={span}>
                  <ClassTile
                    subject={cell.subject}
                    label={cell.label}
                    wave={slot.wave}
                    {...shared}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function SubHead({ id, children }: { id: string; children: string }) {
  return (
    <h3
      id={id}
      className={cn(
        "flex h-9 items-center border-t px-3 text-[13px]",
        TEXT_3,
        RULE,
      )}
    >
      {children}
    </h3>
  );
}

function ClassTile({
  subject,
  label,
  wave,
  pending,
  onPick,
  cells,
  ...rest
}: CellShared & {
  subject: TimetableSubject;
  label: string;
  wave: number;
}) {
  const live = cells?.get(subject.short);
  return (
    <BoardCell
      href={classHref(subject.short)}
      onClick={(e) => onPick(subject.short, e)}
      label={label}
      ariaLabel={cellLabel(label, live?.now)}
      live={live}
      wave={wave}
      isPending={pending === `class:${subject.short}`}
      height={CLASS_H}
      {...rest}
    />
  );
}

//! ─── A TANÁROK RÁCSA ──────────────────────────────────────────────────────
//! Ugyanaz a cella, szélesebben: telefonon kettő, tableten három, nagy
//! képernyőn négy fér egy sorba, hogy a teljes név olvasható maradjon (két
//! sorba is törhet). A Jedlikinfo listáján álló diákok a rács végén, külön
//! sorban (`lib/first-pick.ts`).
//*
//! A SOR VÉGÉT ITT IS KI KELL TÖLTENI — de az oszlopszám a szélességgel
//! változik. Ezért a kitöltő cellák száma mindhárom oszlopszámra kiszámolva,
//! és mindegyik csak ott látszik, ahol épp kell (`Fillers`).
function TeacherGridView({
  roster,
  classLabels,
  ...shared
}: CellShared & {
  roster: TeacherGrid;
  classLabels: Map<string, string>;
}) {
  const tile = (cell: TeacherCell, i: number) => (
    <li key={cell.subject.short} className="min-w-0">
      <TeacherTile
        cell={cell}
        classLabels={classLabels}
        wave={(Math.floor(i / 4) + (i % 4)) * WAVE_STEP_MS}
        {...shared}
      />
    </li>
  );
  const list =
    "grid grid-cols-2 gap-px bg-(--rule) sm:grid-cols-3 lg:grid-cols-4";
  return (
    <>
      <ul aria-label="Tanárok" className={list}>
        {roster.teachers.map(tile)}
        <Fillers count={roster.teachers.length} />
      </ul>
      {roster.students.length > 0 ? (
        <section aria-labelledby="first-pick-students">
          <SubHead id="first-pick-students">Diákok</SubHead>
          <ul className={cn(list, "border-t", RULE)}>
            {roster.students.map((cell, i) =>
              tile(cell, roster.teachers.length + i),
            )}
            <Fillers count={roster.students.length} />
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Fillers({ count }: { count: number }) {
  const need = (cols: number) => (cols - (count % cols)) % cols;
  const [two, three, four] = [need(2), need(3), need(4)];
  return Array.from({ length: Math.max(two, three, four) }, (_, i) => (
    <li
      // biome-ignore lint/suspicious/noArrayIndexKey: helykitöltő cellák, sorrendjük rögzített
      key={i}
      aria-hidden
      className={cn(
        "bg-background",
        i < two ? "block" : "hidden",
        i < three ? "sm:block" : "sm:hidden",
        i < four ? "lg:block" : "lg:hidden",
      )}
    />
  ));
}

function TeacherTile({
  cell,
  classLabels,
  wave,
  pending,
  onPick,
  cells,
  ...rest
}: CellShared & {
  cell: TeacherCell;
  classLabels: Map<string, string>;
  wave: number;
}) {
  const { subject, label, initial } = cell;
  const live = cells?.get(subject.short);
  return (
    <BoardCell
      href={`/tanari?${SUBJECT_URL_PARAM.teacher}=${encodeURIComponent(subject.short)}`}
      onClick={(e) => onPick(subject.short, e)}
      label={label}
      initial={initial}
      ariaLabel={cellLabel(label, live?.now, classLabels)}
      live={live}
      wave={wave}
      isPending={pending === `teacher:${subject.short}`}
      height={TEACHER_H}
      classLabels={classLabels}
      {...rest}
    />
  );
}

//! ─── EGY CELLA ────────────────────────────────────────────────────────────
//! Mindkét fül ugyanezt a cellát használja: fent a név (a tanárnál a sarokban
//! a kezdőbetű, ha ő nyit új betűt), alatta a műszer, a legalján a haladás.
function BoardCell({
  href,
  onClick,
  label,
  initial,
  ariaLabel,
  live,
  wave,
  isPending,
  height,
  classLabels,
  minute,
  epoch,
  scan,
}: {
  href: string;
  onClick: (e: MouseEvent<HTMLAnchorElement>) => void;
  label: string;
  initial?: string;
  ariaLabel: string;
  live: CellLive | undefined;
  /** A cella késése a csengetés hullámában, ms. */
  wave: number;
  isPending: boolean;
  height: string;
  /** Csak a tanári cellán: az osztály is kiíródik az óra mellé. */
  classLabels?: Map<string, string>;
  minute: number | null;
  epoch: number;
  scan: number;
}) {
  const now = live?.now;
  const running = now?.kind === "in" && !isPending ? now : null;

  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-busy={isPending || undefined}
      className={cn(CELL, height, FOCUS_RING, isPending ? FILL : CELL_IDLE)}
      style={{ "--wave": `${wave}ms` } as CSSProperties}
    >
      {scan > 0 && !isPending ? (
        <span
          key={`ping:${scan}`}
          aria-hidden
          className="board-ping pointer-events-none absolute inset-0"
        />
      ) : null}

      <span className="relative flex min-w-0 items-start justify-between gap-2">
        <span
          className={cn(
            "min-w-0 text-[15px] leading-[18px] font-medium",
            classLabels ? "line-clamp-2" : "truncate",
            isPending ? undefined : "text-foreground",
          )}
        >
          {label}
        </span>
        {initial ? (
          <span
            aria-hidden
            className={cn(
              "shrink-0 text-[12px] leading-[18px]",
              isPending ? "opacity-80" : TEXT_3,
            )}
          >
            {initial}
          </span>
        ) : null}
      </span>

      {now && live ? (
        <TileStatus
          key={live.key}
          now={now}
          pending={isPending}
          classLabels={classLabels}
        />
      ) : null}

      {running && minute !== null ? (
        <LessonBar
          key={`${epoch}:${live?.key}`}
          from={running.from}
          to={running.to}
          minute={minute}
          seed={seedOf(running.lessons[0])}
        />
      ) : null}
    </Link>
  );
}

//! ─── A HALADÁS-SÁV ────────────────────────────────────────────────────────
//! Vékony, tömör sáv a cella alján, a tárgy színében, halvány sínen. EZ A
//! CELLA EGYETLEN SZÍNE: a tárgy neve fölötte szürke, hogy a 35 (vagy 90)
//! cella ne legyen egy színes konfetti — a sávok hossza és színe egy
//! pillantásra elmondja, ki hol tart, és ki csenget mindjárt.
//*
//! UGYANAZ A HORGONY, MINT A `DrainBar`-NÁL: a CSS-animáció egyszer indul,
//! a lecke elejéhez igazítva (negatív késleltetés), és onnan magától jár;
//! az inline `transform` a mozgás nélküli igazság (csökkentett mozgásnál
//! egyedül ez lép, percenként). Új óra vagy ébredés = új elem (`key`).
function LessonBar({
  from,
  to,
  minute,
  seed,
}: {
  from: number;
  to: number;
  minute: number;
  seed: string;
}) {
  const [anchor] = useState<CSSProperties>(() => {
    const d = new Date();
    const nowSec = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
    return {
      "--tt-dur": `${(to - from) * 60}s`,
      "--tt-elapsed": `${-(nowSec - from * 60)}s`,
    } as CSSProperties;
  });
  return (
    <span
      aria-hidden
      className="board-wipe pointer-events-none absolute inset-x-2 bottom-2 h-0.5 bg-foreground/10 sm:inset-x-3"
    >
      <span
        className="acc-dot animate-tt-drain absolute inset-0 origin-left"
        style={{
          ...accentStyle(seed),
          ...anchor,
          transform: `scaleX(${spanFraction({ fromMin: from, toMin: to }, minute)})`,
        }}
      />
    </span>
  );
}

//! ─── A CELLA ALJA ─────────────────────────────────────────────────────────
//! Két sor, mert egy telefonos osztálycella ~67 képpont széles: egy sorba a
//! tárgy és a terem nem fér ki („itaII 203"). Fent a tárgy, lent a terem —
//! ez a szünet kérdése: hova menjenek.
//! - órán: a tárgy, alatta a terem, a cella alján a haladás;
//! - szünetben: a KÖVETKEZŐ óra, halványan, egy nyíllal;
//! - mára vége: egy szó; ma nincs órájuk: semmi.
//! A tanári cella ugyanez, két többlettel: a tárgy mellett az osztály („mat ·
//! 10B" — a tanár azt kérdezi, kihez megy), és a következő óránál az időpont,
//! mert a tanárnak lyukasórája is lehet: a „következő" nem mindig a mostani
//! csengetés. Bontott órán a „+1" jelzi, hogy egy másik csoport máshol van —
//! a teljes felsorolást a képernyőolvasó kapja (`cellLabel`).
function TileStatus({
  now,
  pending,
  classLabels,
}: {
  now: ClassNow;
  pending: boolean;
  classLabels?: Map<string, string>;
}) {
  if (now.kind === "off") return null;
  if (now.kind === "done") {
    return (
      <span
        className={cn(
          "board-flip relative text-[12px] leading-none",
          pending ? "opacity-80" : TEXT_3,
        )}
      >
        mára vége
      </span>
    );
  }

  const first = now.lessons[0];
  const others = new Set(now.lessons.map((l) => l.r)).size - 1;
  const cls = classLabels && first.c ? classText(first.c, classLabels) : "";
  const tone = pending ? "opacity-80" : now.kind === "in" ? TEXT_2 : TEXT_3;
  return (
    <span className="board-flip relative flex min-w-0 flex-col gap-1 text-[12px] leading-none">
      <span className={cn("flex min-w-0 items-center gap-1", tone)}>
        {now.kind === "next" ? (
          <ArrowRight aria-hidden className="size-3 shrink-0" strokeWidth={2} />
        ) : null}
        {now.kind === "next" && classLabels ? (
          <span className="shrink-0">{minLabel(now.at)}</span>
        ) : null}
        <span className="truncate">
          {first.k}
          {cls ? ` · ${cls}` : ""}
        </span>
      </span>
      <span className={cn("flex min-w-0 items-baseline gap-1", tone)}>
        <span className="truncate">{first.r}</span>
        {others > 0 ? (
          <span className={pending ? undefined : TEXT_3}>+{others}</span>
        ) : null}
      </span>
    </span>
  );
}

//* A szín magja ugyanaz, mint a heti rácson (`components/ma/day.ts`).
function seedOf(lesson: { k: string; n: string }): string {
  return lesson.k || lesson.n;
}

//* „09A, 11B" → „9A, 11B": az osztály úgy áll a tanári cellán, ahogy a
//* diákok rácsán.
function classText(raw: string, labels: Map<string, string>): string {
  return raw
    .split(/,\s*/)
    .map((c) => labels.get(c) ?? c)
    .join(", ");
}

function cellLabel(
  label: string,
  now: ClassNow | undefined,
  classLabels?: Map<string, string>,
): string {
  const base = `${label} órarendje`;
  if (!now) return base;
  const list = (lessons: BoardLesson[]) =>
    lessons
      .map((l) =>
        [l.n, classLabels && l.c ? classText(l.c, classLabels) : "", l.r]
          .filter(Boolean)
          .join(", "),
      )
      .join("; ");
  switch (now.kind) {
    case "in":
      return `${base}. Most: ${list(now.lessons)}, ${minLabel(now.to)}-ig.`;
    case "next":
      return `${base}. Következik ${minLabel(now.at)}-kor: ${list(now.lessons)}.`;
    case "done":
      return `${base}. Mára végzett.`;
    default:
      return base;
  }
}

//* Osztályjel → a cellán álló név („09A" → „9A"), a sor és a tanári cella
//* feliratához.
function gridLabels(grid: ClassGrid): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of grid.rows) {
    for (const cell of row.cells) {
      if (cell) map.set(cell.subject.short, cell.label);
    }
  }
  for (const cell of grid.extras) map.set(cell.subject.short, cell.label);
  return map;
}

//* Tanárjel → rövid név a sorhoz („Balogh A.").
function rosterLabels(roster: TeacherGrid): Map<string, string> {
  const map = new Map<string, string>();
  for (const cell of [...roster.teachers, ...roster.students]) {
    map.set(cell.subject.short, shortTeacherName(cell.label));
  }
  return map;
}

//! ─── A KÖVETKEZŐ VÁLTÁSOK SORA ────────────────────────────────────────────
//! A tábla alján álló sor: ami a következő két órában kezdődik, időrendben —
//! „09:50 10B · dig 103". NEM FUT: egy végtelen futószalagot olvasni kell
//! üldözni, ez a sor áll, és oldalra görgethető (a jobb szélén elhalványul,
//! ha van még). Háttérzaj, nem tartalom: a képernyőolvasónak rejtett, mert a
//! cellák ugyanezt elmondják. A tárgy színe itt egy kis négyzet — a sáv
//! színe, a sáv nélkül. Ha nincs több váltás mára, a sor eltűnik.
function NextRow({
  changes,
  labels,
  classLabels,
}: {
  changes: BoardChange[];
  labels: Map<string, string>;
  /** Csak a tanári fülön: az osztály is kiíródik. */
  classLabels?: Map<string, string>;
}) {
  if (changes.length === 0) return null;
  return (
    <div
      aria-hidden
      className={cn(
        "board-next flex h-9 items-center overflow-x-auto border-t text-[13px]",
        RULE,
      )}
    >
      <ul className="flex shrink-0">
        {changes.map((c) => (
          <li
            key={`${c.key}:${c.at}`}
            className={cn(
              "flex shrink-0 items-center gap-2 border-r px-3 whitespace-nowrap",
              RULE,
            )}
          >
            <span className={TEXT_3}>{minLabel(c.at)}</span>
            <span className="text-foreground">
              {labels.get(c.key) ?? c.key}
            </span>
            <span className={cn("flex items-center gap-1.5", TEXT_2)}>
              <span
                className="acc-dot size-1.5 shrink-0"
                style={accentStyle(seedOf(c.lesson))}
              />
              {c.lesson.k}
            </span>
            {classLabels && c.lesson.c ? (
              <span className={TEXT_2}>
                {classText(c.lesson.c, classLabels)}
              </span>
            ) : null}
            <span className={TEXT_2}>
              {c.lesson.r}
              {c.more > 0 ? <span className={TEXT_3}> +{c.more}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

//! ─── AZ ÁLLAPOTSOR: MENNYIRE FRISS, AMIT LÁTSZ ────────────────────────────
//! A tábla egy pillanatkép, és ezt ki kell mondani: mikor készült, és ha
//! valamelyik teremről nem jött válasz, az ott tartott órák hiányozhatnak.
//! Hiba esetén pedig azt, kinél a hiba — és hogy a választás ettől működik.
function StatusBar({
  board,
  dayKey,
  cells,
  noun,
}: {
  board: BoardState;
  dayKey: string | null;
  cells: LiveCells | null;
  noun: "osztály" | "tanár";
}) {
  if (board.status === "failed") {
    return (
      <p
        className={cn(
          "border-t px-3 py-2 text-[13px] leading-5 text-pretty",
          TEXT_3,
          RULE,
        )}
      >
        {board.offline
          ? "Nincs internet, ezért nem látszik, ki hol van. Választani így is tudsz."
          : "A JedlikInfo most nem mondta meg, ki hol van. Választani így is tudsz."}
      </p>
    );
  }

  let when = "";
  if (board.data) {
    const at = new Date(board.data.fetchedAt);
    const sameDay = dayKey !== null && localDayKey(at) === dayKey;
    when = sameDay
      ? TIME_FMT.format(at)
      : `${DATE_FMT.format(at)} ${TIME_FMT.format(at)}`;
  }
  const inClass = cells
    ? [...cells.values()].filter((c) => c.now.kind === "in").length
    : 0;
  const unknown = board.data?.unknownRooms ?? 0;

  return (
    <div
      className={cn(
        "flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t px-3 py-2 text-[13px]",
        TEXT_3,
        RULE,
      )}
    >
      <p className="flex flex-wrap items-center gap-x-2">
        {when ? (
          <>
            <span>Pillanatkép {when}-kor</span>
            <span aria-hidden className="h-3 w-px bg-(--rule)" />
            <span>félóránként frissül</span>
          </>
        ) : null}
        {unknown > 0 ? (
          <>
            <span aria-hidden className="h-3 w-px bg-(--rule)" />
            <span className={TEXT_2}>{unknown} teremről nincs adat</span>
          </>
        ) : null}
      </p>
      {cells ? (
        <p>
          <span className="text-foreground">{inClass}</span> / {cells.size}{" "}
          {noun} órán
        </p>
      ) : null}
    </div>
  );
}

const TIME_FMT = new Intl.DateTimeFormat("hu-HU", {
  hour: "2-digit",
  minute: "2-digit",
});
const DATE_FMT = new Intl.DateTimeFormat("hu-HU", {
  month: "short",
  day: "numeric",
});

function localDayKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

//* A lista érkezéséig üres, álló cellák a rács alakjában — nem pulzálnak:
//* a tábla élő jelei (óra, pont) már futnak fölöttük.
function GridSkeleton({ tab }: { tab: Tab }) {
  const teacher = tab === "teacher";
  return (
    <output
      aria-label={
        teacher ? "A tanárlista töltődik" : "Az osztálylista töltődik"
      }
      className={cn(
        "grid gap-px bg-(--rule)",
        teacher ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-5",
      )}
    >
      {Array.from({ length: teacher ? 12 : 25 }, (_, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: helykitöltő cellák
          key={i}
          className={cn("bg-background", teacher ? TEACHER_H : CLASS_H)}
        />
      ))}
    </output>
  );
}

//! ═══════════════════════════════════════════════════════════════════════════
//! A TÁBLA ADATA ÉS A CSENGETÉS
//! ═══════════════════════════════════════════════════════════════════════════

type BoardState = {
  status: "idle" | "loading" | "ready" | "failed";
  data?: ClassBoard;
  offline?: boolean;
};

//! EGYSZER KÉRDEZ, ÉS NEM ISMÉTEL. A tábla egy félórás pillanatkép; amíg a
//! lap nyitva van, a „most" a készülék órájából lép tovább. Ha a kérés
//! elbukik, a választó pontosan úgy működik, mint a tábla előtt — a hiba csak
//! az állapotsorban szólal meg, a cellákat nem takarja.
function useClassBoard(live: boolean): BoardState {
  const [state, setState] = useState<BoardState>({ status: "idle" });
  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    setState({ status: "loading" });
    fetch("/api/most")
      .then(async (res) => {
        const body: unknown = res.ok ? await res.json() : null;
        if (cancelled) return;
        setState(
          isClassBoard(body)
            ? { status: "ready", data: body }
            : { status: "failed" },
        );
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: "failed", offline: navigator.onLine === false });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [live]);
  return state;
}

//! A KERET AKKOR FUT VÉGIG, AMIKOR A TÁBLA „CSENGET": amikor megérkezik, és
//! amikor egy óraváltás egyszerre sok cellát fordít át. Egy-két cella
//! magányos váltásáért (egy rendhagyó óra vége) nem fut végig az egész
//! mátrixon — azok a cellák csak a saját helyükön pörögnek át. A rejtett fül
//! (`hidden`) animációi nem futnak: fülváltáskor a frissen látszó rács
//! ugyanígy átpörög — a csere is egy csengetés.
const SCAN_MIN_CHANGES = 4;

function useBellScan(cells: LiveCells | null): number {
  const [scan, setScan] = useState(0);
  const prev = useRef<Map<string, string> | null>(null);
  const signature = cells
    ? [...cells].map(([short, c]) => `${short}=${c.key}`).join("|")
    : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: az aláírás a `cells` tartalmának lenyomata
  useEffect(() => {
    if (!cells) return;
    const keys = new Map([...cells].map(([short, c]) => [short, c.key]));
    const before = prev.current;
    prev.current = keys;
    if (!before) {
      setScan((n) => n + 1);
      return;
    }
    let changed = 0;
    for (const [short, key] of keys) if (before.get(short) !== key) changed++;
    if (changed >= SCAN_MIN_CHANGES) setScan((n) => n + 1);
  }, [signature]);

  return scan;
}

function ListFailure({
  error,
  onRetry,
}: {
  error: TimetableError;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 p-4">
      <p className="text-[15px] font-medium">{error.title}</p>
      <p className={cn("text-[13px] leading-5", TEXT_3)}>{error.message}</p>
      <button
        type="button"
        onClick={onRetry}
        className={cn(
          "mt-2 h-9 cursor-pointer bg-foreground px-4 text-[13px] font-medium text-background transition-opacity duration-150 active:opacity-80",
          FOCUS_RING,
        )}
      >
        Újra
      </button>
    </div>
  );
}

function classHref(short: string): string {
  return `/orarend?${SUBJECT_URL_PARAM.class}=${encodeURIComponent(short)}`;
}
