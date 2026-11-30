//! A NAP NEVE A DÁTUMBÓL JÖN, NEM AZ API-BÓL. A Jedlikinfo `timetable/cards`
//! válaszában a napok `name` mezője nem a nap neve, hanem — szombati
//! munkanapon legalábbis — annak a napnak a neve, amelyiknek az órarendje
//! szerint aznap tanítanak. A 2026-12-07-i héten:
//!
//!   {"name":"Péntek","date":"2026.12.12","week":"B","dayOfWeek":6}
//!
//! A dátum és a `dayOfWeek` stimmel, a név nem — a rács két „Péntek" oszlopot
//! mutatott volna (ellenőrizve 2026-11-30, JDLK-49). A név ezért a dátumból
//! számolt, és a forrás `name` mezőjét sehol nem olvassuk.

const WEEKDAY_NAMES = [
  "Hétfő",
  "Kedd",
  "Szerda",
  "Csütörtök",
  "Péntek",
  "Szombat",
  "Vasárnap",
] as const;

//* `YYYY-MM-DD` → a hét napjának magyar neve. UTC-ben számolunk, hogy a gép
//* időzónája ne csúsztassa át a napot. Értelmetlen dátumra üres szöveg.
export function weekdayName(dateKey: string): string {
  const [y, m, d] = dateKey.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const isoIndex = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return WEEKDAY_NAMES[isoIndex] ?? "";
}
