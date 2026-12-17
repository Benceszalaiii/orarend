//! `zod/mini`, NEM `zod` (JDLK-77). A beágyazott rács idegen oldalak
//! iframe-jében fut, és a teljes Zod egymaga ~50 kB volt a csomagjában. A
//! mini ugyanazt a szerződést ellenőrzi, csak láncolt metódusok helyett
//! függvényekkel. Az angol hibaszövegeket (`en`) kifejezetten betöltjük:
//! nélküle a befogadó `error` üzenete csak „Invalid input" lenne.
import { en } from "zod/locales";
import * as z from "zod/mini";
import { PALETTES, type Palette } from "./appearance";
import {
  EMBED_COLOR_MAX,
  EMBED_COLOR_PATTERN,
  EMBED_COLOR_TOKENS,
  EMBED_RADIUS_PATTERN,
  type EmbedColors,
  type EmbedColorToken,
} from "./embed-colors";
import { foldSearch } from "./subjects";
import {
  mondayOf,
  periodsOfDay,
  type TimetableDay,
  type TimetableLesson,
  type TimetableSubjectKind,
  type TimetableView,
} from "./timetable";

//! ═══════════════════════════════════════════════════════════════════════════
//! A BEÁGYAZÁS SZERZŐDÉSE — `/embed`
//! ═══════════════════════════════════════════════════════════════════════════
//! Egy MÁSIK oldal (a befogadó) iframe-be teszi a heti rácsot, és két úton
//! mondhatja meg, mit mutasson: a címben (kezdő állapot) és `postMessage`-dzsel
//! (élőben). Ez a modul a kettő közös nyelve: mit fogadunk el, milyen
//! korlátokkal, és hogyan kerülnek a befogadó óraváltozásai a rácsra.
//*
//! A BEFOGADÓ ADATA CSAK MEGJELENÍTÉS. Az óraváltozások ebben az iframe-ben
//! élnek és halnak: nem mennek szerverre, nem íródnak a látogató tárolójába, és
//! a rácson MEG IS VANNAK JELÖLVE („elmarad", „módosítva", „új"), hogy senki ne
//! higgye a Jedlikinfo adatának azt, amit egy idegen oldal írt bele.
//*
//! MINDEN, AMI KÍVÜLRŐL JÖN, IDEGEN. A cím és az üzenet is bárkié lehet, ezért
//! séma ellenőrzi, és korlát fogja meg a méretét — egy hibás üzenet nem dönti
//! le a rácsot, csak `error` választ kap.
//! ═══════════════════════════════════════════════════════════════════════════

//* Minden üzenet (be és ki) ezzel a jelöléssel jár — a befogadó lapján más
//* szkriptek is küldhetnek `postMessage`-et, azokat némán átengedjük.
export const EMBED_SOURCE = "jedlik-orarend";
export {
  EMBED_COLOR_TOKENS,
  type EmbedColors,
  type EmbedColorToken,
} from "./embed-colors";
export const EMBED_MAX_CHANGES = 200;
export const EMBED_MAX_MESSAGE_CHARS = 64 * 1024;
const TEXT_MAX = 120;

export const EMBED_THEMES = ["light", "dark", "auto"] as const;
export type EmbedTheme = (typeof EMBED_THEMES)[number];

const SUBJECT_KINDS = ["class", "teacher", "classroom"] as const;

//* A befogadó színeinek kulcsai és mintái: `embed-colors.ts`.
z.config(en());

const color = z
  .string()
  .check(
    z.trim(),
    z.maxLength(EMBED_COLOR_MAX),
    z.regex(
      EMBED_COLOR_PATTERN,
      "CSS-szín kell (hex, színfüggvény vagy transparent)",
    ),
  );

const colorsSchema = z.strictObject(
  Object.fromEntries(
    Object.keys(EMBED_COLOR_TOKENS).map((key) => [key, z.optional(color)]),
  ) as Record<EmbedColorToken, z.ZodMiniOptional<typeof color>>,
);

const radiusSchema = z
  .string()
  .check(
    z.trim(),
    z.regex(EMBED_RADIUS_PATTERN, "hossz kell (pl. 12px vagy 1rem)"),
  );

const paletteSchema = z.enum(PALETTES);

