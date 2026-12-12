//* ---------------------------------------------------------------------------
//* JEDLIK WRAPPED — A TANÉV ADATAI
//* ---------------------------------------------------------------------------
//! EZ A FÁJL A SZERZŐDÉS A LÁTVÁNY ÉS AZ ADAT KÖZÖTT. A diák minden diája
//! kizárólag ebből a típusból olvas; a valódi számítás (a tanév összes hete a
//! diák csoportbontás-döntéseivel feloldva) később ugyanezt az alakot tölti ki.
//!
//! A MINTA CSAK A TERVEZŐI NÉZETÉ (`?demo`, ha nincs valódi adat). Ott ki is
//! mondja (`sample: true` → „Minta adatok" jelölés minden dián és a megosztott
//! képen). Minta számot valódinak láttatni egy diáknak hazugság lenne. A
//! valódi számítás: `lib/wrapped-year.ts`.
//!
//! AHOL „ÓRA" SZEREPEL, OTT KÉT SZÁM ÁLL. A „tanóra" egy darabszám (egy
//! csengetéstől a következőig), az „óra" pedig 60 perc — a kettő a Jedlikben
//! nem ugyanaz (45, 40, rövidített napon 25 perces tanórák). Ezért minden
//! darabszám mellé a valódi idő is kerül: `lessons` és `minutes` együtt jár.

export type WrappedSubject = {
  /** Teljes név, ahogy a kártyán áll („Programozás"). */
  name: string;
  /** Hány tanórán ült ebből a tanévben. */
  lessons: number;
  /** Ugyanez valódi időben: tanítási percek, szünetek nélkül. */
  minutes: number;
};

export type WrappedData = {
  /** Igaz, amíg a számok nem a diák saját órarendjéből jönnek. */
  sample: boolean;
  schoolYear: string;
  period: string;
  classShort: string;
  totals: {
    lessons: number;
    /** Tényleges tanítási percek, szünetek nélkül — PLUSZ a duális napok ideje. */
    minutes: number;
    schoolDays: number;
  };
  //! A DUÁLIS RÉSZ KÜLÖN IS. A `totals.minutes` már tartalmazza; ez azért áll
  //! külön, hogy a dia meg tudja mondani, mennyi volt belőle munkahely.
  //! Hiányzik vagy nulla, ha a diák nem jár duálisra.
  dual?: { days: number; minutes: number };
  /** Csökkenő sorrendben, legfeljebb öt. */
  topSubjects: WrappedSubject[];
  topTeacher: {
    name: string;
    subject: string;
    lessons: number;
    minutes: number;
  };
  topRoom: {
    name: string;
    lessons: number;
    minutes: number;
    distinctRooms: number;
  };
  /** Hány napon kezdett a legelső csengetéssel. */
  earlyMornings: { days: number; time: string };
  longestDay: {
    /** Ember által olvasható dátum („március 17., kedd"). */
    label: string;
    lessons: number;
    /** Tiszta tanítási idő aznap (szünetek nélkül). */
    minutes: number;
    /** Az iskolában töltött idő: az első óra kezdetétől az utolsó végéig. */
    spanMinutes: number;
    start: string;
    end: string;
  };
  /**
   * Hétfőtől péntekig, a tanév összes órája napok szerint. A `days` az adott
   * hétnapra eső tanítási napok száma — ebből jön a napi átlag.
   */
  weekdays: { name: string; lessons: number; minutes: number; days: number }[];
  /** Lyukasórák száma az egész tanévben. */
  freePeriods: number;
  /** A lyukasórák összideje percben. */
  freeMinutes: number;
  persona: { title: string; line: string };
};

