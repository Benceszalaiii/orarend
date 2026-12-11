//* ---------------------------------------------------------------------------
//* JEDLIK WRAPPED — A DIÁK SAJÁT TANÉVE
//* ---------------------------------------------------------------------------
//! KÉT RÉSZBŐL ÁLL, ÉS A HATÁR SZÁNDÉKOS.
//!  • Ami az osztály MINDEN diákjának ugyanaz — a tanév összes hete, az A/B
//!    szűrés, a tanítás nélküli napok, a napok saját (rövidített) csengetése —,
//!    az egy STATIKUS fájlban érkezik, osztályonként egyszer előre kiszámolva
//!    (`<WRAPPED_DATA_BASE>/<osztály>/wrapped.json`). A böngésző nem kér le
//!    tizenhat hetet és hozzá a naptárt.
//!  • Ami a DIÁKTÓL függ — a csoportbontás-döntései és a duális napjai —, az
//!    csak a készülékén létezik (`localStorage`), ezért itt, a böngészőben
//!    kerül rá a statikus adatra.
//*
//! UGYANAZ A FELOLDÁS, MINT A RÁCSON. A napi órákat a `resolveDay` szűri a
//! diák döntései szerint, a percek és az óraszám a `teachingSpans` /
//! `coveredPeriods` párosból jönnek — betűre úgy, mint a `/ma` heti
//! összesítésében (`buildWeekModel`). A Wrapped így nem mondhat mást egy hétről,
//! mint amit a diák a heti panelen lát.

import { coveredPeriods, mergeSpans, teachingSpans } from "@/components/ma/day";
import { timeLabel, type WrappedData } from "@/components/wrapped/data";
import { type DualSchedule, dualStatusFor, dualTimeFor } from "./dual-schedule";
import type { TimetableLesson, TimetablePeriod } from "./timetable";
import { type MergePreference, resolveDay } from "./timetable-merge";

//! A STATIKUS FÁJLOK HELYE — EGY HELYEN. A `scripts/wrapped-static.ts`
//! osztályonként egy fájlt ír a `public/wrapped-data/<OSZTÁLY>.json` alá, és
//! ezek a repóban vannak: az éles lap is innen olvas. Frissítés = a szkript
//! újrafuttatása és a fájlok commitolása.
export const WRAPPED_DATA_BASE = "/wrapped-data";

export type WrappedYearDay = {
  /** `YYYY-MM-DD`. */
  date: string;
  dayOfWeek: number;
  /** `"A"` / `"B"` — a duális beosztáshoz kell. */
  week: string;
  /** A nap SAJÁT csengetése (rövidített napon a rövidített rend). */
  periods: TimetablePeriod[];
  /** Az osztály összes órája aznap, MINDEN csoporté — feloldás előtt. */
  lessons: TimetableLesson[];
};

export type WrappedYear = {
  v: 1;
  classShort: string;
  schoolYear: string;
  from: string;
  to: string;
  generatedAt: string;
  /** A legelső csengetés (perc éjféltől) — a „korán kelő" napok mércéje. */
  earliestBell: number;
  days: WrappedYearDay[];
};

