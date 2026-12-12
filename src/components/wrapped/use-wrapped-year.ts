"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { dateToKey } from "@/components/timetable/shared";
import { loadDualSchedule } from "@/lib/dual-schedule";
import { onPrefsChanged } from "@/lib/prefs-events";
import { fetchTimetableTeachers } from "@/lib/timetable";
import { loadLocalPreferences } from "@/lib/timetable-merge";
import {
  computeWrapped,
  fetchWrappedYear,
  teacherNameMap,
  type WrappedResult,
  type WrappedYear,
} from "@/lib/wrapped-year";

//* ---------------------------------------------------------------------------
//* A DIÁK TANÉVE — a statikus osztályfájl + a készüléken tárolt döntések
//* ---------------------------------------------------------------------------
//! A FÁJL EGYSZER JÖN, A SZÁMOLÁS TÖBBSZÖR IS LEFUTHAT. Ha a diák egy másik
//! lapon (vagy fiók-szinkronból) dönt egy bontásról, a tanév újraszámolódik —
//! a fájl újbóli letöltése nélkül. A döntéseket csak OLVASSUK (lásd
//! `use-wrapped-gate.ts`): ez a lap semmit nem ír vissza.

export type WrappedYearState =
  | { state: "idle" }
  | { state: "loading" }
  //* Erre az osztályra nincs előre kiszámolt tanév (pl. új vagy nem rendes
  //* osztály) — ez nem hiba, hanem hiányzó adat.
  | { state: "missing" }
  | { state: "error" }
  | ({ state: "ready" } & WrappedResult);

export function useWrappedYear(classShort: string | null): {
  year: WrappedYearState;
  retry: () => void;
} {
  const [file, setFile] = useState<
    | { cls: string; status: "loading" | "missing" | "error" }
    | { cls: string; status: "ok"; year: WrappedYear }
    | null
  >(null);
  const [epoch, setEpoch] = useState(0);
  const [prefsEpoch, setPrefsEpoch] = useState(0);

  useEffect(() => {
    void epoch;
    if (!classShort) return;
    const controller = new AbortController();
    setFile({ cls: classShort, status: "loading" });
    fetchWrappedYear(classShort, controller.signal)
      .then((year) =>
        setFile(
          year
            ? { cls: classShort, status: "ok", year }
            : { cls: classShort, status: "missing" },
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setFile({ cls: classShort, status: "error" });
        }
      });
    return () => controller.abort();
  }, [classShort, epoch]);

  useEffect(() => onPrefsChanged(() => setPrefsEpoch((n) => n + 1)), []);

  //* A tanárok magyar sorrendű neve (lásd `computeWrapped`). Ha a lista nem
  //* jön meg, a fájlban tárolt név marad — a Wrapped attól még működik.
  const hasYear = file?.status === "ok" && file.cls === classShort;
  const [teacherNames, setTeacherNames] = useState<Map<string, string>>();
  useEffect(() => {
    if (!hasYear) return;
    let alive = true;
    fetchTimetableTeachers()
      .then(({ subjects }) => {
        if (alive && subjects.length) {
          startTransition(() => setTeacherNames(teacherNameMap(subjects)));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hasYear]);

  const result = useMemo(() => {
    void prefsEpoch;
    if (file?.status !== "ok" || file.cls !== classShort) return null;
    //! CSAK AMI MÁR MEGTÖRTÉNT. A fájl a félév végéig tart; a még el nem jött
    //! napok órái nem „leült" órák.
    return computeWrapped(
      file.year,
      loadLocalPreferences(file.cls),
      loadDualSchedule(file.cls),
      dateToKey(new Date()),
      teacherNames,
    );
  }, [classShort, file, prefsEpoch, teacherNames]);

  const retry = useCallback(() => setEpoch((n) => n + 1), []);

  let year: WrappedYearState = { state: "idle" };
  if (classShort && file?.cls === classShort) {
    if (file.status === "ok") {
      year = result ? { state: "ready", ...result } : { state: "loading" };
    } else {
      year = { state: file.status };
    }
  } else if (classShort) {
    year = { state: "loading" };
  }
  return { year, retry };
}