//! MINTA — NEM VALÓDI DIÁK, NEM VALÓDI TANÁR. A tanár neve szándékosan
//! beszédes („Példa Péter"), hogy véletlenül se essen egybe egy jedlikes
//! kolléga nevével.
export const SAMPLE_WRAPPED: WrappedData = {
  sample: true,
  schoolYear: "2025/26",
  period: "09. 01. – 06. 19.",
  classShort: "13C",
  totals: { lessons: 1042, minutes: 46_890, schoolDays: 181 },
  topSubjects: [
    { name: "Programozás", lessons: 186, minutes: 8_370 },
    { name: "Matematika", lessons: 142, minutes: 6_390 },
    { name: "Hálózatok", lessons: 118, minutes: 5_310 },
    { name: "Magyar nyelv és irodalom", lessons: 104, minutes: 4_680 },
    { name: "Angol nyelv", lessons: 97, minutes: 4_365 },
  ],
  topTeacher: {
    name: "Példa Péter",
    subject: "Programozás",
    lessons: 212,
    minutes: 9_540,
  },
  topRoom: { name: "A214", lessons: 96, minutes: 4_320, distinctRooms: 23 },
  earlyMornings: { days: 41, time: "7:10" },
  longestDay: {
    label: "március 17., kedd",
    lessons: 9,
    minutes: 400,
    spanMinutes: 525,
    start: "7:10",
    end: "15:55",
  },
  weekdays: [
    { name: "Hétfő", lessons: 208, minutes: 9_360, days: 36 },
    { name: "Kedd", lessons: 236, minutes: 10_620, days: 37 },
    { name: "Szerda", lessons: 214, minutes: 9_630, days: 37 },
    { name: "Csütörtök", lessons: 201, minutes: 9_045, days: 36 },
    { name: "Péntek", lessons: 183, minutes: 8_235, days: 35 },
  ],
  freePeriods: 37,
  freeMinutes: 1_665,
  persona: {
    title: "A Maratonfutó",
    line: "Hosszú napok, korai kezdések, és te mindegyiket végigülted. Ezt nem lehet megtanulni, csak kibírni.",
  },
};

//* Magyar ezres tagolás: szóköz helyett keskeny, törhetetlen szóköz, hogy a
//* nagy szám soha ne törjön két sorba.
export function huNumber(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

//! VALÓDI IDŐ, EMBERI ALAKBAN: „350 óra 15 perc", „45 perc", „7 óra".
export function timeLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} perc`;
  return rest === 0 ? `${huNumber(h)} óra` : `${huNumber(h)} óra ${rest} perc`;
}

//* Rövid alak szűk helyre (rangsor sora): „31 ó 30 p".
export function timeShort(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} p`;
  return rest === 0 ? `${huNumber(h)} ó` : `${huNumber(h)} ó ${rest} p`;
}

//! A KÉT SZÁM EGY KIFEJEZÉSBEN: „42 tanóra, azaz 31 óra 30 perc".
export function lessonsAndTime(lessons: number, minutes: number): string {
  return `${huNumber(lessons)} tanóra, azaz ${timeLabel(minutes)}`;
}

//! AZ ISKOLAI IDŐ — a tanórák valódi ideje, a duális munkanapok nélkül. A
//! tanóraszám MELLÉ mindig ez kerül: a `totals.minutes` a munkahelyi időt is
//! tartalmazza, és „326 tanóra, 412 óra" együtt hazudna.
export function schoolMinutesOf(data: WrappedData): number {
  return data.totals.minutes - (data.dual?.minutes ?? 0);
}

//* Az összefoglaló egy mondatban: „326 tanóra (242 óra 20 perc)", duális
//* diáknál „+ 170 óra a munkahelyen".
export function totalsLabel(data: WrappedData): string {
  const school = `${huNumber(data.totals.lessons)} tanóra (${timeLabel(schoolMinutesOf(data))})`;
  return data.dual?.minutes
    ? `${school} + ${timeLabel(data.dual.minutes)} a munkahelyen`
    : school;
}

// A megosztás alapból kihagyja az osztályt és a tanár nevét.
// A vászon, az előnézet és a fájlnév ugyanabból a kivonatból készül.
export function shareData(
  data: WrappedData,
  includeDetails: boolean,
): WrappedData {
  if (includeDetails) return data;
  return {
    ...data,
    classShort: "",
    topTeacher: { ...data.topTeacher, name: "" },
  };
}
