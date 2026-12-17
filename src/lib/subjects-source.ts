import "server-only";

import { Redis } from "@upstash/redis";
import {
  enqueue,
  fetchRoomCards,
  loadRoomList,
  pooled,
} from "./free-rooms-source";
import { budapestNow } from "./push-plan";
import {
  buildSubjectCatalog,
  type TemplateRoom,
  type TemplateSweep,
} from "./subject-catalog";
import type { SubjectCatalog } from "./subjects";
import { loadTeacherDirectory } from "./teacher-directory";
import { mondayOf } from "./timetable";

//* ---------------------------------------------------------------------------
//* TANTÁRGYAK — A LEKÉRÉS ÉS A NAPI GYORSÍTÓTÁR
//* ---------------------------------------------------------------------------
//! NAPONTA EGYSZER, MINDENKINEK KÖZÖSEN. Az órarend sablonja (lásd
//! `subject-catalog.ts`) a tanévben ritkán változik — óránként újrakérni
//! pazarlás volna. Egy napig él, és a nap első kérése után frissül.
//!
//! ─── MIÉRT REDIS, ÉS NEM A PÉLDÁNY MEMÓRIÁJA ───────────────────────────────
//! Korábban a lap a teremkereső memóriájából dolgozott, ami PÉLDÁNYONKÉNT
//! él: minden hidegen induló szerverpéldány újra végigkérte a 71 termet, és
//! az első látogató addig a töltőt nézte. A közös tárban egy seprés egy
//! napra mindenkit kiszolgál; a memória csak arra kell, hogy egy példány ne
//! kérdezze a Redist minden kérésnél. Redis nélkül (helyi fejlesztés) a
//! memória egyedül is működik, csak példányonként.
//!
//! ─── A RÉGI NAP NEM VÁRAT ──────────────────────────────────────────────────
//! Éjfél után a tegnapi katalógus még kimegy, és a háttérben (`after`)
//! készül az új — a nap első látogatója nem vár a sweepre. Várni csak akkor
//! kell, ha egyáltalán nincs mit mutatni (az első seprés, vagy két hét
//! kiesés után).

//* Ugyanaz a két környezeti változó, mint a statisztikánál és a push-nál: a
//* Vercel marketplace-integrációja `REDIS_KV_*` néven adja ki őket.
const url = process.env.REDIS_KV_REST_API_URL;
const token = process.env.REDIS_KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const STORE_KEY = "tantargyak:katalogus:v1";
const LOCK_KEY = "tantargyak:katalogus:lock";

//! MEDDIG ÉL A TÁRBAN. A frissességet a NAP dönti el, nem ez — ez csak azt
//! mondja meg, meddig adunk ki egy régit, ha a Jedlikinfo nem válaszol. Két
//! hét: egy szünet vagy egy hosszabb kiesés alatt a tegnapi tanárlista
//! sokkal jobb a semminél.
const KEEP_SECONDS = 14 * 24 * 60 * 60;

//! EGYSZERRE EGY PÉLDÁNY SEPER. A zár a seprés idejére szól; ha a seprés
//! elbukik, NEM oldjuk fel — öt percig a többi példány sem próbálkozik, így
//! egy Jedlikinfo-kiesés alatt nem zúdul rá minden kérésre 71 újabb.
const LOCK_SECONDS = 5 * 60;

//* A példányon belüli fék ugyanerre, Redis nélkül is.
const FAILURE_BACKOFF_MS = 2 * 60_000;

//! A CSONKA SEPRÉS NEM ÉL EGÉSZ NAP. Ha néhány terem nem válaszolt, a
//! katalógus kimegy (a lap néven nevezi a hiányzó termeket), de egy óra
//! múlva újrapróbáljuk — egy rossz pillanat ne hagyjon lyukat egy napra.
const PARTIAL_RETRY_MS = 60 * 60_000;

//! HA A TERMEK FELE SEM VÁLASZOLT, AZ KIESÉS, NEM CSONKA KATALÓGUS. Egy ilyet
//! nem teszünk el a tegnapi helyére: inkább a tegnapi megy ki még egy darabig.
const MIN_ANSWER_SHARE = 0.5;

//* Ugyanaz a négyes egyidejűség, mint a teremkeresőé (`free-rooms-source.ts`),
//* és ugyanabban a sorban áll — a két seprés nem torlódik egymásra.
const SWEEP_CONCURRENCY = 4;

type Stored = {
  /** A seprés budapesti napja — ez dönti el a frissességet. */
  day: string;
  /** Minden terem válaszolt-e. */
  complete: boolean;
  catalog: SubjectCatalog;
};

function isFresh(stored: Stored, now = Date.now()): boolean {
  if (stored.day !== budapestNow(new Date(now)).dayKey) return false;
  return stored.complete || now - stored.catalog.fetchedAt < PARTIAL_RETRY_MS;
}

let memo: Stored | null = null;
let sweeping: Promise<Stored | null> | null = null;
let lastFailureAt = 0;

async function readStored(): Promise<Stored | null> {
  if (!redis) return null;
  try {
    const value = await redis.get<Stored>(STORE_KEY);
    return value && typeof value === "object" && value.catalog ? value : null;
  } catch {
    //* A Redis hibája nem a látogató hibája: a memóriával megyünk tovább.
    return null;
  }
}

async function writeStored(stored: Stored): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(STORE_KEY, stored, { ex: KEEP_SECONDS });
  } catch {
    /* a példány memóriája ettől még friss */
  }
}

