//* ---------------------------------------------------------------------------
//* TANTÁRGYAK, OSZTÁLYOK, TANÁROK — KI MIT TANÍT, KINEK, HETI HÁNY ÓRÁBAN
//* ---------------------------------------------------------------------------
//! ITT NINCS SE HÁLÓZAT, SE GYORSÍTÓTÁR, SE ÉPÍTÉS. Ez a modul a böngészőbe is
//! bekerül: csak a típusok, a keresés és a heti óraszám kiírása áll itt. A
//! katalógust a `subject-catalog.ts` rakja össze az órarend sablonjából, a
//! lekérést és a napi gyorsítótárat a `subjects-source.ts` végzi.
//!
//! ─── HÁROM NÉZET, EGY ADAT ─────────────────────────────────────────────────
//! Ugyanazokból a kártyákból három irányból is kérdezni lehet: egy TÁRGYAT ki
//! tanítja és kinek, egy OSZTÁLYNAK milyen tárgyai vannak és kitől, egy TANÁR
//! mit tanít és kinek. A három lista egyszerre készül, hogy a lapon a
//! nézetváltás ne kérjen újra, és a számok a három nézetben egyezzenek.

/** Egy hét óraszáma az A és a B héten — a Jedliken kéthetes a ciklus. */
export type WeekHours = { a: number; b: number };

export type SubjectTeacher = {
  /** A tanár jele (`LM`) — ezzel nyílik a tanári órarend. Üres is lehet. */
  short: string;
  name: string;
  /** Az osztályok, akiknek EZT a tárgyat tanítja, rendezve. */
  classes: string[];
};

export type SubjectClass = {
  short: string;
  /** A tárgy tanárai ennél az osztálynál, a `teachers` kulcsaival. */
  teachers: string[];
  /** A heti óraszám csoportonként (lásd `ClassSubject.hours`). */
  hours: WeekHours[];
};

export type SubjectEntry = {
  /** A tárgy teljes neve — ez az azonosító (lásd `RoomBooking.subjectShort`). */
  name: string;
  /** A leggyakoribb rövid jel a forrás szerint (`mat`); üres is lehet. */
  short: string;
  teachers: SubjectTeacher[];
  classes: SubjectClass[];
};

export type TeacherRef = { short: string; name: string };

export type ClassSubject = {
  name: string;
  short: string;
  teachers: TeacherRef[];
  //! CSOPORTONKÉNT, NEM ÖSSZEADVA. A bontott tárgynál (A/B csoport, nyelvi
  //! csoport) egy diák csak az egyik csoport óráira jár: a 10A két
  //! programozás-csoportja hetente 5-5 órás, az osztálynak tehát 5, nem 10.
  //! Az egymástól eltérő minták mind itt állnak (a nagyobb elöl); ha mindegyik
  //! csoport ugyanannyi órát kap, ez egyetlen elem.
  hours: WeekHours[];
};

export type ClassEntry = { short: string; subjects: ClassSubject[] };

export type TeacherLesson = {
  /** A tárgy teljes neve. */
  name: string;
  short: string;
  hours: WeekHours;
};

export type TeacherClass = {
  /** Az osztály jele — üres a szakkörnél, korrepetálásnál, foglalkozásnál. */
  short: string;
  /** Ennyi órája van a tanárnak ezzel az osztállyal, minden tárgyat együtt. */
  hours: WeekHours;
  lessons: TeacherLesson[];
};

export type TeacherEntry = {
  short: string;
  name: string;
  //! A TANÁR HETI ÓRASZÁMA SÁVOKBÓL, NEM KÁRTYÁKBÓL. Az összevont óra (két
  //! osztály egy teremben, egy időben) két kártya, de a tanárnak egy óra.
  hours: WeekHours;
  classes: TeacherClass[];
};

