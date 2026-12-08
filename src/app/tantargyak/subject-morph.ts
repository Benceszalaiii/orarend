"use client";

import { flushSync } from "react-dom";
import { supportsViewTransition } from "@/components/timetable/view-transition";

//* ---------------------------------------------------------------------------
//* A TANTÁRGY ÁTÚSZÁSA — LISTASORBÓL CÍM, CÍMBŐL LISTASOR
//* ---------------------------------------------------------------------------
//! A NEVEKET MI RAKJUK FEL, ÉS CSAK AZ ÁTMENET IDEJÉRE. Egy `view-transition-
//! name` egyszerre csak egy elemen állhat, különben az egész átmenet elhal.
//! Széles kijelzőn a lista és az előző tárgy részlete EGYSZERRE látszik:
//! ha a cím állandóan viselné a nevet, a régi cím és a koppintott sor
//! ütközne. Ezért a forrás (a régi DOM-on) és a cél (az új DOM-on) csak a
//! visszahívás két oldalán kapja meg, és a végén mindkettőről lekerül.
//*
//! A React NEM tud róla. Ha a nevet `style` propként adnánk, a React a
//! következő renderben nem írná vissza (a prop nem változott), és a kézzel
//! levett név némán eltűnne — ezért itt minden kézi, a DOM-on. Ugyanígy a
//! kijelölés gyűrűje (`data-morph="select"`) és a távozó részlet
//! (`data-morph="leave"`) is.

const PARTS = ["dot", "name"] as const;

type Transition = {
  finished: Promise<void>;
  ready?: Promise<void>;
  updateCallbackDone?: Promise<void>;
};
type DocumentWithVT = Document & {
  startViewTransition?: (callback: () => void) => Transition;
};

const noop = () => undefined;

//* Ami nem látszik, az nem forrás és nem cél — nincs doboza, amiből vagy
//* amibe úszni lehetne. Három eset:
//* - `display: none` alatt van (telefonon a rejtett oszlop);
//* - a lista SAJÁT görgetőjében kigördült a látható sávból: a pillanatkép
//*   nem vágódik a görgető szélén, a név a keresőmezőn át úszna be;
//* - az ablakon kívül van (lejjebb görgetett részlet címe).
function shown(el: Element | null): HTMLElement | null {
  if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) {
    return null;
  }
  const r = el.getBoundingClientRect();
  const box = el.closest("[data-subject-list]")?.getBoundingClientRect();
  const top = Math.max(0, box?.top ?? 0);
  const bottom = Math.min(window.innerHeight, box?.bottom ?? Infinity);
  return r.bottom > top && r.top < bottom ? el : null;
}

function rowOf(name: string): HTMLElement | null {
  return shown(
    document.querySelector(`[data-subject-row="${CSS.escape(name)}"]`),
  );
}

function detail(): HTMLElement | null {
  return shown(document.querySelector("[data-subject-detail]"));
}

function ring(): HTMLElement | null {
  return shown(document.querySelector('[data-morph="select"]'));
}

function label(scope: HTMLElement): void {
  for (const part of PARTS) {
    const el = scope.querySelector<HTMLElement>(`[data-morph="${part}"]`);
    if (el) el.style.viewTransitionName = `subj-${part}`;
  }
}

function clear(): void {
  for (const el of document.querySelectorAll<HTMLElement>("[data-morph]")) {
    el.style.viewTransitionName = "";
  }
}

//! A FÉLBESZAKÍTOTT ÁTMENET NEM TAKARÍTHAT A KÖVETKEZŐ UTÁN. Gyors koppintásnál
//! a második átmenet elvágja az elsőt, és az első `finished`-je CSAK EZUTÁN
//! teljesül — de még mielőtt a második a régi képet felvenné. Ha ilyenkor az
//! első is lesöpörné a neveket, a második már név nélkül fényképezne, és a
//! morf helyett sima áttűnés lenne. Ezért csak a legutóbbi takaríthat.
let current: Transition | null = null;

export function subjectMorph(options: {
  from: string | null;
  to: string | null;
  commit: () => void;
  //! A DOM IGAZÍTÁSA (görgetés) a pillanatkép ELŐTT — ugyanaz az ok, mint a
  //! heti rácsnál (`weekTransition`): utólag a nézet a régi helyén jelenne
  //! meg, aztán odébb rándulna.
  after?: () => void;
}): void {
  const { from, to, commit, after } = options;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as DocumentWithVT;
  if (reduce || from === to || !supportsViewTransition()) {
    flushSync(commit);
    after?.();
    return;
  }

  //* Egy még futó átmenet célnevei a mostani DOM-on ülnek. Ha a forrás
  //* melléjük kapná ugyanazt a nevet, a kettő ütközne, és az átmenet elhalna.
  clear();

  //* Nyitáskor a koppintott sor a forrás, csukáskor a részlet címe.
  const source = to ? rowOf(to) : detail();
  if (source) label(source);

  //! A KIJELÖLÉS GYŰRŰJE CSAK AKKOR ÚSZIK, HA A RÉGI HELYÉN LÁTSZOTT. Ha a
  //! régi sor kigördült a listából, a gyűrű a keresőmező fölött úszna be —
  //! akkor inkább az új soron jelenik meg, a lappal együtt.
  const fromRing = ring();
  if (fromRing) fromRing.style.viewTransitionName = "subj-select";

  //! TÁRGYVÁLTÁSKOR A RÉGI RÉSZLET ELLÉP. A gyökér 220 ms-os áttűnésében a
  //! régi cím a helyén maradna, és az új név pont rá érkezne: két cím
  //! egymáson. Saját csoportként gyorsan elhalványul (lásd `subj-leave`).
  const leaving = from && to ? detail() : null;
  if (leaving) leaving.style.viewTransitionName = "subj-leave";

  const transition = doc.startViewTransition?.(() => {
    flushSync(commit);
    after?.();
    clear();
    //* Cél csak akkor kell, ha volt forrás — különben a név a semmiből
    //* nőne ki, ami rosszabb, mint a sima áttűnés.
    const target = to ? detail() : from ? rowOf(from) : null;
    if (source && target) label(target);
    const toRing = fromRing ? ring() : null;
    if (toRing) toRing.style.viewTransitionName = "subj-select";
  });
  if (!transition) {
    clear();
    return;
  }
  current = transition;
  //* A félbeszakítás nem hiba: gyors koppintásnál a következő átmenet elvágja
  //* a futót (lásd a `view-transition.ts` hármas ígéretét).
  transition.ready?.catch(noop);
  transition.updateCallbackDone?.catch(noop);
  transition.finished.catch(noop).finally(() => {
    if (current !== transition) return;
    current = null;
    clear();
  });
}