async function takeLock(): Promise<boolean> {
  if (!redis) return true;
  try {
    return (
      (await redis.set(LOCK_KEY, "1", { nx: true, ex: LOCK_SECONDS })) === "OK"
    );
  } catch {
    //* Zár nélkül is legfeljebb példányonként egy seprés fut (`sweeping`).
    return true;
  }
}

async function releaseLock(): Promise<void> {
  if (!redis) return;
  try {
    await redis.del(LOCK_KEY);
  } catch {
    /* lejár magától */
  }
}

function dateOnly(value: string | undefined): string | null {
  return /^\d{4}-\d{2}-\d{2}/.exec(value ?? "")?.[0] ?? null;
}

async function sweepTemplates(): Promise<TemplateSweep | null> {
  const rooms = await loadRoomList();
  //! TEREMLISTA NÉLKÜL NINCS VÁLASZ — nem tudnánk, mit nem kérdeztünk meg.
  if (!rooms) return null;

  //* A `fromDate` itt azt választja ki, MELYIK sablon (az iskola tanév közben
  //* újat tölthet fel): a mai hét hétfőjén érvényeset kérjük.
  const fromDate = mondayOf(budapestNow().dayKey);
  const responses = await enqueue(() =>
    pooled(rooms, SWEEP_CONCURRENCY, (room) =>
      fetchRoomCards(room.short, fromDate, true).then((data) => ({
        room,
        data,
      })),
    ),
  );

  const answered: TemplateRoom[] = [];
  const unknown: string[] = [];
  let validFrom: string | null = null;
  for (const { room, data } of responses) {
    if (!data) {
      unknown.push(room.short);
      continue;
    }
    answered.push({ short: room.short, cards: data.cards ?? [] });
    validFrom ??= dateOnly(data.fromDate);
  }
  if (
    answered.length === 0 ||
    answered.length < rooms.length * MIN_ANSWER_SHARE
  ) {
    return null;
  }
  return { validFrom, fetchedAt: Date.now(), rooms: answered, unknown };
}

//! A TANÁR NEVE A TANÁRLISTÁBÓL. A kártyán „Anna Balogh" áll, a listán és a
//! `/tanari` választójában „Balogh Anna" — a lap ezt mutatja, és ez szerint
//! rendez. Ha a lista nem jön meg, a kártya neve marad; a lap attól még igaz.
async function teacherNames(): Promise<Map<string, string>> {
  const directory = await loadTeacherDirectory();
  return new Map((directory ?? []).map((t) => [t.short.trim(), t.name.trim()]));
}

/**
 * Új seprés, ha épp senki más nem seper. A route a válasz UTÁN hívja
 * (`after`), ha a kiadott katalógus nem a mai.
 *
 * `null`, ha nem sepert (más példány épp seper, vagy az előző elbukott), vagy
 * ha a seprés elbukott.
 */
export function refreshSubjectCatalog(): Promise<Stored | null> {
  if (sweeping) return sweeping;
  if (Date.now() - lastFailureAt < FAILURE_BACKOFF_MS) {
    return Promise.resolve(null);
  }
  const run = (async () => {
    //* Ha még semmink sincs, nem várunk a másik példányra: a látogató a
    //* töltőt nézi, és a zárat tartó példány eredménye csak a következő
    //* kérésnél érne ide.
    const locked = await takeLock();
    if (!locked && memo) return null;
    const sweep = await sweepTemplates();
    if (!sweep) {
      lastFailureAt = Date.now();
      return null;
    }
    const stored: Stored = {
      day: budapestNow(new Date(sweep.fetchedAt)).dayKey,
      complete: sweep.unknown.length === 0,
      catalog: buildSubjectCatalog(sweep, await teacherNames()),
    };
    memo = stored;
    await writeStored(stored);
    if (locked) await releaseLock();
    return stored;
  })()
    .catch(() => {
      lastFailureAt = Date.now();
      return null;
    })
    .finally(() => {
      sweeping = null;
    });
  sweeping = run;
  return run;
}

export type LoadedCatalog = {
  catalog: SubjectCatalog;
  //! `false` = nem a mai (vagy csonka, és lejárt az újrapróbálás ideje). Ki
  //! lehet adni, de a hívónak frissítést kell indítania.
  fresh: boolean;
};

/**
 * A tantárgy-katalógus: a példány memóriájából, a közös tárból, vagy —
 * ha egyik sincs — egy most induló seprésből.
 *
 * `null`, ha egyik sincs, és a seprés sem sikerült.
 */
export async function loadSubjectCatalog(): Promise<LoadedCatalog | null> {
  if (memo && isFresh(memo)) return { catalog: memo.catalog, fresh: true };

  //* Egy másik példány már frissíthette a közös tárat.
  const stored = await readStored();
  if (stored && (!memo || stored.catalog.fetchedAt > memo.catalog.fetchedAt)) {
    memo = stored;
  }
  if (memo) return { catalog: memo.catalog, fresh: isFresh(memo) };

  const swept = await refreshSubjectCatalog();
  return swept ? { catalog: swept.catalog, fresh: true } : null;
}

//* Csak tesztekhez: a modul állapota a tesztek között ne szivárogjon át.
export function resetSubjectCatalogForTests(): void {
  memo = null;
  sweeping = null;
  lastFailureAt = 0;
}