const text = z.string().check(z.trim(), z.minLength(1), z.maxLength(TEXT_MAX));
const optText = z.optional(z.string().check(z.trim(), z.maxLength(TEXT_MAX)));
const dateKey = z
  .string()
  .check(z.regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD kell"));
const clock = z
  .string()
  .check(z.regex(/^([01]?\d|2[0-3]):[0-5]\d$/, "HH:MM kell"));
const period = z.int().check(z.minimum(0), z.maximum(15));

//! MELYIK ÓRÁRÓL VAN SZÓ. A nap kötelező; az óra a csengetés SZÁMÁVAL
//! (`period`) vagy a kezdés idejével (`start`) adható meg. A tárgy a bontott
//! órán dönt: ugyanabban az időben két csoport ül két tárgyon. Ha se óra, se
//! időpont nincs megadva, a változás a nap MINDEN (a tárggyal szűrt) órájára
//! szól — így egy egész napos elmaradás egyetlen sor.
const matchSchema = z.object({
  date: dateKey,
  period: z.optional(period),
  start: z.optional(clock),
  subject: optText,
});

const changeSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("cancel"),
    match: matchSchema,
    note: optText,
  }),
  z.object({
    type: z.literal("update"),
    match: matchSchema,
    set: z.object({
      subject: optText,
      subjectShort: optText,
      teacher: optText,
      teacherShort: optText,
      room: optText,
    }),
    note: optText,
  }),
  z
    .object({
      type: z.literal("add"),
      date: dateKey,
      period: z.optional(period),
      start: z.optional(clock),
      end: z.optional(clock),
      subject: text,
      subjectShort: optText,
      teacher: optText,
      teacherShort: optText,
      room: optText,
      note: optText,
    })
    .check(
      z.refine((a) => a.period !== undefined || Boolean(a.start && a.end), {
        error: "Új órához `period` vagy `start` + `end` kell",
      }),
    ),
]);

export type EmbedChange = z.infer<typeof changeSchema>;

const changesSchema = z
  .array(changeSchema)
  .check(z.maxLength(EMBED_MAX_CHANGES));

const configPatchSchema = z
  .object({
    class: z.optional(text),
    teacher: z.optional(text),
    classroom: z.optional(text),
    week: z.optional(dateKey),
    theme: z.optional(z.enum(EMBED_THEMES)),
    toolbar: z.optional(z.boolean()),
    themePicker: z.optional(z.boolean()),
    changes: z.optional(changesSchema),
    colors: z.optional(colorsSchema),
    palette: z.optional(paletteSchema),
    radius: z.optional(radiusSchema),
  })
  .check(
    z.refine(
      (c) => SUBJECT_KINDS.filter((k) => c[k] !== undefined).length <= 1,
      {
        error:
          "Egyszerre csak egy alany adható meg (class / teacher / classroom)",
      },
    ),
  );

export type EmbedConfigPatch = z.infer<typeof configPatchSchema>;

const messageSchema = z.object({
  source: z.literal(EMBED_SOURCE),
  type: z.literal("set"),
  config: configPatchSchema,
});

export type EmbedSubject = { kind: TimetableSubjectKind; short: string };

export type EmbedConfig = {
  subject: EmbedSubject | null;
  /** A hét hétfője (`YYYY-MM-DD`); `null` = a mostani hét. */
  week: string | null;
  theme: EmbedTheme;
  toolbar: boolean;
  themePicker: boolean;
  /** A befogadó pontos eredete; `null` = bárki (a válasz `"*"`-ra megy). */
  origin: string | null;
  changes: EmbedChange[];
  /** A befogadó színei; üres = a lap saját színei. */
  colors: EmbedColors;
  /** A tantárgyszínek palettája; `null` = ami a látogatónál be van állítva. */
  palette: Palette | null;
  /** A lekerekítés alapja (`--radius`); `null` = a lap sajátja. */
  radius: string | null;
};

export const DEFAULT_EMBED_CONFIG: EmbedConfig = {
  subject: null,
  week: null,
  theme: "auto",
  toolbar: true,
  themePicker: true,
  origin: null,
  changes: [],
  colors: {},
  palette: null,
  radius: null,
};

function zodMessage(error: z.core.$ZodError): string {
  return error.issues
    .slice(0, 3)
    .map((i) =>
      i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message,
    )
    .join("; ");
}

//* `system` a lap saját neve ugyanerre — a befogadó bármelyiket írhatja.
export function parseEmbedTheme(
  value: string | null | undefined,
): EmbedTheme | null {
  const v = value?.trim().toLowerCase();
  if (v === "system") return "auto";
  return EMBED_THEMES.includes(v as EmbedTheme) ? (v as EmbedTheme) : null;
}

