//* ---------------------------------------------------------------------------
//* A TANTÁRGY-KATALÓGUS ÉPÍTÉSE — AZ ÓRAREND SABLONJÁBÓL
//* ---------------------------------------------------------------------------
//! ITT NINCS SE HÁLÓZAT, SE GYORSÍTÓTÁR, SE `Date.now()`. A lekérést a
//! `subjects-source.ts` végzi; ez a modul csak a nyers kártyákból rak össze
//! három listát: tárgyanként, osztályonként és tanáronként.
//!
//! ─── MIÉRT A SABLON, ÉS NEM A DÁTUMOS HÉT ──────────────────────────────────
//! A teremkereső a dátumos hetet kéri (`full: false`), mert neki az egyszeri
//! foglalás is számít (lásd `free-rooms-source.ts`). A „heti hány óra"
//! kérdésre viszont a dátumos hét HAZUDIK:
//!   • egy szünnapon egy kártya sincs (2026-12-18 péntek: a 10A-nak a heti 37
//!     órájából 22 jött vissza), tehát minden pénteki tárgy kevesebbnek látszik;
//!   • a téli szünet két hetén (dec. 21-től) egyetlen kártya sincs — a lap
//!     üres lenne, pedig a tanárok és a tárgyak ugyanazok;
//!   • a „Bemeneti mérés", az „értekezlet" tantárgyként jelenne meg.
//! A sablon (`full: true`) a TANÉV RENDES ÓRARENDJE: az A, a B és a közös
//! hetek kártyái, szünet és egyszeri esemény nélkül. Ellenőrizve
//! 2026-12-17-én: a 71 terem sablonjából a 10A pontosan azt a 37 kártyát
//! kapja, amit a saját osztálysablonja ad.
//!
//! ─── HOGYAN SZÁMOLUNK ÓRÁT ─────────────────────────────────────────────────
//! Egy kártya NEM egy óra: a dupla óra egy kártya (`periodsCount: 2`), a két
//! csoportra bontott óra két kártya ugyanabban a sávban. Ezért sávokat
//! számolunk: (hét betűje, nap, hányadik óra, tanévszakasz). Ugyanaz a sáv
//! kétszer nem számít, akárhány kártya ül rajta.
//!
//! A TANÉVSZAKASZ (`terms`) a forgó gyakorlati csoportoké: a 12D három
//! csoportja a „Forgácsolás projekt 1" órán harmadévente cserél (`"100"`,
//! `"010"`, `"001"`). Egy szakaszon belül számolunk, és a legtöbbet adó
//! szakasz számít — különben három csoport három szakasza háromszoros
//! óraszámnak látszana.

import type { RawRoomCard } from "./free-rooms";
import {
  type ClassEntry,
  type ClassSubject,
  type SubjectCatalog,
  type SubjectEntry,
  type TeacherEntry,
  type TeacherRef,
  teacherKey,
  type WeekHours,
  weeklyLoad,
} from "./subjects";

export type TemplateRoom = { short: string; cards: RawRoomCard[] };

export type TemplateSweep = {
  /** `YYYY-MM-DD` — a sablon érvényességének eleje, ha a forrás megmondta. */
  validFrom: string | null;
  fetchedAt: number;
  rooms: TemplateRoom[];
  /** A termek, amelyekről nem jött válasz. */
  unknown: string[];
};

type Lesson = {
  subject: string;
  subjectShort: string;
  classShort: string;
  teacher: TeacherRef;
  //* A csoport neve a forrásból („10A-10A A csoport", „10A-Egész osztály").
  group: string;
  slots: string[];
};

const LETTERS = ["A", "B"] as const;

function byClass(a: string, b: string): number {
  return a.localeCompare(b, "hu", { numeric: true });
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, "hu");
}

