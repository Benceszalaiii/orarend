"use client";

import { useSyncExternalStore } from "react";
import type { authClient as AuthClient } from "./auth-client";
import { hasAuthHint } from "./auth-hint";
import { clearStoredPreset, storedPresetSlug } from "./theme-preset-local";

//! ═══════════════════════════════════════════════════════════════════════════
//! A MUNKAMENET OLVASÁSA — A BELÉPÉS KÓDJA NÉLKÜL (JDLK-77)
//! ═══════════════════════════════════════════════════════════════════════════
//! A `useSession` eddig a Better Auth kliensből jött, és két árat fizetett
//! MINDEN látogató, az is, aki sosem lép be:
//*
//!   1. a kliens kódja (passkey, WebAuthn, a fetch-réteg) a közös csomagban
//!      ült — ~20 kB tömörítve minden lap első betöltésén;
//!   2. minden oldalbetöltés kérdezett egyet a szervertől
//!      (`/api/auth/get-session`) — egy függvényhívás a Vercelen.
//*
//! MOST A JELZŐSÜTI DÖNT (`auth-hint.ts`). Ha nincs, a válasz azonnal
//! „nincs belépve": se kérés, se letöltés. Ha van, a kliens lustán betöltődik,
//! és ugyanazt a munkamenet-atomot figyeljük, amit a Better Auth maga frissít
//! (belépés, kilépés, másik fül).
//*
//! AZ ÁTMENET: aki a jelző BEVEZETÉSE ELŐTT lépett be, annál még nincs jelző.
//! Ezért minden eszköz EGYSZER megkérdezi a szervert akkor is
//! (`PROBE_KEY`); ha van munkamenet, a szerver válasza magával hozza a
//! jelzőt, és onnantól a rendes út érvényes.
//! ═══════════════════════════════════════════════════════════════════════════

type Client = typeof AuthClient;
export type Session = Client["$Infer"]["Session"];

export type SessionState = {
  data: Session | null;
  isPending: boolean;
};

const PENDING: SessionState = { data: null, isPending: true };
const SIGNED_OUT: SessionState = { data: null, isPending: false };

const PROBE_KEY = "orarend:auth-probe:v1";

function probed(): boolean {
  try {
    return window.localStorage.getItem(PROBE_KEY) === "1";
  } catch {
    //* Tiltott tároló: nincs mit megjegyezni, tehát a jelzőre hagyatkozunk.
    return true;
  }
}

function markProbed(): void {
  try {
    window.localStorage.setItem(PROBE_KEY, "1");
  } catch {
    //* Lásd fent.
  }
}

/**
 * A következő oldalbetöltés kérdezzen rá újra, jelzőtől függetlenül. A
 * külső átirányítással járó belépés (Google) előtt hívandó: a visszatérés egy
 * friss lapbetöltés, és ha a jelző valamiért nem érkezne meg, ne ragadjon a
 * lap „kilépett" állapotban.
 */
export function forgetSessionProbe(): void {
  try {
    window.localStorage.removeItem(PROBE_KEY);
  } catch {
    //* Lásd fent.
  }
}

let state: SessionState = PENDING;
let started = false;
let attached: Client | null = null;
const listeners = new Set<() => void>();

function publish(next: SessionState): void {
  if (next.data === state.data && next.isPending === state.isPending) return;
  state = next;
  for (const listener of listeners) listener();
}

//! A PRESET A FIÓKHOZ TARTOZIK. Ha kiderül, hogy nincs munkamenet (kilépett
//! egy másik eszközön, lejárt), a tárolt preset sem maradhat a lapon.
function settleSignedOut(): void {
  if (storedPresetSlug()) clearStoredPreset();
  publish(SIGNED_OUT);
}

/**
 * A Better Auth kliens bekötése. Az `auth-client.ts` maga hívja, amint
 * betöltődik — így ha a lap a belépés kódját amúgy is behúzta (a `/belepes`, a
 * fiókmenü), a belépés UTÁN is ugyanabból az atomból olvasunk, és a sáv
 * újratöltés nélkül vált át.
 */
export function attachSessionClient(client: Client): void {
  if (attached) return;
  attached = client;
  client.$store.atoms.session.subscribe((value) => {
    if (value.isPending && !value.data) {
      publish(PENDING);
      return;
    }
    markProbed();
    if (value.data) publish({ data: value.data as Session, isPending: false });
    else if (!value.isPending) settleSignedOut();
  });
}

function start(): void {
  if (started) return;
  started = true;
  if (!hasAuthHint() && probed()) {
    settleSignedOut();
    return;
  }
  void import("./auth-client").catch(() => settleSignedOut());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

/**
 * A munkamenet, a Better Auth `useSession` alakjában (`data`, `isPending`).
 * Szerveren és a hidratáláskor mindig „függőben": a statikus HTML senkiről
 * nem tud semmit.
 */
export function useSession(): SessionState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => PENDING,
  );
}
