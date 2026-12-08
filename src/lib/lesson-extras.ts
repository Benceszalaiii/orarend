//! ═══════════════════════════════════════════════════════════════════════════
//! AZ ÓRÁHOZ KÖTÖTT LINKEK ÉS A KIVETÍTŐ CÍME — A KÖZÖS SZABÁLYOK
//! ═══════════════════════════════════════════════════════════════════════════
//! Ezt a modult a szerver (`/api/ora-kiegeszitok`) ÉS a böngésző is használja,
//! ezért nincs benne se adatbázis, se `server-only`. A szerver ugyanezekkel a
//! függvényekkel ellenőriz, mielőtt írna — a kliens csak azért hívja őket, hogy
//! a hibát már gépelés után, hálózati kör nélkül kimondhassa.
//!
//! KÉT KULCS, KÉT KÉRDÉS:
//!   • a LINK a TANÁR + TANTÁRGY párhoz tartozik — a Classroom-kurzus, a
//!     feladatlap, a Teams-csoport ugyanaz minden héten, bármelyik teremben;
//!   • a KIVETÍTŐ CÍME a TANÁR + TEREM párhoz — a ScreenTask a tanár GÉPÉN fut,
//!     és az IP-cím attól függ, melyik teremben, melyik hálózaton ül.
//! ═══════════════════════════════════════════════════════════════════════════

//* A ScreenTask saját alapértelmezése — aki nem ad meg portot, ezt kapja.
export const SCREENTASK_DEFAULT_PORT = 7070;

//! A KORLÁTOK A TÁROLÓT VÉDIK, NEM A DIÁKOT. Egy órához ennyi link bőven elég;
//! az összesített plafon azt zárja ki, hogy egy elszabadult kliens (vagy egy
//! szándékos hívássorozat) tetszőleges mennyiségű sort írjon az adatbázisba.
export const MAX_LINKS_PER_LESSON = 12;
export const MAX_LINKS_TOTAL = 300;
export const MAX_SCREENS_TOTAL = 100;

const MAX_KEY_LENGTH = 64;
const MAX_URL_LENGTH = 2048;
const MAX_LABEL_LENGTH = 80;

export type LessonLink = {
  id: string;
  teacher: string;
  subject: string;
  url: string;
  label: string | null;
  createdAt: string;
};

export type ScreenAddress = { host: string; port: number };

export type ScreenHost = ScreenAddress & {
  teacher: string;
  room: string;
  updatedAt: string;
};

export type LessonExtras = { links: LessonLink[]; screens: ScreenHost[] };

//! ─── A KULCS ALAKJA ─────────────────────────────────────────────────────────
//! A tanár jele a diák órarendjén a kártya sarkából jön (`teacherShort`), a
//! tanári nézetben a választóból — a kettő betűzése eltérhet kis- és
//! nagybetűben, szóközben. Kisbetűsítve, összevont szóközzel tároljuk, így
//! ugyanaz a tanár mindkét nézetből ugyanazt a sort találja meg.
export function extrasKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const key = value.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
  if (!key || key.length > MAX_KEY_LENGTH) return null;
  return key;
}

//! ─── A LINK ─────────────────────────────────────────────────────────────────
//! CSAK `http` ÉS `https`. Egy `javascript:` vagy `data:` cím a lapon egy
//! kattintással kódot futtatna; a séma nélküli bemenet („classroom.google.com")
//! viszont a leggyakoribb, ezért azt `https://`-sel egészítjük ki, nem dobjuk el.
//!
//! BELÉPÉSI ADAT NEM MEHET BE. A `https://nev:jelszo@…` alak működne, de a
//! jelszó így sima szövegként ülne az adatbázisban — inkább elutasítjuk.
export function sanitizeLinkUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let raw = value.trim();
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = `https://${raw}`;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname || url.username || url.password) return null;
  return url.href.length > MAX_URL_LENGTH ? null : url.href;
}

//* A felirat opcionális; üresen `null`, és vezérlőkarakter nem marad benne.
export function sanitizeLinkLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value
    .normalize("NFC")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: épp a vezérlőkaraktereket szűrjük ki
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!label) return null;
  return label.slice(0, MAX_LABEL_LENGTH);
}

