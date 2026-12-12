"use client";

import { Briefcase, Check, GraduationCap, Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { DAY_NAMES, DAY_SHORT } from "@/components/timetable/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CLASSIC_DUAL_SCHEDULE,
  DUAL_DEFAULT_TIME,
  DUAL_WEEK_LETTERS,
  DUAL_WEEKDAYS,
  type DualSchedule,
  type DualTime,
  dualTimeFor,
  EMPTY_DUAL_SCHEDULE,
  hasAnyDualDay,
  isDualDay,
  setAllDualTimes,
  setDualTime,
  toggleDualDay,
} from "@/lib/dual-schedule";
import type { TimetableSubjectKind } from "@/lib/timetable";
import { cn } from "@/lib/utils";

//* ---------------------------------------------------------------------------
//* A DUÁLIS BEOSZTÁS BEÁLLÍTÁSA
//* ---------------------------------------------------------------------------
//! A KÉRDÉS AZ ÜRES RÁCS. Egy legördülő listányi kész beosztás („szerda–péntek",
//! „hétfő–kedd", „csak csütörtök"…) mindig ki fog hagyni valakit, és aki
//! kimaradt, az rosszul állítja be magát. Két hét × öt nap viszont KIMERÍTŐ: a
//! diák pontosan azt jelöli be, ahogy jár, és nem kell egy előre gyártott
//! címkébe belegyömöszölnie magát.
//!
//! A RÁCS ADAT NÉLKÜL IS ÉRTHETŐ. Nem órarend, nem is kivonat belőle — két
//! üres hét, amit a diák tölt ki. Ezért nem is mutat órákat: az egyetlen
//! kérdése az, hogy AZ a nap iskolai vagy munkahelyi.

const cellBase =
  "relative flex h-12 items-center justify-center rounded-lg border text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none";

