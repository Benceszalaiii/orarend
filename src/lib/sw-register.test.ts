import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { installBrowser, uninstallBrowser } from "@/test/browser";
import {
  CHECK_BUILD_MESSAGE,
  FRESH_PAGE_MS,
  isNewBuildMessage,
  NEW_BUILD_MESSAGE,
  registerWorker,
  shouldReloadForNewBuild,
  supportsWorker,
} from "./sw-register";

afterEach(uninstallBrowser);

describe("sw-register", () => {
  test("service worker nélkül: nem támogatott, null", async () => {
    installBrowser();
    expect(supportsWorker()).toBe(false);
    expect(await registerWorker()).toBeNull();
  });

  test("a gyökérre regisztrál, gyorsítótár nélküli frissítéssel", async () => {
    const b = installBrowser();
    const calls: unknown[][] = [];
    const registration = { scope: "/" };
    b.navigator.serviceWorker = {
      register: async (...args: unknown[]) => {
        calls.push(args);
        return registration;
      },
    };
    expect(supportsWorker()).toBe(true);
    expect(await registerWorker()).toBe(registration as never);
    //* Tesztben nem production a NODE_ENV: a fejlesztői változat megy.
    expect(calls).toEqual([
      ["/sw.js?dev=1", { scope: "/", updateViaCache: "none" }],
    ]);
  });

  test("elbukott regisztráció: null", async () => {
    const b = installBrowser();
    b.navigator.serviceWorker = {
      register: async () => {
        throw new Error("SecurityError");
      },
    };
    expect(await registerWorker()).toBeNull();
  });
});

describe("új kiadás a mentett váz alatt", () => {
  test("a worker és a lap ugyanazokat az üzeneteket ismeri", () => {
    //! A `sw.js` nem tud importálni — ha a két szöveg elcsúszik, a lap soha
    //! nem tudja meg, hogy régi buildet mutat.
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain(`const NEW_BUILD_MESSAGE = "${NEW_BUILD_MESSAGE}";`);
    expect(sw).toContain(
      `const CHECK_BUILD_MESSAGE = "${CHECK_BUILD_MESSAGE}";`,
    );
  });

  test("csak a saját üzenetét ismeri fel", () => {
    expect(isNewBuildMessage({ type: NEW_BUILD_MESSAGE, build: "x" })).toBe(
      true,
    );
    expect(isNewBuildMessage({ type: "valami-más" })).toBe(false);
    expect(isNewBuildMessage(NEW_BUILD_MESSAGE)).toBe(false);
    expect(isNewBuildMessage(null)).toBe(false);
  });

  test("a friss, érintetlen lapot újratölti", () => {
    expect(shouldReloadForNewBuild(800, false)).toBe(true);
  });

  test("akihez már hozzányúltak, azt nem", () => {
    expect(shouldReloadForNewBuild(800, true)).toBe(false);
  });

  test("a régóta nyitott lapot sem", () => {
    expect(shouldReloadForNewBuild(FRESH_PAGE_MS, false)).toBe(false);
  });
});
