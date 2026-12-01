import {
  afterEach,
  beforeEach,
  expect,
  setSystemTime,
  spyOn,
  test,
} from "bun:test";
import * as nextServer from "next/server";
import { writeFeed, writeWindow } from "@/lib/calendar-store";
import { json, stubFetch } from "@/test/browser";
import { lesson, week } from "@/test/fixtures";
import { resetRedis } from "@/test/redis";
import { GET } from "./route";

const TOKEN = "a".repeat(22);
const WEEK = "2026-09-14";
const NOW = new Date("2026-09-14T06:00:00Z");
const background: Array<() => unknown> = [];
let after: ReturnType<typeof mockAfter>;
let restoreFetch: (() => void) | undefined;

function mockAfter() {
  //* A Next.js a válasz után futtatja ezeket. Közvetlenül hívott
  //* route handlernél a teszt dönti el, mikor indul a háttérmunka.
  return spyOn(nextServer, "after").mockImplementation((task) => {
    background.push(typeof task === "function" ? task : () => task);
  });
}

function serveTimetable(cards: (monday: string) => Response) {
  const stub = stubFetch((url, init) => {
    if (url.endsWith("/timetable/classes")) {
      return json([{ short: "12A", name: "12.A" }]);
    }
    if (url.endsWith("/timetable/cards")) {
      return cards(JSON.parse(String(init?.body)).fromDate);
    }
    return new Response(null, { status: 404 });
  });
  restoreFetch = stub.restore;
  return stub;
}

function getFeed() {
  const token = `${TOKEN}.ics`;
  return GET(new Request(`https://orarend.test/api/naptar/${token}`), {
    params: Promise.resolve({ token }),
  });
}

beforeEach(async () => {
  setSystemTime(NOW);
  resetRedis();
  after = mockAfter();
  await writeFeed(TOKEN, {
    kind: "class",
    short: "12A",
    userId: null,
    prefs: [],
    dual: null,
  });
});

afterEach(() => {
  background.length = 0;
  after.mockRestore();
  restoreFetch?.();
  restoreFetch = undefined;
  resetRedis();
  setSystemTime();
});

test("forráshibából nem lesz sikeres üres naptár, ha nincs mentett órarend", async () => {
  const upstream = serveTimetable(() => new Response(null, { status: 503 }));

  const response = await getFeed();
  expect(
    upstream.calls.some(({ url }) => url.endsWith("/timetable/cards")),
  ).toBe(true);
  expect(response.status).toBeGreaterThanOrEqual(500);
});

test("a tényleg üres órarend továbbra is érvényes naptár", async () => {
  const upstream = serveTimetable((monday) =>
    json({
      fromDate: monday,
      days: [{ date: monday.replaceAll("-", "."), dayOfWeek: 1, week: "A" }],
      periods: [
        { number: 1, startHour: 8, startMinute: 0, endHour: 8, endMinute: 45 },
      ],
      cards: [],
    }),
  );

  const response = await getFeed();
  expect(
    upstream.calls.some(({ url }) => url.endsWith("/timetable/cards")),
  ).toBe(true);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/calendar");
  const body = await response.text();
  expect(body).toStartWith("BEGIN:VCALENDAR");
  expect(body).not.toContain("BEGIN:VEVENT");
});

test("lejárt órarenddel a naptár azonnal válaszol, és a háttérhiba után is megőrzi az órát", async () => {
  await writeWindow("class", "12A", [
    {
      ...week({ weekStart: WEEK, lessons: [lesson()] }),
      fetchedAt: Date.now(),
    },
  ]);
  setSystemTime(new Date("2026-09-14T07:01:00Z"));
  const upstream = serveTimetable(() => new Response(null, { status: 503 }));

  const response = await getFeed();
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(body).toContain("SUMMARY:Matematika");
  expect(upstream.calls).toHaveLength(0);

  for (const task of background.splice(0)) await task();
  expect(
    upstream.calls.some(({ url }) => url.endsWith("/timetable/cards")),
  ).toBe(true);

  const next = await getFeed();
  expect(next.status).toBe(200);
  expect(await next.text()).toContain("SUMMARY:Matematika");
});
