"use client";

import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import Link from "next/link";
import {
  Fragment,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { accentStyle } from "@/lib/accent";
import { classGrid, teacherGrid } from "@/lib/first-pick";
import {
  type ClassEntry,
  classMatchKey,
  hoursLabel,
  type TeacherEntry,
  teacherKey,
  type WeekHours,
} from "@/lib/subjects";
import { cn } from "@/lib/utils";
import { type Place, placeHref } from "./place";

//* ---------------------------------------------------------------------------
//* OSZTÁLYOK ÉS TANÁROK — A TANTÁRGYAK FORDÍTOTTJA
//* ---------------------------------------------------------------------------
//! UGYANAZ A BUROK, MINT A TÁRGYAKÉ: bal oldalt a lista, jobb oldalt (telefonon
//! a lista helyén) a részlet. A kérdés csak a másik oldalról jön: „mi van a
//! 10A-nak, és kitől?", „mit tanít Balogh Bence, és kinek?".
//*
//! A NEVEK EGYMÁSRA MUTATNAK. Egy osztály tárgya a tárgyra, a tanára a
//! tanárra visz ezen a lapon — a három nézet egy hálót alkot, nem három
//! zsákutcát. Az órarend a részlet fejlécében egy külön linken érhető el.

export type PickHandler = (place: Place) => void;

//! VALÓDI LINK, NEM GOMB. Új lapon is megnyitható, a címe látszik, és a
//! felolvasó linknek mondja. Sima kattintásra viszont a lapon belül vált
//! (átúszással), nem tölti újra a lapot.
export function PickLink({
  place,
  onPick,
  children,
  ...rest
}: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> & {
  place: Place;
  onPick: PickHandler;
  children: ReactNode;
  "data-subject-row"?: string;
}) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    e.preventDefault();
    onPick(place);
  };
  return (
    <a {...rest} href={placeHref(place)} onClick={onClick}>
      {children}
    </a>
  );
}

