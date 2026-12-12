import { type DualSchedule, dualStatusFor } from "./dual-schedule";
import { isMiscLesson } from "./misc-lesson";
import {
  type ClusterChoice,
  type ConflictCluster,
  chosenIdentities,
  clusterKeyOf,
  isHidePreference,
  type MergePreference,
  prettyGroup,
  resolveDay,
  suppressedIdentities,
  upsertPreference,
} from "./timetable-merge";
import { wrappedSubjectName, wrappedTeacherName } from "./wrapped-labels";
import type { WrappedYearDay } from "./wrapped-year";

export type SetupDay = WrappedYearDay & { live?: boolean; upcoming?: boolean };

export type Question = {
  key: string;
  title: string;
  answers: { key: string; label: string; workshop?: string }[];
  selected: string | undefined;
  shortcut: Shortcut | null;
  current: boolean;
  required: boolean;
};

type Shortcut = {
  family: "ab" | "track" | "language";
  sides: [string, string];
  keys: [string, string];
};

function branch({ lesson: l }: ClusterChoice["options"][number]) {
  const group = prettyGroup(l.group);
  const isLanguage =
    /^(ang|ném|német|szang|cc)$/i.test(l.subjectShort) ||
    /angol|német|nyelv/i.test(l.subject);
  if (isLanguage && /^(angol|német) nyelv( [12])?$/i.test(group))
    return { family: "language" as const, label: group };
  const language = /^idegennyelvi csoport (.+)$/i.exec(group);
  if (isLanguage && language)
    return {
      family: "language" as const,
      label: language[1].replace(/,\s*/g, " · "),
    };
  // Even when the school uses A/B labels for these, they are separate decisions.
  if (
    isLanguage ||
    /^mat$/i.test(l.subjectShort) ||
    /angol|német|nyelv|matematika/i.test(`${l.subject} ${group}`)
  )
    return null;
  const ab = /^([AB]) csoport(?: - (?:iskolai|vállalati) hét)?$/i.exec(group);
  if (ab)
    return { family: "ab" as const, label: `${ab[1].toUpperCase()} csoport` };
  if (/^informatikai rendszerüzemeltető(?: - |$)/i.test(group))
    return { family: "track" as const, label: "Üzemeltető" };
  if (/^szoftverfejlesztő(?: - |$)/i.test(group))
    return { family: "track" as const, label: "Szoftverfejlesztő" };
  return null;
}

function shortcut(choices: ClusterChoice[]): Shortcut | null {
  const pairs = new Map<string, string[]>();
  const first = branch(choices[0].options[0]);
  if (!first) return null;
  for (const choice of choices) {
    const labels = new Set<string>();
    for (const o of choice.options) {
      const side = branch(o);
      if (!side || side.family !== first.family) return null;
      labels.add(side.label);
      if (!pairs.has(side.label)) pairs.set(side.label, []);
    }
    // Mixed combinations stay selectable manually. Never guess between two
    // different valid schedules on the same side.
    if (labels.size === 1) pairs.get([...labels][0])?.push(choice.key);
  }
  const entries = [...pairs.entries()].sort(([a], [b]) =>
    a.localeCompare(b, "hu"),
  );
  if (entries.length !== 2 || entries.some(([, ks]) => ks.length !== 1))
    return null;
  const [[a, [ka]], [b, [kb]]] = entries;
  return { family: first.family, sides: [a, b], keys: [ka, kb] };
}

function labels(choices: ClusterChoice[]) {
  const options = choices.flatMap((c) => c.options);
  const subjects = [
    ...new Set(options.map((o) => wrappedSubjectName(o.lesson.subject))),
  ];
  const workshops = choices.every(
    (c) =>
      c.options.length === 1 &&
      /^\d+\. csoport$/i.test(prettyGroup(c.options[0].lesson.group)),
  );
  const baseNames = new Set(subjects.map((s) => s.replace(/ \d+$/, "")));
  const title =
    workshops && baseNames.size === 1
      ? [...baseNames][0]
      : subjects.length === 1
        ? subjects[0]
        : [...new Set(options.map((o) => o.lesson.subjectShort))].join(" / ");
  const teacher = (o: (typeof options)[number]) =>
    wrappedTeacherName(o.lesson.teacherShort || o.lesson.teacher);
  const labels = choices.map((c) =>
    c.options
      .map((o) =>
        [subjects.length > 1 ? o.lesson.subjectShort : "", teacher(o)]
          .filter(Boolean)
          .join(" "),
      )
      .join(" + "),
  );
  return {
    title,
    answers: choices.map((c, i) => {
      const group = c.options
        .map((o) => prettyGroup(o.lesson.group))
        .join(" + ");
      if (workshops)
        return { key: c.key, label: teacher(c.options[0]), workshop: group };
      const ambiguous = labels.filter((l) => l === labels[i]).length > 1;
      return {
        key: c.key,
        label: !labels[i]
          ? group
          : ambiguous
            ? `${group} · ${labels[i]}`
            : labels[i],
      };
    }),
  };
}

