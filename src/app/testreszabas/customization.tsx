"use client";

import {
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Palette,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppearanceOptions } from "@/components/appearance/appearance-menu";
import { useAppearance } from "@/components/appearance/use-appearance";
import { DualScheduleGrid, DualTimeList } from "@/components/ma/dual-setup";
import { applyShortcut, type Question } from "@/lib/customization";
import {
  CLASSIC_DUAL_SCHEDULE,
  type DualSchedule,
  EMPTY_DUAL_SCHEDULE,
  hasAnyDualDay,
} from "@/lib/dual-schedule";
import { classGrid } from "@/lib/first-pick";
import { onPrefsChanged } from "@/lib/prefs-events";
import { isClassKey } from "@/lib/prefs-shared";
import {
  fetchTimetableSubjects,
  loadCachedClass,
  saveCachedClass,
  saveUrlSubject,
  type TimetableSubject,
} from "@/lib/timetable";
import { upsertPreference } from "@/lib/timetable-merge";
import { cn } from "@/lib/utils";
import { useDays, useSetup } from "./use-setup";

const option =
  "inline-flex min-h-11 items-center justify-center gap-1 rounded-[11px] border border-border bg-muted/40 px-2 py-2 text-sm font-semibold [overflow-wrap:anywhere] hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary";
const active = "aria-pressed:bg-primary aria-pressed:text-primary-foreground";
const heading = "text-2xl font-bold tracking-tight";
const hint = "text-xs leading-relaxed text-muted-strong";

//* A cím két jelzése, a böngészőben olvasva (JDLK-77, lásd `page.tsx`):
//* `?from=wrapped` — a Wrappedből jött, oda mutat a vissza-gomb;
//* `?class=10A` — megosztott linkről jött, ezt az osztályt állítja be.
export function CustomizationFromUrl() {
  const params = useSearchParams();
  const wrapped = params.get("from") === "wrapped";
  const cls = params.get("class");
  const linked = !wrapped && cls && isClassKey(cls) ? cls : null;
  return <Customization wrapped={wrapped} linked={linked} />;
}

