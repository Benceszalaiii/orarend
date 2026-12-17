"use client";

import { lazy, Suspense, useEffect } from "react";
import type { CalendarProps } from "@/components/ui/calendar";

//! ─── A HÉTVÁLASZTÓ NAPTÁR NEM ÜL AZ ELSŐ BETÖLTÉSBEN (JDLK-77) ─────────────
//! A naptár (`react-day-picker` + a `date-fns` magyar nyelve) ~20 kB tömörítve,
//! és csak akkor rajzolódik, ha valaki kinyitja a hét menüjét. Statikus
//! importtal mégis a heti rács csomagjában ült, és minden diák első
//! betöltésén letöltődött — mielőtt egyetlen órát látott volna.
//*
//! MOST KÜLÖN DARAB, ÉS A BÖNGÉSZŐ ÜRESJÁRATÁBAN JÖN LE (`warmWeekCalendar`):
//! mire a menü kinyílik, jellemzően már itt van, de a rács első képét nem
//! tartja fel. Ha mégsem ért ide, a helye üresen áll egy pillanatig.
const load = () => import("./week-calendar");
const Inner = lazy(load);

let warmed = false;

/** Üresjáratban előre letölti a naptár darabját. Többször hívható. */
export function useWarmWeekCalendar(): void {
  useEffect(() => {
    if (warmed) return;
    warmed = true;
    const idle =
      window.requestIdleCallback ??
      ((run: () => void) => window.setTimeout(run, 1500));
    idle(() => void load());
  }, []);
}

export function WeekCalendar(props: CalendarProps) {
  return (
    <Suspense fallback={<div className="min-h-72 w-full" aria-hidden />}>
      <Inner {...props} />
    </Suspense>
  );
}
