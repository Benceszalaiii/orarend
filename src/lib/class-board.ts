import type { FreeRoomsDay, WeekOccupancy } from "./free-rooms";
import type { TimetablePeriod } from "./timetable";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ ISKOLA MOST — MIT CSINÁL MINDEN OSZTÁLY ÉS TANÁR (az első megnyitás táblája)
//! ═══════════════════════════════════════════════════════════════════════════
//! Az első megnyitás választójának (`first-pick.tsx`) minden csempéje
//! elárulja, hol tart éppen az osztály — vagy a tanár, a „Tanárok" fülön:
//! milyen óra fut, melyik teremben, és mennyi van még belőle. Ez a modul
//! rakja össze ehhez az adatot, hálózat nélkül.
//*
//! NEM ÉLŐ ADATFOLYAM, HANEM EGY HÉT, AMIT A KÉSZÜLÉK ÓRÁJA JÁTSZIK LE. A
//! szerver félóránként egyszer állítja elő az egész hetet (`/api/most`, a CDN
//! tartja), és a „most"-ot a böngésző számolja ki a saját órájából. A tábla
//! így másodpercre pontosan jár, miközben a Jedlikinfo felé egyetlen újabb
//! kérés sem indul: a forrás ugyanaz a teremseprés, amiből a `/tantargyak` és
//! a teremkereső dolgozik (`free-rooms-source.ts`).
//*
//! MIÉRT A TERMEKBŐL, ÉS NEM OSZTÁLYONKÉNT: a terem kártyáján mindhárom ott
//! áll (tantárgy, tanár, OSZTÁLY), és a seprés amúgy is lefut. Osztályonként
//! további 34 kérés volna — ugyanarra a kérdésre.
//*
//! A FELIRAT ÉS A SZÍN UGYANAZ, MINT A RÁCSON: a rövid jel (`mat`) a felirat,
//! és ugyanez a színmag (`components/ma/day.ts`, `accentSeed`). Aki a táblán
//! látja a zöld `mat`-ot, a heti rácsán is zöld `mat`-ot talál.
//! ═══════════════════════════════════════════════════════════════════════════

/** Egy óra a táblán — rövid mezőnevekkel, mert a hét összes órája utazik. */
export type BoardLesson = {
  /** Index a `ClassBoard.days` tömbbe. */
  d: number;
  /** Kezdet, perc éjféltől. */
  s: number;
  /** Vég, perc éjféltől (félig nyitott: a végpercben már nem tart). */
  e: number;
  /** A tantárgy rövid jele (`mat`) — felirat és színmag. */
  k: string;
  /** A tantárgy teljes neve — a képernyőolvasónak. */
  n: string;
  /** A terem rövid neve (`205`). */
  r: string;
  //* Az osztály jele, ahogy a kártyán áll (`10B`, `11A, 11B`) — CSAK a tanári
  //* táblán: az osztály tábláján ez maga a kulcs, ott nem utazik kétszer.
  //* Osztály nélküli kártyán (értekezlet) üres.
  c?: string;
};

export type BoardDay = Pick<FreeRoomsDay, "dateKey" | "teaching">;

export type ClassBoard = {
  weekStart: string;
  /** A teremseprés kelte (epoch ms) — ennyire friss a tábla. */
  fetchedAt: number;
  days: BoardDay[];
  periods: TimetablePeriod[];
  /** Osztályjel (`09A`, `13.KE`) → a hét órái, időrendben. */
  classes: Record<string, BoardLesson[]>;
  //! Tanárjel (`LM`) → a hét órái, időrendben, az osztállyal. CSAK A JEL
  //! UTAZIK, NÉV NEM: a nevet a nyilvános tanárlista adja, amiből a választó
  //! amúgy is dolgozik. Opcionális, mert a CDN-en még állhat egy korábbi
  //! válasz, amiben nincs — olyankor a tanári csempék egyszerűen némák.
  teachers?: Record<string, BoardLesson[]>;
  //! A termek száma, amelyekről nem jött válasz. Az ő óráik hiányozhatnak,
  //! és ezt a táblának ki kell mondania.
  unknownRooms: number;
};

