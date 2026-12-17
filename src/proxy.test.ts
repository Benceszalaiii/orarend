import { describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";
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

//! A PROXY CSAK AZ ÁTJÁRÓN FUT (JDLK-77). Ha a matcher valaha visszatágulna a
//! lapokra, minden statikus lap újra függvényhívás lenne a Vercelen — ez a
//! teszt ezt őrzi.
describe("matcher", () => {
  const pattern = new RegExp(`^${config.matcher[0]}$`);
  test.each([
    ["/", false],
    ["/orarend", false],
    ["/ma", false],
    ["/api/naptar/abc.ics", false],
    ["/api/orarend", false],
    ["/api/webrtc/signal", false],
    ["/api/auth/get-session", false],
    ["/_next/static/chunk.js", false],
    ["/robots.txt", false],
    ["/api/jedlik/timetable/classes", true],
    ["/api/jedlik/timetable/cards", true],
    ["/api/jedlik/hallmanagement/", true],
  ])("%s → %p", (path, matched) => {
    expect(pattern.test(path)).toBe(matched);
  });
});
