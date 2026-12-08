import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { LAST_VIEW_COOKIE } from "@/lib/last-view";
import { config, proxy } from "./proxy";

function request(
  path: string,
  init: {
    ua?: string;
    cookie?: string;
    method?: string;
    authorization?: string;
  } = {},
) {
  const headers = new Headers();
  if (init.ua) headers.set("user-agent", init.ua);
  if (init.cookie) headers.set("cookie", init.cookie);
  if (init.authorization) headers.set("authorization", init.authorization);
  return new NextRequest(new URL(path, "https://orarend.test"), {
    headers,
    method: init.method,
  });
}

const BROWSER =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";

describe("proxy", () => {
  test("AI-robot: 403, bármely úton", async () => {
    for (const path of ["/", "/orarend", "/api/naptar/abc.ics"]) {
      const res = proxy(
        request(path, {
          ua: "Mozilla/5.0 (compatible; GPTBot/1.1; +https://openai.com/gptbot)",
        }),
      );
      expect(res.status).toBe(403);
      expect(res.headers.get("vary")).toBe("User-Agent");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(await res.text()).toContain("robots.txt");
    }
  });

  //! AZ `/api` MINDEN AI-ROBOTNAK NYITVA — a tanító-, a kereső- és az ember
  //! indította robotnak is. A lapok és a naptár-feed továbbra is 403.
  test("bármely AI-robot eléri az API-t, de a lapokat nem", () => {
    for (const ua of [
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
      "Mozilla/5.0 (compatible; GPTBot/1.1; +https://openai.com/gptbot)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
      "Mozilla/5.0 (compatible; PerplexityBot/1.0)",
    ]) {
      expect(proxy(request("/api/orarend?osztaly=13C", { ua })).status).toBe(
        200,
      );
      expect(proxy(request("/api/termek", { ua })).status).toBe(200);
      expect(proxy(request("/api/kozlemenyek", { ua })).status).toBe(200);
      expect(proxy(request("/orarend", { ua })).status).toBe(403);
      expect(proxy(request("/api/naptar/abc.ics", { ua })).status).toBe(403);
      expect(proxy(request("/api/naptar", { ua })).status).toBe(403);
    }
  });

  test("a `/` a legutóbbi nézetre visz, gyorsítótár nélkül", () => {
    const res = proxy(
      request("/", { ua: BROWSER, cookie: `${LAST_VIEW_COOKIE}=/ma` }),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://orarend.test/ma");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  //! JDLK-68: SÜTI NÉLKÜL SINCS NYITÓLAP. Az első látogató is az órarendre
  //! megy, ahol a választó fogadja — az ismeretlen vagy idegen címet tartalmazó
  //! süti pedig nem vihet máshova, csak oda.
  test("süti nélkül vagy ismeretlen nézettel az `/orarend`-re visz", () => {
    for (const cookie of [
      undefined,
      `${LAST_VIEW_COOKIE}=/admin`,
      `${LAST_VIEW_COOKIE}=https://evil.test`,
    ]) {
      const res = proxy(request("/", { ua: BROWSER, cookie }));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toBe("https://orarend.test/orarend");
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  test("a `/` a lekérdezést is továbbviszi", () => {
    const res = proxy(request("/?class=10A", { ua: BROWSER }));
    expect(res.headers.get("location")).toBe(
      "https://orarend.test/orarend?class=10A",
    );
  });

  test("más úton a süti nem irányít át", () => {
    for (const path of ["/orarend", "/terminal", "/home"]) {
      const res = proxy(
        request(path, { ua: BROWSER, cookie: `${LAST_VIEW_COOKIE}=/ma` }),
      );
      expect(res.headers.get("location")).toBeNull();
    }
  });

  test("felhasználói azonosító nélkül is átmegy", () => {
    expect(proxy(request("/orarend")).status).toBe(200);
  });
});

describe("Jedlikinfo-átjáró", () => {
  const SESSION =
    "__Secure-better-auth.session_token=titok; orarend_last_view_v2=/ma";

  //! A SÜTI NEM MEGY AZ ISKOLÁHOZ. A `NextResponse.next({ request })` a
  //! továbbküldött fejléceket az `x-middleware-request-*` sorokban adja át;
  //! a süti és az Authorization nem lehet köztük.
  test.each([
    ["GET", "/api/jedlik/timetable/calendarplan?year=2026&month=12"],
    ["GET", "/api/jedlik/timetable/ringsystem"],
    ["GET", "/api/jedlik/timetable/ringsystem/2026-12-03"],
    ["GET", "/api/jedlik/timetable/classes"],
    ["GET", "/api/jedlik/timetable/teachers"],
    ["GET", "/api/jedlik/timetable/classrooms"],
    ["GET", "/api/jedlik/hallmanagement/"],
    ["POST", "/api/jedlik/timetable/cards"],
  ])("%s %s átmegy, süti és Authorization nélkül", (method, path) => {
    const res = proxy(
      request(path, {
        ua: BROWSER,
        method,
        cookie: SESSION,
        authorization: "Bearer titok",
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
    const forwarded = res.headers.get("x-middleware-override-headers") ?? "";
    expect(forwarded.split(",")).toContain("user-agent");
    expect(forwarded.split(",")).not.toContain("cookie");
    expect(forwarded.split(",")).not.toContain("authorization");
    expect(res.headers.get("x-middleware-request-cookie")).toBeNull();
    expect(res.headers.get("x-middleware-request-authorization")).toBeNull();
  });

  //! A BELÉPÉS ÉS MINDEN, AMI NEM AZ ÓRAREND OLVASÁSA, 404. A
  //! `/api/jedlik/login` különben a saját sebességkorlátunk nélküli
  //! jelszó-próbálgató lett volna az iskola felé.
  test.each([
    ["POST", "/api/jedlik/login"],
    ["GET", "/api/jedlik/login"],
    ["POST", "/api/jedlik/timetable/calendarplan"],
    ["PUT", "/api/jedlik/timetable/cards"],
    ["DELETE", "/api/jedlik/timetable/classes"],
    ["GET", "/api/jedlik/users/me"],
    ["GET", "/api/jedlik/timetable/%2e%2e/login"],
    ["GET", "/api/jedlik/timetable/x%2F..%2Flogin"],
    ["GET", "/api/jedlik/"],
  ])("%s %s → 404", (method, path) => {
    const res = proxy(request(path, { ua: BROWSER, method }));
    expect(res.status).toBe(404);
    expect(res.headers.get("x-middleware-next")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});

describe("matcher", () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`);
  test.each([
    ["/", true],
    ["/orarend", true],
    ["/api/naptar/abc.ics", true],
    ["/_next/static/chunk.js", false],
    ["/robots.txt", false],
    ["/llms.txt", false],
    ["/api/orarend", true],
    ["/api/jedlik/timetable/classes", true],
    ["/sw.js", false],
    ["/icon.png", false],
    ["/manifest.webmanifest", false],
  ])("%s → %p", (path, matched) => {
    expect(pattern.test(path)).toBe(matched);
  });
});
