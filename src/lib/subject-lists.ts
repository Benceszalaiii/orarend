import "server-only";

import type { PersonSubjectKind, TimetableSubject } from "./timetable";

//! ─── A NÉVSOROK A SZERVEREN (JDLK-68) ─────────────────────────────────────
//! Az első megnyitás választója (`/orarend`, `first-pick.tsx`) nem vár a
//! böngészőre: az osztály- és a tanárlista már a kiszolgált HTML-ben benne
//! van, valódi linkekként. Ettől három dolog lesz igaz egyszerre:
//*
//! - A LAP AZONNAL HASZNÁLHATÓ. Iskolai gépen, hideg gyorsítótárral sincs
//!   pörgő karika a választó előtt — a 25 csempe az első képkockán ott áll.
//! - JAVASCRIPT NÉLKÜL IS MŰKÖDIK. Minden csempe egy `?class=` link; a rács
//!   ugyanazt a címet érti (`loadUrlSubject`).
//! - A KERESŐ IS LÁTJA. A `/` mostantól ide vezet; a robot egy osztálylistát
//!   talál, nem egy üres vázat.
//*
//! ÓRÁNKÉNT EGYSZER kérdezzük meg — ugyanaz a ritmus, mint a `known-class.ts`
//! határőrénél. A névsor tanévnyi állandó.
//*
//! HA A JEDLIKINFO NEM VÁLASZOL, ÜRES LISTA JÖN, NEM HIBA. A választó ilyenkor
//! a böngészőből próbálja újra (`fetchTimetableSubjects`), és ha ott is
//! elbukik, ott nevezi meg, kinél a hiba. A szerver csak gyorsít, nem dönt.

const URLS: Record<PersonSubjectKind, string> = {
  class: "https://jedlikinfo.jedlik.eu/api/api/timetable/classes",
  teacher: "https://jedlikinfo.jedlik.eu/api/api/timetable/teachers",
};

function isSubject(value: unknown): value is TimetableSubject {
  if (typeof value !== "object" || value === null) return false;
  const { short, name } = value as { short?: unknown; name?: unknown };
  return (
    typeof short === "string" &&
    short.trim() !== "" &&
    short.length <= 40 &&
    typeof name === "string" &&
    name.length <= 120
  );
}

export async function loadSubjectList(
  kind: PersonSubjectKind,
): Promise<TimetableSubject[]> {
  try {
    const res = await fetch(URLS[kind], {
      signal: AbortSignal.timeout(5_000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    const raw: unknown = await res.json();
    if (!Array.isArray(raw)) return [];
    //* Csak a két mező megy tovább a kliensnek — a forrás bármi mást is
    //* hozhatna, annak a HTML-ben nincs helye.
    return raw
      .filter(isSubject)
      .map(({ short, name }) => ({ short: short.trim(), name: name.trim() }));
  } catch {
    return [];
  }
}