export function DualScheduleGrid({
  value,
  weekLetter,
  todayDow,
  onChange,
  className,
}: {
  value: DualSchedule;
  /** A FOLYÓ hét jelölése a forrásból — csak tájékozódásra, a sor kiemelésére. */
  weekLetter: string;
  /** A mai nap ISO sorszáma (1–5), vagy `null` hétvégén. */
  todayDow: number | null;
  onChange: (next: DualSchedule) => void;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      {/*//* Fejléc: a napok. Az első oszlop a hét jelölésének helye. */}
      <div className="grid grid-cols-[3.25rem_repeat(5,minmax(0,1fr))] gap-1.5">
        <span />
        {DUAL_WEEKDAYS.map((dow, i) => (
          <span
            key={dow}
            className={cn(
              "flex items-center justify-center gap-1 text-xs font-medium",
              dow === todayDow ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {DAY_SHORT[i]}
            {dow === todayDow && (
              <>
                {/*//* Piros csak élő szerepben: a mai nap jelzése. */}
                <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                <span className="sr-only">(ma)</span>
              </>
            )}
          </span>
        ))}
      </div>

      {DUAL_WEEK_LETTERS.map((letter) => {
        const current = letter === weekLetter;
        return (
          <div
            key={letter}
            className="grid grid-cols-[3.25rem_repeat(5,minmax(0,1fr))] items-center gap-1.5"
          >
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-semibold text-foreground">
                {letter} hét
              </span>
              {current && (
                <span className="text-[11px] text-muted-foreground">
                  ez a hét
                </span>
              )}
            </span>
            {DUAL_WEEKDAYS.map((dow, i) => {
              const on = isDualDay(value, letter, dow);
              return (
                <button
                  key={dow}
                  type="button"
                  aria-pressed={on}
                  //! A GOMB NEVE MONDJA KI A JELENTÉST. „A hét, szerda: duális"
                  //! — a rácsot képernyőolvasóval is végig lehet járni anélkül,
                  //! hogy a fejléceket fejben kellene tartani.
                  aria-label={`${letter} hét, ${DAY_NAMES[i].toLowerCase()}: ${
                    on ? "duális" : "iskola"
                  }`}
                  onClick={() => onChange(toggleDualDay(value, letter, dow))}
                  className={cn(
                    cellBase,
                    on
                      ? "border-primary/40 bg-primary/12 text-primary hover:bg-primary/18"
                      : "border-dashed border-border bg-card text-muted-foreground hover:bg-muted/50",
                    current && "ring-1 ring-inset ring-border",
                    dow === todayDow && current && "ring-brand/40",
                  )}
                >
                  {on ? (
                    <Briefcase className="size-4" aria-hidden />
                  ) : (
                    <GraduationCap className="size-4 opacity-40" aria-hidden />
                  )}
                </button>
              );
            })}
          </div>
        );
      })}

      {/*//* Jelmagyarázat: a rács két ikonja csak akkor adat, ha meg van nevezve. */}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Briefcase className="size-3.5 text-primary" aria-hidden />
          duális — a munkahelyen
        </span>
        <span className="flex items-center gap-1.5">
          <GraduationCap className="size-3.5 opacity-40" aria-hidden />
          iskola — az órarend érvényes
        </span>
      </p>
    </div>
  );
}

//* A beosztás egy mondatban: „H, K" — a rács kivonata, kinyitás nélkül.
function daysLabel(days: number[]): string {
  if (days.length === 0) return "nincs duális nap";
  return days.map((d) => DAY_SHORT[d - 1]).join(", ");
}

//! A SÁV PANELJE. Ugyanaz a szótár, mint a hét többi paneljéé: cím, alatta a
//! tartalom. Három állapota van, és mindegyik ugyanazon a helyen áll —
//! kérdés (még nincs beállítva), kivonat (be van állítva), vagy a hiányzó
//! A/B-jelölés bevallása.
export function DualPanel({
  schedule,
  weekLetter,
  todayDow,
  classShort,
  onChange,
  className,
}: {
  /** `null` = ez az osztály még nincs beállítva. */
  schedule: DualSchedule | null;
  weekLetter: string;
  todayDow: number | null;
  classShort: string;
  onChange: (next: DualSchedule) => void;
  className?: string;
}) {
  const configured = schedule !== null;
  const any = schedule !== null && hasAnyDualDay(schedule);

  //! A PÁRBESZÉD EGY PÉLDÁNY, A PANELEN KÍVÜL. A panel törzse ÁTVÁLT, amint az
  //! első koppintás beállítottá teszi az osztályt (kérdésből kivonat lesz) — ha
  //! a párbeszéd abban a törzsben ülne, a React lecserélné, és a rács a diák
  //! szeme előtt ürülne ki, félbehagyva a beállítást. A nyitottság ezért itt
  //! áll, egy szinttel a váltás fölött.
  const [open, setOpen] = useState(false);

  return (
    <section aria-labelledby="dual-heading" className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2
          id="dual-heading"
          className="text-base font-semibold text-foreground"
        >
          Duális képzés
        </h2>
        {configured && (
          <span className="shrink-0 text-sm text-muted-foreground">
            {classShort}
          </span>
        )}
      </div>

      {!configured ? (
        //! A KÉRDÉST FEL KELL TENNI, MERT A HALLGATÁS IS VÁLASZ LENNE. Amíg
        //! nincs beállítva, a lap minden napot iskolai napnak vesz — ez a
        //! biztonságos irány, de a duális diáknak rossz. Ezért nem várunk arra,
        //! hogy magától megtalálja egy beállítás-menüben.
        <div className="rounded-xl border border-dashed border-border px-4 py-4">
          <p className="text-sm text-pretty text-muted-strong">
            Jársz duálisra? Ha megmondod, mely napokon vagy a munkahelyen, azok
            a napok nem az osztály órarendjét mutatják, és nem is számítanak
            bele a heti terhelésbe.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="touch-target"
              onClick={() => setOpen(true)}
            >
              Beállítom
            </Button>
            {/*//* A „nem" is válasz, és ugyanolyan olcsónak kell lennie, mint az
                //* „igen": egy üres beosztás beállítottnak számít, és a kérdés
                //* többé nem áll az útban. */}
            <Button
              variant="ghost"
              size="sm"
              className="touch-target"
              onClick={() => onChange(EMPTY_DUAL_SCHEDULE)}
            >
              Nem járok
            </Button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {any ? (
            <ul className="divide-y divide-border">
              {DUAL_WEEK_LETTERS.map((letter) => (
                <li
                  key={letter}
                  className={cn(
                    "flex items-center gap-3 px-4 py-2.5 text-sm",
                    letter === weekLetter && "bg-muted/40",
                  )}
                >
                  <span className="w-12 shrink-0 font-medium text-foreground">
                    {letter} hét
                  </span>
                  <span className="min-w-0 flex-1 truncate text-muted-strong">
                    {daysLabel(schedule[letter])}
                  </span>
                  {letter === weekLetter && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      ez a hét
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-muted-strong">
              Nincs duális napod — minden nap az órarend szerint megy.
            </p>
          )}

          {/*//! AMIT NEM TUDUNK, AZT KIMONDJUK. A beosztás az A/B jelöléshez
              //! kötődik; ha a forrás erre a hétre nem adott jelölést (szünet,
              //! tanévkezdés), akkor NEM tudjuk megmondani, mikor vagy
              //! duálison — és inkább mutatjuk a teljes órarendet, mint hogy
              //! elrejtsünk egy napot tévedésből. */}
          {any && weekLetter !== "A" && weekLetter !== "B" && (
            <p className="border-t border-border px-4 py-3 text-xs text-pretty text-muted-foreground">
              Erre a hétre a forrás nem adott A/B jelölést, ezért a beosztás nem
              alkalmazható — a lap a teljes órarendet mutatja.
            </p>
          )}

          <div className="border-t border-border px-4 py-2.5">
            <Button
              variant="ghost"
              size="sm"
              className="-mx-2 touch-target"
              onClick={() => setOpen(true)}
            >
              Módosítom
            </Button>
          </div>
        </div>
      )}

      <DualSetupDialog
        open={open}
        onOpenChange={setOpen}
        schedule={schedule ?? EMPTY_DUAL_SCHEDULE}
        weekLetter={weekLetter}
        todayDow={todayDow}
        subjectShort={classShort}
        onChange={onChange}
      />
    </section>
  );
}

//! ─── A BEÁLLÍTÓ PÁRBESZÉD ──────────────────────────────────────────────────
//! EGY PÁRBESZÉD, KÉT HORDOZÓ. A `/ma` panelje és az `/orarend` eszköztára
//! UGYANEZT nyitja ki — aki az egyik helyen beállította magát, a másikon ne
//! találkozzon egy MÁSIK beállítóval.
//!
//! A VÁLTOZÁS AZONNAL ÉL, DE A BEÁLLÍTÁSNAK VÉGE IS VAN. A rács koppintásra ír,
//! a lap mögötte át is áll rá — így a beállítás nem vak. Ez viszont eddig azt
//! is jelentette, hogy a párbeszédnek NEM VOLT VÉGE: a diák bejelölte a
//! napjait, és ott maradt egy ablakban, aminek nincs kimenete. A „Kész" nem
//! ment (nincs mit menteni), hanem KIMONDJA, hogy készen van — és a mellette
//! álló mondat megmondja, miért nincs Mentés gomb.
//!
//! A HÁROM RÉTEG SORRENDJE A MUNKA SORRENDJE: gyors kitöltés (a többség egy
//! koppintással kész), rács (aki nem a többség), majd a kivonat — az, amit a
//! diák épp beállított, mondatban. A két ajánlat ezért KERÜLT FEL a rács fölé:
//! a lábban a „Kész" mellett úgy néztek ki, mint a párbeszéd kimenetei, pedig
//! a bemenetei.
export function DualSetupDialog({
  open,
  onOpenChange,
  mode = "class",
  schedule,
  weekLetter,
  todayDow,
  subjectShort,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  //* Kinek a beosztása — ettől függ, mit MOND a párbeszéd; a rács és a tárolás
  //* mindkét ágon ugyanaz.
  mode?: TimetableSubjectKind;
  schedule: DualSchedule;
  weekLetter: string;
  todayDow: number | null;
  /** Az alany jele (osztály vagy tanár) — a párbeszéd kimondja, mire vonatkozik. */
  subjectShort?: string;
  onChange: (next: DualSchedule) => void;
}) {
  const classic = sameSchedule(schedule, CLASSIC_DUAL_SCHEDULE);
  const none = !hasAnyDualDay(schedule);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*//! A PÁRBESZÉD A KÉPERNYŐN BELÜL GÖRGET. A rács, az idők és a kivonat
          //! együtt magasabbak egy telefon képernyőjénél; korlát nélkül az alja
          //! (a „Kész" gomb) kilógott, és nem lehetett elérni. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Mikor vagy duálison?</DialogTitle>
          <DialogDescription className="text-pretty">
            {mode === "teacher"
              ? //! A TANÁRNÁL A KÉRDÉS UGYANAZ, A KÖVETKEZMÉNY MÁS. A duális nap
                //! nem „az osztály órarendje helyett" áll: azon a napon a
                //! tanárnak nincs órája a rácson, mert a képzés a munkahelyen
                //! folyik.
                "Koppints azokra a napokra, amelyeken nem az iskolai órarended szerint dolgozol — azokra a napokra a rács nem tanórákat mutat."
              : "Koppints azokra a napokra, amelyeket a munkahelyen töltesz — azok a napok nem az osztály órarendjét mutatják."}{" "}
            A blokk kéthetente ismétlődik, ezért az A és a B hetet külön kell
            megadni; hogy melyik hét van éppen, azt a suli rendszeréből tudjuk.
            {subjectShort && (
              //* A beosztás alanyonként külön áll (lásd `dual-schedule.ts`):
              //* ki kell mondani, MIRE vonatkozik, amit most beállít.
              <>
                {" "}
                A beállítás a(z){" "}
                <span className="font-medium text-foreground">
                  {subjectShort}
                </span>{" "}
                órarendjére vonatkozik.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {/*//! A SZOKÁSOS BEOSZTÁS EGY KOPPINTÁS, DE NEM AZ ALAPÉRTELMEZÉS. A
            //! Jedlik duális osztályainak többsége teljes B hetet jár; aki nem,
            //! annak ott a rács alatta. Mindkét ajánlat MEGNYOMOTT állapotot
            //! mutat, ha épp az áll a rácson — különben a diák nem tudja, hogy
            //! amit lát, az az ajánlat-e vagy a saját munkája. */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Gyors kitöltés</span>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={classic}
            className={cn(
              "touch-target",
              classic && "border-primary/40 bg-primary/12 text-primary",
            )}
            onClick={() =>
              onChange({ ...CLASSIC_DUAL_SCHEDULE, times: schedule.times })
            }
          >
            Teljes B hét
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={none}
            className={cn(
              "touch-target",
              none && "border-primary/40 bg-primary/12 text-primary",
            )}
            onClick={() =>
              onChange({ ...EMPTY_DUAL_SCHEDULE, times: schedule.times })
            }
          >
            Nincs duális napom
          </Button>
        </div>

        <DualScheduleGrid
          value={schedule}
          weekLetter={weekLetter}
          todayDow={todayDow}
          onChange={onChange}
        />

        <DualTimeList schedule={schedule} onChange={onChange} />

        {/*//! A KIVONAT A VISSZAJELZÉS. A rács ikonokból áll; hogy MI LETT
            //! belőle, azt egy mondat mondja meg — ugyanaz a mondat, amit a
            //! párbeszéd bezárása után a panel is mutat. Így a „Kész" nem
            //! ugrás a sötétbe. */}
        <div
          aria-live="polite"
          className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
        >
          {none ? (
            <p className="text-muted-strong">
              Nincs duális napod — minden nap az órarend szerint megy.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {DUAL_WEEK_LETTERS.map((letter) => (
                <li key={letter} className="flex gap-2">
                  <span className="w-12 shrink-0 font-medium text-foreground">
                    {letter} hét
                  </span>
                  <span className="min-w-0 flex-1 text-muted-strong">
                    {daysLabel(schedule[letter])}
                  </span>
                  {letter === weekLetter && (
                    <span className="shrink-0 text-muted-foreground">
                      ez a hét
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter className="sm:items-center sm:justify-between">
          {/*//! AMIÉRT NINCS MENTÉS GOMB, AZT KI KELL MONDANI. A rács
              //! koppintásra ír; egy „Mentés" itt hazudna egy lépést, ami már
              //! megtörtént. Helyette a párbeszédnek VÉGE lesz. */}
          <p className="text-xs text-muted-foreground">
            A beállítás azonnal érvénybe lép.
          </p>
          <DialogClose asChild>
            <Button className="touch-target">
              <Check aria-hidden />
              Kész
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

//* Két beosztás akkor azonos, ha ugyanazok a napok állnak benne — a tárolt
//* tömbök rendezettek és duplikátummentesek (lásd `dual-schedule.ts`).
function sameSchedule(a: DualSchedule, b: DualSchedule): boolean {
  return DUAL_WEEK_LETTERS.every(
    (letter) =>
      a[letter].length === b[letter].length &&
      a[letter].every((day, i) => day === b[letter][i]),
  );
}

//* ---------------------------------------------------------------------------
//* MIKORTÓL MEDDIG — A DUÁLIS NAPOK IDEJE
//* ---------------------------------------------------------------------------
//! A NAP NEM CSAK „OTT VAGY", HANEM MEDDIG. A Wrapped a duális napot is
//! beszámítja a tanév idejébe, és ehhez tudnia kell, hány órát töltesz a
//! munkahelyen. Minden bejelölt naphoz egy sor tartozik, két időmezővel; amit
//! a diák nem állított be, az az alapértelmezett munkanap (és ezt a sor ki is
//! mondja). Idő csak bejelölt naphoz van — egy iskolai napnak nincs mit
//! megadni.

//* „8:00" — a felületen óra vezető nulla nélkül, ahogy a rács is írja.
function clockValue(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

function durationLabel(time: DualTime): string {
  const min = time.end - time.start;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} perc`;
  return m === 0 ? `${h} óra` : `${h} óra ${m} perc`;
}

//! NEGYEDÓRÁS LÉPÉS, ÉSSZERŰ KERETEK KÖZÖTT. Egy munkanap nem kezdődik hajnali
//! négy előtt és nem tart éjjel tíz után; a vég legalább fél órával a kezdés
//! után van. A gomb így soha nem tud érvénytelen időt beállítani — nincs mit
//! hibaként kiírni.
const STEP = 15;
const EARLIEST = 4 * 60;
const LATEST = 22 * 60;
const MIN_SPAN = 30;

//* Gyakori műszakok egy koppintásra — az alapértelmezett munkanap az első.
const PRESETS: DualTime[] = [
  DUAL_DEFAULT_TIME,
  { start: 6 * 60, end: 14 * 60 },
  { start: 7 * 60, end: 15 * 60 },
  { start: 7 * 60 + 30, end: 16 * 60 },
  { start: 8 * 60, end: 16 * 60 },
].filter(
  (p, i, all) =>
    all.findIndex((q) => q.start === p.start && q.end === p.end) === i,
);

const sameTime = (a: DualTime, b: DualTime) =>
  a.start === b.start && a.end === b.end;

//! EGY IDŐ MINDEN NAPRA — EZ A GYAKORI ESET. A legtöbb duális diák minden
//! munkanapján ugyanakkor kezd és végez, ezért a lista nem nyolc sor
//! időmezővel indul, hanem egyetlen beállítással, ami minden bejelölt napra
//! vonatkozik. Aki napról napra mást dolgozik, a kapcsolóval napokra bontja.
export function DualTimeList({
  schedule,
  onChange,
}: {
  schedule: DualSchedule;
  onChange: (next: DualSchedule) => void;
}) {
  const days = DUAL_WEEK_LETTERS.flatMap((letter) =>
    schedule[letter].map((dow) => ({
      letter,
      dow,
      time: dualTimeFor(schedule, letter, dow),
    })),
  );
  const uniform = days.every((d) => sameTime(d.time, days[0].time));
  const [perDay, setPerDay] = useState(!uniform);
  //* Ha valahonnan (másik lap, régi beállítás) eltérő napok jönnek, a lista
  //* magától kinyílik: eltérő időket egyetlen sor nem tud megmutatni.
  useEffect(() => {
    if (!uniform) setPerDay(true);
  }, [uniform]);
  const switchId = useId();

  if (days.length === 0) return null;
  const shared = days[0].time;
  const split = perDay && days.length > 1;

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-1 text-sm font-medium text-foreground">
        Mikortól meddig vagy bent?
      </legend>
      <p className="text-xs text-pretty text-muted-foreground">
        Beállítás nélkül egy duális nap {clockValue(DUAL_DEFAULT_TIME.start)}–
        {clockValue(DUAL_DEFAULT_TIME.end)}. A Wrapped ebből számolja, mennyi
        időt töltöttél a munkahelyen.
      </p>

      {!split && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-3">
          <div className="grid grid-cols-3 gap-1.5">
            {PRESETS.map((p) => {
              const on = sameTime(p, shared);
              return (
                <button
                  key={`${p.start}-${p.end}`}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(setAllDualTimes(schedule, p))}
                  className={cn(
                    "touch-target min-w-0 rounded-lg border px-1 text-xs whitespace-nowrap tabular-nums transition-colors",
                    on
                      ? "border-primary/40 bg-primary/12 font-medium text-primary"
                      : "border-border text-muted-strong hover:bg-muted",
                  )}
                >
                  {clockValue(p.start)}–{clockValue(p.end)}
                </button>
              );
            })}
          </div>
          <TimeRange
            time={shared}
            label="Minden duális nap"
            onChange={(t) => onChange(setAllDualTimes(schedule, t))}
          />
        </div>
      )}

      {split && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {days.map(({ letter, dow, time }) => (
            <li key={`${letter}${dow}`} className="px-3 py-3">
              <TimeRange
                time={time}
                label={`${letter} hét, ${DAY_NAMES[dow - 1].toLowerCase()}`}
                title={`${letter} hét · ${DAY_NAMES[dow - 1]}`}
                onChange={(t) =>
                  onChange(setDualTime(schedule, letter, dow, t))
                }
              />
            </li>
          ))}
        </ul>
      )}

      {days.length > 1 && (
        <label
          htmlFor={switchId}
          className="flex cursor-pointer items-center justify-between gap-3 text-sm"
        >
          <span className="min-w-0">
            <span className="block text-foreground">Naponta eltérő</span>
            <span className="block text-xs text-muted-foreground">
              {split
                ? "Kikapcsolva az első nap ideje lesz mindegyiké."
                : "Ha nem minden nap ugyanakkor kezdesz és végzel."}
            </span>
          </span>
          <input
            id={switchId}
            type="checkbox"
            role="switch"
            aria-checked={split}
            checked={split}
            onChange={(e) => {
              setPerDay(e.target.checked);
              //* Vissza egy időre: ami eltérő volt, az az első napéhoz igazodik.
              if (!e.target.checked && !uniform) {
                onChange(setAllDualTimes(schedule, shared));
              }
            }}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="relative h-6 w-10 shrink-0 rounded-full bg-muted ring-1 ring-border transition-colors peer-checked:bg-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-background after:shadow-sm after:transition-transform peer-checked:after:translate-x-4"
          />
        </label>
      )}
    </fieldset>
  );
}

//* Kezdés és vég egymás mellett, alattuk (vagy a címsorban) az időtartam.
//* Két egyforma oszlop, ami a legkeskenyebb telefonon is kifér: a léptető
//* gombjai nem nőnek, csak az idő közöttük.
function TimeRange({
  time,
  label,
  title,
  onChange,
}: {
  time: DualTime;
  /** Felolvasott név („A hét, csütörtök" vagy „Minden duális nap"). */
  label: string;
  /** Látható sorcím; nélküle csak az időtartam áll felül. */
  title?: string;
  onChange: (time: DualTime) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        {title && (
          <span className="truncate text-sm font-medium text-foreground">
            {title}
          </span>
        )}
        <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
          {durationLabel(time)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TimeStepper
          caption="Kezdés"
          label={`${label}: kezdés`}
          value={time.start}
          min={EARLIEST}
          max={time.end - MIN_SPAN}
          onChange={(start) => onChange({ ...time, start })}
        />
        <TimeStepper
          caption="Vége"
          label={`${label}: vége`}
          value={time.end}
          min={time.start + MIN_SPAN}
          max={LATEST}
          onChange={(end) => onChange({ ...time, end })}
        />
      </div>
    </div>
  );
}

//! LÉPTETŐ, NEM IDŐMEZŐ. A böngésző `type="time"` mezője telefonon széles,
//! platformonként más, és gépelés közben félkész értéket ad. Itt két nagy gomb
//! negyedórát lép; nyomva tartva gyorsan pörög. Billentyűzetről a nyilak
//! (fel/le, PageUp/PageDown egy órát) ugyanezt teszik — `role="spinbutton"`.
function TimeStepper({
  caption,
  label,
  value,
  min,
  max,
  onChange,
}: {
  caption: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  //* A régi, 5 perces értékek is szabályosan lépnek: felfelé a következő
  //* negyedórára, lefelé az előzőre.
  const stepped = (dir: 1 | -1, by = STEP) => {
    const base =
      dir > 0
        ? Math.floor(value / STEP) * STEP + by
        : Math.ceil(value / STEP) * STEP - by;
    return Math.min(max, Math.max(min, base));
  };

  //* Nyomva tartás: a legfrissebb értékből lépünk tovább, ezért ref-ben.
  const latest = useRef({ value, stepped, onChange });
  latest.current = { value, stepped, onChange };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const press = (dir: 1 | -1) => {
    const tick = (delay: number) => {
      const { value: v, stepped: s, onChange: set } = latest.current;
      const next = s(dir);
      if (next === v) return stop();
      set(next);
      timer.current = setTimeout(() => tick(Math.max(60, delay * 0.8)), delay);
    };
    stop();
    tick(400);
  };

  const button = (dir: 1 | -1) => {
    const disabled = stepped(dir) === value;
    return (
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        disabled={disabled}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          press(dir);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        className="flex size-10 shrink-0 touch-none items-center justify-center rounded-lg text-muted-strong transition-colors select-none hover:bg-muted active:bg-muted disabled:opacity-30"
      >
        {dir > 0 ? <Plus className="size-4" /> : <Minus className="size-4" />}
      </button>
    );
  };

  return (
    <div className="min-w-0">
      <div className="mb-1 text-[11px] text-muted-foreground">{caption}</div>
      <div className="flex items-center rounded-lg border border-input bg-background">
        {button(-1)}
        <div
          role="spinbutton"
          tabIndex={0}
          aria-label={label}
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={clockValue(value)}
          onKeyDown={(e) => {
            const next =
              e.key === "ArrowUp" || e.key === "ArrowRight"
                ? stepped(1)
                : e.key === "ArrowDown" || e.key === "ArrowLeft"
                  ? stepped(-1)
                  : e.key === "PageUp"
                    ? stepped(1, 60)
                    : e.key === "PageDown"
                      ? stepped(-1, 60)
                      : e.key === "Home"
                        ? min
                        : e.key === "End"
                          ? max
                          : null;
            if (next === null) return;
            e.preventDefault();
            if (next !== value) onChange(next);
          }}
          className="min-w-0 flex-1 rounded-md py-2 text-center text-base font-medium tabular-nums text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {clockValue(value)}
        </div>
        {button(1)}
      </div>
    </div>
  );
}