//* A terem kártyáján az osztály egyetlen jel szokott lenni, de egy összevont
//* órán több is állhat („11A, 11B") — mindegyik osztály táblájára felkerül.
//* A tanár ugyanígy: egy közösen tartott órán mindkét tanár táblájára.
function splitShorts(raw: string): string[] {
  return raw
    .split(/[,;]/)
    .map((c) => c.trim())
    .filter(Boolean);
}

type LessonsBy = Map<string, Map<string, BoardLesson>>;

function lessonsOf(by: LessonsBy, key: string): Map<string, BoardLesson> {
  let lessons = by.get(key);
  if (!lessons) {
    lessons = new Map();
    by.set(key, lessons);
  }
  return lessons;
}

function sortedRecord(by: LessonsBy): Record<string, BoardLesson[]> {
  const out: Record<string, BoardLesson[]> = {};
  for (const key of [...by.keys()].sort((a, b) =>
    a.localeCompare(b, "hu", { numeric: true }),
  )) {
    out[key] = [...(by.get(key)?.values() ?? [])].sort(
      (a, b) => a.d - b.d || a.s - b.s || a.k.localeCompare(b.k, "hu"),
    );
  }
  return out;
}

export function buildClassBoard(occupancy: WeekOccupancy): ClassBoard {
  const dayIndex = new Map(occupancy.days.map((d, i) => [d.dateKey, i]));
  const byClass: LessonsBy = new Map();
  const byTeacher: LessonsBy = new Map();

  for (const room of occupancy.rooms) {
    for (const b of room.bookings) {
      const d = dayIndex.get(b.dateKey);
      if (d === undefined) continue;
      const lesson: BoardLesson = {
        d,
        s: b.startMin,
        e: b.endMin,
        k: (b.subjectShort || b.subject).trim(),
        n: (b.subject || b.subjectShort).trim(),
        r: room.short,
      };
      //! UGYANAZ AZ ÓRA KÉTSZER NEM. Ha egy kártya két teremben is áll
      //! (ritka, de előfordul), a terem a kulcs része, tehát mindkettő
      //! megmarad — ez a csoportbontás képe is. Ami teljesen egyezik, az
      //! egyetlen sor.
      const key = `${d}|${b.startMin}|${b.endMin}|${b.subject}|${room.short}`;
      const classes = splitShorts(b.classShort);

      for (const cls of classes) {
        const lessons = lessonsOf(byClass, cls);
        if (!lessons.has(key)) lessons.set(key, lesson);
      }

      //! A TANÁR TÁBLÁJÁN AZ OSZTÁLY IS OTT ÁLL — a tanár azt kérdezi, kihez
      //! megy. Ha ugyanaz az óra osztályonként külön kártyán érkezik, a
      //! kártyák EGY sorrá olvadnak, az osztályok felsorolásával.
      for (const teacher of splitShorts(b.teacherShort)) {
        const lessons = lessonsOf(byTeacher, teacher);
        const seen = lessons.get(key);
        if (!seen) {
          lessons.set(key, { ...lesson, c: classes.join(", ") });
          continue;
        }
        const have = splitShorts(seen.c ?? "");
        const merged = [...have, ...classes.filter((c) => !have.includes(c))];
        seen.c = merged.join(", ");
      }
    }
  }

  return {
    weekStart: occupancy.weekStart,
    fetchedAt: occupancy.fetchedAt,
    days: occupancy.days.map(({ dateKey, teaching }) => ({
      dateKey,
      teaching,
    })),
    periods: occupancy.periods,
    classes: sortedRecord(byClass),
    teachers: sortedRecord(byTeacher),
    unknownRooms: occupancy.unknown.length,
  };
}

//! ─── EGY OSZTÁLY (VAGY TANÁR) MOST ────────────────────────────────────────
//! Négy állapot, és mindegyik egy kérdésre felel, amit a diák — vagy a tanár
//! — a szünetben feltesz:
//! - `in`: órán vannak — melyiken, hol, és meddig még;
//! - `next`: épp nincs órájuk, de lesz — hova mennek;
//! - `done`: mára végeztek;
//! - `off`: ma nincs órájuk (hétvége, szünet, duális nap, vagy nincs adat).
export type ClassNow =
  | { kind: "in"; lessons: BoardLesson[]; from: number; to: number }
  | { kind: "next"; lessons: BoardLesson[]; at: number }
  | { kind: "done" }
  | { kind: "off" };

