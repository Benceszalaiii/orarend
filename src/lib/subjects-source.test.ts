import {
  afterEach,
  beforeEach,
  describe,
  expect,
  setSystemTime,
  test,
} from "bun:test";
import { json, stubFetch } from "@/test/browser";
import { redisDump, resetRedis } from "@/test/redis";

//! ═══════════════════════════════════════════════════════════════════════════
//! A NAPI GYORSÍTÓTÁR — MIÉRT ÉPP EZ
//! ═══════════════════════════════════════════════════════════════════════════
//!  • NAPONTA EGY SEPRÉS: a nap második kérése nem megy ki a Jedlikinfóhoz.
//!  • KÖZÖS TÁR: egy hidegen induló példány a Redisből dolgozik, nem seper.
//!  • A RÉGI NAP NEM VÁRAT: éjfél után a tegnapi megy ki, frissítés jelzéssel.
//!  • KIESÉSNÉL FÉK: egy elbukott seprés után nem indul minden kérésre új.
//! ═══════════════════════════════════════════════════════════════════════════

//* A modul a katalógust a memóriában is tartja — minden teszt saját példányt
//* kap, különben a sorrendtől függene az eredmény.
let instance = 0;
async function fresh() {
  return (await import(
    `./subjects-source.ts?t${++instance}`
  )) as typeof import("./subjects-source");
}

let restore = () => {};
afterEach(() => {
  restore();
  setSystemTime();
});
beforeEach(() => resetRedis());

const card = {
  text: "mat",
  textTitle: "Matematika",
  leftBottom: "LM",
  leftBottomTitle: "Mária Lipták",
  rightBottom: "12A",
  groupName: "12A-Egész osztály",
  week: "AB",
  dayOfWeek: 1,
  fromPeriod: 1,
  periodsCount: 2,
  terms: "111",
};

function server(opts: { down?: boolean; failRooms?: string[] } = {}) {
  const stub = stubFetch((url, init) => {
    if (opts.down) return new Response("", { status: 503 });
    if (url.endsWith("timetable/classrooms")) {
      return json([{ short: "102" }, { short: "103" }]);
    }
    if (url.endsWith("timetable/teachers")) {
      return json([{ short: "LM", name: "Lipták Mária" }]);
    }
    if (url.endsWith("timetable/cards")) {
      const body = JSON.parse(init?.body as string);
      //! A SABLON KELL, NEM A DÁTUMOS HÉT.
      if (body.full !== true) return new Response("", { status: 400 });
      if (opts.failRooms?.includes(body.classroom)) {
        return new Response("", { status: 500 });
      }
      return json({
        fromDate: "2026-10-12T00:00:00",
        cards: body.classroom === "102" ? [card] : [],
      });
    }
    return new Response("", { status: 404 });
  });
  restore = stub.restore;
  return stub;
}

const cardCalls = (calls: { url: string }[]) =>
  calls.filter((c) => c.url.endsWith("timetable/cards")).length;

const DAY_1 = new Date("2026-12-17T09:00:00+01:00");
const DAY_2 = new Date("2026-12-18T00:30:00+01:00");

describe("loadSubjectCatalog", () => {
  test("az első kérés seper, a nap többi kérése a memóriából jön", async () => {
    setSystemTime(DAY_1);
    const { loadSubjectCatalog } = await fresh();
    const { calls } = server();

    const first = await loadSubjectCatalog();
    expect(first?.fresh).toBe(true);
    expect(first?.catalog.validFrom).toBe("2026-10-12");
    //* A tanárlista neve, nem a kártyáé.
    expect(first?.catalog.teachers[0].name).toBe("Lipták Mária");
    expect(first?.catalog.classes[0].subjects[0].hours).toEqual([
      { a: 2, b: 2 },
    ]);
    expect(cardCalls(calls)).toBe(2);
    expect(Object.keys(redisDump())).toContain("tantargyak:katalogus:v1");

    setSystemTime(new Date("2026-12-17T23:50:00+01:00"));
    const again = await loadSubjectCatalog();
    expect(again?.catalog).toBe(first?.catalog as never);
    expect(cardCalls(calls)).toBe(2);
  });

  test("egy másik példány a közös tárból dolgozik, nem seper", async () => {
    setSystemTime(DAY_1);
    const { calls } = server();
    const writer = await fresh();
    await writer.loadSubjectCatalog();
    const before = cardCalls(calls);

    const reader = await fresh();
    const loaded = await reader.loadSubjectCatalog();
    expect(loaded?.fresh).toBe(true);
    expect(loaded?.catalog.subjects.map((s) => s.name)).toEqual(["Matematika"]);
    expect(cardCalls(calls)).toBe(before);
  });

  test("éjfél után a tegnapi megy ki, a frissítés hozza a mait", async () => {
    setSystemTime(DAY_1);
    const { loadSubjectCatalog, refreshSubjectCatalog } = await fresh();
    const { calls } = server();
    const yesterday = await loadSubjectCatalog();

    setSystemTime(DAY_2);
    const stale = await loadSubjectCatalog();
    expect(stale?.fresh).toBe(false);
    expect(stale?.catalog).toBe(yesterday?.catalog as never);
    expect(cardCalls(calls)).toBe(2);

    await refreshSubjectCatalog();
    const today = await loadSubjectCatalog();
    expect(today?.fresh).toBe(true);
    expect(today?.catalog.fetchedAt).toBe(DAY_2.getTime());
    expect(cardCalls(calls)).toBe(4);
  });

  test("a csonka seprés kimegy, de egy óra múlva újrapróbál", async () => {
    setSystemTime(DAY_1);
    const { loadSubjectCatalog } = await fresh();
    server({ failRooms: ["103"] });

    const partial = await loadSubjectCatalog();
    expect(partial?.fresh).toBe(true);
    expect(partial?.catalog.unknown).toEqual(["103"]);

    setSystemTime(new Date(DAY_1.getTime() + 30 * 60_000));
    expect((await loadSubjectCatalog())?.fresh).toBe(true);
    setSystemTime(new Date(DAY_1.getTime() + 61 * 60_000));
    expect((await loadSubjectCatalog())?.fresh).toBe(false);
  });

  test("kiesésnél nincs válasz, és két percig nem is próbálkozik", async () => {
    setSystemTime(DAY_1);
    const { loadSubjectCatalog } = await fresh();
    const { calls } = server({ down: true });

    expect(await loadSubjectCatalog()).toBeNull();
    const tried = calls.length;
    expect(tried).toBeGreaterThan(0);

    expect(await loadSubjectCatalog()).toBeNull();
    expect(calls.length).toBe(tried);

    setSystemTime(new Date(DAY_1.getTime() + 3 * 60_000));
    restore();
    server();
    expect((await loadSubjectCatalog())?.fresh).toBe(true);
  });
});
