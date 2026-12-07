import type { TimetableSubject } from "./timetable";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ ELSŐ MEGNYITÁS VÁLASZTÓJA — A RÁCS SZABÁLYAI (JDLK-68)
//! ═══════════════════════════════════════════════════════════════════════════
//! A lap maga a `components/timetable/first-pick.tsx`; itt csak a tiszta
//! szabályok állnak, hogy tesztelhetők legyenek.
//*
//! A NAPPALI OSZTÁLYOK SZABÁLYOS RÁCSOT ADNAK: évfolyam (9–13) × betű (A–E).
//! Ez képernyőn is rács: sor = évfolyam, oszlop = betű, minden cellán a teljes
//! név. Ami nem fér ebbe a rendbe (`09KNY`, `13.KE`, `Nagyinet`), az egy
//! második rácsba kerül, UGYANANNYI OSZLOPPAL, hogy a cellák alatta is egy
//! vonalba essenek.
//! ═══════════════════════════════════════════════════════════════════════════

export type GridCell = {
  subject: TimetableSubject;
  /** Ahogy a cellán áll: „9A", „10B", „13KE", „Nagyinet". */
  label: string;
};

export type ExtraCell = GridCell & {
  /** Hány oszlopot foglal: a rövid jel egyet, egy név annyit, amennyi kell. */
  span: number;
};

export type ClassGrid = {
  /** Az oszlopok száma — a betűké, de legalább három, hogy a nevek elférjenek. */
  columns: number;
  rows: { year: string; cells: (GridCell | null)[] }[];
  extras: ExtraCell[];
};

//* „09A" → 9, „A"; „13.KE" → 13, „KE".
const CLASS_RE = /^(\d{1,2})\.?\s*(.+)$/;
const LETTER_RE = /^[A-ZÁÉÍÓÖŐÚÜŰ]$/;

//! A NÉV SZÉLESSÉGE KARAKTERSZÁMBÓL. Egy cella telefonon ~60 px, abba négy-öt
//! félkövér karakter fér („13KE"). Ennél hosszabb névnek (Nagyinet,
//! Nyolcadikosok) több cella jár, különben csonkulna.
function spanFor(label: string, columns: number): number {
  if (label.length <= 5) return 1;
  return Math.min(columns, label.length <= 8 ? 2 : 3);
}

export function classGrid(subjects: readonly TimetableSubject[]): ClassGrid {
  const byYear = new Map<number, Map<string, GridCell>>();
  const letters = new Set<string>();
  const yearExtras: (GridCell & { year: number })[] = [];
  const named: GridCell[] = [];

  for (const subject of subjects) {
    const m = subject.short.trim().match(CLASS_RE);
    if (!m) {
      named.push({ subject, label: subject.name || subject.short });
      continue;
    }
    const year = Number(m[1]);
    const rest = m[2].replace(/\s+/g, "").toUpperCase();
    const label = `${year}${rest}`;
    if (LETTER_RE.test(rest)) {
      letters.add(rest);
      const row = byYear.get(year) ?? new Map<string, GridCell>();
      //* Két azonos jel közül az első nyer — a második ne írja felül csendben.
      if (!row.has(rest)) row.set(rest, { subject, label });
      byYear.set(year, row);
    } else {
      yearExtras.push({ subject, label, year });
    }
  }

  const columnLetters = [...letters].sort((a, b) => a.localeCompare(b, "hu"));
  const columns = Math.max(columnLetters.length, 3);

  const rows = [...byYear.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, row]) => ({
      year: String(year),
      cells: Array.from(
        { length: columns },
        (_, i) => row.get(columnLetters[i] ?? "") ?? null,
      ),
    }));

  const extras: ExtraCell[] = [
    ...yearExtras.sort(
      (a, b) => a.year - b.year || a.label.localeCompare(b.label, "hu"),
    ),
    ...named.sort((a, b) => a.label.localeCompare(b.label, "hu")),
  ].map(({ subject, label }) => ({
    subject,
    label,
    span: spanFor(label, columns),
  }));

  return { columns, rows, extras };
}