//! A HÉT BETŰJE UGYANAZ A SZABÁLY, MINT AZ ÓRARENDÉ (`cardBelongsToWeek`): az
//! `"AB"` és az üres mindkét hét, az `"A"` csak az A. Ami egyik betűt sem
//! tartalmazza, azt sem dobjuk el csendben — az is mindkét hétnek számít.
function weekLetters(week: string): readonly ("A" | "B")[] {
  const letters = LETTERS.filter((l) => week.includes(l));
  return letters.length > 0 ? letters : LETTERS;
}

//! A DIÁK-SEGÍTŐ NEVE. A Jedlikinfo tanárlistáján diákok is állnak, a
//! vezetéknév elé írt osztállyal („10A Rotter Kristóf Ferdinánd"). Akit a
//! lista nem ismer, annak csak a kártya neve marad, és az fordított sorrendű:
//! „Árpád 10A Szentgyörgyhegyi-Varga". Ebből a lista alakját rakjuk vissza —
//! az osztálytól kezdve —, hogy a tanárok névsorában a diákok közé kerüljön
//! (`teacherGrid`), ne az „Á" betű alá.
const CLASS_TOKEN = /^\d{1,2}\.?[A-ZÁÉÍÓÖŐÚÜŰ]{1,3}$/;

export function listOrderName(cardName: string): string {
  const tokens = cardName.split(/\s+/).filter(Boolean);
  const at = tokens.findIndex((t) => CLASS_TOKEN.test(t));
  if (at <= 0) return tokens.join(" ");
  return [...tokens.slice(at), ...tokens.slice(0, at)].join(" ");
}

function lessonOf(
  card: RawRoomCard,
  names: ReadonlyMap<string, string>,
): Lesson | null {
  const subject = (card.textTitle || card.text || "").trim();
  const from = card.fromPeriod;
  const day = card.dayOfWeek;
  if (!subject || typeof from !== "number" || typeof day !== "number") {
    return null;
  }
  //* A terem nézetében a bal sarok a TANÁR, a jobb az OSZTÁLY (`free-rooms.ts`).
  const short = (card.leftBottom ?? "").trim();
  const name =
    names.get(short) || listOrderName(card.leftBottomTitle ?? "") || short;
  const classShort = (card.rightBottom ?? "").trim();
  //* Se tanár, se osztály: egy foglalás, ami senkiről nem mond semmit.
  if (!name && !classShort) return null;

  const count =
    typeof card.periodsCount === "number" && card.periodsCount >= 1
      ? Math.floor(card.periodsCount)
      : 1;
  const terms = /^[01]+$/.test(card.terms ?? "") ? (card.terms ?? "") : "";
  const slots: string[] = [];
  for (const letter of weekLetters((card.week ?? "").trim())) {
    for (let p = from; p < from + count; p++) {
      slots.push(`${letter}|${day}|${p}|${terms}`);
    }
  }
  return {
    subject,
    subjectShort: (card.text ?? "").trim(),
    classShort,
    teacher: { short, name },
    group: (card.groupName ?? "").trim(),
    slots,
  };
}

function countHours(slots: Iterable<string>, termCount: number): WeekHours {
  const per = {
    A: new Array(termCount).fill(0),
    B: new Array(termCount).fill(0),
  };
  for (const key of slots) {
    const [letter, , , terms] = key.split("|");
    const row = letter === "A" ? per.A : per.B;
    for (let i = 0; i < termCount; i++) {
      //* Üres szakaszjel = egész évben.
      if (!terms || terms[i] === "1") row[i]++;
    }
  }
  return { a: Math.max(...per.A), b: Math.max(...per.B) };
}

function addAll(target: Set<string>, slots: readonly string[]): void {
  for (const s of slots) target.add(s);
}