//! A SZÁM A SOR JOBB SZÉLÉN, ALATTA A MÉRTÉKEGYSÉG — egy oszlopba rendezve,
//! hogy a szem végigfuthasson rajta. A „4 / 2" és a „csak B héten" nem
//! dísz: az A/B hét a Jedliken valódi, és a diák pont ezt kérdezi (lásd
//! `hoursLabel`). A felolvasó egy mondatot kap, nem két töredéket.
export function HoursCell({
  hours,
  compact = false,
}: {
  hours: readonly WeekHours[];
  compact?: boolean;
}) {
  const label = hoursLabel(hours);
  if (compact) {
    return (
      <span className="shrink-0 text-right whitespace-nowrap">
        <span aria-hidden className="text-sm font-semibold tabular-nums">
          {label.value}
        </span>
        <span aria-hidden className="ml-1 text-xs text-muted-foreground">
          {label.caption}
        </span>
        <span className="sr-only">{label.text}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-[4.75rem] shrink-0 flex-col items-end text-right">
      <span
        aria-hidden
        className="text-lg leading-tight font-semibold tabular-nums text-foreground"
      >
        {label.value}
      </span>
      <span
        aria-hidden
        className="text-[0.6875rem] leading-tight whitespace-nowrap text-muted-foreground"
      >
        {label.caption}
      </span>
      <span className="sr-only">{label.text}</span>
    </span>
  );
}

//* A tárgy színe ugyanabból a magból, mint a rácson és a tárgylistán.
function seedOf(subject: { name: string; short: string }): string {
  return subject.short || subject.name;
}

function BackButton({
  onBack,
  children,
}: {
  onBack: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="-ml-2 mb-3 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-strong hover:bg-foreground/[0.06] lg:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </button>
  );
}

function TimetableLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="subj-rise -ml-2 mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-foreground hover:bg-foreground/[0.06]"
    >
      {children}
      <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

//! A LÉPCSŐZETES BEÚSZÁS a részlet megnyitásához tartozik (`subj-rise`, a
//! `--i` a sorszám). Ugyanaz, mint a tárgy kártyáinál.
function riseCounter() {
  let order = 0;
  return () => ({ "--i": order++ }) as React.CSSProperties;
}

//* ---------------------------------------------------------------------------
//* OSZTÁLYOK
//* ---------------------------------------------------------------------------

//! RÁCS, NEM LISTA — ugyanaz a rend, mint az első megnyitás választójában
//! (JDLK-68): sor = évfolyam, oszlop = betű, a nem ide illő csoportok alatta,
//! ugyanazokban az oszlopokban. Harminc osztályt egy pillantással át lehet
//! látni; kereső és görgetés nem kell hozzá.
export function ClassPicker({
  classes,
  selected,
  ownClass,
  onPick,
}: {
  classes: readonly ClassEntry[];
  selected: string | null;
  ownClass: string | null;
  onPick: PickHandler;
}) {
  const grid = useMemo(
    () => classGrid(classes.map((c) => ({ short: c.short, name: c.short }))),
    [classes],
  );
  const own = ownClass ? classMatchKey(ownClass) : null;
  const cols = {
    gridTemplateColumns: `repeat(${grid.columns}, minmax(0, 1fr))`,
  };

  const cell = (short: string) => {
    const active = selected === short;
    const mine = own !== null && classMatchKey(short) === own;
    return (
      <PickLink
        place={{ mode: "osztaly", pick: short }}
        onPick={onPick}
        title={mine ? `${short} — a te osztályod` : short}
        data-subject-row={short}
        aria-current={active ? "true" : undefined}
        className={cn(
          "relative flex h-12 items-center justify-center rounded-lg border px-1 text-sm font-semibold tabular-nums transition-colors",
          active
            ? "border-transparent bg-primary text-ink-on-primary"
            : "border-border bg-foreground/[0.03] text-foreground hover:bg-foreground/[0.08]",
        )}
      >
        <span data-morph="name" className="inline-block min-w-0 truncate">
          {short}
        </span>
        {mine && (
          <>
            <Star
              aria-hidden
              className="absolute top-1 right-1 size-2.5 fill-current"
            />
            <span className="sr-only"> — a te osztályod</span>
          </>
        )}
      </PickLink>
    );
  };

  return (
    <section
      aria-label="Osztályok"
      className="mt-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"
    >
      <p className="mb-3 text-sm tabular-nums text-muted-foreground">
        {classes.length} osztály
      </p>
      <div
        data-subject-list
        className="tt-list-scroll lg:-mx-1.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-1.5 lg:pt-1 lg:pb-2"
      >
        <ul className="grid gap-1.5" style={cols}>
          {grid.rows.flatMap((row) =>
            row.cells.map((c, i) =>
              c ? (
                <li key={c.subject.short} className="min-w-0">
                  {cell(c.subject.short)}
                </li>
              ) : (
                <li key={`${row.year}-${i}`} aria-hidden />
              ),
            ),
          )}
        </ul>
        {grid.extras.length > 0 && (
          <>
            <h3 className="mt-5 mb-2 text-xs font-medium text-muted-foreground">
              Más csoportok
            </h3>
            <ul className="grid gap-1.5" style={cols}>
              {grid.extras.map((c) => (
                <li
                  key={c.subject.short}
                  className="min-w-0"
                  style={
                    c.span > 1 ? { gridColumn: `span ${c.span}` } : undefined
                  }
                >
                  {cell(c.subject.short)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

export function ClassDetail({
  entry,
  ownClass,
  onPick,
  onBack,
}: {
  entry: ClassEntry;
  ownClass: string | null;
  onPick: PickHandler;
  onBack: () => void;
}) {
  const mine =
    ownClass !== null && classMatchKey(ownClass) === classMatchKey(entry.short);
  const teacherCount = new Set(
    entry.subjects.flatMap((s) => s.teachers.map(teacherKey)),
  ).size;
  const rise = riseCounter();

  return (
    <article
      data-subject-detail
      data-morph="leave"
      aria-labelledby="pick-heading"
    >
      <BackButton onBack={onBack}>Összes osztály</BackButton>
      <header>
        <h2
          id="pick-heading"
          className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"
        >
          <span data-morph="name" className="inline-block max-w-full">
            {entry.short}
          </span>
        </h2>
        <p className="subj-rise mt-2 text-sm text-muted-strong">
          {entry.subjects.length} tantárgy · {teacherCount} tanár
          {mine && (
            <>
              {" · "}
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <Star className="size-3 fill-current" aria-hidden />a te
                osztályod
              </span>
            </>
          )}
        </p>
        <TimetableLink
          href={`/orarend?class=${encodeURIComponent(entry.short)}`}
        >
          Az osztály órarendje
        </TimetableLink>
      </header>

      {/*//! A NAGY TÁRGY ELÖL. A heti óraszám szerint rendezve a matek, a
          //! nyelv, a szakma áll felül — amit a diák a legtöbbet lát. */}
      <ul className="mt-6 flex flex-col gap-2">
        {entry.subjects.map((s) => (
          <li
            key={s.name}
            style={{ ...accentStyle(seedOf(s)), ...rise() }}
            className="subj-rise flex items-center gap-3 rounded-xl border border-border bg-foreground/[0.03] px-3 py-2.5"
          >
            <span
              aria-hidden
              className="acc-dot size-2 shrink-0 self-start rounded-full mt-[0.45rem]"
            />
            <div className="min-w-0 flex-1">
              <PickLink
                place={{ mode: "tantargy", pick: s.name }}
                onPick={onPick}
                title={`Ki tanítja még: ${s.name}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {s.name}
              </PickLink>
              <p className="mt-0.5 text-xs text-pretty text-muted-strong">
                {s.teachers.length === 0
                  ? "Tanár nincs megadva"
                  : s.teachers.map((t, i) => (
                      <Fragment key={teacherKey(t)}>
                        {i > 0 && ", "}
                        <PickLink
                          place={{ mode: "tanar", pick: teacherKey(t) }}
                          onPick={onPick}
                          title={`Mit tanít még ${t.name}`}
                          className="underline-offset-4 hover:text-foreground hover:underline"
                        >
                          {t.name}
                        </PickLink>
                      </Fragment>
                    ))}
              </p>
            </div>
            <HoursCell hours={s.hours} />
          </li>
        ))}
      </ul>
    </article>
  );
}

//* ---------------------------------------------------------------------------
//* TANÁROK
//* ---------------------------------------------------------------------------

//! ÁBÉCÉRENDBEN, A KEZDŐBETŰ HORGONYÁVAL — ugyanaz a rend, mint a tanári
//! választóban (`teacherGrid`): vezetéknév szerint, és ahol új betű jön, ott
//! a betű áll. Kereső helyett ez a horgony; a Jedlikinfo listáján álló diákok
//! a végén, külön.
export function TeacherPicker({
  teachers,
  selected,
  onPick,
}: {
  teachers: readonly TeacherEntry[];
  selected: string | null;
  onPick: PickHandler;
}) {
  const byKey = useMemo(
    () => new Map(teachers.map((t) => [teacherKey(t), t] as const)),
    [teachers],
  );
  const roster = useMemo(
    () =>
      teacherGrid(
        teachers.map((t) => ({ short: teacherKey(t), name: t.name })),
      ),
    [teachers],
  );

  //! MEGOSZTOTT LINKNÉL A KIJELÖLT SOR A HASÁBBAN LEGYEN — csak az első
  //! megjelenéskor, ugyanúgy, mint a tárgyak listájában.
  const listRef = useRef<HTMLUListElement>(null);
  const revealed = useRef(false);
  useEffect(() => {
    const list = listRef.current;
    if (revealed.current || !list) return;
    revealed.current = true;
    const row = selected
      ? list.querySelector<HTMLElement>('[aria-current="true"]')
      : null;
    if (!row || list.scrollHeight <= list.clientHeight) return;
    list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 3);
  }, [selected]);

  const row = (key: string) => {
    const t = byKey.get(key);
    if (!t) return null;
    const active = selected === key;
    const classCount = t.classes.filter((c) => c.short).length;
    return (
      <PickLink
        place={{ mode: "tanar", pick: key }}
        onPick={onPick}
        data-subject-row={key}
        aria-current={active ? "true" : undefined}
        className={cn(
          "relative flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
          active
            ? "bg-foreground/[0.08] ring-1 ring-foreground/15 ring-inset"
            : "hover:bg-foreground/[0.06]",
        )}
      >
        <span className="relative min-w-0 flex-1">
          <span
            data-morph="name"
            className="inline-block max-w-full truncate align-top font-medium text-foreground"
          >
            {t.name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {hoursLabel([t.hours]).text}
            {classCount > 0 && ` · ${classCount} osztály`}
          </span>
        </span>
        {t.short && t.short !== t.name && (
          <span className="relative mt-0.5 shrink-0 font-mono text-xs text-muted-foreground">
            {t.short}
          </span>
        )}
      </PickLink>
    );
  };

  return (
    <section
      aria-label="Tanárok"
      className="mt-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col"
    >
      <p className="mb-3 text-sm tabular-nums text-muted-foreground">
        {roster.teachers.length} tanár
      </p>
      <ul
        ref={listRef}
        data-subject-list
        className="tt-list-scroll relative flex flex-col gap-0.5 lg:-mx-1.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-1.5 lg:pt-1"
      >
        {roster.teachers.map((cell) => (
          <Fragment key={cell.subject.short}>
            {cell.initial && <Initial>{cell.initial}</Initial>}
            <li>{row(cell.subject.short)}</li>
          </Fragment>
        ))}
        {roster.students.length > 0 && <Initial>Diákok</Initial>}
        {roster.students.map((cell) => (
          <li key={cell.subject.short}>{row(cell.subject.short)}</li>
        ))}
      </ul>
    </section>
  );
}

function Initial({ children }: { children: string }) {
  return (
    <li
      aria-hidden
      className="px-2.5 pt-3 pb-0.5 text-xs font-semibold text-muted-foreground first:pt-0"
    >
      {children}
    </li>
  );
}

export function TeacherDetail({
  entry,
  ownClass,
  onPick,
  onBack,
}: {
  entry: TeacherEntry;
  ownClass: string | null;
  onPick: PickHandler;
  onBack: () => void;
}) {
  const own = ownClass ? classMatchKey(ownClass) : null;
  const classCount = entry.classes.filter((c) => c.short).length;
  const rise = riseCounter();

  return (
    <article
      data-subject-detail
      data-morph="leave"
      aria-labelledby="pick-heading"
    >
      <BackButton onBack={onBack}>Összes tanár</BackButton>
      <header>
        <h2
          id="pick-heading"
          className="text-3xl font-bold tracking-tight text-balance sm:text-4xl"
        >
          <span data-morph="name" className="inline-block max-w-full">
            {entry.name}
          </span>
        </h2>
        <p className="subj-rise mt-2 text-sm text-muted-strong">
          {entry.short && entry.short !== entry.name && (
            <>
              <span className="font-mono">{entry.short}</span>
              {" · "}
            </>
          )}
          {hoursLabel([entry.hours]).text}
          {classCount > 0 && ` · ${classCount} osztály`}
        </p>
        {entry.short && (
          <TimetableLink
            href={`/tanari?teacher=${encodeURIComponent(entry.short)}`}
          >
            A tanár órarendje
          </TimetableLink>
        )}
      </header>

      <ul className="mt-6 flex flex-col gap-2">
        {entry.classes.map((c) => {
          const mine =
            own !== null && c.short && classMatchKey(c.short) === own;
          return (
            <li
              key={c.short || "-"}
              style={rise()}
              className={cn(
                "subj-rise rounded-xl border px-3 py-2.5",
                mine
                  ? "border-foreground/25 bg-foreground/[0.06]"
                  : "border-border bg-foreground/[0.03]",
              )}
            >
              <div className="flex items-baseline justify-between gap-3">
                {c.short ? (
                  <PickLink
                    place={{ mode: "osztaly", pick: c.short }}
                    onPick={onPick}
                    title={`A ${c.short} összes tárgya`}
                    className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground underline-offset-4 hover:underline"
                  >
                    {mine && (
                      <Star className="size-3 fill-current" aria-hidden />
                    )}
                    {c.short}
                    {mine && <span className="sr-only"> — a te osztályod</span>}
                  </PickLink>
                ) : (
                  <span className="font-semibold text-foreground">
                    Osztály nélkül
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      szakkör, korrepetálás, foglalkozás
                    </span>
                  </span>
                )}
                {/*//* Egy tárgynál a sor maga mondja meg; többnél az osztállyal
                    //* töltött idő együtt. */}
                {c.lessons.length > 1 && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {hoursLabel([c.hours]).text}
                  </span>
                )}
              </div>
              <ul className="mt-1">
                {c.lessons.map((l) => (
                  <li
                    key={l.name}
                    style={accentStyle(seedOf(l))}
                    className="flex items-center gap-2.5 py-1"
                  >
                    <span
                      aria-hidden
                      className="acc-dot size-2 shrink-0 rounded-full"
                    />
                    <PickLink
                      place={{ mode: "tantargy", pick: l.name }}
                      onPick={onPick}
                      title={`Ki tanítja még: ${l.name}`}
                      className="min-w-0 flex-1 text-sm text-foreground underline-offset-4 hover:underline"
                    >
                      {l.name}
                    </PickLink>
                    <HoursCell compact hours={[l.hours]} />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
