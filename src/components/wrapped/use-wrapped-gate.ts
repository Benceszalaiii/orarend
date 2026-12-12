"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { todayKey } from "@/components/timetable/shared";
import { loadDualSchedule } from "@/lib/dual-schedule";
import { onPrefsChanged } from "@/lib/prefs-events";
import {
  buildTimetableView,
  describeTimetableFailure,
  loadCachedClass,
  mondayOf,
  subjectStoreKey,
  type TimetableView,
} from "@/lib/timetable";
import { loadCachedWeek, saveCachedWeek } from "@/lib/timetable-cache";
import { loadLocalPreferences } from "@/lib/timetable-merge";
import { gateFromWeek, type WrappedGate } from "./gate";

//! A KAPU A DIÁK SAJÁT KÉSZÜLÉKÉN DŐL EL. Az osztály, a csoportbontás-döntések
//! és a duális beosztás mind `localStorage`-ban élnek (lásd PRODUCT.md), tehát
//! a szerver nem is tudná megmondani, ki nyithatja ki a Wrappedet. Ez nem
//! biztonsági zár, hanem egy ígéret: a számok a te órarendedből jönnek.
//!
//! A DÖNTÉS OLVASÁSA, NEM ÍRÁSA. A `useMergePreferences` visszaírná a
//! döntéseket; ez a lap csak néz, ezért közvetlenül a tárolót olvassa.
export function useWrappedGate(): { gate: WrappedGate; retry: () => void } {
  const [gate, setGate] = useState<WrappedGate>({ state: "loading" });
  const [epoch, setEpoch] = useState(0);
  const [view, setView] = useState<{ cls: string; view: TimetableView } | null>(
    null,
  );
  const pending = useRef<{
    key: string;
    request: Promise<TimetableView>;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cls = loadCachedClass();
    if (!cls) {
      setGate({ state: "no-class" });
      return;
    }
    const weekStart = mondayOf(todayKey());
    const storeKey = subjectStoreKey("class", cls);
    const local = loadCachedWeek(storeKey, weekStart);
    if (local) setView({ cls, view: local.view });

    //* A hatás újraindítása ugyanazt a kérést használja, az Újra gomb újat indít.
    const key = `${storeKey}|${weekStart}|${epoch}`;
    if (pending.current?.key !== key) {
      pending.current = {
        key,
        request: buildTimetableView({
          kind: "class",
          userClass: cls,
          weekStart,
        }),
      };
    }
    const { request } = pending.current;

    (async () => {
      try {
        const fresh = await request;
        if (cancelled) return;
        if (fresh.ok) {
          saveCachedWeek(storeKey, weekStart, fresh);
          setView({ cls, view: fresh });
        } else if (!local) {
          setGate({
            state: "error",
            error: fresh.error ?? describeTimetableFailure(null),
          });
        }
      } catch (err) {
        if (cancelled || local) return;
        setGate({ state: "error", error: describeTimetableFailure(err) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [epoch]);

  //* A döntés máshol (másik lapon, fiók-szinkronból) is megszülethet: a kapu
  //* ilyenkor újraszámol, a hét újbóli lekérése nélkül.
  const [prefsEpoch, setPrefsEpoch] = useState(0);
  useEffect(() => onPrefsChanged(() => setPrefsEpoch((n) => n + 1)), []);

  useEffect(() => {
    void prefsEpoch;
    if (!view) return;
    setGate(
      gateFromWeek(
        view.cls,
        view.view,
        loadLocalPreferences(view.cls),
        loadDualSchedule(view.cls),
      ),
    );
  }, [view, prefsEpoch]);

  const retry = useCallback(() => {
    setGate({ state: "loading" });
    setEpoch((n) => n + 1);
  }, []);

  return { gate, retry };
}