function topShort(counts: Map<string, number>): string {
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/**
 * A három lista — tárgyanként, osztályonként, tanáronként — egy seprésből.
 *
 * `names`: a tanárok neve a Jedlikinfo tanárlistájából (`Balogh Anna`), a jelük
 * szerint. A kártyán a név fordított sorrendben áll (`Anna Balogh`); ha a
 * listában nincs meg, az marad.
 */
export function buildSubjectCatalog(
  sweep: TemplateSweep,
  names: ReadonlyMap<string, string> = new Map(),
): SubjectCatalog {
  const lessons: Lesson[] = [];
  let termCount = 1;
  for (const room of sweep.rooms) {
    for (const card of room.cards) {
      const lesson = lessonOf(card, names);
      if (!lesson) continue;
      lessons.push(lesson);
      termCount = Math.max(termCount, (card.terms ?? "").length);
    }
  }

  //* A tárgy rövid jele a leggyakoribb a forrásban — mindhárom nézetben
  //* ugyanaz, hogy a tárgy színe se változzon nézetváltáskor.
  const shortCounts = new Map<string, Map<string, number>>();
  for (const l of lessons) {
    if (!l.subjectShort) continue;
    const counts = shortCounts.get(l.subject) ?? new Map<string, number>();
    counts.set(l.subjectShort, (counts.get(l.subjectShort) ?? 0) + 1);
    shortCounts.set(l.subject, counts);
  }
  const shortOf = (subject: string) =>
    topShort(shortCounts.get(subject) ?? new Map());

  //* Egy tanár neve: ha az egyik kártya csak a jelet hozta, a másik a nevet
  //* is, a név nyer — a lapon nevet olvasnak, nem monogramot.
  const teacherRefs = new Map<string, TeacherRef>();
  for (const l of lessons) {
    const key = teacherKey(l.teacher);
    if (!key) continue;
    const known = teacherRefs.get(key);
    if (!known) teacherRefs.set(key, { ...l.teacher });
    else if (l.teacher.name && known.name === known.short) {
      known.name = l.teacher.name;
    }
  }
  const refOf = (key: string): TeacherRef =>
    teacherRefs.get(key) ?? { short: key, name: key };

  //* ─── OSZTÁLYONKÉNT ──────────────────────────────────────────────────────
  type ClassDraft = Map<
    string,
    { teachers: Set<string>; tracks: Map<string, Set<string>> }
  >;
  const classDrafts = new Map<string, ClassDraft>();
  for (const l of lessons) {
    if (!l.classShort) continue;
    const subjects = classDrafts.get(l.classShort) ?? new Map();
    classDrafts.set(l.classShort, subjects);
    const draft = subjects.get(l.subject) ?? {
      teachers: new Set<string>(),
      tracks: new Map<string, Set<string>>(),
    };
    subjects.set(l.subject, draft);
    const key = teacherKey(l.teacher);
    if (key) draft.teachers.add(key);
    const track = draft.tracks.get(l.group) ?? new Set<string>();
    addAll(track, l.slots);
    draft.tracks.set(l.group, track);
  }

  //* Egy osztály egy tárgyának óraszáma csoportonként — ezt a tárgy nézete
  //* is használja, hogy a két helyen ugyanaz a szám álljon.
  const classHours = new Map<string, WeekHours[]>();
  const hoursKey = (cls: string, subject: string) => `${cls}\u0000${subject}`;

  const classes: ClassEntry[] = [...classDrafts.entries()]
    .map(([short, subjects]) => ({
      short,
      subjects: [...subjects.entries()]
        .map(([name, draft]): ClassSubject => {
          const seen = new Map<string, WeekHours>();
          for (const slots of draft.tracks.values()) {
            const h = countHours(slots, termCount);
            seen.set(`${h.a}/${h.b}`, h);
          }
          const hours = [...seen.values()].sort(
            (x, y) => y.a + y.b - (x.a + x.b) || y.a - x.a,
          );
          classHours.set(hoursKey(short, name), hours);
          return {
            name,
            short: shortOf(name),
            teachers: [...draft.teachers].map(refOf).sort(byName),
            hours,
          };
        })
        .sort(
          (x, y) => weeklyLoad(y.hours) - weeklyLoad(x.hours) || byName(x, y),
        ),
    }))
    .sort((x, y) => byClass(x.short, y.short));

  //* ─── TANÁRONKÉNT ────────────────────────────────────────────────────────
  type TeacherDraft = {
    slots: Set<string>;
    classes: Map<
      string,
      { slots: Set<string>; lessons: Map<string, Set<string>> }
    >;
  };
  const teacherDrafts = new Map<string, TeacherDraft>();
  for (const l of lessons) {
    const key = teacherKey(l.teacher);
    if (!key) continue;
    const draft = teacherDrafts.get(key) ?? {
      slots: new Set<string>(),
      classes: new Map(),
    };
    teacherDrafts.set(key, draft);
    addAll(draft.slots, l.slots);
    const cls = draft.classes.get(l.classShort) ?? {
      slots: new Set<string>(),
      lessons: new Map<string, Set<string>>(),
    };
    draft.classes.set(l.classShort, cls);
    addAll(cls.slots, l.slots);
    const subjectSlots = cls.lessons.get(l.subject) ?? new Set<string>();
    addAll(subjectSlots, l.slots);
    cls.lessons.set(l.subject, subjectSlots);
  }

  const teachers: TeacherEntry[] = [...teacherDrafts.entries()]
    .map(([key, draft]) => ({
      ...refOf(key),
      hours: countHours(draft.slots, termCount),
      classes: [...draft.classes.entries()]
        .map(([short, cls]) => ({
          short,
          hours: countHours(cls.slots, termCount),
          lessons: [...cls.lessons.entries()]
            .map(([name, slots]) => ({
              name,
              short: shortOf(name),
              hours: countHours(slots, termCount),
            }))
            .sort(byName),
        }))
        //* Az osztály nélküli órák (szakkör, korrepetálás) a végén.
        .sort(
          (x, y) =>
            Number(x.short === "") - Number(y.short === "") ||
            byClass(x.short, y.short),
        ),
    }))
    .sort(byName);

  //* ─── TÁRGYANKÉNT ────────────────────────────────────────────────────────
  type SubjectDraft = {
    teachers: Map<string, Set<string>>;
    classes: Map<string, Set<string>>;
  };
  const subjectDrafts = new Map<string, SubjectDraft>();
  for (const l of lessons) {
    const draft = subjectDrafts.get(l.subject) ?? {
      teachers: new Map(),
      classes: new Map(),
    };
    subjectDrafts.set(l.subject, draft);
    const key = teacherKey(l.teacher);
    if (key) {
      const taught = draft.teachers.get(key) ?? new Set<string>();
      if (l.classShort) taught.add(l.classShort);
      draft.teachers.set(key, taught);
    }
    if (l.classShort) {
      const by = draft.classes.get(l.classShort) ?? new Set<string>();
      if (key) by.add(key);
      draft.classes.set(l.classShort, by);
    }
  }

  const subjects: SubjectEntry[] = [...subjectDrafts.entries()]
    .map(([name, draft]) => {
      const subjectTeachers = [...draft.teachers.entries()]
        .map(([key, taught]) => ({
          ...refOf(key),
          classes: [...taught].sort(byClass),
        }))
        .sort(byName);
      //* A tanárok sorrendje a lapé, ezért az osztálynál is abban állnak.
      const order = new Map(
        subjectTeachers.map((t, i) => [teacherKey(t), i] as const),
      );
      return {
        name,
        short: shortOf(name),
        teachers: subjectTeachers,
        classes: [...draft.classes.entries()]
          .map(([short, by]) => ({
            short,
            teachers: [...by].sort(
              (x, y) => (order.get(x) ?? 0) - (order.get(y) ?? 0),
            ),
            hours: classHours.get(hoursKey(short, name)) ?? [],
          }))
          .sort((x, y) => byClass(x.short, y.short)),
      };
    })
    .sort(byName);

  return {
    validFrom: sweep.validFrom,
    fetchedAt: sweep.fetchedAt,
    subjects,
    classes,
    teachers,
    unknown: [...sweep.unknown].sort(byClass),
  };
}
