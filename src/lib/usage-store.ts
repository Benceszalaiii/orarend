import { Redis } from "@upstash/redis";
import { shiftDayKey, usageDayKey, usageSchoolYear } from "./usage-day";

//! CSAK A SZERVEREN. Ez a modul az írás-jogú tokent olvassa a környezetből —
//! kliens bundle-be SOHA nem kerülhet be.
import "server-only";

//* A Vercel marketplace Upstash-integrációja `REDIS_KV_*` néven adja ki a
//* változókat, nem az `UPSTASH_REDIS_REST_*` alapértelmezettként — ezért a
//* `Redis.fromEnv()` itt nem használható.
const url = process.env.REDIS_KV_REST_API_URL;
const token = process.env.REDIS_KV_REST_API_TOKEN;

//! A HIÁNYZÓ REDIS NEM HIBA, HANEM NÉMASÁG. A statisztika mellékes: ha a tároló
//! nincs beállítva (pl. friss klón `.env.local` nélkül), az app működjön
//! változatlanul, csak ne számoljon. Dobni itt annyit jelentene, hogy egy
//! elfelejtett env-változó elviszi az órarendet is.
const redis = url && token ? new Redis({ url, token }) : null;

export function usageStoreReady(): boolean {
  return redis !== null;
}

//* Napi bontásban tároljuk: `hasznalat:2026-09-02` hash, mezőnként egy osztály,
//* értéke az aznapi eszközök száma. Így későbbi trend is kirajzolható, és
//* egyetlen sor sem mond semmit egyetlen diákról.
function redisKey(dayKey: string): string {
  return `hasznalat:${dayKey}`;
}

//! MEDDIG TARTJUK MEG. Két tanév bőven elég ahhoz, hogy évek között is
//! összehasonlítható legyen, és közben a tároló nem nő a végtelenségig.
const RETENTION_SECONDS = 60 * 60 * 24 * 800;

export async function recordClassUse(short: string): Promise<void> {
  if (!redis) return;
  const key = redisKey(usageDayKey());
  await redis.hincrby(key, short, 1);
  //* Az `expire` minden íráskor újrahúzza a határidőt az aznapi kulcson; a
  //* kulcs a nap végén rögzül, onnantól visszaszámol.
  await redis.expire(key, RETENTION_SECONDS);
}

export type UsageDay = { date: string; classes: Record<string, number> };

export async function readUsage(days: number): Promise<UsageDay[]> {
  if (!redis) return [];
  const today = usageDayKey();
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(shiftDayKey(today, -i));
  }
  const results = await Promise.all(
    dates.map((date) => redis.hgetall<Record<string, number>>(redisKey(date))),
  );
  return dates.map((date, i) => ({ date, classes: results[i] ?? {} }));
}

export type UsageRank = { class: string; count: number };

//* Az időszak összesítése osztályonként, csökkenő sorrendben. Ugyanezt adja a
//* `GET /api/hasznalat` és az admin pult statisztika-lapja — egy helyen, hogy
//* a kettő ne mondhasson mást.
export function rankUsage(daily: readonly UsageDay[]): UsageRank[] {
  const total: Record<string, number> = {};
  for (const day of daily) {
    for (const [short, count] of Object.entries(day.classes)) {
      total[short] = (total[short] ?? 0) + Number(count);
    }
  }
  return Object.entries(total)
    .map(([short, count]) => ({ class: short, count }))
    .sort((a, b) => b.count - a.count);
}

// Egy hash tanévenként. A mezők csak napot és eseményt jelölnek.
// Külön tároljuk az első és az ismételt megnyitást, így egy jelzés egy INCR.
export async function recordWrappedOpen(
  event: "visit" | "story",
  first: boolean,
) {
  if (!redis) return;
  const day = usageDayKey();
  const key = `wrapped:${usageSchoolYear(day)}`;
  await redis.hincrby(key, `${day}:${event}:${first ? "first" : "repeat"}`, 1);
  await redis.expire(key, RETENTION_SECONDS);
}

export async function readWrappedUsage(days: number) {
  if (!redis) return null;
  const today = usageDayKey();
  const year = usageSchoolYear(today);
  const counts =
    (await redis.hgetall<Record<string, number>>(`wrapped:${year}`)) ?? {};
  const daily = [];
  let visitors = 0;
  let viewers = 0;
  let opens = 0;
  let visits = 0;
  for (let i = 0; i < 366; i++) {
    const date = shiftDayKey(today, -i);
    if (usageSchoolYear(date) !== year) break;
    const newVisitors = Number(counts[`${date}:visit:first`] ?? 0);
    visitors += newVisitors;
    const first = Number(counts[`${date}:story:first`] ?? 0);
    viewers += first;
    if (i < days) {
      const value = first + Number(counts[`${date}:story:repeat`] ?? 0);
      visits += newVisitors + Number(counts[`${date}:visit:repeat`] ?? 0);
      opens += value;
      daily.push({ date, value });
    }
  }
  return { year, visitors, viewers, visits, opens, daily: daily.reverse() };
}

export type WrappedUsage = Awaited<ReturnType<typeof readWrappedUsage>>;
