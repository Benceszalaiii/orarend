//* ---------------------------------------------------------------------------
//* HOL TART A LAP — A CÍMBEN
//* ---------------------------------------------------------------------------
//! A NÉZET ÉS A KIVÁLASZTÁS A CÍMBEN ÁLL, nem a készüléken. Így a megosztott
//! link ugyanazt nyitja, a „vissza" visszavonja a váltást, és nem kerül új
//! kulcs a localStorage-ba (az adatvedelem lap változatlan marad).
//*
//*   /tantargyak?tantargy=Fizika     egy tárgy
//*   /tantargyak?osztaly=10A         egy osztály
//*   /tantargyak?tanar=BB            egy tanár
//*   /tantargyak?lista=osztalyok     az osztályok listája, kiválasztás nélkül
//*   /tantargyak?lista=tanarok       a tanárok listája
//*
//! A KIVÁLASZTÁS MAGA MONDJA MEG A NÉZETET: `?osztaly=10A` mellé nem kell
//! `lista`. Az alapnézet (tárgyak) semmit nem ír a címbe.

export type Mode = "tantargy" | "osztaly" | "tanar";

export type Place = { mode: Mode; pick: string | null };

const PICK_PARAM: Record<Mode, string> = {
  tantargy: "tantargy",
  osztaly: "osztaly",
  tanar: "tanar",
};

const LIST_PARAM = "lista";
const LIST_VALUE: Record<Mode, string | null> = {
  tantargy: null,
  osztaly: "osztalyok",
  tanar: "tanarok",
};

const MODES: Mode[] = ["tantargy", "osztaly", "tanar"];

export function readPlace(search: string): Place {
  const params = new URLSearchParams(search);
  for (const mode of MODES) {
    const pick = params.get(PICK_PARAM[mode])?.trim();
    if (pick) return { mode, pick };
  }
  const list = params.get(LIST_PARAM);
  const mode = MODES.find((m) => LIST_VALUE[m] === list) ?? "tantargy";
  return { mode, pick: null };
}

function applyPlace(params: URLSearchParams, place: Place): void {
  for (const mode of MODES) params.delete(PICK_PARAM[mode]);
  params.delete(LIST_PARAM);
  if (place.pick) params.set(PICK_PARAM[place.mode], place.pick);
  else {
    const list = LIST_VALUE[place.mode];
    if (list) params.set(LIST_PARAM, list);
  }
}

/** A hely linkje — a lap többi paramétere (pl. `nezet`) nélkül. */
export function placeHref(place: Place): string {
  const params = new URLSearchParams();
  applyPlace(params, place);
  const query = params.toString();
  return query ? `/tantargyak?${query}` : "/tantargyak";
}

export function samePlace(a: Place, b: Place): boolean {
  return a.mode === b.mode && (a.pick ?? null) === (b.pick ?? null);
}

/** Új előzmény-bejegyzés, hogy telefonon a „vissza" a listára vigyen. */
export function writePlace(place: Place): void {
  try {
    const url = new URL(window.location.href);
    //* Ha a cím már ezt mondja (más sorrendben is), nincs mit beírni.
    if (samePlace(readPlace(url.search), place)) return;
    applyPlace(url.searchParams, place);
    window.history.pushState(null, "", url);
  } catch {
    /* a lap a cím nélkül is működik */
  }
}