export function classNow(
  lessons: readonly BoardLesson[] | undefined,
  day: number,
  minute: number,
): ClassNow {
  if (day < 0 || !lessons) return { kind: "off" };
  const today = lessons.filter((l) => l.d === day);
  if (today.length === 0) return { kind: "off" };

  const running = today.filter((l) => l.s <= minute && minute < l.e);
  if (running.length > 0) {
    //* Bontott órán a csoportok jellemzően együtt kezdenek és végeznek; ha
    //* mégsem, a hamarabb végződő sáv a mérvadó — az előbb vált.
    const first = running.reduce((a, b) => (b.e < a.e ? b : a));
    return { kind: "in", lessons: running, from: first.s, to: first.e };
  }

  const upcoming = today.filter((l) => l.s > minute);
  if (upcoming.length > 0) {
    const at = Math.min(...upcoming.map((l) => l.s));
    return { kind: "next", lessons: upcoming.filter((l) => l.s === at), at };
  }
  return { kind: "done" };
}

//* Egy állapot ujjlenyomata: ha ez nem változik, a csempe nem pörög át.
//* A tanári órán az osztály is része — más osztály = új óra.
function lessonsKey(lessons: readonly BoardLesson[]): string {
  return lessons.map((l) => `${l.k}@${l.r}${l.c ? `/${l.c}` : ""}`).join(",");
}

export function classNowKey(now: ClassNow): string {
  switch (now.kind) {
    case "in":
      return `in:${now.from}:${lessonsKey(now.lessons)}`;
    case "next":
      return `next:${now.at}:${lessonsKey(now.lessons)}`;
    default:
      return now.kind;
  }
}

//! ─── A TÁBLA FEJE: HOL TART A NAP ─────────────────────────────────────────
//! A csengetési rend 0–9. óráig szól, de a forrás periódusai ennél tovább
//! is mennek (esti képzés). A fej ezért nem a csengőből, hanem a mai ÓRÁKBÓL
//! dönti el, hol tart a nap: ha egyetlen osztálynak sincs már órája, „mára
//! vége" — akkor is, ha a periódusok listája még 20 óráig tartana.
export type BellNow =
  | { kind: "lesson"; period: number | null; to: number }
  | { kind: "break"; period: number | null; at: number }
  | { kind: "before"; period: number | null; at: number }
  | { kind: "after" }
  | { kind: "off" };

export function bellNow(
  board: Pick<ClassBoard, "classes" | "periods">,
  day: number,
  minute: number,
): BellNow {
  if (day < 0) return { kind: "off" };
  let first = Number.POSITIVE_INFINITY;
  let any = false;
  let running = false;
  let nextAt = Number.POSITIVE_INFINITY;
  for (const lessons of Object.values(board.classes)) {
    for (const l of lessons) {
      if (l.d !== day) continue;
      any = true;
      first = Math.min(first, l.s);
      if (l.s <= minute && minute < l.e) running = true;
      else if (l.s > minute) nextAt = Math.min(nextAt, l.s);
    }
  }
  if (!any) return { kind: "off" };

  const periodAt = (m: number) =>
    board.periods.find((p) => p.startMin <= m && m < p.endMin) ?? null;

  if (running) {
    const p = periodAt(minute);
    //* Csengőn kívüli óránál (rendhagyó időpont) a perc a következő teljes
    //* óráig nem mondható meg — akkor a legközelebbi váltás a mérce.
    const to = p?.endMin ?? (Number.isFinite(nextAt) ? nextAt : minute + 1);
    return { kind: "lesson", period: p?.number ?? null, to };
  }
  if (Number.isFinite(nextAt)) {
    const p = board.periods.find((x) => x.startMin === nextAt) ?? null;
    return {
      kind: minute < first ? "before" : "break",
      period: p?.number ?? null,
      at: nextAt,
    };
  }
  return { kind: "after" };
}

