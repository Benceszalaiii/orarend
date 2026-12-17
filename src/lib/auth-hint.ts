//! ─── A BELÉPÉS JELZŐSÜTIJE (JDLK-77) ───────────────────────────────────────
//! A szerver írja (`auth.ts`, `hooks.after`), a böngésző olvassa
//! (`session.ts`). Értéke `1`, más nincs benne: se azonosító, se név. Csak
//! annyit mond, hogy ezen az eszközön VALÓSZÍNŰLEG van munkamenet, tehát
//! érdemes megkérdezni a szervert. Ha nincs, a lap meg sem kérdezi — és a
//! belépés kódját le sem tölti.
//*
//! NEM HITELESÍT. A szerver sosem olvassa; a munkamenetet továbbra is a
//! `httpOnly` süti hordozza. Egy kézzel beírt jelző annyit ér el, hogy a
//! böngésző rákérdez, üreset kap, és a szerver törli.
export const AUTH_HINT_COOKIE = "orarend_auth_hint";

//* Ugyanannyi, mint a munkamenet élettartama (`auth.ts`, `session.expiresIn`);
//* minden sikeres munkamenet-lekérdezés megújítja.
export const AUTH_HINT_MAX_AGE = 60 * 60 * 24 * 30;

/** Van-e jelző a böngészőben. Szerveren mindig `false`. */
export function hasAuthHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${AUTH_HINT_COOKIE}=1`));
}
