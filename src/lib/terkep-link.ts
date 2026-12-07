//* ---------------------------------------------------------------------------
//* „ÚTVONAL IDE" — LINK A TEREMHEZ AZ ISKOLA TÉRKÉPÉN
//* ---------------------------------------------------------------------------
//* A térkép (`jedlik-map` `/terkep`) a célt és az indulást az URL-ből veszi:
//* `?cel=214` a terem, `?itt=102` ahonnan indulsz (enélkül a főbejárattól).
//* A teremnév az, amit az órarend mutat; a térkép a Jedlikinfo-jelével
//* (`jedlikRoom`) párosítja, a kivételeket a saját álnévlistája oldja fel.
//!
//! BEÁLLÍTÁS NÉLKÜL NINCS LINK. A térkép egyelőre belső eszköz: amíg a
//! `NEXT_PUBLIC_TERKEP_URL` nincs megadva, ez `null`, és a felület semmit nem
//! rajzol. Csak teremjel kerül az URL-be, semmi a felhasználóról.

/**
 * Egy óra termei időrendben (`"102 · 303"`: a blokk közben teremváltás). A
 * célhoz az első kell (ott kezdődik), az induláshoz az utolsó (ott ért véget).
 */
export function roomParts(room: string | null | undefined): string[] {
  return (room ?? "")
    .split(" · ")
    .map((r) => r.trim())
    .filter(Boolean);
}

/**
 * A térkép linkje a `to` óra termébe, ha lehet a `from` óra terméből.
 * `base`: a térkép lapjának címe (pl. `https://…/terkep`, vagy `/terkep`).
 */
export function terkepLink(
  { from, to }: { from?: string | null; to: string | null | undefined },
  base: string | undefined = process.env.NEXT_PUBLIC_TERKEP_URL,
): string | null {
  const page = base?.trim().replace(/\/+$/, "");
  //! Csak saját útvonal vagy http(s): a környezeti változóból se legyen
  //! `javascript:` link.
  if (!page || !/^(https?:\/\/[^\s]+|\/[^\s/][^\s]*)$/i.test(page)) return null;
  const target = roomParts(to)[0];
  if (!target) return null;
  const params = new URLSearchParams({ cel: target });
  const start = roomParts(from).at(-1);
  //* Ugyanabban a teremben marad: nincs mit tervezni, csak megmutatjuk.
  if (start && start.toLocaleLowerCase("hu") !== target.toLocaleLowerCase("hu"))
    params.set("itt", start);
  return `${page}${page.includes("?") ? "&" : "?"}${params.toString()}`;
}

/**
 * Ahonnan egy óra előtt indulsz: ugyanazon a napon az utolsó előtte véget érő
 * óra (utolsó) terme, vagy `null`, ha előtte nincs terem (a nap első órája —
 * ilyenkor a térkép a főbejárattól tervez).
 */
//! A RÉSZLETLAP NEM TUDJA, HOL VAGY MOST, csak azt, hol LESZEL. A heti rácsból
//! bármelyik nap bármelyik óráját meg lehet nyitni, ezért nem a jelen pillanat,
//! hanem az adott NAP sorrendje dönt: az előző óra terméből jössz.
export function previousRoomBefore(
  runs: readonly { startMin: number; endMin: number; rooms: string[] }[],
  startMin: number,
): string | null {
  let best: { endMin: number; room: string } | null = null;
  for (const run of runs) {
    if (run.endMin > startMin) continue;
    const room = run.rooms.filter(Boolean).at(-1);
    if (!room) continue;
    if (!best || run.endMin > best.endMin) best = { endMin: run.endMin, room };
  }
  return best?.room ?? null;
}
