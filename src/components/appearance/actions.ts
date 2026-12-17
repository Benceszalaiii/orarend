"use server";

import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { builtInPreset, builtInPresetList } from "@/lib/builtin-presets";
import prisma from "@/lib/prisma";
import {
  DEFAULT_PRESET,
  getThemePresets,
  getThemePreviewCss,
  isValidPresetSlug,
  type ThemePreset,
} from "@/lib/theme-presets";

//! ═══════════════════════════════════════════════════════════════════════════
//! A PRESET-VÁLASZTÓ SZERVEROLDALI FELE
//! ═══════════════════════════════════════════════════════════════════════════
//! A választó kliens (a lapban ül, a többi beállítás mellett), a preset-lista
//! és az előnézeti CSS viszont a szerveré — ezért kellenek ezek az akciók.
//! Mindegyik UGYANARRA a `getThemePresets()`-re megy, tehát ugyanaz a napi
//! adat-gyorsítótár szolgálja ki: presetenként egy külső kérés, nem
//! felhasználónként.
//!
//! MUNKAMENET-KAPU MINDHÁROMRA. Az olvasások azért, hogy a tweakcn felé menő
//! forgalmat ne lehessen belépés nélkül generálni; az írás azért, mert saját
//! sort módosít.
//! ═══════════════════════════════════════════════════════════════════════════

async function viewerId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}

/**
 * A belépett felhasználó jelenlegi presetje, üres sztringgel jelezve, hogy a
 * beépített palettán áll.
 *
 * //! A VÁLASZTÓ KLIENS, EZÉRT KELL EZ AZ AKCIÓ. A lapot a `StandingLine`
 * //! rendereli, ami `"use client"` — ott nem lehet közvetlenül adatbázist
 * //! olvasni. A lapra a festés előtti szkript teszi ki a tárolt presetet
 * //! (`lib/theme-preset-local.ts`); ez csak a KIJELÖLÉST mutatja meg.
 */
export async function getViewerPresetAction(): Promise<string> {
  const userId = await viewerId();
  if (!userId) return "";
  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { themePreset: true },
  });
  return me?.themePreset ?? "";
}

/**
 * A választható felületek listája: elöl a saját, beépítettek
 * (`lib/builtin-presets.ts`), utánuk a tweakcn-é. Az alapértelmezett
 * („Jedlik Info") NINCS benne — azt a hívó teszi elé.
 */
export async function getThemePresetsAction(): Promise<ThemePreset[]> {
  if (!(await viewerId())) return [];
  return [...builtInPresetList(), ...(await getThemePresets())];
}

/**
 * Egy preset előnézeti CSS-e a futásidejű váltáshoz.
 *
 * Üres sztring = „nincs mit alkalmazni": vagy a beépített paletta a kérés
 * (annak nincs felülírása), vagy nem sikerült feloldani. A hívó a kettőt a
 * slug alapján különbözteti meg — üres válasz NEM-alapértelmezett slugra hiba.
 */
export async function getThemePreviewCssAction(slug: string): Promise<string> {
  if (!(await viewerId())) return "";
  //! Ugyanaz az alaki ellenőrzés, mint a mentésnél: a slug gyorsítótár-címkébe kerül.
  if (!isValidPresetSlug(slug)) return "";
  return getThemePreviewCss(slug);
}

/**
 * A választott tweakcn preset mentése a felhasználóhoz.
 *
 * A `null`/`DEFAULT_PRESET` a beépített palettát jelenti.
 *
 * A visszatérési érték a mentett preset CSS-e (`""` a beépített palettánál):
 * a választó ezt teszi a böngésző tárolójába és a lapra (JDLK-77), egyetlen
 * körben.
 */
export async function setThemePresetAction(
  slug: string | null,
): Promise<string> {
  const userId = await viewerId();
  if (!userId) {
    throw new Error("Először jelentkezz be.");
  }

  //* Vissza az alapértelmezettre.
  if (!slug || slug === DEFAULT_PRESET) {
    await prisma.user.update({
      where: { id: userId },
      data: { themePreset: null },
    });
    return "";
  }

  //! KÉT LÉPCSŐS ELLENŐRZÉS, ÉS MINDKETTŐ KELL. Az alaki (`isValidPresetSlug`)
  //! azt zárja ki, hogy a slug URL-t vagy gyorsítótár-címkét tudjon törni; a
  //! regiszter-ellenőrzés azt, hogy csak LÉTEZŐ tweakcn preset kerülhessen az
  //! adatbázisba. Enélkül egy tetszőleges sztring is bekerülne, és minden
  //! oldalletöltésnél kimenne egy hiábavaló külső kérés a nevében.
  if (!isValidPresetSlug(slug)) {
    throw new Error("Ismeretlen paletta.");
  }

  //* A beépített felülethez nem kell a regiszter: a kódunkban él.
  if (!builtInPreset(slug)) {
    const presets = await getThemePresets();
    if (presets.length && !presets.some((p) => p.slug === slug)) {
      throw new Error("Ismeretlen paletta.");
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { themePreset: slug },
  });

  //! NINCS `revalidatePath`. A preset már nem a lap HTML-jében ül, hanem a
  //! böngészőben (`lib/theme-preset-local.ts`); a régi, layout-szintű
  //! érvénytelenítés ma MINDEN statikus lapot újragyártatna a CDN-en egyetlen
  //! diák palettaváltása miatt.
  return getThemePreviewCss(slug);
}