//* Ábécérendben, a vezetéknév szerint — ahogy a tanári névsor áll.
export function sortTeachers(
  subjects: readonly TimetableSubject[],
): TimetableSubject[] {
  return [...subjects].sort((a, b) =>
    (a.name || a.short).localeCompare(b.name || b.short, "hu"),
  );
}

//! ─── A TANÁROK RÁCSA ───────────────────────────────────────────────────────
//! Ugyanaz a rács, mint az osztályoké: egyforma cellák, a teljes név, egy
//! koppintás. A sorrend a magyar ábécé (vezetéknév), és ahol új kezdőbetű
//! jön, ott a cella sarkában a betű áll — keresőmező helyett ez a horgony,
//! amihez a szem a 90 név között ugrik.
//*
//! A JEDLIKINFO TANÁRLISTÁJÁN DIÁKOK IS VANNAK („10A Rotter Kristóf …"). Az ő
//! nevük osztályjellel kezdődik, ezért az ábécé elejére kerülnének; a rács
//! végén, külön sorban állnak, ahogy az osztályoknál a „Más csoportok".
export type TeacherCell = {
  subject: TimetableSubject;
  /** Ahogy a cellán áll: a teljes név, vagy ha nincs, a jel. */
  label: string;
  //* A kezdőbetű, ha ez a cella nyit egy új betűt („Cs", „Á" → „A").
  initial?: string;
};

export type TeacherGrid = { teachers: TeacherCell[]; students: TeacherCell[] };

const STUDENT_RE = /^\d{1,2}\.?\s*[A-ZÁÉÍÓÖŐÚÜŰ]{1,3}\s/;

//* A magyar ábécé kétjegyű betűi: a „Csóka" Cs alatt áll, nem C alatt.
const DIGRAPHS = ["DZS", "CS", "DZ", "GY", "LY", "NY", "SZ", "TY", "ZS"];
//* Az ékezetes magánhangzó a rövid párjával egy betű a névsorban (Á = A),
//* de az Ö/Ő és az Ü/Ű külön betű.
const FOLD: Record<string, string> = {
  Á: "A",
  É: "E",
  Í: "I",
  Ó: "O",
  Ő: "Ö",
  Ú: "U",
  Ű: "Ü",
};

export function initialOf(name: string): string {
  const upper = name.trim().toLocaleUpperCase("hu");
  const digraph = DIGRAPHS.find((d) => upper.startsWith(d));
  if (digraph) return digraph[0] + digraph.slice(1).toLocaleLowerCase("hu");
  const first = upper.charAt(0);
  return FOLD[first] ?? first;
}

export function teacherGrid(
  subjects: readonly TimetableSubject[],
): TeacherGrid {
  const teachers: TeacherCell[] = [];
  const students: TeacherCell[] = [];
  let last = "";
  for (const subject of sortTeachers(subjects)) {
    const label = (subject.name || subject.short).trim();
    if (STUDENT_RE.test(label)) {
      students.push({ subject, label });
      continue;
    }
    const initial = initialOf(label);
    teachers.push(
      initial !== last ? { subject, label, initial } : { subject, label },
    );
    last = initial;
  }
  students.sort((a, b) =>
    a.label.localeCompare(b.label, "hu", { numeric: true }),
  );
  return { teachers, students };
}

//* A sor feliratához egy rövid alak: „Balogh Anna" → „Balogh A.". A teljes
//* név a cellán áll; a sorban csak annyi kell, hogy felismerhető legyen.
export function shortTeacherName(label: string): string {
  const parts = label.split(/\s+/).filter(Boolean);
  if (parts.length < 2 || /^\d/.test(parts[0])) return label;
  const given = parts[1].replace(/[()]/g, "");
  return given ? `${parts[0]} ${given.charAt(0)}.` : parts[0];
}
