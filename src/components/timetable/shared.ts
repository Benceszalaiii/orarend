export function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function mondayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const isoDow = ((utc.getUTCDay() + 6) % 7) + 1;
  utc.setUTCDate(utc.getUTCDate() - (isoDow - 1));
  return utc.toISOString().slice(0, 10);
}

export function addDaysKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

export function dateToKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return dateToKey(new Date());
}

export function dateFromKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}

//! ─── MELYIK HÉT A „MOSTANI" ────────────────────────────────────────────────
//! SZOMBATON A MAI HÉT MÁR TELJES EGÉSZÉBEN A MÚLTÉ. Mind az öt tanítási napja
//! elmúlt; aki hétvégén nyitja meg az órarendet, nem azt kérdezi, mi volt
//! kedden, hanem azt, mi jön hétfőn. A lap ezért hétvégén a KÖVETKEZŐ hetet
//! tekinti a mostaninak — ugyanaz a döntés, amit a `/ma` a `focusDayKey`-jel
//! hoz meg a napokra (lásd `components/ma/day.ts`), csak egy szinttel feljebb.
export function focusMondayKey(today: string = todayKey()): string {
  const isoDow = ((dateFromKey(today).getDay() + 6) % 7) + 1;
  //* Szombat (6) → +2 nap, vasárnap (7) → +1 nap: mindkettő a következő hétfő.
  return mondayKey(isoDow <= 5 ? today : addDaysKey(today, 8 - isoDow));
}

/**
 * Igaz, ha a fókusz hete NEM a mai hét — vagyis hétvége van. Ettől függ, hogy
 * a visszatérő gombok „Ma"-t vagy „Hétfő"-t mondanak: a hét, ahova visszavisznek,
 * hétvégén nem tartalmazza a mai napot.
 */
export function focusIsNextWeek(today: string = todayKey()): boolean {
  return focusMondayKey(today) !== mondayKey(today);
}

export function minLabel(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(Math.round(min % 60))}`;
}

export function rangeLabel(startMin: number, endMin: number): string {
  return `${minLabel(startMin)}–${minLabel(endMin)}`;
}

export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} perc`;
  if (m === 0) return `${h} óra`;
  return `${h} óra ${m} perc`;
}

const rangeFmt = new Intl.DateTimeFormat("hu-HU", {
  month: "short",
  day: "numeric",
});
const fullFmt = new Intl.DateTimeFormat("hu-HU", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

//! A HÉT CÍMKÉJE KÉT HOSSZBAN. Az évszám a sor legkevésbé hasznos adata —
//! majdnem mindig az idei év —, viszont ~70 px-et kér. Pont annyit, amennyitől
//! a telefonos eszköztár HARMADIK sorba törik, és a harmadik sor egy 100dvh-s
//! lapon nem a fejlécből megy el, hanem a rácsból. Szűk eszköztáron ezért az
//! évszám nélküli alak megy ki; a teljes alak marad ott, ahol elfér.
//*
//! A HÓNAP SEM KELL KÉTSZER. A tanítási hetek nagy része egyetlen hónapon
//! belül van („szept. 8. – szept. 12."), és ott a második hónapnév ~40 px-nyi
//! ismétlés. A rövid alak ezért csak a napot mondja el másodszor — ennyin
//! múlik, hogy a hónapfordulós heteken se törjön sorba a sáv. A hosszabb,
//! hónapfordulós alak marad ott, ahol tényleg két hónapról van szó.
//*
//! A HÉT NEM MINDIG PÉNTEKIG TART. Szombati munkanapos héten a forrás hat
//! napot küld, és a felirat addig a napig ér, ameddig a rács (JDLK-49). Ezt a
//! `weekEndKey` dönti el; enélkül a hétfő + 4 nap a vége.
export function weekLabel(
  weekStart: string,
  compact = false,
  weekEnd = addDaysKey(weekStart, 4),
): string {
  const start = dateFromKey(weekStart);
  const end = dateFromKey(weekEnd);
  if (compact && start.getMonth() === end.getMonth()) {
    return `${rangeFmt.format(start)} – ${end.getDate()}.`;
  }
  const from = compact ? rangeFmt.format(start) : fullFmt.format(start);
  return `${from} – ${rangeFmt.format(end)}`;
}

//* A hét utolsó napja a felirathoz: a péntek, vagy ha a hétnek van későbbi
//* napja (szombati munkanap), akkor az. Rövidebbre sosem húzza össze — egy
//* csonka válasz (csak hétfő-kedd) attól még hétfőtől péntekig tartó hét.
export function weekEndKey(
  weekStart: string,
  days: readonly { dateKey: string }[],
): string {
  const friday = addDaysKey(weekStart, 4);
  const last = days.reduce(
    (max, d) => (d.dateKey > max ? d.dateKey : max),
    friday,
  );
  return last <= addDaysKey(weekStart, 6) ? last : friday;
}

export const DAY_NAMES = ["Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek"];
export const DAY_SHORT = ["H", "K", "Sze", "Cs", "P"];

//! A NAP RÖVID NEVE SOHA NEM „HÉT". A `name.slice(0, 3)` a hétfőből „Hét"-et
//! csinált — ugyanazt a szót, ami a fejléc nézetváltóján a heti órarendet
//! jelenti. A `/ma` napsávjában így egymás alatt állt két „Hét", és az alsó
//! nem a hetet, hanem a hétfőt jelentette. A rövidítés ezért ugyanaz, mint az
//! `/orarend` napfejlécén: H, K, Sze, Cs, P.
export function shortDayName(name: string): string {
  const index = DAY_NAMES.findIndex(
    (day) => day.toLowerCase() === name.trim().toLowerCase(),
  );
  return index === -1 ? name.slice(0, 3) : DAY_SHORT[index];
}

export const CELL_RADIUS = "rounded-[7px]";

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