//! ─── A NAP SÁVJA ──────────────────────────────────────────────────────────
//! A tábla tetején futó vonal a mai tanítási nap, első órától utolsóig — nem
//! a 0–24 óra, és nem a periódusok teljes listája. A rovátkák a csengetések.
//*
//! A SÁV A NAPPALI CSENGŐNÉL ÉR VÉGET (9. óra). Az esti képzés (Nagyinet)
//! órái este 8-ig is tarthatnak; ha a sáv addig nyúlna, a diák délelőttje a
//! bal ötödébe szorulna, és a pont alig mozdulna. Az esti órák a csempéken
//! ott vannak — csak a sáv nem miattuk méretez.
const LAST_DAY_PERIOD = 9;
export type DaySpan = { from: number; to: number; ticks: number[] };

export function daySpan(
  board: Pick<ClassBoard, "classes" | "periods">,
  day: number,
): DaySpan | null {
  if (day < 0) return null;
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const lessons of Object.values(board.classes)) {
    for (const l of lessons) {
      if (l.d !== day) continue;
      from = Math.min(from, l.s);
      to = Math.max(to, l.e);
    }
  }
  const dayEnd = board.periods
    .filter((p) => p.number <= LAST_DAY_PERIOD)
    .reduce((m, p) => Math.max(m, p.endMin), Number.NEGATIVE_INFINITY);
  if (Number.isFinite(dayEnd) && dayEnd > from) to = Math.min(to, dayEnd);
  if (!Number.isFinite(from) || to <= from) return null;
  const ticks = board.periods
    .map((p) => p.startMin)
    .filter((m) => m > from && m < to);
  return { from, to, ticks };
}

/** A hét melyik napja a megadott nap; `-1`, ha nincs a táblán. */
export function boardDay(board: Pick<ClassBoard, "days">, dayKey: string) {
  return board.days.findIndex((d) => d.dateKey === dayKey);
}

//* Szerkezeti ellenőrzés a böngészőben: a CDN-ről jövő válasz is csak akkor
//* számít táblának, ha annak is néz ki. Egy rossz alakú válasz = nincs tábla,
//* és a választó úgy működik tovább, mint eddig.
export function isClassBoard(value: unknown): value is ClassBoard {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<ClassBoard>;
  return (
    typeof v.fetchedAt === "number" &&
    Array.isArray(v.days) &&
    Array.isArray(v.periods) &&
    typeof v.classes === "object" &&
    v.classes !== null
  );
}

//! ─── A SOR: A KÖVETKEZŐ VÁLTÁSOK ──────────────────────────────────────────
//! A tábla alján álló sor azt mutatja, ami a következő két órában KEZDŐDIK:
//! melyik osztály (vagy tanár), mikor, milyen órára, melyik terembe. Egy
//! kulcs egy kezdésre egy sort kap (bontott órán az első csoport, „+1"
//! jelzi a többit), időrendben. Ugyanaz a függvény szolgál ki mindkét fület:
//! a bemenet az osztályok vagy a tanárok órái.
export type BoardChange = {
  at: number;
  /** Az osztály- vagy tanárjel. */
  key: string;
  lesson: BoardLesson;
  /** Hány MÁSIK teremben kezdődik ugyanekkor ennek a kulcsnak órája. */
  more: number;
};

export function upcomingChanges(
  lessonsBy: Readonly<Record<string, readonly BoardLesson[]>>,
  day: number,
  minute: number,
  horizon = 120,
  limit = 24,
): BoardChange[] {
  if (day < 0) return [];
  const out: BoardChange[] = [];
  for (const [key, lessons] of Object.entries(lessonsBy)) {
    const starts = new Map<number, BoardLesson[]>();
    for (const l of lessons) {
      if (l.d !== day || l.s <= minute || l.s > minute + horizon) continue;
      const group = starts.get(l.s) ?? [];
      group.push(l);
      starts.set(l.s, group);
    }
    for (const [at, group] of starts) {
      out.push({
        at,
        key,
        lesson: group[0],
        more: new Set(group.map((l) => l.r)).size - 1,
      });
    }
  }
  return out
    .sort(
      (a, b) =>
        a.at - b.at || a.key.localeCompare(b.key, "hu", { numeric: true }),
    )
    .slice(0, limit);
}