export type SubjectCatalog = {
  //! A SABLON ÉRVÉNYESSÉGÉNEK ELEJE (`YYYY-MM-DD`). Az iskola új órarendet
  //! tölthet fel a tanév közben; ez mondja meg, melyikből dolgozunk.
  validFrom: string | null;
  /** Epoch ms — mikor készült a seprés. */
  fetchedAt: number;
  subjects: SubjectEntry[];
  classes: ClassEntry[];
  teachers: TeacherEntry[];
  //! A termek, amelyekről nem jött válasz. Az ő óráik hiányozhatnak — ezt a
  //! lapnak ki kell mondania, nem elhallgatnia.
  unknown: string[];
};

//* A tanár kulcsa a jele; ha a forrás nem adott jelet, a neve.
export function teacherKey(t: { short: string; name: string }): string {
  return t.short || t.name;
}

//! A LAP A NAGY TÁRGYAKKAL KEZD. Ábécérendben a lista eleje a „09. évfolyam
//! … korrepetálás"-ok hosszú sora, egy-egy tanárral — a matek, a fizika, az
//! angol pedig valahol a közepén. Aki nem keres, annak a sok tanárt és sok
//! osztályt érintő tárgyak a legvalószínűbbek. Először a tanárok száma dönt,
//! aztán az osztályoké, végül a név (hogy a sorrend stabil legyen).
//*
//* Az index maga ábécérendben marad: az API-nak az a kiszámítható sorrend.
export function rankSubjects(
  subjects: readonly SubjectEntry[],
): SubjectEntry[] {
  return [...subjects].sort(
    (a, b) =>
      b.teachers.length - a.teachers.length ||
      b.classes.length - a.classes.length ||
      a.name.localeCompare(b.name, "hu"),
  );
}

//! ÉKEZET NÉLKÜL IS TALÁLJON. Telefonon a „tortenelem" gyorsabban jön ki, mint
//! a „történelem" — és aki így gépel, ugyanazt a tárgyat keresi.
export function foldSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("hu")
    .trim();
}

/** A tárgy neve vagy rövid jele szerint szűr, ékezet- és kisbetű-függetlenül. */
export function filterSubjects(
  subjects: readonly SubjectEntry[],
  query: string,
): SubjectEntry[] {
  const needle = foldSearch(query);
  if (!needle) return [...subjects];
  return subjects.filter(
    (s) =>
      foldSearch(s.name).includes(needle) ||
      foldSearch(s.short).includes(needle),
  );
}

/** Egy tárgy a neve alapján — ugyanúgy megbocsátó, mint a keresés. */
export function findSubject(
  subjects: readonly SubjectEntry[],
  name: string,
): SubjectEntry | null {
  const needle = foldSearch(name);
  if (!needle) return null;
  return subjects.find((s) => foldSearch(s.name) === needle) ?? null;
}

//! AZ OSZTÁLY KÉT ÍRÁSMÓDJA. Az órarend a kiválasztott osztályt a Jedlikinfo
//! jelével menti, egy kézzel írt link „10a"-t vagy „9A"-t is mondhat — ha az
//! egyik „9A", a másik „09A", az ugyanaz az osztály. Ezért a vezető nullát, a
//! szóközt, a pontot és a kis-nagybetűt nem nézzük.
export function classMatchKey(short: string): string {
  return short
    .toLocaleUpperCase("hu")
    .replace(/[\s.]/g, "")
    .replace(/^0+(?=\d)/, "");
}

/** Egy osztály a jele alapján (`10a`, `9A`, `13.c` is jó). */
export function findClass(
  classes: readonly ClassEntry[],
  short: string,
): ClassEntry | null {
  const needle = classMatchKey(short);
  if (!needle) return null;
  return classes.find((c) => classMatchKey(c.short) === needle) ?? null;
}

