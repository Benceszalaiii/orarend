"use client";

import { useEffect, useState } from "react";
import { todayKey } from "@/components/timetable/shared";
import { loadDualSchedule } from "@/lib/dual-schedule";
import { onPrefsChanged } from "@/lib/prefs-events";
import { loadCachedClass, mondayOf, subjectStoreKey } from "@/lib/timetable";
import { loadCachedWeek } from "@/lib/timetable-cache";
import { loadLocalPreferences } from "@/lib/timetable-merge";
import { usageSchoolYear } from "@/lib/usage-day";
import { gateFromWeek } from "./gate";

//* ---------------------------------------------------------------------------
//* „KÉSZ A WRAPPEDED" — a jelzés a menü gombján (telefonon)
//* ---------------------------------------------------------------------------
//! CSAK AKKOR SZÓL, HA A KAPU NYITVA VAN. Amíg egyetlen csoportbontás is
//! eldöntetlen, a Wrapped zárva van — arra hívni a diákot hazugság lenne.
//! Ugyanaz a kapu (`gateFromWeek`), mint a `/wrapped` lapé.
//*
//! NEM KÉR LE SEMMIT. A naptár épp most mentette el a hetet a készülékre; a
//! jelzés abból olvas, így nem indít második lekérést minden megnyitáskor.
//*
//! EGYSZER SZÓL. Ha a diák megnyitotta a `/wrapped`-et, a jelzés eltűnik
//! (`markWrappedSeen`), és csak a következő tanévben jön vissza.
const SEEN_KEY = "orarend:wrapped-seen:v1";

export function markWrappedSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, usageSchoolYear());
  } catch {
    //* Privát mód: a jelzés legfeljebb újra megjelenik.
  }
}

function seen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === usageSchoolYear();
  } catch {
    return false;
  }
}

export function useWrappedNudge(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);
  const [epoch, setEpoch] = useState(0);
  useEffect(() => onPrefsChanged(() => setEpoch((n) => n + 1)), []);

  useEffect(() => {
    void epoch;
    if (!enabled || seen()) {
      setReady(false);
      return;
    }
    const cls = loadCachedClass();
    const week = cls
      ? loadCachedWeek(subjectStoreKey("class", cls), mondayOf(todayKey()))
      : null;
    if (!cls || !week) {
      setReady(false);
      return;
    }
    const gate = gateFromWeek(
      cls,
      week.view,
      loadLocalPreferences(cls),
      loadDualSchedule(cls),
    );
    setReady(gate.state === "open");
  }, [enabled, epoch]);

  return ready;
}
