import { afterEach, expect, setSystemTime, test } from "bun:test";
import type { FreeRoomsAnswer } from "@/lib/free-rooms";
import { json, stubFetch } from "@/test/browser";
import { GET as getSubjects } from "../tantargyak/route";
import { GET as getRooms } from "./route";

type RoomQuery = {
  classroom: string;
  fromDate: string;
};

function serveRooms(cards: (query: RoomQuery) => Response) {
  const stub = stubFetch((url, init) => {
    if (url.endsWith("/timetable/classrooms")) {
      return json(["101", "102", "103"].map((short) => ({ short })));
    }
    if (url.endsWith("/timetable/cards")) {
      return cards(JSON.parse(String(init?.body)));
    }
    return new Response(null, { status: 404 });
  });
  restoreFetch = stub.restore;
  return stub;
}

function roomWeek(monday: string, week: "A" | "B") {
  return {
    days: [{ date: monday.replaceAll("-", "."), dayOfWeek: 1, week }],
    periods: [
      { number: 1, startHour: 8, startMinute: 0, endHour: 8, endMinute: 45 },
    ],
  };
}

function booking(
  monday: string,
  subject: string,
  short: string,
  week: "A" | "B",
) {
  return {
    date: monday.replaceAll("-", "."),
    text: short,
    textTitle: subject,
    leftBottom: "MA",
    leftBottomTitle: "Minta Anna",
    rightBottom: "12A",
    week,
    dayOfWeek: 1,
    startMinuteFromMidnight: 480,
    endMinuteFromMidnight: 525,
  };
}

let restoreFetch: (() => void) | undefined;

afterEach(() => {
  restoreFetch?.();
  restoreFetch = undefined;
  setSystemTime();
});

test("a teremkereső és a tantárgyak ugyanazt a budapesti A/B pillanatképet használják", async () => {
  //* A teremfoglaltság modulszintű cache-e miatt minden eset más hetet használ.
  setSystemTime(new Date("2026-09-20T22:30:00Z"));
  const aWeek = "2026-09-21";
  const bWeek = "2026-09-28";
  const upstream = serveRooms(({ classroom, fromDate }) => {
    const week = fromDate === aWeek ? "A" : "B";
    if (classroom === "103" && week === "B") {
      return new Response(null, { status: 503 });
    }
    return json({
      ...roomWeek(fromDate, week),
      cards:
        classroom === "101"
          ? [
              week === "A"
                ? booking(fromDate, "Matematika", "mat", "A")
                : booking(fromDate, "Történelem", "tör", "B"),
            ]
          : [],
    });
  });

  const current = await getRooms(
    new Request("https://orarend.test/api/termek"),
  );
  expect(current.status).toBe(200);
  expect(await current.json()).toMatchObject({
    dateKey: aWeek,
    weekStart: aWeek,
    minute: 30,
    free: expect.arrayContaining([
      expect.objectContaining({ short: "101", freeUntil: 480 }),
    ]),
  });

  const duringLesson = await getRooms(
    new Request("https://orarend.test/api/termek?ido=08:15"),
  );
  expect(duringLesson.status).toBe(200);
  expect(await duringLesson.json()).toMatchObject({
    busy: [
      expect.objectContaining({
        short: "101",
        booking: expect.objectContaining({ subject: "Matematika" }),
      }),
    ],
    free: [
      expect.objectContaining({ short: "102" }),
      expect.objectContaining({ short: "103" }),
    ],
    unknown: [],
  });

  const subject = await getSubjects(
    new Request("https://orarend.test/api/tantargyak?tantargy=TORTEnelem"),
  );
  expect(subject.status).toBe(200);
  expect(await subject.json()).toMatchObject({
    weeks: [aWeek, bWeek],
    ageMinutes: 0,
    unknown: ["103"],
    subject: {
      name: "Történelem",
      teachers: [{ short: "MA", name: "Minta Anna", classes: ["12A"] }],
      classes: [{ short: "12A", teachers: ["MA"] }],
    },
  });

  const sweeps = upstream.calls
    .filter(({ url }) => url.endsWith("/timetable/cards"))
    .map(({ init }) => JSON.parse(String(init?.body)) as RoomQuery);
  expect(sweeps.map(({ fromDate }) => fromDate)).toEqual([
    aWeek,
    aWeek,
    aWeek,
    bWeek,
    bWeek,
    bWeek,
  ]);
});

test("teljes forráshiba esetén a teremkereső megtartja a korábbi foglaltságot és annak korát", async () => {
  setSystemTime(new Date("2026-10-19T06:15:00Z"));
  const monday = "2026-10-19";
  let outage = false;
  let cardRequests = 0;
  serveRooms(({ classroom }) => {
    cardRequests++;
    return outage
      ? new Response(null, { status: 503 })
      : json({
          ...roomWeek(monday, "A"),
          cards:
            classroom === "101" ? [booking(monday, "Fizika", "fiz", "A")] : [],
        });
  });

  const request = new Request("https://orarend.test/api/termek");
  const before = await getRooms(request);
  expect(before.status).toBe(200);
  const original: FreeRoomsAnswer & { ageMinutes: number } =
    await before.json();
  expect(original.ageMinutes).toBe(0);
  expect(original.busy.map((room) => room.short)).toEqual(["101"]);

  outage = true;
  setSystemTime(new Date("2026-10-19T07:16:00Z"));
  const stale = await getRooms(
    new Request("https://orarend.test/api/termek?ido=08:15"),
  );
  expect(cardRequests).toBe(6);
  expect(stale.status).toBe(200);
  expect(await stale.json()).toEqual({ ...original, ageMinutes: 61 });
});

test("a hibás teremválasz nem jelenti azt, hogy a terem szabad", async () => {
  setSystemTime(new Date("2026-11-09T07:15:00Z"));
  const monday = "2026-11-09";
  serveRooms(({ classroom }) => {
    if (classroom === "103") return json(roomWeek(monday, "A"));
    return json({
      ...roomWeek(monday, "A"),
      cards: classroom === "101" ? [booking(monday, "Fizika", "fiz", "A")] : [],
    });
  });

  const response = await getRooms(
    new Request("https://orarend.test/api/termek"),
  );
  expect(response.status).toBe(200);
  const { busy, free, unknown }: FreeRoomsAnswer = await response.json();
  expect({
    busy: busy.map(({ short }) => short),
    free: free.map(({ short }) => short),
    unknown,
  }).toEqual({
    busy: ["101"],
    free: ["102"],
    unknown: ["103"],
  });
});

test("a nem létező naptári nap 400-at kap a heti lekérés előtt", async () => {
  setSystemTime(new Date("2027-03-01T07:15:00Z"));
  const upstream = serveRooms(({ fromDate }) =>
    json({ ...roomWeek(fromDate, "A"), cards: [] }),
  );

  const response = await getRooms(
    new Request("https://orarend.test/api/termek?nap=2027-02-29&ido=08:15"),
  );
  expect({
    status: response.status,
    upstreamCalls: upstream.calls.length,
  }).toEqual({
    status: 400,
    upstreamCalls: 0,
  });
});
