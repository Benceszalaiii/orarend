import { useEffect, useMemo, useRef, useState } from "react";
import { weekLetterOf } from "@/components/ma/day";
import { focusMondayKey, todayKey } from "@/components/timetable/shared";
import {
  groupQuestions,
  type SetupDay,
  setupQuestions,
} from "@/lib/customization";
import {
  forgetDualSchedule,
  loadDualSchedule,
  saveDualSchedule,
} from "@/lib/dual-schedule";
import { onPrefsChanged } from "@/lib/prefs-events";
import { sanitizeMergeList } from "@/lib/prefs-shared";
import {
  buildTimetableView,
  mondayOf,
  periodsOfDay,
  subjectStoreKey,
  type TimetableView,
} from "@/lib/timetable";
import { loadCachedWeek, saveCachedWeek } from "@/lib/timetable-cache";
import {
  loadLocalPreferences,
  saveLocalPreferences,
} from "@/lib/timetable-merge";
import { fetchWrappedYear } from "@/lib/wrapped-year";

function liveDays(view: TimetableView, upcoming: boolean): SetupDay[] {
  return view.days.map((d) => ({
    date: d.dateKey,
    dayOfWeek: d.dayOfWeek,
    week: weekLetterOf(view),
    periods: periodsOfDay(view, d),
    lessons: view.lessons.filter((l) => l.dayOfWeek === d.dayOfWeek),
    live: true,
    upcoming,
  }));
}

export function useDays(cls: string) {
  const [today] = useState(todayKey);
  const current = mondayOf(today);
  const focus = focusMondayKey(today);
  const [weeks, setWeeks] = useState<Map<string, SetupDay[]>>(new Map());
  const [past, setPast] = useState<SetupDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    void attempt;
    const controller = new AbortController();
    const { signal } = controller;
    const store = subjectStoreKey("class", cls);
    setFailed(false);
    // The timetable moves to Monday on weekends. Wrapped still reads this week.
    for (const start of new Set([current, focus])) {
      const cached = loadCachedWeek(store, start);
      const apply = (view: TimetableView) =>
        setWeeks((old) =>
          new Map(old).set(start, liveDays(view, start !== current)),
        );
      if (cached) apply(cached.view);
      buildTimetableView({ kind: "class", userClass: cls, weekStart: start })
        .then((view) => {
          if (signal.aborted) return;
          if (!view.ok || view.subject?.short !== cls) throw Error();
          saveCachedWeek(store, start, view);
          apply(view);
        })
        .catch(() => {
          if (!signal.aborted && !cached) setFailed(true);
        });
    }
    fetchWrappedYear(cls, signal)
      .then((year) => {
        if (!signal.aborted)
          setPast(year?.days.filter((d) => d.date <= today) ?? []);
      })
      .catch(() => {
        if (!signal.aborted) setPast([]);
      });
    return () => controller.abort();
  }, [cls, attempt, current, focus, today]);
  const days = useMemo(() => {
    const live = [...new Set([current, focus])].flatMap(
      (start) => weeks.get(start) ?? [],
    );
    const dates = new Set(live.map((d) => d.date));
    return [...live, ...(past ?? []).filter((d) => !dates.has(d.date))];
  }, [weeks, past, current, focus]);
  return {
    days,
    loading:
      !failed && (!weeks.has(current) || !weeks.has(focus) || past === null),
    failed,
    retry: () => setAttempt((a) => a + 1),
  };
}

function read(cls: string) {
  return {
    prefs: loadLocalPreferences(cls),
    dual: loadDualSchedule(cls),
    automatic: new Set<string>(),
  };
}

type Settings = ReturnType<typeof read>;
function same(a: Settings, b: Settings) {
  return (
    JSON.stringify([a.prefs, a.dual]) === JSON.stringify([b.prefs, b.dual])
  );
}

// Mounted with key={cls}. Undo belongs to one class and expires on an
// external edit, so it cannot overwrite another tab or account sync.
export function useSetup(cls: string, days: SetupDay[]) {
  const [settings, setSettings] = useState(() => read(cls));
  const [history, setHistory] = useState<Settings[]>([]);
  const [error, setError] = useState("");
  const writing = useRef(false);
  useEffect(() => {
    const refresh = () => {
      if (writing.current) return;
      const latest = read(cls);
      if (same(settings, latest)) return;
      setSettings(latest);
      setHistory([]);
    };
    refresh();
    return onPrefsChanged(refresh);
  }, [cls, settings]);
  const groups = useMemo(
    () => groupQuestions(setupQuestions(days, settings.prefs, settings.dual)),
    [days, settings],
  );

  function update(change: Partial<Settings>, undo = false) {
    const next = { ...settings, ...change };
    const latest = read(cls);
    if (!same(latest, settings)) {
      setSettings(latest);
      setHistory([]);
      setError("A beállítások közben megváltoztak. Válassz újra.");
      return;
    }
    if (same(next, settings)) return;
    if (
      next.prefs !== settings.prefs &&
      sanitizeMergeList(next.prefs).length !== next.prefs.length
    ) {
      setError(
        "Nem fér el több választás. Az órarend Összevonások menüjében törölheted a régi döntéseket.",
      );
      return;
    }
    writing.current = true;
    if (next.prefs !== settings.prefs) saveLocalPreferences(cls, next.prefs);
    if (next.dual !== settings.dual) {
      if (next.dual) saveDualSchedule(cls, next.dual);
      else forgetDualSchedule(cls);
    }
    writing.current = false;
    if (!same(read(cls), next)) {
      setError("Nem sikerült menteni a módosítást ezen az eszközön.");
      return;
    }
    setError("");
    setHistory((h) => (undo ? h.slice(0, -1) : [...h, settings]));
    setSettings(next);
  }
  const prev = history.at(-1);
  return {
    settings,
    groups,
    update,
    error,
    undo: prev ? () => update(prev, true) : null,
  };
}