//* Ha nincs felirat, a cím olvasható része: tartomány + útvonal, séma nélkül.
export function linkDisplayName(link: Pick<LessonLink, "url" | "label">) {
  if (link.label) return link.label;
  try {
    const url = new URL(link.url);
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return `${url.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return link.url;
  }
}

//! ─── A LINK FAJTÁJA ─────────────────────────────────────────────────────────
//! A RÉSZLETLAPON A LINK EGY KIS JELVÉNY, és oda nem fér ki a
//! `classroom.google.com/c/NjQ4…`. Az iskolában használt néhány szolgáltatást
//! a címéből felismerjük, és a NEVÜKET írjuk ki; a többinél a tartomány marad.
//!
//! A GOOGLE MEET NEM KÜLÖN TÁR, csak egy link, amit felismerünk. Így a tanár
//! és a diák ugyanott menti, ahol eddig, és a Meet-link mégis a saját
//! jelvényét kapja (videó ikon, elöl). A felismerés csak a megjelenést
//! dönti el: a mentett cím ugyanaz marad.
export type LinkService =
  | "meet"
  | "classroom"
  | "teams"
  | "drive"
  | "docs"
  | "sheets"
  | "slides"
  | "forms";

const SERVICE_NAMES: Record<LinkService, string> = {
  meet: "Meet",
  classroom: "Classroom",
  teams: "Teams",
  drive: "Drive",
  docs: "Dokumentum",
  sheets: "Táblázat",
  slides: "Bemutató",
  forms: "Űrlap",
};

export function linkService(url: string): LinkService | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const path = parsed.pathname.toLowerCase();
  if (host === "meet.google.com") return "meet";
  //* A Google saját rövid címe a Meethez: `g.co/meet/abc-defg-hij`.
  if (host === "g.co" && /^\/meet(\/|$)/.test(path)) return "meet";
  if (host === "classroom.google.com") return "classroom";
  if (
    host === "teams.microsoft.com" ||
    host === "teams.live.com" ||
    host.endsWith(".teams.microsoft.com")
  )
    return "teams";
  if (host === "drive.google.com") return "drive";
  if (host === "docs.google.com") {
    if (path.startsWith("/document")) return "docs";
    if (path.startsWith("/spreadsheets")) return "sheets";
    if (path.startsWith("/presentation")) return "slides";
    if (path.startsWith("/forms")) return "forms";
    return null;
  }
  if (host === "forms.gle") return "forms";
  return null;
}

//* A jelvény felirata: a saját felirat, vagy a szolgáltatás neve, vagy a
//* tartomány (útvonal nélkül — a teljes cím a `title`-ben és a szerkesztésben
//* látszik).
export function linkShortName(link: Pick<LessonLink, "url" | "label">) {
  if (link.label) return link.label;
  const service = linkService(link.url);
  if (service) return SERVICE_NAMES[service];
  try {
    return new URL(link.url).hostname.replace(/^www\./, "");
  } catch {
    return link.url;
  }
}

//! A MEET ELÖL. Az az egy link, ami egy adott percben számít (a hívás most
//! indul); a többi sorrendje marad, ahogy mentették.
export function meetFirst<T extends Pick<LessonLink, "url">>(links: T[]): T[] {
  return [
    ...links.filter((link) => linkService(link.url) === "meet"),
    ...links.filter((link) => linkService(link.url) !== "meet"),
  ];
}

//! ─── A KIVETÍTŐ CÍME ────────────────────────────────────────────────────────
//! CSAK HELYI HÁLÓZATI CÍM. Két okból:
//!   1. A ScreenTask a tanári gépen, a terem hálózatán fut — nyilvános cím
//!      mögött nincs mit keresni.
//!   2. A böngésző CSAK helyi IP-re engedi, hogy egy `https`-es lap titkosítatlan
//!      (`http`) képet töltsön be (Chrome: Local Network Access). Nyilvános címre
//!      a néző egyszerűen nem működne.
//!
//! A kimenet mindig a KANONIKUS tízes számrendszerű alak: a böngésző a
//! „192.168.010.5"-öt nyolcas számrendszerben olvasná (…8.5), mi viszont azt
//! tároljuk, amit a diák nagy valószínűséggel gondolt.
export function sanitizeScreenHost(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim().toLowerCase();
  if (!raw || raw.length > 253) return null;

  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(raw);
  if (ipv4) {
    const octets = ipv4.slice(1).map(Number);
    if (octets.some((n) => n > 255)) return null;
    return isPrivateIpv4(octets) ? octets.join(".") : null;
  }

  //* mDNS-név (pl. `tanari-gep.local`) — ezt is helyinek tekinti a böngésző.
  if (/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+local$/.test(raw)) return raw;
  return null;
}

//* A tárolt (már kanonikus) cím nyers IPv4-cím-e — és nem `.local` név.
export function isIpv4Literal(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function isPrivateIpv4([a, b]: number[]): boolean {
  return (
    a === 10 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254)
  );
}

export function sanitizePort(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value >= 1 && value <= 65535 ? value : null;
}

//! EGY MEZŐ, NEM KETTŐ. A tanár a ScreenTask ablakából jellemzően az egész
//! címet másolja („http://192.168.1.20:7070/"), a diák pedig csak az IP-t
//! diktálja le a tábláról. Mindkettőből ugyanaz lesz; port nélkül a
//! ScreenTask alapértelmezése.
export function parseScreenAddress(input: string): ScreenAddress | null {
  const raw = input
    .trim()
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/, 1)[0];
  const match = /^([^:]+)(?::(\d{1,5}))?$/.exec(raw ?? "");
  if (!match) return null;
  const host = sanitizeScreenHost(match[1]);
  const port =
    match[2] === undefined
      ? SCREENTASK_DEFAULT_PORT
      : sanitizePort(Number(match[2]));
  if (!host || port === null) return null;
  return { host, port };
}

export function formatScreenAddress({ host, port }: ScreenAddress): string {
  return port === SCREENTASK_DEFAULT_PORT ? host : `${host}:${port}`;
}

//* A ScreenTask saját webes nézője — jelszavas megosztásnál csak ez működik.
export function screenTaskPageUrl({ host, port }: ScreenAddress): string {
  return `http://${host}:${port}/`;
}

//! A ScreenTask EGYETLEN képet szolgál ki (`/ScreenTask.jpg`), és folyamatosan
//! felülírja. A saját nézője is ezt kéri újra és újra, egy véletlen
//! paraméterrel — enélkül a böngésző a gyorsítótárból adná vissza az első
//! képkockát.
export function screenTaskFrameUrl(
  { host, port }: ScreenAddress,
  nonce: string,
): string {
  return `http://${host}:${port}/ScreenTask.jpg?rand=${encodeURIComponent(nonce)}`;
}

//* ---------------------------------------------------------------------------
//* A VENDÉG HELYI PÉLDÁNYA
//* ---------------------------------------------------------------------------
//! A `localStorage`-BÓL OLVASOTT ADAT IS ÁTMEGY AZ ELLENŐRZÉSEN. Bármi
//! átírhatja — kézzel, egy régebbi verzió, egy félbeszakadt írás —, és amit
//! innen olvasunk, az linkként és képcímként kerül a lapra. Ugyanazok a
//! szabályok, mint a szerveren: amit ott nem fogadnánk el, azt itt sem.
export function sanitizeStoredExtras(value: unknown): LessonExtras {
  const raw = (value && typeof value === "object" ? value : {}) as {
    links?: unknown;
    screens?: unknown;
  };

  const links: LessonLink[] = [];
  const seenLinks = new Set<string>();
  for (const item of Array.isArray(raw.links) ? raw.links : []) {
    if (links.length >= MAX_LINKS_TOTAL) break;
    const l = (item ?? {}) as Record<string, unknown>;
    const teacher = extrasKey(l.teacher);
    const subject = extrasKey(l.subject);
    const url = sanitizeLinkUrl(l.url);
    const id = typeof l.id === "string" && l.id.length <= 64 ? l.id : "";
    if (!teacher || !subject || !url || !id) continue;
    const identity = `${teacher}\n${subject}\n${url}`;
    if (seenLinks.has(identity)) continue;
    seenLinks.add(identity);
    links.push({
      id,
      teacher,
      subject,
      url,
      label: sanitizeLinkLabel(l.label),
      createdAt: typeof l.createdAt === "string" ? l.createdAt : "",
    });
  }

  const screens: ScreenHost[] = [];
  const seenScreens = new Set<string>();
  for (const item of Array.isArray(raw.screens) ? raw.screens : []) {
    if (screens.length >= MAX_SCREENS_TOTAL) break;
    const s = (item ?? {}) as Record<string, unknown>;
    const teacher = extrasKey(s.teacher);
    const room = extrasKey(s.room);
    const host = sanitizeScreenHost(s.host);
    const port = sanitizePort(s.port);
    if (!teacher || !room || !host || port === null) continue;
    const identity = `${teacher}\n${room}`;
    if (seenScreens.has(identity)) continue;
    seenScreens.add(identity);
    screens.push({
      teacher,
      room,
      host,
      port,
      updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : "",
    });
  }

  return { links, screens };
}

//* ---------------------------------------------------------------------------
//* KERESÉS AZ ÓRA KULCSAIVAL
//* ---------------------------------------------------------------------------
export function linksFor(
  extras: LessonExtras,
  teacher: string,
  subject: string,
): LessonLink[] {
  const t = extrasKey(teacher);
  const s = extrasKey(subject);
  if (!t || !s) return [];
  return extras.links.filter((l) => l.teacher === t && l.subject === s);
}

export function screenFor(
  extras: LessonExtras,
  teacher: string,
  room: string,
): ScreenHost | null {
  const t = extrasKey(teacher);
  const r = extrasKey(room);
  if (!t || !r) return null;
  return extras.screens.find((s) => s.teacher === t && s.room === r) ?? null;
}

//* ---------------------------------------------------------------------------
//* KÖZÖS SOROK — A TANÁR ÁLLÍTJA BE, MINDENKI LÁTJA
//* ---------------------------------------------------------------------------
//! A fenti sorok a diák SAJÁT könyvjelzői. Ezek a tanáréi: a terem kivetítőjének
//! címe (TEREMHEZ kötve, bármelyik tanár átírhatja) és a tanár linkjei az
//! óráihoz (a tanár JELÉHEZ kötve, csak ő írhatja). Lásd `prisma/schema.prisma`
//! és `/api/kozos-kiegeszitok`.

export const MAX_TEACHER_LINKS_PER_LESSON = 12;
export const MAX_TEACHER_LINKS_PER_TEACHER = 200;
const MAX_CLASSES_PER_LINK = 20;

export type SharedScreen = ScreenAddress & { room: string; updatedAt: string };

export type TeacherLink = {
  id: string;
  teacher: string;
  subject: string;
  //* Üres = a tárgy minden órája, bármelyik osztályban.
  classes: string[];
  url: string;
  label: string | null;
  createdAt: string;
};

export type SharedExtras = { screens: SharedScreen[]; links: TeacherLink[] };

//! AZ OSZTÁLY-MEZŐ TÖBB OSZTÁLYT IS HORDHAT. Összevont órán a forrás egy
//! kártyán adja az osztályokat („09A, 09B"), az osztály nézetében viszont csak
//! a nézett osztály jele van meg. Szétbontva mindkét oldal ugyanazokra a
//! kulcsokra jut.
export function classKeys(value: unknown): string[] {
  const parts = (Array.isArray(value) ? value : [value]).flatMap((item) =>
    typeof item === "string" ? item.split(/[,;/]+/) : [],
  );
  const keys = new Set<string>();
  for (const part of parts) {
    const key = extrasKey(part);
    if (key) keys.add(key);
    if (keys.size >= MAX_CLASSES_PER_LINK) break;
  }
  return [...keys];
}

export function sharedScreenFor(
  shared: SharedExtras,
  room: string,
): SharedScreen | null {
  const r = extrasKey(room);
  if (!r) return null;
  return shared.screens.find((s) => s.room === r) ?? null;
}

//* Egy óra tanári linkjei: azonos tanár + tárgy, és vagy minden osztályé, vagy
//* legalább egy közös osztály az órával. Osztály nélküli órán (nem tudjuk,
//* kié) csak a minden osztálynak szóló linkek látszanak.
export function teacherLinksFor(
  shared: SharedExtras,
  teacher: string,
  subject: string,
  classes: string[],
): TeacherLink[] {
  const t = extrasKey(teacher);
  const s = extrasKey(subject);
  if (!t || !s) return [];
  const wanted = classKeys(classes);
  return shared.links.filter(
    (l) =>
      l.teacher === t &&
      l.subject === s &&
      (l.classes.length === 0 || l.classes.some((c) => wanted.includes(c))),
  );
}