// Use the same keys as the timetable. Live conflicts take precedence over
// recurring historical ones. Duplicate periods do not count as separate days.
export function setupQuestions(
  days: SetupDay[],
  prefs: MergePreference[],
  dual: DualSchedule | null,
): Question[] {
  const entries = new Map<
    string,
    { cluster: ConflictCluster; dates: Set<string>; day: SetupDay }
  >();
  const hidden = suppressedIdentities(prefs.filter(isHidePreference));
  const suppressed = suppressedIdentities(prefs);
  const saved = new Map(prefs.map((p) => [p.clusterKey, p.chosen]));
  for (const day of days) {
    if (dualStatusFor(dual, day.dayOfWeek, day.week) === "dual") continue;
    const lessons = day.lessons.filter((l) => !isMiscLesson(l));
    for (const cluster of resolveDay(lessons, [], day.periods).conflicts) {
      const entry = entries.get(cluster.key) ?? {
        cluster,
        dates: new Set<string>(),
        day,
      };
      entry.dates.add(day.date);
      if (day.live && (!entry.day.live || !day.upcoming)) {
        entry.day = day;
        entry.cluster = cluster;
      }
      entries.set(cluster.key, entry);
    }
  }
  const questions: Question[] = [];
  for (const [key, { cluster, day, dates }] of entries) {
    const current = !!day.live;
    if (!current && dates.size < 2) continue;
    let choices = cluster.choices;
    let selected = saved.get(key);
    if (!selected) {
      const visible = cluster.visible.filter((id) => !suppressed.has(id));
      if (visible.length !== cluster.visible.length) {
        // Removing an identity can change maximal combinations, not just their count.
        const remaining = resolveDay(
          day.lessons.filter((l) => !isMiscLesson(l)),
          prefs,
          day.periods,
        ).conflicts.find((c) => c.key === key);
        if (remaining) choices = remaining.choices;
        else {
          selected = clusterKeyOf(visible);
          if (
            !choices.some((c) => c.key === selected) ||
            cluster.visible.some((id) => hidden.has(id))
          )
            continue;
        }
      }
    }
    if (!choices.some((c) => c.key === selected) && selected) continue;
    const quick = shortcut(choices);
    if (quick) {
      const order = (key: string) =>
        key === quick.keys[0] ? 0 : key === quick.keys[1] ? 1 : 2;
      choices = [...choices].sort((a, b) => order(a.key) - order(b.key));
    }
    questions.push({
      key,
      ...labels(choices),
      selected,
      current,
      shortcut: quick,
      required: current && !day.upcoming,
    });
  }
  return questions.sort((a, b) => Number(b.current) - Number(a.current));
}

export function groupQuestions(questions: Question[]) {
  const groups = new Map<string, Question[]>();
  for (const q of questions) {
    const s = q.shortcut;
    const id = s ? JSON.stringify([s.family, ...s.sides]) : q.key;
    const group = groups.get(id) ?? [];
    group.push(q);
    groups.set(id, group);
  }
  const priority = (group: Question[]) => {
    const family = group[0].shortcut?.family;
    if (family === "ab" || family === "track") return 0;
    if (family === "language") return 1;
    return 2;
  };
  return [...groups.values()].sort((a, b) => priority(a) - priority(b));
}

// A shortcut can replace its own previous answers during this visit. Explicit
// choices, including hides and manual corrections, always take precedence.
export function applyShortcut(
  group: Question[],
  side: 0 | 1,
  prefs: MergePreference[],
  automatic: Set<string>,
) {
  const fixed = prefs.filter((p) => !automatic.has(p.clusterKey));
  const protectedKeys = new Set(fixed.map((p) => p.clusterKey));
  const keep = new Set(fixed.flatMap((p) => chosenIdentities(p.chosen)));
  const hidden = suppressedIdentities(fixed);
  const nextAuto = new Set(automatic);
  let next = prefs;
  for (const q of group) {
    const answer = q.shortcut?.keys[side];
    if (!answer || protectedKeys.has(q.key) || q.selected === answer) continue;
    const chosen = new Set(chosenIdentities(answer));
    if (
      [...chosen].some((id) => hidden.has(id)) ||
      chosenIdentities(q.key).some((id) => keep.has(id) && !chosen.has(id))
    )
      continue;
    next = upsertPreference(next, { clusterKey: q.key, chosen: answer });
    nextAuto.add(q.key);
  }
  return next === prefs ? null : { prefs: next, automatic: nextAuto };
}