//* A beágyazás témája a lap saját témaneveire fordítva (`appearance.ts`).
export function appearanceThemeOf(
  theme: EmbedTheme,
): "light" | "dark" | "system" {
  return theme === "auto" ? "system" : theme;
}

function parseFlag(value: string | null): boolean | null {
  if (value === null) return null;
  const v = value.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no") return false;
  if (v === "1" || v === "true" || v === "yes" || v === "") return true;
  return null;
}

//! AZ EREDET PONTOSAN EGY EREDET. Út, lekérdezés vagy záró perjel nélkül —
//! a `postMessage` célja és a beérkező üzenet `origin`-je betűre ezzel kell
//! hogy egyezzen, különben a rögzítés csendben mindent elutasítana.
export function parseEmbedOrigin(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

//! ─── A CÍM: A KEZDŐ ÁLLAPOT ────────────────────────────────────────────────
//! Ugyanazok a nevek, mint a lap saját linkjeiben (`?class=13C`, lásd
//! `SUBJECT_URL_PARAM`) — egy megosztott órarend-link alanya így szó szerint
//! átvihető a beágyazásba. Ami hibás, az kimarad, és a hibalistába kerül: a
//! rács ettől még kirajzolódik a többi beállítással.
export function parseEmbedParams(params: URLSearchParams): {
  config: EmbedConfig;
  errors: string[];
} {
  const errors: string[] = [];
  const config: EmbedConfig = {
    ...DEFAULT_EMBED_CONFIG,
    changes: [],
    colors: {},
  };

  for (const kind of SUBJECT_KINDS) {
    const short = params.get(kind)?.trim();
    if (!short) continue;
    if (config.subject) {
      errors.push(
        "Egyszerre csak egy alany adható meg (class / teacher / classroom)",
      );
      break;
    }
    config.subject = { kind, short: short.slice(0, TEXT_MAX) };
  }

  const week = params.get("week")?.trim();
  if (week) {
    if (dateKey.safeParse(week).success) config.week = mondayOf(week);
    else errors.push("week: YYYY-MM-DD kell");
  }

  const theme = params.get("theme");
  if (theme !== null) {
    const parsed = parseEmbedTheme(theme);
    if (parsed) config.theme = parsed;
    else errors.push("theme: light, dark vagy auto");
  }

  const toolbar = parseFlag(params.get("toolbar"));
  if (toolbar !== null) config.toolbar = toolbar;
  const themePicker = parseFlag(params.get("themePicker"));
  if (themePicker !== null) config.themePicker = themePicker;

  const origin = params.get("origin");
  if (origin !== null) {
    config.origin = parseEmbedOrigin(origin);
    if (!config.origin)
      errors.push("origin: teljes eredet kell (https://pelda.hu)");
  }

  const rawChanges = params.get("changes");
  if (rawChanges) {
    let json: unknown;
    try {
      json = JSON.parse(rawChanges);
    } catch {
      errors.push("changes: érvénytelen JSON");
    }
    if (json !== undefined) {
      const parsed = changesSchema.safeParse(json);
      if (parsed.success) config.changes = parsed.data;
      else errors.push(`changes: ${zodMessage(parsed.error)}`);
    }
  }

  const rawColors = params.get("colors");
  if (rawColors) {
    let json: unknown;
    try {
      json = JSON.parse(rawColors);
    } catch {
      errors.push("colors: érvénytelen JSON");
    }
    if (json !== undefined) {
      const parsed = colorsSchema.safeParse(json);
      if (parsed.success) config.colors = parsed.data;
      else errors.push(`colors: ${zodMessage(parsed.error)}`);
    }
  }

  const palette = params.get("palette");
  if (palette !== null) {
    const parsed = paletteSchema.safeParse(palette.trim().toLowerCase());
    if (parsed.success) config.palette = parsed.data;
    else errors.push(`palette: ${PALETTES.join(", ")}`);
  }

  const radius = params.get("radius");
  if (radius !== null) {
    const parsed = radiusSchema.safeParse(radius);
    if (parsed.success) config.radius = parsed.data;
    else errors.push("radius: hossz kell (pl. 12px vagy 1rem)");
  }

  return { config, errors };
}

//! ─── AZ ÜZENET: ÉLŐ VEZÉRLÉS ───────────────────────────────────────────────
//! Három kimenet, és a különbség számít:
//!   • `null` — nem nekünk szól (más szkript üzenete a befogadó lapján):
//!     némán átengedjük, válasz nélkül;
//!   • `{ ok: false }` — nekünk szól, de hibás: `error` választ kap;
//!   • `{ ok: true }` — a beállítás változása.
export type EmbedMessageResult =
  | { ok: true; patch: EmbedConfigPatch }
  | { ok: false; error: string };

export function parseEmbedMessage(data: unknown): EmbedMessageResult | null {
  if (
    typeof data !== "object" ||
    data === null ||
    (data as { source?: unknown }).source !== EMBED_SOURCE
  ) {
    return null;
  }
  //! A MÉRETET A SÉMA ELŐTT NÉZZÜK. Egy több megabájtos tömb végigjárása már
  //! maga a kár — a korlát ott ér valamit, ahol még semmit nem dolgoztunk fel.
  let size = 0;
  try {
    size = JSON.stringify(data).length;
  } catch {
    return { ok: false, error: "Az üzenet nem alakítható JSON-ná" };
  }
  if (size > EMBED_MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      error: `Az üzenet túl nagy (legfeljebb ${EMBED_MAX_MESSAGE_CHARS} karakter)`,
    };
  }
  const parsed = messageSchema.safeParse(data);
  if (!parsed.success) return { ok: false, error: zodMessage(parsed.error) };
  return { ok: true, patch: parsed.data.config };
}

