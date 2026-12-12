import { beforeEach, expect, test } from "bun:test";
import { usageDayKey, usageSchoolYear } from "@/lib/usage-day";
import { readUsage, readWrappedUsage } from "@/lib/usage-store";
import { redisControl, redisDump, redisTtl, resetRedis } from "@/test/redis";
import { POST } from "./route";

beforeEach(resetRedis);

function send(payload: unknown) {
  return POST(
    new Request("http://localhost/api/hasznalat/wrapped", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
}

test("vendégként is működik, csak az összesített darabszám kerül a tárolóba", async () => {
  for (const event of ["visit", "story"]) {
    expect((await send({ event, first: true })).status).toBe(204);
    expect((await send({ event, first: false })).status).toBe(204);
  }
  await send({ event: "visit", first: true });
  const day = usageDayKey();
  const year = usageSchoolYear(day);
  const key = `wrapped:${year}`;
  expect(redisDump()).toEqual({
    [key]: {
      [`${day}:visit:first`]: "2",
      [`${day}:visit:repeat`]: "1",
      [`${day}:story:first`]: "1",
      [`${day}:story:repeat`]: "1",
    },
  });
  expect(redisTtl(key)).toBe(800 * 86400);
  expect(await readWrappedUsage(1)).toEqual({
    year,
    visitors: 2,
    viewers: 1,
    visits: 3,
    opens: 2,
    daily: [{ date: day, value: 2 }],
  });
  expect((await readUsage(1))[0].classes).toEqual({});
});

test("nem fogad tetszőleges mezőnevet vagy hiányos jelzést", async () => {
  for (const payload of [
    { event: "13C", first: true },
    { event: "visit" },
    null,
  ]) {
    expect((await send(payload)).status).toBe(400);
  }
  expect(redisDump()).toEqual({});
  redisControl.broken = true;
  expect((await send({ event: "visit", first: true })).status).toBe(503);
});

test("a tanév szeptemberben vált", () => {
  expect(usageSchoolYear("2026-08-31")).toBe("2025-2026");
  expect(usageSchoolYear("2026-09-01")).toBe("2026-2027");
});
