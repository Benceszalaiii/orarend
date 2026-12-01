import { accentStyle } from "./accent";
import { appearanceScript, PALETTES } from "./appearance";
import { glanceClient } from "./glance-client";
import {
  groupHalf,
  periodsOfDay,
  type TimetableDay,
  type TimetablePeriod,
  type TimetableWeek,
} from "./timetable";
import {
  clusterKeyOf,
  groupLabel,
  lessonIdentity,
  overlapClusters,
  resolveDay,
} from "./timetable-merge";

//! ═══════════════════════════════════════════════════════════════════════════
//! /glance — AZ `/orarend` TELEFONOS NÉZETE, EGYETLEN NAPRA, GYORSAN
//! ═══════════════════════════════════════════════════════════════════════════
//! Egy Siri-parancs vagy az iOS Parancsok webnézete nyitja meg, pár
//! másodpercre. Ugyanaz, amit a diák a telefonján az `/orarend`-en lát — a
//! „most" sáv, a nap oszlopa az idősávval, a tantárgyszínű kártyák, az
//! összevonás gombja —, csak a mai napra, és mindaz nélkül, ami lassít: nincs
//! váltó, nincs napsáv, nincs lapozás, nincs részletlap, nincs fiók.
//*
//! A CÉL: AZ LCP LEGFELJEBB 1 MÁSODPERC. Ezért ez NEM React-lap:
//!   • a gyökér-layout minden lapra ráteszi a Tailwind teljes CSS-ét, két
//!     webfontot, a közleményeket, a szinkront és a service workert — ennek
//!     itt egyetlen darabja sem kell, és mind a kirajzolás útjában állna;
//!   • egy React-lap a csoportbontás-döntést (`localStorage`) csak a
//!     hidratálás UTÁN tudná alkalmazni — az első képkockán a másik csoport
//!     órája villanna fel.
//! Helyette egyetlen, magában teljes HTML-válasz: soron belüli CSS (a rács
//! saját tokenjei és szabályai, kézzel áthozva), rendszerbetű, kép nélkül, és
//! egy szinkron szkript (`glance-client.ts`), ami az első kirajzolás ELŐTT
//! feloldja a csoportbontást és kirajzolja a napot.
//*
//! A SZERVER A VÁZAT ÉS AZ ADATOT ADJA. A HTML-t a CDN percekig kiszolgálhatja
//! (`app/glance/route.ts`), a döntés pedig úgyis a böngészőben lakik — ezért a
//! kártyák, a sávok és a „most" a böngészőben készülnek; a szerver az idősávot
//! és a csengetési vonalakat rajzolja meg, a nap nyersanyagát pedig a `#gd`
//! JSON-ban adja át.
//! ═══════════════════════════════════════════════════════════════════════════

export const GLANCE_TIME_ZONE = "Europe/Budapest";

//* ---------------------------------------------------------------------------
//* AZ ADAT, AMIT A BÖNGÉSZŐ KAP
//* ---------------------------------------------------------------------------
//! TÖMÖR, MERT A LAP RÉSZE. Minden óra egy tömb, az azonosság egy index — egy
//! hétórás nap így pár száz bájt.
export type GlanceIdentity = {
  /** Az összevonás-döntések kulcsa (`lessonIdentity`) — a tárolóval közös. */
  id: string;
  /** Rövid tantárgynév — a kártya címe. */
  sub: string;
  /** Teljes tantárgynév — a „most" sávban és a választóban. */
  full: string;
  t: string;
  ts: string;
  /** A csoport rövid neve, ha az óra csak egy csoporté. */
  g: string;
  /** Melyik fél oszlop a csoporté (`groupHalf`); `null` = egész osztály. */
  half: 0 | 1 | null;
  /** A tantárgy színe, palettánként (`accentStyle`), soron belüli stílusként. */
  a: string;
};

export type GlanceData = {
  date: string;
  /** A döntések tárolókulcsa (`subjectStoreKey("class", …)` — az osztály jele). */
  store: string;
  dayName: string;
  /** Nincs ma nap a héten (hétvége): se rács, se óra. */
  noDay: boolean;
  teaching: boolean | null;
  /** A rács idő-tartománya — az `/orarend`-é: a HÉT órái és az 1–7. sáv. */
  start: number;
  end: number;
  /** A nap saját csengetése `[kezdet, vég]` — a blokkon belüli szünetekhez. */
  periods: [number, number][];
  ids: GlanceIdentity[];
  /** Órák: `[azonosság, kezdet, vég, terem, áthelyezve, átfedő csoport]`. */
  les: [number, number, number, string, 0 | 1, number][];
  /** Az átfedő csoportok, a `resolveDay` kulcsával. */
  cl: { key: string; ids: number[]; s: number; e: number }[];
  /** Az ütközések (feloldatlanul) és a választható kombinációik. */
  cf: { key: string; s: number; e: number; ids: number[]; ch: number[][] }[];
};