//* A változás rávezetése a beállításra. Az alany CSERÉLŐDIK (egyszerre egy
//* van), a változáslista szintén egészben — részleges összefésülés nincs, mert
//* abból nem derülne ki, mit akart a befogadó törölni.
export function mergeEmbedConfig(
  config: EmbedConfig,
  patch: EmbedConfigPatch,
): EmbedConfig {
  const next: EmbedConfig = { ...config };
  for (const kind of SUBJECT_KINDS) {
    const short = patch[kind];
    if (short) next.subject = { kind, short };
  }
  if (patch.week) next.week = mondayOf(patch.week);
  if (patch.theme) next.theme = patch.theme;
  if (patch.toolbar !== undefined) next.toolbar = patch.toolbar;
  if (patch.themePicker !== undefined) next.themePicker = patch.themePicker;
  if (patch.changes) next.changes = patch.changes;
  //* A színek is egészben cserélődnek: `{}` visszaadja a lap saját színeit.
  if (patch.colors) next.colors = patch.colors;
  if (patch.palette) next.palette = patch.palette;
  if (patch.radius) next.radius = patch.radius;
  return next;
}

//! ─── A VÁLTOZÁSOK A RÁCSON ─────────────────────────────────────────────────
//! A forrás heti nézetéből egy MÁSIK nézet lesz, a befogadó változásaival. A
//! bemenetet nem módosítjuk: a rács lapozáskor a nyers hetet kapja vissza, és
//! erre újra rá lehet húzni a (közben esetleg megváltozott) listát.
//*
//! MÁS HETRE SZÓLÓ VÁLTOZÁS NEM HIBA. A befogadó jellemzően a teljes listáját
//! küldi, a rács viszont egy hetet mutat — ami nem ebbe a hétbe esik, azt
//! csendben kihagyjuk. Hiba az, ami ERRE a hétre szól, mégsem talál órát: azt
//! jelentjük (`unmatched`), mert ott a befogadó adata és a forrás eltér.
export type EmbedLessonStatus = "cancelled" | "changed" | "added";