/** Egy tanár a jele vagy a teljes neve alapján, kis-nagybetű és ékezet nélkül. */
export function findTeacher(
  teachers: readonly TeacherEntry[],
  query: string,
): TeacherEntry | null {
  const needle = foldSearch(query);
  if (!needle) return null;
  return (
    teachers.find((t) => foldSearch(t.short) === needle) ??
    teachers.find((t) => foldSearch(t.name) === needle) ??
    null
  );
}

//* ---------------------------------------------------------------------------
//* A HETI ÓRASZÁM KIÍRÁSA
//* ---------------------------------------------------------------------------
//! NÉGY ESET VAN, ÉS MIND VALÓDI (a 2026-10-12-es sablonban megszámolva):
//!  • minden héten ugyanannyi (317 tárgy-osztály pár) → „4";
//!  • csak az egyik héten (87, főleg a 13. évfolyam iskolai/vállalati hete)
//!    → „6", alatta „csak B héten";
//!  • a két héten más (9) → „4 / 2", alatta „A / B hét";
//!  • csoportonként más (11): a 9. évfolyam programozása az egyik csoportnak
//!    4+3, a másiknak 3+4 óra, a munkavállalói ismeretek az egyiknek csak az
//!    A, a másiknak csak a B héten → „3–4", illetve „1" „kéthetente".
//! Az átlag („3,5 óra") egyikre sem igaz: egy diák soha nem ül fél órát.

export type HoursLabel = {
  /** A szám, ahogy a sor jobb szélén áll: „4", „4 / 2", „3–4". */
  value: string;
  /** Alatta, kicsiben: „óra/hét", „csak B héten", „A / B hét", „kéthetente". */
  caption: string;
  /** Egy mondatban, felolvasónak és szövegközi használatra. */
  text: string;
};

function distinct(hours: readonly WeekHours[]): WeekHours[] {
  const seen = new Map<string, WeekHours>();
  for (const h of hours) seen.set(`${h.a}/${h.b}`, h);
  return [...seen.values()];
}

export function hoursLabel(hours: readonly WeekHours[]): HoursLabel {
  const patterns = distinct(hours);
  if (patterns.length === 0) {
    return { value: "–", caption: "óra/hét", text: "nincs órája" };
  }

  if (patterns.length === 1) {
    const { a, b } = patterns[0];
    if (a === b) {
      return { value: `${a}`, caption: "óra/hét", text: `heti ${a} óra` };
    }
    if (a === 0 || b === 0) {
      const letter = a === 0 ? "B" : "A";
      const n = a || b;
      return {
        value: `${n}`,
        caption: `csak ${letter} héten`,
        text: `csak ${letter} héten, ${n} óra`,
      };
    }
    return {
      value: `${a} / ${b}`,
      caption: "A / B hét",
      text: `A héten ${a}, B héten ${b} óra`,
    };
  }

  //* Csoportonként más. Ha minden csoport csak az egyik héten jár, és ugyanannyit,
  //* az kéthetente ennyi óra — csak nem mindenkinek ugyanazon a héten.
  const alternating = patterns.every((p) => p.a === 0 || p.b === 0);
  const amounts = new Set(patterns.map((p) => p.a || p.b));
  if (alternating && amounts.size === 1) {
    const n = [...amounts][0];
    return {
      value: `${n}`,
      caption: "kéthetente",
      text: `kéthetente ${n} óra`,
    };
  }
  const values = patterns.flatMap((p) => [p.a, p.b]).filter((n) => n > 0);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return {
    value: lo === hi ? `${lo}` : `${lo}–${hi}`,
    caption: "csoportonként",
    text: `csoporttól függően heti ${lo === hi ? lo : `${lo}–${hi}`} óra`,
  };
}

//* Rendezéshez: a két hét átlaga a legtöbbet kapó csoportnál. Kiírni nem
//* szabad (lásd fent), sorba rakni igen.
export function weeklyLoad(hours: readonly WeekHours[]): number {
  return hours.reduce((max, h) => Math.max(max, (h.a + h.b) / 2), 0);
}