export async function fetchWrappedYear(
  classShort: string,
  signal?: AbortSignal,
): Promise<WrappedYear | null> {
  const res = await fetch(
    `${WRAPPED_DATA_BASE}/${encodeURIComponent(classShort)}.json`,
    { signal },
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as WrappedYear;
  if (data?.v !== 1 || !Array.isArray(data.days)) {
    throw new Error("A Wrapped adatfájl alakja ismeretlen");
  }
  return data;
}

export type WrappedResult = {
  data: WrappedData;
  //! AMIT NEM TUDTUNK A DIÁKHOZ RENDELNI. A kapu csak a MOSTANI hetet nézi; ha
  //! egy korábbi héten olyan bontás volt, amiről a diák nem döntött, annak az
  //! órái a tantárgy/tanár/terem toplistákba nem számítanak bele (nem tudjuk,
  //! melyik az övé). Az idő attól még egyszer beleszámít — egy percet egyszer
  //! élt le, akárhány csoport osztozott rajta.
  undecidedClusters: number;
};

//! ESEMÉNY, NEM TANÓRA. A szülői értekezlet, a táncpróba, egy kirándulás vagy
//! színházlátogatás a Jedlikinfóban ugyanolyan kártya, mint egy matekóra
//! (`kind: "class"`), külön típusa nincs. Két jelből ismerjük fel:
//!  - a rövid jel maga a teljes, TÖBBSZAVAS név („Szülői értekezlet" /
//!    „Szülői értekezlet") — a rendes tantárgynak van rövid kódja (`mat`,
//!    `fiz`). Egyszavas névnél ez nem jel: akad „Fizika" / „Fizika" kártya is,
//!    és az rendes óra;
//!  - vagy a neve egyértelműen alkalmi programot mond (próba, értekezlet,
//!    kirándulás, látogatás, előadás…), akkor is, ha kapott rövid jelet
//!    („Szalagavató próba" / „Szalagavató").
//! Az ilyen kártya a Wrappedben sehol nem számít: se óra, se idő, se nap.
const EVENT_WORDS =
  /értekezlet|próba|kirándulás|látogatás|előadás|szalagavató|korcsolyázás|karácsony|osztályprogram|színház/i;

export function isMiscLesson(
  lesson: Pick<TimetableLesson, "subject" | "subjectShort">,
): boolean {
  const name = lesson.subject.trim();
  const short = lesson.subjectShort.trim();
  return (short === name && /\s/.test(name)) || EVENT_WORDS.test(name);
}

const WEEKDAY_NAMES = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek"];

function clock(min: number): string {
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
}

function dayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const fmt = (opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("hu-HU", { ...opts, timeZone: "UTC" }).format(date);
  return `${fmt({ month: "long", day: "numeric" })}, ${fmt({ weekday: "long" })}`;
}

function bump<K>(map: Map<K, number>, key: K, by: number) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function topOf<K>(map: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null;
  for (const entry of map) if (!best || entry[1] > best[1]) best = entry;
  return best;
}

/**
 * A tanárlista rövid jel → magyar sorrendű név térképe. A zárójeles
 * toldalék (azonos nevű tanárok születési dátuma) nem a név része.
 */
export function teacherNameMap(
  list: readonly { short: string; name: string }[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const t of list) {
    const name = t.name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    if (t.short && name) map.set(t.short, name);
  }
  return map;
}

/**
 * A diák tanéve a statikus osztályadatból és a saját döntéseiből.
 *
 * @param untilDateKey eddig a napig (bezárólag) számol — a még el nem jött
 *   napok órái nem „leült" órák.
 * @param teacherNames rövid jel → magyar sorrendű név (`teacherNameMap`).
 */
export function computeWrapped(
  year: WrappedYear,
  prefs: MergePreference[],
  dual: DualSchedule | null,
  untilDateKey: string,
  teacherNames?: ReadonlyMap<string, string>,
): WrappedResult {
  let lessons = 0;
  let minutes = 0;
  let schoolDays = 0;
  let earlyDays = 0;
  let freePeriods = 0;
  let dualDays = 0;
  let dualMinutes = 0;
  const weekdays = [0, 0, 0, 0, 0];
  const weekdayMinutes = [0, 0, 0, 0, 0];
  const weekdayDays = [0, 0, 0, 0, 0];
  let freeMinutes = 0;
  const subjects = new Map<string, number>();
  const subjectMinutes = new Map<string, number>();
  const teachers = new Map<string, number>();
  const teacherMinutes = new Map<string, number>();
  const teacherSubject = new Map<string, Map<string, number>>();
  const rooms = new Map<string, number>();
  const roomMinutes = new Map<string, number>();
  const undecided = new Set<string>();
  let longest: WrappedData["longestDay"] = {
    label: "",
    lessons: 0,
    minutes: 0,
    spanMinutes: 0,
    start: "",
    end: "",
  };

  for (const day of year.days) {
    if (day.date > untilDateKey) break;
    //! A DUÁLIS NAP IS A TANÉV IDEJE — DE NEM TANÓRA. Az órarend aznap nem a
    //! diáké (a `buildWeekModel` sem számolja), a munkahelyen töltött ideje
    //! viszont az övé: a diák beállítása szerint (`dualTimeFor`), ennek híján
    //! az alapértelmezett munkanappal. Órát, tantárgyat, termet nem ad hozzá.
    if (dualStatusFor(dual, day.dayOfWeek, day.week) === "dual") {
      const time = dualTimeFor(dual, day.week, day.dayOfWeek);
      dualDays++;
      dualMinutes += time.end - time.start;
      continue;
    }

    const { runs, conflicts } = resolveDay(
      day.lessons.filter((l) => !isMiscLesson(l)),
      prefs,
      day.periods,
    );
    const contested = new Set<string>();
    for (const cluster of conflicts) {
      undecided.add(cluster.key);
      for (const option of cluster.options) contested.add(option.identity);
    }

    const spans = mergeSpans(runs.flatMap(teachingSpans));
    if (spans.length === 0) continue;
    const dayLessons = coveredPeriods(spans, day.periods);
    const dayMinutes = spans.reduce((s, x) => s + (x.endMin - x.startMin), 0);
    const first = spans[0].startMin;
    const last = spans[spans.length - 1].endMin;

    lessons += dayLessons;
    minutes += dayMinutes;
    schoolDays++;
    if (day.dayOfWeek >= 1 && day.dayOfWeek <= 5) {
      weekdays[day.dayOfWeek - 1] += dayLessons;
      weekdayMinutes[day.dayOfWeek - 1] += dayMinutes;
      weekdayDays[day.dayOfWeek - 1]++;
    }
    if (first <= year.earliestBell) earlyDays++;

    //* Lyukasóra: a nap első és utolsó órája közé eső, teljesen üres óra.
    for (const p of day.periods) {
      if (p.startMin < first || p.endMin > last) continue;
      if (!spans.some((s) => p.startMin < s.endMin && s.startMin < p.endMin)) {
        freePeriods++;
        freeMinutes += p.endMin - p.startMin;
      }
    }

    //* A leghosszabb nap az, amelyiken a legtovább volt bent (első óra
    //* kezdetétől az utolsó végéig); egyenlőségnél a több tanóra nyer.
    const span = last - first;
    if (
      span > longest.spanMinutes ||
      (span === longest.spanMinutes && dayLessons > longest.lessons)
    ) {
      longest = {
        label: dayLabel(day.date),
        lessons: dayLessons,
        minutes: dayMinutes,
        spanMinutes: span,
        start: clock(first),
        end: clock(last),
      };
    }

    for (const run of runs) {
      if (contested.has(run.identity)) continue;
      const { lesson } = run;
      const subject = (lesson.subject || lesson.subjectShort).trim();
      const taught = teachingSpans(run);
      const net = taught.reduce((s, x) => s + (x.endMin - x.startMin), 0);
      bump(subjects, subject, run.lessonCount);
      bump(subjectMinutes, subject, net);
      //! A NÉV A TANÁRLISTÁBÓL. Az osztályfájl a kártya címét őrzi, az pedig
      //! keresztnév-elöl (`Bence Balogh`); a Jedlikinfo tanárlistája
      //! ugyanazt magyar sorrendben adja (`Balogh Bence`). A rövid jel köti
      //! össze a kettőt; lista nélkül marad a fájl neve.
      const teacher = (
        teacherNames?.get(lesson.teacherShort) ||
        lesson.teacher ||
        lesson.teacherShort
      ).trim();
      if (teacher) {
        bump(teachers, teacher, run.lessonCount);
        bump(teacherMinutes, teacher, net);
        const per = teacherSubject.get(teacher) ?? new Map<string, number>();
        bump(per, subject, run.lessonCount);
        teacherSubject.set(teacher, per);
      }
      //* A blokk minden órája a saját termében számít (egy dupla óra két
      //* teremben is mehet).
      const perSegment = run.lessonCount / Math.max(1, run.segments.length);
      for (const seg of run.segments) {
        if (!seg.room) continue;
        bump(rooms, seg.room, perSegment);
        //* A terem ideje: a szakasz tanítási percei (a szünet nem számít).
        bump(
          roomMinutes,
          seg.room,
          taught.reduce(
            (sum, x) =>
              sum +
              Math.max(
                0,
                Math.min(x.endMin, seg.endMin) -
                  Math.max(x.startMin, seg.startMin),
              ),
            0,
          ),
        );
      }
    }
  }

  const topSubjects = [...subjects]
    .sort(
      (a, b) =>
        b[1] - a[1] ||
        (subjectMinutes.get(b[0]) ?? 0) - (subjectMinutes.get(a[0]) ?? 0),
    )
    .slice(0, 5)
    .map(([name, n]) => ({
      name,
      lessons: n,
      minutes: subjectMinutes.get(name) ?? 0,
    }));
  const teacher = topOf(teachers);
  const room = topOf(rooms);

  const base = {
    lessons,
    schoolDays,
    earlyDays,
    freePeriods,
    freeMinutes,
    longest: longest.lessons,
    topShare: topSubjects[0]
      ? topSubjects[0].lessons / Math.max(1, lessons)
      : 0,
  };

  return {
    undecidedClusters: undecided.size,
    data: {
      sample: false,
      schoolYear: year.schoolYear,
      classShort: year.classShort,
      //* A percek az iskolai ÉS a duális időt együtt mondják; a `dual` mező
      //* választja szét, hogy a dia ki tudja mondani, miből áll.
      totals: { lessons, minutes: minutes + dualMinutes, schoolDays },
      dual: { days: dualDays, minutes: dualMinutes },
      topSubjects,
      topTeacher: teacher
        ? {
            name: teacher[0],
            subject:
              topOf(teacherSubject.get(teacher[0]) ?? new Map())?.[0] ?? "",
            lessons: teacher[1],
            minutes: teacherMinutes.get(teacher[0]) ?? 0,
          }
        : { name: "", subject: "", lessons: 0, minutes: 0 },
      topRoom: room
        ? {
            name: room[0],
            lessons: Math.round(room[1]),
            minutes: roomMinutes.get(room[0]) ?? 0,
            distinctRooms: rooms.size,
          }
        : { name: "", lessons: 0, minutes: 0, distinctRooms: 0 },
      earlyMornings: { days: earlyDays, time: clock(year.earliestBell) },
      longestDay: longest,
      weekdays: WEEKDAY_NAMES.map((name, i) => ({
        name,
        lessons: weekdays[i],
        minutes: weekdayMinutes[i],
        days: weekdayDays[i],
      })),
      freePeriods,
      freeMinutes,
      persona: personaOf(base, topSubjects[0]?.name ?? ""),
    },
  };
}

//! A TÍPUS A SZÁMOKBÓL JÖN, NEM SORSOLÁSBÓL. Sorrendben az első illő szabály
//! nyer — így ugyanaz a tanév mindig ugyanazt a típust adja, és a megosztott
//! képen sem változik meg újratöltéskor.
function personaOf(
  s: {
    lessons: number;
    schoolDays: number;
    earlyDays: number;
    freePeriods: number;
    freeMinutes: number;
    longest: number;
    topShare: number;
  },
  topSubject: string,
): WrappedData["persona"] {
  const perDay = s.schoolDays ? s.lessons / s.schoolDays : 0;
  if (s.schoolDays && s.earlyDays / s.schoolDays >= 0.4) {
    return {
      title: "A Korán Kelő",
      line: `A napjaid ${Math.round((s.earlyDays / s.schoolDays) * 100)}%-a a legelső csengetéssel indult. Mire a város felébredt, te már bent ültél.`,
    };
  }
  if (perDay >= 8 || s.longest >= 10) {
    return {
      title: "A Maratonfutó",
      //! KORAI KEZDÉST CSAK AKKOR MONDUNK, HA VOLT. 0. óra nélkül a sor
      //! csak a hosszú napokról szól.
      line: s.earlyDays
        ? "Hosszú napok, korai kezdések, és te mindegyiket végigülted. Ezt nem lehet megtanulni, csak kibírni."
        : "Hosszú napok, sok óra egyhuzamban, és te mindegyiket végigülted. Ezt nem lehet megtanulni, csak kibírni.",
    };
  }
  if (s.schoolDays && s.freePeriods / s.schoolDays >= 0.5) {
    return {
      title: "A Lyukasóra-Művész",
      line: `${s.freePeriods} lyukasóra, összesen ${timeLabel(s.freeMinutes)} egy tanév alatt. Valahol a büfé és a folyosó között ez már életforma.`,
    };
  }
  if (s.topShare >= 0.2 && topSubject) {
    return {
      title: "A Specialista",
      line: `Minden ötödik tanórád ${topSubject} volt. Ez már nem tantárgy, hanem irány.`,
    };
  }
  return {
    title: "A Kiegyensúlyozott",
    line: "Se túl korán, se túl későn, se túl sok egyből. A te tanéved a jól beosztott fajta.",
  };
}
