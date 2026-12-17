import { describe, expect, test } from "bun:test";
import nextConfig, {
  DEFAULT_VIEW_ROUTE,
  LAST_VIEW_COOKIE_NAME,
  REMEMBERED_VIEWS,
} from "../next.config";
import { DEFAULT_VIEW, LAST_VIEW_COOKIE, VIEW_ROUTES } from "./lib/last-view";

//! ─── A `/` ÁTIRÁNYÍTÁSA A KONFIGURÁCIÓBAN ÉL (JDLK-77) ─────────────────────
//! A konfiguráció nem tölthet be alkalmazáskódot, ezért a süti nevét és a
//! nézeteket kézzel ismétli. Ez a teszt köti össze a kettőt: ha a
//! `lib/last-view.ts` új nézetet kap vagy a süti nevet vált, itt bukik el,
//! nem csendben az éles `/`-n.
describe("a `/` átirányítása", () => {
  test("a süti neve és az alapnézet ugyanaz, mint a last-view-ban", () => {
    expect(LAST_VIEW_COOKIE_NAME).toBe(LAST_VIEW_COOKIE);
    expect(DEFAULT_VIEW_ROUTE).toBe(DEFAULT_VIEW);
  });

  test("minden nem-alapértelmezett nézetre van szabály", () => {
    const others: string[] = VIEW_ROUTES.filter((r) => r !== DEFAULT_VIEW);
    const remembered: string[] = [...REMEMBERED_VIEWS];
    expect(remembered.sort()).toEqual(others.sort());
  });

  test("a szabályok sütire illesztenek, 307-tel, a végén az alapnézet", async () => {
    const rules = (await nextConfig.redirects?.()) ?? [];
    const root = rules.filter((rule) => rule.source === "/");
    expect(root.length).toBe(REMEMBERED_VIEWS.length + 1);
    for (const rule of root) expect(rule.permanent).toBe(false);

    const fallback = root.at(-1);
    expect(fallback?.destination).toBe(DEFAULT_VIEW);
    expect(fallback?.has).toBeUndefined();

    for (const view of REMEMBERED_VIEWS) {
      const rule = root.find((r) => r.destination === view);
      expect(rule?.has).toEqual([
        { type: "cookie", key: LAST_VIEW_COOKIE, value: view },
      ]);
    }
  });

  //! A CSUPASZ `/api/jedlik` NEM MEHET KI. A proxy kapuja csak a
  //! `/api/jedlik/…` alatti címekre fut; az átirányító sem foghat tágabbat.
  test("a Jedlikinfo-átirányító legalább egy szegmenst kér", async () => {
    const rewrites = await nextConfig.rewrites?.();
    const list = Array.isArray(rewrites) ? rewrites : [];
    const jedlik = list.find((r) => r.source.startsWith("/api/jedlik"));
    expect(jedlik?.source).toBe("/api/jedlik/:path+");
  });
});