const BASELINE_FIRST = 1;
const BASELINE_LAST = 7;

function accentCss(seed: string): string {
  return Object.entries(accentStyle(seed) as Record<string, number>)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

//! A TARTOMÁNY A HÉTÉ, NEM A NAPÉ — PONTOSAN ÚGY, MINT AZ `/orarend`-EN
//! (`calendar.tsx`, `dayStart`/`dayEnd`). Így a mai oszlop ugyanakkora és
//! ugyanott áll, mint a rácson; egy rövid nap sem fújódik fel óriás kártyákra.
export function gridRange(week: Pick<TimetableWeek, "periods" | "lessons">): {
  start: number;
  end: number;
} {
  const baseline = week.periods.filter(
    (p) => p.number >= BASELINE_FIRST && p.number <= BASELINE_LAST,
  );
  const mins = week.lessons.flatMap((l) => [l.startMin, l.endMin]);
  if (mins.length) {
    mins.push(...baseline.flatMap((p) => [p.startMin, p.endMin]));
    return { start: Math.min(...mins) - 6, end: Math.max(...mins) + 6 };
  }
  const starts = week.periods.map((p) => p.startMin);
  const ends = week.periods.map((p) => p.endMin);
  return {
    start: (starts.length ? Math.min(...starts) : 8 * 60) - 8,
    end: (ends.length ? Math.max(...ends) : 15 * 60) + 8,
  };
}

export function buildGlanceData(
  week: Pick<TimetableWeek, "periods" | "lessons" | "subject">,
  day: TimetableDay | null,
  dateKey: string,
): GlanceData {
  const { start, end } = gridRange(week);
  const base: GlanceData = {
    date: dateKey,
    store: week.subject?.short ?? "",
    dayName: day?.name ?? "",
    noDay: !day,
    teaching: day?.teaching ?? null,
    start,
    end,
    periods: [],
    ids: [],
    les: [],
    cl: [],
    cf: [],
  };
  if (!day) return base;

  const dayPeriods = periodsOfDay(week, day);
  const lessons = week.lessons.filter((l) => l.dayOfWeek === day.dayOfWeek);

  const ids: GlanceIdentity[] = [];
  const indexOf = new Map<string, number>();
  for (const lesson of lessons) {
    const id = lessonIdentity(lesson);
    if (indexOf.has(id)) continue;
    indexOf.set(id, ids.length);
    const seed = lesson.subjectShort || lesson.subject;
    ids.push({
      id,
      sub: seed,
      full: lesson.subject || seed,
      t: lesson.teacher || lesson.teacherShort,
      ts: lesson.teacherShort || lesson.teacher,
      g: lesson.wholeClass
        ? ""
        : groupLabel(lesson.group, lesson.subject) || lesson.group,
      half: groupHalf(lesson),
      a: accentCss(seed),
    });
  }
  const at = (identity: string) => indexOf.get(identity) as number;

  //! A CSOPORTOK ÉS A KULCSAIK A `resolveDay` SAJÁT FÜGGVÉNYEIBŐL JÖNNEK. A
  //! böngésző ugyanazzal a kulccsal keres a tárolóban, amivel az `/orarend`
  //! írt bele — ha itt másképp állna össze, a döntés nem találna rá.
  const les: GlanceData["les"] = [];
  const cl: GlanceData["cl"] = [];
  for (const group of overlapClusters(lessons)) {
    const groupIds = [...new Set(group.map(lessonIdentity))];
    const ci = cl.length;
    cl.push({
      key: clusterKeyOf(groupIds),
      ids: groupIds.map(at),
      s: Math.min(...group.map((l) => l.startMin)),
      e: Math.max(...group.map((l) => l.endMin)),
    });
    for (const l of group) {
      les.push([
        at(lessonIdentity(l)),
        l.startMin,
        l.endMin,
        l.room,
        l.moved ? 1 : 0,
        ci,
      ]);
    }
  }

  //* Az ütközések és a választható kombinációik — döntések nélkül számolva;
  //* hogy melyik nyitott még, azt a böngésző dönti el a döntések ismeretében.
  const { conflicts } = resolveDay(lessons, [], dayPeriods);
  const cf: GlanceData["cf"] = conflicts.map((c) => ({
    key: c.key,
    s: c.startMin,
    e: c.endMin,
    ids: c.options.map((o) => at(o.identity)),
    ch: c.choices.map((choice) => choice.options.map((o) => at(o.identity))),
  }));

  return {
    ...base,
    periods: dayPeriods.map((p) => [p.startMin, p.endMin]),
    ids,
    les,
    cl,
    cf,
  };
}

//* ---------------------------------------------------------------------------
//* IDŐ — BUDAPESTEN
//* ---------------------------------------------------------------------------
//! A SZERVER UTC-BEN FUT. UTC szerint a magyar éjfél utáni első egy-két óra
//! még tegnap lenne — a napot ezért mindig a suli órája dönti el.
const nowFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: GLANCE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function budapestNow(date = new Date()): {
  dateKey: string;
  minutes: number;
} {
  const parts: Record<string, string> = {};
  for (const p of nowFormatter.formatToParts(date)) parts[p.type] = p.value;
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

const weekdayFormatter = new Intl.DateTimeFormat("hu-HU", {
  timeZone: "UTC",
  weekday: "long",
});

//* „Kedd · 12.01." — a napsáv alakja (nap neve, `HH.NN.`), egy sorban.
export function dateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const weekday = weekdayFormatter.format(new Date(Date.UTC(y, m - 1, d, 12)));
  return `${weekday.charAt(0).toLocaleUpperCase("hu")}${weekday.slice(1)} · ${dateKey.slice(5).replace("-", ".")}.`;
}

//* `08:00` — a rács saját alakja (`minLabel`), vezető nullával.
export function clockLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h < 10 ? "0" : ""}${h}:${m < 10 ? "0" : ""}${m}`;
}

//* ---------------------------------------------------------------------------
//* HTML
//* ---------------------------------------------------------------------------

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

//! MINDEN, AMI A FORRÁSBÓL VAGY A CÍMBŐL JÖN, ITT MEGY ÁT.
export function esc(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

//! A JSON A `<script>`-BEN SEM ZÁRHATJA LE A SZKRIPTET. Egy `</script>` a
//! tantárgy nevében különben kitörne belőle; a `<` kódolva ártalmatlan.
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

//! A PALETTA VÁLASZTÓJA — a `globals.css` azonos nevű blokkja. A kártya mind a
//! hat paletta fokát hordozza; a `<html>` `data-palette` attribútuma (a festés
//! előtti szkript írja, ugyanaz, mint a lap többi részén) dönti el, melyik szól.
const PALETTE_CSS = [
  ".a{--acc-h:var(--h-ciklus,210);--acc-c:var(--c-ciklus,1);--acc-l:var(--l-ciklus,0)}",
  ...PALETTES.map(
    (p) =>
      `[data-palette="${p}"] .a{--acc-h:var(--h-${p},210);--acc-c:var(--c-${p},1);--acc-l:var(--l-${p},0)}`,
  ),
].join("");

//! A RÁCS SAJÁT TOKENJEI ÉS SZABÁLYAI (`globals.css`, `calendar.tsx`,
//! `lesson-block.tsx`, `now-rail.tsx`, `merge-controls.tsx`), kézzel áthozva.
//! A teljes stíluslap ~100 kB lenne egy lapért, ami ebből ennyit használ. HA A
//! RÁCS KINÉZETE VÁLTOZIK, EZT IS IGAZÍTANI KELL.
const MIX = (v: string, p: number) =>
  `color-mix(in oklab,var(--${v}) ${p}%,transparent)`;
const CSS = `
:root{--background:oklch(1 0 0);--foreground:oklch(.1884 .0128 248.5103);--card:oklch(.9784 .0011 197.1387);--popover:oklch(1 0 0);--primary:oklch(.4691 .133 261.33);--primary-foreground:oklch(1 0 0);--muted:oklch(.9222 .0013 286.3737);--border:oklch(.9317 .0118 231.6594);--brand:oklch(.565 .22 27.5);--brand-foreground:oklch(1 0 0);--ring:oklch(.56 .133 261.33);--sub:${MIX("foreground", 70)}}
.dark{--background:oklch(0 0 0);--foreground:oklch(.9328 .0025 228.7857);--card:oklch(.2097 .008 274.5332);--popover:oklch(0 0 0);--primary:oklch(.62 .133 261.33);--primary-foreground:oklch(.19 .055 261.33);--muted:oklch(.209 0 0);--border:oklch(.2674 .0047 248.0045);--brand:oklch(.5856 .228 27.56);--ring:oklch(.62 .133 261.33)}
*{box-sizing:border-box;margin:0;padding:0;border:0 solid var(--border)}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;-webkit-font-smoothing:antialiased}
body{min-height:100dvh;background:var(--card);color:var(--foreground);font:16px/1.5 ui-sans-serif,system-ui,sans-serif;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
button{font:inherit;color:inherit;background:none;cursor:pointer}
:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.wrap{max-width:560px;margin:0 auto}
#svh{position:fixed;top:0;height:100svh;width:0;visibility:hidden;pointer-events:none}
.bar{display:flex;align-items:center;gap:10px;height:48px;padding:0 12px;border-bottom:1px solid var(--border)}
.cls{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border-radius:999px;background:var(--primary);color:var(--primary-foreground);font-size:14px;font-weight:600;text-decoration:none}
.day{font-size:14px;font-weight:600;color:${MIX("foreground", 80)}}
.wk{margin-left:auto;font-size:13px;font-weight:500;color:var(--primary);text-decoration:none}
#rail{position:relative;display:flex;align-items:center;gap:10px;height:52px;overflow:hidden;border-bottom:1px solid var(--border);background:var(--card);padding:0 12px}
.bdg{display:inline-flex;flex:none;align-items:center;gap:6px;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.025em;background:var(--muted);color:var(--sub)}
.bdg.live{background:${MIX("brand", 12)};color:var(--foreground)}
.ping{position:relative;display:flex;width:6px;height:6px}
.ping i,.ping b,.nowl i,.nowl b{position:absolute;inset:0;border-radius:50%;background:var(--brand)}
.ping i{background:${MIX("brand", 60)};animation:ping 1s cubic-bezier(0,0,.2,1) infinite}
@keyframes ping{75%,to{transform:scale(2);opacity:0}}
.rp{display:flex;flex:1;flex-direction:column;min-width:0}
.rt{display:flex;align-items:center;gap:6px;min-width:0}
.rt span+span,.rm,.rq{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.rt span+span{font-size:15px;font-weight:600;line-height:1.25}
.rm{margin-top:2px;font-size:11px;line-height:1.25;color:var(--sub);font-variant-numeric:tabular-nums}
.rq{flex:1;min-width:0;font-size:13px;color:var(--sub)}
.dot{flex:none;width:6px;height:6px;border-radius:50%}
.cd{margin-left:auto;flex:none;text-align:right;line-height:1}
.cv{font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.cv span{margin-left:4px;font-size:11px;font-weight:500;color:var(--sub)}
.cl{margin-top:4px;font-size:10px;font-weight:500;text-transform:uppercase;letter-spacing:.025em;color:var(--sub)}
.drain{position:absolute;left:0;right:0;bottom:0;height:2px;transform-origin:left;pointer-events:none}
.note{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--border);font-size:13px;color:var(--sub)}
.note svg{flex:none}
#grid{--ppm:1.5px;position:relative;display:flex;height:max(calc((var(--end) - var(--start))*var(--ppm)),320px);background:${MIX("muted", 25)}}
#gut{position:relative;z-index:20;width:48px;flex:none;border-right:1px solid var(--border);background:var(--card)}
.gp{position:absolute;left:0;right:0;top:calc((var(--s) - var(--start))*var(--ppm));display:flex;flex-direction:column;align-items:flex-end;padding-right:8px;line-height:1}
.gp b{font-size:13px;font-weight:700;color:var(--sub)}
.gp span{margin-top:2px;font-size:10px;font-variant-numeric:tabular-nums;color:var(--sub)}
#nowt{position:absolute;right:4px;z-index:10;top:calc((var(--s) - var(--start))*var(--ppm));transform:translateY(-50%);border-radius:4px;background:var(--brand);color:var(--brand-foreground);padding:1px 4px;font-size:9px;font-weight:700;line-height:1.35;font-variant-numeric:tabular-nums}
#ruler{position:absolute;left:0;right:0;z-index:4;pointer-events:none;top:calc((var(--s) - var(--start))*var(--ppm));border-top:1px dashed ${MIX("brand", 25)}}
[hidden]{display:none!important}
.colw{position:relative;flex:1;min-width:0;border-left:1px solid ${MIX("border", 70)};background:${MIX("primary", 5)}}
.pl{position:absolute;left:0;right:0;top:calc((var(--s) - var(--start))*var(--ppm));border-top:1px solid ${MIX("border", 45)};pointer-events:none}
.pl.x{border-top-style:dashed;border-top-color:${MIX("brand", 35)}}
#col{position:absolute;inset:0}
.card,.ghost{position:absolute;top:calc((var(--s) - var(--start))*var(--ppm) + 1.5px);height:max(calc(var(--d)*var(--ppm) - 3px),18px);width:calc(100%/var(--n) - 3px);left:calc(100%/var(--n)*var(--l) + 1px);border-radius:7px}
.card{overflow:hidden;border-width:1px;box-shadow:0 1px 2px 0 rgb(0 0 0/.05);transition:opacity .2s cubic-bezier(.22,1,.36,1),filter .2s cubic-bezier(.22,1,.36,1)}
.card.past{opacity:.45;filter:saturate(.55)}
.card.on{z-index:5;box-shadow:0 0 0 2px ${MIX("brand", 45)},0 1px 3px 0 rgb(0 0 0/.1)}
.in{position:relative;display:flex;height:100%;flex-direction:column;padding:4px 6px}
.r1{display:flex;align-items:flex-start;gap:4px}
.t{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px;font-weight:600;line-height:1.25}
.room{flex:none;border-radius:4px;padding:1px 4px;font-size:11px;font-weight:700;line-height:1.25;font-variant-numeric:tabular-nums;background:${MIX("foreground", 8)}}
.dark .room{background:${MIX("foreground", 15)}}
.room.mv{border:1px solid ${MIX("brand", 55)};background:${MIX("brand", 12)}}
.tt{flex:none;font-size:10px;font-weight:500;line-height:1.25;font-variant-numeric:tabular-nums;color:${MIX("foreground", 65)}}
.tm{display:block;margin-top:1px;font-size:10.5px;font-weight:500;line-height:1.25;font-variant-numeric:tabular-nums;color:${MIX("foreground", 65)}}
.tm span{margin-left:4px;font-weight:400;color:${MIX("foreground", 55)}}
.cp{margin-top:2px;font-size:11px;line-height:1.25;color:var(--sub)}
.cp b{font-weight:500;color:var(--brand)}
.brk{position:absolute;left:0;right:0;pointer-events:none}
.mb{display:inline-flex;flex:none;align-items:center;gap:2px;height:16px;border:1px solid ${MIX("border", 80)};border-radius:999px;background:${MIX("background", 85)};padding:0 4px;font-size:10px;font-weight:700;color:${MIX("foreground", 75)}}
.ghost{display:flex;align-items:center;justify-content:center;gap:4px;overflow:hidden;border:1px dashed ${MIX("border", 80)};padding:0 6px;font-size:11px;color:var(--sub)}
.merge{position:absolute;z-index:30;left:50%;top:calc((var(--s) - var(--start) + var(--d)/2)*var(--ppm));transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:2px solid var(--background);background:var(--primary);color:var(--primary-foreground);box-shadow:0 4px 6px -1px rgb(0 0 0/.1),0 2px 4px -2px rgb(0 0 0/.1)}
.nowl{position:absolute;left:0;right:0;z-index:10;display:flex;align-items:center;pointer-events:none;top:calc((var(--s) - var(--start))*var(--ppm))}
.nowl span{position:relative;display:flex;width:6px;height:6px;margin-left:-3px}
.nowl i{background:${MIX("brand", 50)};animation:ping 1s cubic-bezier(0,0,.2,1) infinite}
.nowl em{height:1px;flex:1;background:${MIX("brand", 70)}}
dialog{margin:auto;width:min(21rem,calc(100vw - 1.5rem));max-height:calc(100dvh - 2rem);overflow:auto;border:1px solid var(--border);border-radius:10px;background:var(--popover);color:var(--foreground);padding:12px;box-shadow:0 10px 15px -3px rgb(0 0 0/.1),0 4px 6px -4px rgb(0 0 0/.1)}
dialog::backdrop{background:rgb(0 0 0/.35)}
.dh{font-size:14px;font-weight:600}
.ds{margin-top:2px;font-size:12px;color:var(--sub)}
.dl{margin:10px 0;display:flex;flex-direction:column;gap:6px}
.choice{display:flex;width:100%;flex-direction:column;gap:6px;border:1px solid var(--border);border-radius:8px;background:var(--card);padding:8px 10px;text-align:left;transition:border-color .15s,background-color .15s}
.choice:hover{border-color:${MIX("primary", 60)};background:var(--muted)}
.hid{border:1px dashed var(--border);border-radius:8px;background:${MIX("muted", 40)};padding:8px 10px;opacity:.8}
.opt{display:flex;align-items:flex-start;gap:10px;min-width:0}
.opt .dot{width:10px;height:10px;margin-top:4px}
.on1{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 6px;font-size:14px}
.on1 b{font-weight:600;overflow-wrap:anywhere}
.on1 em{font-style:normal;border-radius:999px;background:var(--muted);padding:1px 6px;font-size:11px;font-weight:500;color:${MIX("foreground", 75)}}
.on2{display:block;margin-top:2px;font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums}
.on2 b{font-weight:600;color:${MIX("foreground", 80)}}
.and{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:500;color:var(--sub)}
.and i{width:12px;height:1px;background:var(--border)}
.undo{display:flex;width:100%;align-items:center;justify-content:center;gap:6px;height:32px;border:1px solid var(--border);border-radius:8px;background:var(--background);font-size:13px;font-weight:500}
.foot{padding:12px;font-size:12px;color:${MIX("foreground", 60)};display:flex;justify-content:space-between;gap:12px}
.foot a{color:inherit}
.msg{padding:24px 16px}
.msg h1{font-size:24px;font-weight:700;letter-spacing:-.025em}
.msg p{margin-top:8px;font-size:15px;color:${MIX("foreground", 75)}}
.msg a{color:var(--primary)}
.card{background-color:oklch(.955 calc(.035*var(--acc-c,1)) var(--acc-h));border-color:oklch(calc(.72 + var(--acc-l,0)) calc(.09*var(--acc-c,1)) var(--acc-h))}
.dark .card{background-color:oklch(.335 calc(.042*var(--acc-c,1)) var(--acc-h));border-color:oklch(calc(.5 + var(--acc-l,0)) calc(.062*var(--acc-c,1)) var(--acc-h))}
.dot.a,.drain{background-color:oklch(calc(.62 + var(--acc-l,0)) calc(.18*var(--acc-c,1)) var(--acc-h))}
.dark .dot.a,.dark .drain{background-color:oklch(calc(.74 + var(--acc-l,0)) calc(.15*var(--acc-c,1)) var(--acc-h))}
.brk{background-image:repeating-linear-gradient(-45deg,oklch(calc(.62 + var(--acc-l,0)) calc(.18*var(--acc-c,1)) var(--acc-h)/.18) 0 3px,transparent 3px 8px);border-top:1px dashed oklch(calc(.68 + var(--acc-l,0)) calc(.1*var(--acc-c,1)) var(--acc-h)/.75);border-bottom:1px dashed oklch(calc(.68 + var(--acc-l,0)) calc(.1*var(--acc-c,1)) var(--acc-h)/.75)}
.dark .brk{background-image:repeating-linear-gradient(-45deg,oklch(calc(.8 + var(--acc-l,0)) calc(.14*var(--acc-c,1)) var(--acc-h)/.2) 0 3px,transparent 3px 8px);border-top-color:oklch(calc(.78 + var(--acc-l,0)) calc(.09*var(--acc-c,1)) var(--acc-h)/.6);border-bottom-color:oklch(calc(.78 + var(--acc-l,0)) calc(.09*var(--acc-c,1)) var(--acc-h)/.6)}
@media (prefers-reduced-motion:reduce){.ping i,.nowl i{animation:none}.card{transition:none}}
`
  .replace(/\n/g, "")
  .concat(PALETTE_CSS);

const INFO_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';
const CAP_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>';

//* A böngésző-szkript: a függvény forrása, azonnal meghívva.
export const CLIENT_SCRIPT = `(${glanceClient.toString()})()`;

//! A FESTÉS ELŐTTI SZKRIPT UGYANAZ, MINT A LAP TÖBBI RÉSZÉN (`appearance.ts`):
//! a diák választott témája és tantárgy-palettája itt is érvényes.
function head(title: string): string {
  return `<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="color-scheme" content="light dark"><meta name="theme-color" media="(prefers-color-scheme: light)" content="#f8f9f9"><meta name="theme-color" media="(prefers-color-scheme: dark)" content="#17181c"><title>${esc(title)}</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><script>${appearanceScript()}</script><style>${CSS}</style></head>`;
}

//* A rács `linesFor`-ja: csak a tartományon belüli sávok, és a záróvonal.
function linesWithin(
  list: TimetablePeriod[],
  start: number,
  end: number,
): { rows: TimetablePeriod[]; last: number | null } {
  const rows = list.filter((p) => p.startMin >= start && p.startMin <= end);
  const last = rows.length ? rows[rows.length - 1].endMin : null;
  return { rows, last: last !== null && last <= end ? last : null };
}

export type GlanceDayPage = {
  week: Pick<TimetableWeek, "periods" | "lessons" | "subject">;
  day: TimetableDay | null;
  dateKey: string;
  classShort: string;
  notes: string[];
  /** Mikor jött a forrásból (a lábléc mondja ki). */
  fetchedAt: string;
};

//! A NAP OLDALA. A rács VÁZA (idősáv, csengetési vonalak) a szerveren készül,
//! mert az nem függ a döntésektől; a kártyákat és a „most"-ot a szkript teszi
//! rá, az első kirajzolás előtt.
export function renderGlanceDay(page: GlanceDayPage): string {
  const data = buildGlanceData(page.week, page.day, page.dateKey);
  const weekUrl = `/orarend?class=${encodeURIComponent(page.classShort)}`;
  const notes = page.notes
    .map((n) => `<p class="note">${INFO_ICON}<span>${esc(n)}</span></p>`)
    .join("");

  let grid = "";
  if (page.day) {
    const gutter = linesWithin(page.week.periods, data.start, data.end)
      .rows.map(
        (p) =>
          `<div class="gp" style="--s:${p.startMin}"><b>${p.number}</b><span>${clockLabel(p.startMin)}</span></div>`,
      )
      .join("");
    //* Rövidített napon a vonalak a nap saját csengetését követik, szaggatva.
    const own = linesWithin(
      periodsOfDay(page.week, page.day),
      data.start,
      data.end,
    );
    const x = page.day.bells ? " x" : "";
    const lines = [
      ...own.rows.map((p) => p.startMin),
      ...(own.last !== null ? [own.last] : []),
    ]
      .map((s) => `<div class="pl${x}" style="--s:${s}"></div>`)
      .join("");
    grid = `<div id="grid" style="--start:${data.start};--end:${data.end}"><div id="gut" aria-hidden="true">${gutter}<span id="nowt" hidden></span></div><div id="ruler" hidden></div><div class="colw">${lines}<div id="col" aria-label="A mai órák"></div></div></div>`;
  }

  return `${head(`${page.classShort} ma · Jedlik Info`)}<body><div class="wrap"><div class="bar"><a class="cls" href="${weekUrl}">${CAP_ICON}${esc(page.classShort)}</a><span class="day">${esc(dateLabel(page.dateKey))}</span><a class="wk" href="${weekUrl}">Heti órarend</a></div><div id="rail" role="status"></div>${notes}${grid}<noscript><p class="msg">A mai órák kirajzolásához JavaScript kell. <a href="${weekUrl}">Heti órarend</a></p></noscript><p class="foot"><span>Jedlik Info · nem hivatalos</span><span>Jedlikinfo · ${esc(page.fetchedAt)}</span></p></div><div id="svh"></div><dialog id="dlg" aria-label="Csoportbontás"></dialog><script type="application/json" id="gd">${jsonForScript(data)}</script><script>${CLIENT_SCRIPT}</script></body></html>`;
}

//* Üzenet-lap (rossz cím, ismeretlen osztály, a forrás hibája): ugyanaz a
//* fej, a nap szkriptje nélkül.
export function renderGlanceMessage(input: {
  heading: string;
  /** Már HTML — a hívó felel az escape-ért. */
  lines: string[];
}): string {
  return `${head(`${input.heading} · Jedlik Info`)}<body><div class="wrap"><div class="msg"><h1>${esc(input.heading)}</h1>${input.lines
    .map((l) => `<p>${l}</p>`)
    .join(
      "",
    )}</div><p class="foot"><a href="/orarend">Órarend</a><span>Jedlik Info · nem hivatalos</span></p></div></body></html>`;
}