export function applyEmbedChanges(
  view: TimetableView,
  changes: EmbedChange[],
): { view: TimetableView; unmatched: number[] } {
  if (changes.length === 0) return { view, unmatched: [] };

  const lessons = [...view.lessons];
  const added: TimetableLesson[] = [];
  const unmatched: number[] = [];
  const dayOf = new Map(view.days.map((d) => [d.dateKey, d] as const));

  changes.forEach((change, index) => {
    if (change.type === "add") {
      const day = dayOf.get(change.date);
      if (!day) return;
      const span = addedSpan(view, day, change);
      if (!span) {
        unmatched.push(index);
        return;
      }
      added.push({
        key: `embed-add-${index}`,
        dateKey: day.dateKey,
        dayOfWeek: day.dayOfWeek,
        startMin: span.startMin,
        endMin: span.endMin,
        subject: change.subject,
        subjectShort: change.subjectShort ?? "",
        teacher: change.teacher ?? "",
        teacherShort: change.teacherShort ?? "",
        classShort: "",
        className: "",
        room: change.room ?? "",
        group: "",
        groupColumn: 0,
        groupCount: 1,
        wholeClass: true,
        week: day.week,
        moved: false,
        kind: "class",
        embed: { status: "added", note: change.note || undefined },
      });
      return;
    }

    const day = dayOf.get(change.match.date);
    if (!day) return;
    const at = matchStart(view, day, change.match);
    if (at === undefined) {
      unmatched.push(index);
      return;
    }
    const wanted = change.match.subject ? foldSearch(change.match.subject) : "";

    let hit = false;
    lessons.forEach((lesson, i) => {
      if (lesson.dateKey !== day.dateKey) return;
      if (at !== null && !(lesson.startMin <= at && at < lesson.endMin)) return;
      if (
        wanted &&
        foldSearch(lesson.subject) !== wanted &&
        foldSearch(lesson.subjectShort) !== wanted
      ) {
        return;
      }
      hit = true;
      const note = change.note || lesson.embed?.note;
      if (change.type === "cancel") {
        lessons[i] = { ...lesson, embed: { status: "cancelled", note } };
        return;
      }
      const set = Object.fromEntries(
        Object.entries(change.set).filter(([, v]) => v),
      ) as Partial<TimetableLesson>;
      lessons[i] = {
        ...lesson,
        ...set,
        //* Ha a tárgy neve változik, a régi rövid név ne maradjon a kártyán.
        ...(set.subject && !set.subjectShort ? { subjectShort: "" } : {}),
        ...(set.teacher && !set.teacherShort ? { teacherShort: "" } : {}),
        embed: { status: "changed", note },
      };
    });
    if (!hit) unmatched.push(index);
  });

  return { view: { ...view, lessons: [...lessons, ...added] }, unmatched };
}

//* `undefined` = a megadott óra nem létezik ezen a napon; `null` = nincs
//* időpont megadva, a nap minden órája számít.
function matchStart(
  view: TimetableView,
  day: TimetableDay,
  match: z.infer<typeof matchSchema>,
): number | null | undefined {
  if (match.start) return clockMin(match.start);
  if (match.period === undefined) return null;
  return periodsOfDay(view, day).find((p) => p.number === match.period)
    ?.startMin;
}

function addedSpan(
  view: TimetableView,
  day: TimetableDay,
  change: Extract<EmbedChange, { type: "add" }>,
): { startMin: number; endMin: number } | null {
  if (change.start && change.end) {
    const startMin = clockMin(change.start);
    const endMin = clockMin(change.end);
    return endMin > startMin ? { startMin, endMin } : null;
  }
  const p = periodsOfDay(view, day).find((x) => x.number === change.period);
  return p ? { startMin: p.startMin, endMin: p.endMin } : null;
}

function clockMin(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

function clockLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h < 10 ? "0" : ""}${h}:${m < 10 ? "0" : ""}${m}`;
}

//! ─── AMIT KIFELÉ ADUNK EGY ÓRÁRÓL ──────────────────────────────────────────
//! A `lesson-click` a befogadónak megy — ugyanazok a nyilvános mezők, mint a
//! `/api/orarend` válaszában, plusz a beágyazás saját jelölése. Belső kulcs
//! (összevonási azonosság, csoportoszlop) nem kerül ki: az a mi dolgunk.
export function publicEmbedLesson(run: {
  lesson: TimetableLesson;
  startMin: number;
  endMin: number;
  rooms: string[];
  lessonCount: number;
}) {
  const { lesson } = run;
  return {
    dateKey: lesson.dateKey,
    dayOfWeek: lesson.dayOfWeek,
    start: clockLabel(run.startMin),
    end: clockLabel(run.endMin),
    lessonCount: run.lessonCount,
    subject: lesson.subject,
    subjectShort: lesson.subjectShort,
    teacher: lesson.teacher,
    teacherShort: lesson.teacherShort,
    classShort: lesson.classShort,
    className: lesson.className,
    room: lesson.room,
    rooms: run.rooms,
    group: lesson.group,
    wholeClass: lesson.wholeClass,
    week: lesson.week,
    moved: lesson.moved,
    status: lesson.embed?.status ?? "normal",
    note: lesson.embed?.note ?? null,
  };
}

//* A kimenő üzenetek alakja — a `/docs` lap és az `embed.js` ugyanezt írja le.
export type EmbedOutgoing =
  | { type: "ready" }
  | {
      type: "view";
      kind: TimetableSubjectKind;
      subject: { short: string; name: string } | null;
      weekStart: string;
    }
  | { type: "resize"; height: number }
  | { type: "lesson-click"; lesson: ReturnType<typeof publicEmbedLesson> }
  | { type: "theme"; theme: EmbedTheme }
  | {
      type: "error";
      kind: "message" | "params" | "changes" | "subject";
      message: string;
    };