export function Customization({
  wrapped,
  linked,
}: {
  wrapped: boolean;
  linked: string | null;
}) {
  const [cls, setCls] = useState<string | null>();
  const [saveError, setSaveError] = useState(false);
  const [subjects, setSubjects] = useState<TimetableSubject[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [theme, setTheme] = useState(false);
  const appearance = useAppearance();
  const back = wrapped
    ? "/wrapped"
    : cls
      ? `/orarend?class=${encodeURIComponent(cls)}`
      : "/orarend";
  useEffect(() => {
    if (linked) {
      setCls(linked);
      return;
    }
    const refresh = () => setCls(loadCachedClass());
    refresh();
    return onPrefsChanged(refresh);
  }, [linked]);
  useEffect(() => {
    void attempt;
    let alive = true;
    fetchTimetableSubjects("class")
      .then(({ subjects }) => {
        if (alive) setSubjects(subjects);
      })
      .catch(() => {
        if (alive) setSubjects([]);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);

  function select(value: string) {
    saveCachedClass(value);
    setSaveError(loadCachedClass() !== value);
    if (linked) saveUrlSubject("class", value);
    setCls(value);
    window.scrollTo(0, 0);
  }
  function changePage(value: boolean) {
    setTheme(value);
    window.scrollTo(0, 0);
  }
  const grid = classGrid(subjects ?? []);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col bg-card text-foreground">
      <header className="flex min-h-16 items-center justify-between gap-3 border-b px-5 pt-[env(safe-area-inset-top)]">
        {theme ? (
          <button
            type="button"
            className="flex min-h-11 items-center gap-1.5 text-sm"
            onClick={() => changePage(false)}
          >
            <ArrowLeft size={16} aria-hidden />
            Testreszabás
          </button>
        ) : (
          <Link
            href={back}
            prefetch={false}
            className="flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={16} aria-hidden />
            {wrapped ? "Wrapped" : "Órarend"}
          </Link>
        )}
        {cls && !theme && (
          <label className="relative flex min-h-11 items-center gap-1.5 rounded-full bg-primary/10 px-4 text-sm font-semibold text-primary focus-within:ring-2">
            <GraduationCap size={17} aria-hidden />
            {cls}
            <ChevronDown size={16} aria-hidden />
            <select
              aria-label="Osztály"
              className="absolute inset-0 w-full cursor-pointer opacity-0"
              value={cls}
              onChange={(e) => select(e.target.value)}
            >
              {[...new Set([cls, ...(subjects ?? []).map((s) => s.short)])]
                .sort((a, b) => a.localeCompare(b, "hu"))
                .map((s) => (
                  <option key={s}>{s}</option>
                ))}
            </select>
          </label>
        )}
      </header>
      <div className="flex-1 px-5 py-5" hidden={theme}>
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            Az osztályt nem sikerült menteni ezen az eszközön.
          </p>
        )}
        {subjects?.length === 0 && (
          <p role="alert" className={hint}>
            Az osztálylista nem érhető el.{" "}
            <button
              className="min-h-11 font-semibold text-primary"
              type="button"
              onClick={() => {
                setSubjects(null);
                setAttempt((n) => n + 1);
              }}
            >
              Újra
            </button>
          </p>
        )}
        {cls === undefined ? null : cls ? (
          <Editor key={cls} cls={cls} wrapped={wrapped} />
        ) : (
          <>
            <h1 className={heading}>Testreszabás</h1>
            <h2 className="mb-3 mt-6 text-base font-semibold">
              Melyik osztályba jársz?
            </h2>
            {subjects === null ? (
              <p aria-live="polite" className={hint}>
                Osztályok betöltése…
              </p>
            ) : (
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`,
                }}
              >
                {grid.rows.flatMap((row) =>
                  row.cells.map((cell, i) =>
                    cell ? (
                      <button
                        type="button"
                        key={cell.subject.short}
                        style={{ gridColumnStart: i + 1 }}
                        className={option}
                        onClick={() => select(cell.subject.short)}
                      >
                        {cell.label}
                      </button>
                    ) : null,
                  ),
                )}
                {grid.extras.map((cell) => (
                  <button
                    type="button"
                    key={cell.subject.short}
                    style={{ gridColumn: `span ${cell.span}` }}
                    className={option}
                    onClick={() => select(cell.subject.short)}
                  >
                    {cell.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      {theme && (
        <div className="flex-1 px-4 py-6">
          <h1 className={cn(heading, "mb-5 px-1")}>Megjelenés</h1>
          <AppearanceOptions appearance={appearance} />
        </div>
      )}
      <footer className="sticky bottom-0 flex items-center justify-between gap-2 border-t bg-card px-5 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))]">
        <button
          className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          type="button"
          onClick={() => changePage(!theme)}
        >
          {theme ? (
            <>
              <ArrowLeft size={16} aria-hidden />
              Testreszabás
            </>
          ) : (
            <>
              <Palette size={16} aria-hidden />
              Megjelenés
              <ChevronRight size={15} aria-hidden />
            </>
          )}
        </button>
        <Link
          href={back}
          prefetch={false}
          className="flex min-h-11 items-center justify-center gap-2 rounded-[11px] bg-primary px-7 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Kész <Check size={16} aria-hidden />
        </Link>
      </footer>
    </main>
  );
}

function Dual({
  dual,
  change,
}: {
  dual: DualSchedule | null;
  change: (d: DualSchedule) => void;
}) {
  const classic = dual?.A.length === 0 && dual.B.length === 5;
  const summary = !dual
    ? "Kihagyva"
    : !hasAnyDualDay(dual)
      ? "Nincs"
      : classic
        ? "Teljes B hét"
        : "Egyéni";
  return (
    <details className="group border-b">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        <BriefcaseBusiness size={16} aria-hidden />
        Duális napok
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {summary}
        </span>
        <ChevronDown className="group-open:rotate-180" size={15} aria-hidden />
      </summary>
      <div className="space-y-4 pb-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={option}
            aria-pressed={!!dual && !hasAnyDualDay(dual)}
            onClick={() => change(EMPTY_DUAL_SCHEDULE)}
          >
            Nincs
          </button>
          <button
            type="button"
            className={option}
            aria-pressed={classic}
            onClick={() =>
              change({ ...CLASSIC_DUAL_SCHEDULE, times: dual?.times })
            }
          >
            Teljes B hét
          </button>
        </div>
        <DualScheduleGrid
          weekLetter=""
          todayDow={null}
          value={dual ?? EMPTY_DUAL_SCHEDULE}
          onChange={change}
        />
        {dual && <DualTimeList schedule={dual} onChange={change} />}
      </div>
    </details>
  );
}

function Editor({ cls, wrapped }: { cls: string; wrapped: boolean }) {
  const { days, loading, failed, retry } = useDays(cls);
  const { groups, settings, update, undo, error } = useSetup(cls, days);
  const remaining = groups.filter((g) =>
    g.some((q) => q.required && !q.selected),
  ).length;
  const priority = (group: Question[]) =>
    group.some((q) => (wrapped ? q.required : q.current));
  const current = groups.filter(priority);
  const history = groups.filter((g) => !priority(g));
  function renderGroup(group: Question[]) {
    const shortcuts = ([0, 1] as const).map((i) =>
      group[0].shortcut
        ? applyShortcut(group, i, settings.prefs, settings.automatic)
        : null,
    );
    return (
      <Choices
        key={group[0].key}
        group={group}
        choose={choose}
        fill={shortcuts.map((change) => (change ? () => update(change) : null))}
      />
    );
  }
  function choose(q: Question, chosen: string) {
    if (q.selected === chosen) return;
    const automatic = new Set(settings.automatic);
    automatic.delete(q.key);
    update({
      prefs: upsertPreference(settings.prefs, { clusterKey: q.key, chosen }),
      automatic,
    });
  }
  return (
    <>
      <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
        <h1 className={heading}>Testreszabás</h1>
        {undo && (
          <button
            type="button"
            onClick={undo}
            className="flex min-h-11 items-center gap-1 text-xs font-semibold text-primary"
          >
            <Undo2 size={15} aria-hidden />
            Visszavonás
          </button>
        )}
      </div>
      <Dual dual={settings.dual} change={(dual) => update({ dual })} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {failed && (
        <p role="alert" className={hint}>
          A heti órarend nem töltődött be.{" "}
          <button
            className="min-h-11 font-semibold text-primary"
            type="button"
            onClick={retry}
          >
            Újra
          </button>
        </p>
      )}
      {loading ? (
        <p aria-live="polite" className={cn(hint, "mt-4")}>
          Csoportok betöltése…
        </p>
      ) : (
        <>
          {!groups.length && !failed && (
            <p className="py-5 text-sm text-muted-foreground">
              Nincs választható csoportbontás.
            </p>
          )}
          {wrapped && remaining > 0 && (
            <p aria-live="polite" className={cn(hint, "mt-3")}>
              A Wrappedhez még {remaining} választás hiányzik.
            </p>
          )}
          <div className="divide-y">
            {current.map(renderGroup)}
            {history.length > 0 &&
              (current.length ? (
                <details>
                  <summary className="cursor-pointer py-4 text-sm font-medium text-muted-foreground">
                    {wrapped ? "További bontások" : "Korábbi hetek bontásai"} (
                    {history.length})
                  </summary>
                  <div className="divide-y">{history.map(renderGroup)}</div>
                </details>
              ) : (
                history.map(renderGroup)
              ))}
          </div>
        </>
      )}
    </>
  );
}

function Choices({
  group,
  choose,
  fill,
}: {
  group: Question[];
  choose: (q: Question, key: string) => void;
  fill: Array<(() => void) | null>;
}) {
  const s = group[0].shortcut;
  const name =
    s?.family === "ab"
      ? "Szakmai tárgyak"
      : s?.family === "track"
        ? "Szakirány"
        : "Idegen nyelvi csoport";
  const rows = group.map((q) => (
    <fieldset key={q.key} className={cn("min-w-0", s && "py-0.5")}>
      <legend
        className={cn(
          "mb-2 text-sm font-semibold",
          s &&
            (q.title.includes(" / ")
              ? "sr-only"
              : "float-left mb-1 w-full pt-1 text-xs font-medium text-muted-foreground"),
        )}
      >
        {q.title}
      </legend>
      <AnswerRows question={q} compact={!!s} choose={choose} />
    </fieldset>
  ));
  if (!s) return <section className="py-4">{rows}</section>;
  const selected = ([0, 1] as const).find((i) =>
    group.every((q) => q.selected === q.shortcut?.keys[i]),
  );
  const editable = fill.some(Boolean);
  const partial = group.some((q) => q.selected) && selected === undefined;
  const needsManual = group.some((q) => !q.selected) && !editable;
  function description() {
    if (needsManual) return "A fennmaradó óráidat külön válaszd ki.";
    if (!editable) return "A mentett óráidat külön módosíthatod.";
    if (partial) return "A külön kiválasztott óráid megmaradnak.";
    if (s?.family === "track")
      return "A nyelvi csoportodat külön választhatod ki.";
    if (group.length > 1)
      return `Egy koppintással ${group.length} bontást állíthatsz be.`;
    return "Válaszd ki a csoportodat.";
  }
  return (
    <section className="py-4">
      <h2 className="text-sm font-semibold">{name}</h2>
      <p className={cn(hint, "mt-1 mb-2")}>{description()}</p>
      <div className={cn("grid gap-2", s.family !== "track" && "grid-cols-2")}>
        {([0, 1] as const).map((i) => (
          <button
            type="button"
            key={s.sides[i]}
            className={cn(
              option,
              active,
              "disabled:cursor-default disabled:aria-[pressed=false]:opacity-60",
            )}
            disabled={!fill[i]}
            aria-pressed={selected === i}
            onClick={fill[i] ?? undefined}
          >
            {selected === i && <Check size={15} aria-hidden />}
            {s.sides[i]}
          </button>
        ))}
      </div>
      {!needsManual && (group.length > 6 || s.family !== "ab") ? (
        <details className="mt-1">
          <summary className="cursor-pointer py-3 text-xs font-medium text-muted-foreground">
            {group.length} bontás külön beállítása
          </summary>
          {rows}
        </details>
      ) : (
        <div className="mt-1">{rows}</div>
      )}
    </section>
  );
}

function AnswerRows({
  question: q,
  compact,
  choose,
}: {
  question: Question;
  compact: boolean;
  choose: (q: Question, key: string) => void;
}) {
  const rows = new Map<string, Question["answers"]>();
  for (const answer of q.answers) {
    const row = answer.workshop ?? "";
    const list = rows.get(row) ?? [];
    list.push(answer);
    rows.set(row, list);
  }
  for (const [row, answers] of rows) {
    if (row) answers.sort((a, b) => a.label.localeCompare(b.label, "hu"));
  }
  return (
    <div className="clear-both space-y-1.5">
      {[...rows].map(([row, answers]) => (
        <div
          key={row}
          className={cn(
            "grid items-center gap-1.5",
            row ? "grid-cols-[5rem_repeat(3,minmax(0,1fr))]" : "grid-cols-2",
          )}
        >
          {row && <span className="text-xs text-muted-foreground">{row}</span>}
          {answers.map((a) => (
            <button
              key={a.key}
              type="button"
              className={cn(
                option,
                compact &&
                  "min-h-10 rounded-[8px] border-transparent py-1 text-xs",
                row && "px-0 text-xs",
                a.label.length > 28 && "col-span-2",
              )}
              aria-pressed={q.selected === a.key}
              onClick={() => choose(q, a.key)}
            >
              {q.selected === a.key && (
                <Check size={14} className="shrink-0" aria-hidden />
              )}
              {row && <span className="sr-only">{row} </span>}
              {a.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
