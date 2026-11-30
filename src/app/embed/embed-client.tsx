"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand/ji-mark";
import { TimetableCalendar } from "@/components/timetable/calendar";
import { focusMondayKey } from "@/components/timetable/shared";
import { Button } from "@/components/ui/button";
import { MorphingInfinity } from "@/components/ui/morphing-infinity";
import { applyAppearance, DEFAULT_PALETTE, isPalette } from "@/lib/appearance";
import {
  appearanceThemeOf,
  applyEmbedChanges,
  EMBED_COLOR_TOKENS,
  EMBED_SOURCE,
  type EmbedColorToken,
  type EmbedConfig,
  type EmbedOutgoing,
  type EmbedTheme,
  mergeEmbedConfig,
  parseEmbedMessage,
  parseEmbedParams,
  publicEmbedLesson,
} from "@/lib/embed";
import {
  buildTimetableView,
  describeTimetableFailure,
  PUBLIC_DEFAULT_CLASS,
  type TimetableView,
} from "@/lib/timetable";
import type { LessonRun } from "@/lib/timetable-merge";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! A BEÁGYAZOTT RÁCS — `/embed`
//! ═══════════════════════════════════════════════════════════════════════════
//! Ugyanaz a heti rács, mint az `/orarend`-en (`TimetableCalendar`), a
//! kártya-változatban és `ephemeral` módban: semmi nem íródik a látogató
//! készülékére, és használatot sem jelentünk. A beállítás a címből indul
//! (`parseEmbedParams`), és a befogadó `postMessage`-dzsel élőben is
//! átállíthatja (`parseEmbedMessage`). A szerződés: `lib/embed.ts`, a leírás:
//! `/docs`.
//*
//! A BEFOGADÓ ALANY- VAGY HÉTVÁLTÁSA ÚJ RÁCSOT JELENT. A rács a saját
//! lapozását maga intézi (a léptető gombok), de egy kívülről kért másik alany
//! vagy hét tisztább, ha a rács újraindul vele (`key`) — így nem kell a rács
//! belső állapotába kívülről belenyúlni.
//! ═══════════════════════════════════════════════════════════════════════════

export function EmbedClient() {
  const params = useSearchParams();
  //* A cím EGYSZER számít: utána a befogadó üzenetei viszik tovább.
  const [initial] = useState(() =>
    parseEmbedParams(new URLSearchParams(params.toString())),
  );
  const [config, setConfig] = useState<EmbedConfig>(initial.config);
  const [view, setView] = useState<TimetableView | null>(null);
  //* A rácson ÉPPEN látszó hét — a rács saját lapozása után is (`onViewChange`).
  const [shown, setShown] = useState<TimetableView | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  //! AZ EREDET A KÜLDÉSNÉL IS SZÁMÍT. Ha a befogadó rögzítette (`?origin=`),
  //! a válasz CSAK oda mehet — különben `"*"`, mert a tartalom amúgy is
  //! nyilvános órarend-adat. A ref azért kell, mert a figyelők egyszer
  //! iratkoznak fel, az eredet viszont az első renderben dől el.
  const originRef = useRef(config.origin);
  originRef.current = config.origin;
  const post = useCallback((message: EmbedOutgoing) => {
    if (window.parent === window) return;
    window.parent.postMessage(
      { source: EMBED_SOURCE, ...message },
      originRef.current ?? "*",
    );
  }, []);

  const subject = config.subject ?? {
    kind: "class" as const,
    short: PUBLIC_DEFAULT_CLASS,
  };
  const week = config.week ?? focusMondayKey();
  const loadKey = `${subject.kind}|${subject.short}|${week}`;

  //* ── A HÉT BETÖLTÉSE ───────────────────────────────────────────────────────
  // biome-ignore lint/correctness/useExhaustiveDependencies: a `loadKey` maga az alany és a hét
  useEffect(() => {
    let cancelled = false;
    setView(null);
    buildTimetableView({
      kind: subject.kind,
      userClass: subject.short,
      weekStart: week,
    })
      //! A KÉSZÜLÉK DÖNTÉSEI NEM IDE VALÓK. A `buildTimetableView` a helyi
      //! összevonási döntéseket is betölti; beágyazva minden csoport látszik.
      .then((v) => ({ ...v, prefs: [] }))
      .catch(
        (err): TimetableView => ({
          ok: false,
          error: describeTimetableFailure(err),
          kind: subject.kind,
          subject: null,
          weekStart: week,
          days: [],
          periods: [],
          lessons: [],
          events: [],
          prefs: [],
          persistence: "local",
        }),
      )
      .then((v) => {
        if (cancelled) return;
        setView(v);
        setShown(v);
        if (!v.ok) {
          post({
            type: "error",
            kind: "subject",
            message: v.error?.title ?? "Az órarend nem tölthető be",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadKey]);

  //* ── A BEFOGADÓ ÜZENETEI ───────────────────────────────────────────────────
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      //! CSAK A KÖZVETLEN SZÜLŐ BESZÉLHET. Egy másik ablak (egy felugró, egy
      //! testvér-iframe) ugyanúgy küldhet `postMessage`-et; azokat némán
      //! eldobjuk, válasz nélkül.
      if (event.source !== window.parent || window.parent === window) return;
      const pinned = originRef.current;
      if (pinned && event.origin !== pinned) return;
      const result = parseEmbedMessage(event.data);
      if (!result) return;
      if (!result.ok) {
        post({ type: "error", kind: "message", message: result.error });
        return;
      }
      setConfig((current) => mergeEmbedConfig(current, result.patch));
    };
    window.addEventListener("message", onMessage);
    post({ type: "ready" });
    for (const message of initial.errors) {
      post({ type: "error", kind: "params", message });
    }
    return () => window.removeEventListener("message", onMessage);
  }, [post, initial.errors]);

  //* ── A TÉMA ────────────────────────────────────────────────────────────────
  //! A TÉMA A LÁTOGATÓ SAJÁT BEÁLLÍTÁSÁT NEM ÍRJA FELÜL. Az `applyAppearance`
  //! csak a `<html>`-t állítja, a tárolóhoz nem nyúl — ugyanaz a függvény,
  //! amit a lap a saját menüjéből hív, csak mentés nélkül. Ha a befogadó nem
  //! kért palettát, a festés előtti szkript választását megtartjuk.
  useEffect(() => {
    const current = document.documentElement.dataset.palette;
    applyAppearance(
      appearanceThemeOf(config.theme),
      config.palette ?? (isPalette(current) ? current : DEFAULT_PALETTE),
    );
  }, [config.theme, config.palette]);

  //! A BEFOGADÓ SZÍNEI A `<html>` SORON BELÜLI STÍLUSÁBA KERÜLNEK — az erősebb
  //! a `.dark` szabálynál, így a téma váltása sem írja felül őket. A teljes
  //! listát mindig újraírjuk: ami az új listából kimaradt, az visszaáll a lap
  //! sajátjára. A minta már a szerződésben átment; a `CSS.supports` a
  //! böngésző saját ítélete arról, hogy tényleg szín-e.
  useEffect(() => {
    const style = document.documentElement.style;
    for (const [key, variable] of Object.entries(EMBED_COLOR_TOKENS)) {
      const value = config.colors[key as EmbedColorToken];
      if (value && CSS.supports("color", value)) {
        style.setProperty(variable, value);
      } else {
        style.removeProperty(variable);
      }
    }
    if (config.radius && CSS.supports("border-radius", config.radius)) {
      style.setProperty("--radius", config.radius);
    } else {
      style.removeProperty("--radius");
    }
  }, [config.colors, config.radius]);

  const pickTheme = useCallback(
    (theme: EmbedTheme) => {
      setConfig((current) => ({ ...current, theme }));
      post({ type: "theme", theme });
    },
    [post],
  );

  //* ── VISSZAJELZÉS: MIT LÁTNAK, ÉS MEKKORA ──────────────────────────────────
  useEffect(() => {
    if (!shown?.ok) return;
    post({
      type: "view",
      kind: shown.kind,
      subject: shown.subject,
      weekStart: shown.weekStart,
    });
  }, [shown, post]);

  //! A NEM TALÁLT VÁLTOZÁS NEM NÉMA. Ha a befogadó egy erre a hétre szóló
  //! óráról beszél, de a forrásban nincs ott óra, az eltérés — szólunk, hogy
  //! a befogadó lássa, melyik sora nem ült fel.
  useEffect(() => {
    if (!shown?.ok || config.changes.length === 0) return;
    const { unmatched } = applyEmbedChanges(shown, config.changes);
    if (unmatched.length === 0) return;
    post({
      type: "error",
      kind: "changes",
      message: `${unmatched.length} változás nem talált órát ezen a héten (index: ${unmatched.join(", ")})`,
    });
  }, [shown, config.changes, post]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let last = -1;
    const observer = new ResizeObserver(() => {
      const height = Math.ceil(root.getBoundingClientRect().height);
      if (height === last) return;
      last = height;
      post({ type: "resize", height });
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [post]);

  const adjustView = useCallback(
    (v: TimetableView) => applyEmbedChanges(v, config.changes).view,
    [config.changes],
  );
  const onLessonClick = useCallback(
    (run: LessonRun) =>
      post({ type: "lesson-click", lesson: publicEmbedLesson(run) }),
    [post],
  );

  return (
    <div ref={rootRef} className="bg-card">
      {view ? (
        <TimetableCalendar
          key={loadKey}
          initialView={view}
          mode={subject.kind}
          subjects={[]}
          variant="embedded"
          ephemeral
          //* Beágyazva nincs fél oszlop üres párral: a magában álló bontott
          //* óra kitölti a napot (két egyszerre futó csoport marad fél-fél).
          fillColumns
          hideToolbar={!config.toolbar}
          adjustView={adjustView}
          onLessonClick={onLessonClick}
          onViewChange={setShown}
          heading={
            <h1 className="min-w-0 truncate text-sm font-bold tracking-tight text-foreground">
              {view.subject?.name || view.subject?.short || subject.short}
            </h1>
          }
          trailing={
            config.themePicker ? (
              <ThemePicker value={config.theme} onChange={pickTheme} />
            ) : undefined
          }
        />
      ) : (
        <div className="flex items-center justify-center py-16">
          <MorphingInfinity className="size-16 text-muted-foreground" />
        </div>
      )}
      <Watermark />
    </div>
  );
}

//! ─── A VÍZJEL ──────────────────────────────────────────────────────────────
//! A rács ALATT, jobbra — nem rajta, hogy egy órakártyát se takarjon. A
//! `rootRef`-en belül van, így a `resize` üzenet magassága már vele számol.
//! Új lapon nyílik: a befogadó oldalról ne navigáljon el az iframe-en belül.
function Watermark() {
  return (
    <div className="flex justify-end px-3 pb-2 pt-1">
      <a
        href="https://jedlik.info/orarend"
        target="_blank"
        rel="noopener"
        aria-label="Jedlik Info órarend (új lapon nyílik)"
        className="rounded-md px-1 py-0.5 text-[11px] text-muted-foreground opacity-80 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
      >
        <BrandLockup />
      </a>
    </div>
  );
}

const THEME_OPTIONS: {
  value: EmbedTheme;
  label: string;
  icon: typeof Sun;
}[] = [
  { value: "light", label: "Világos", icon: Sun },
  { value: "dark", label: "Sötét", icon: Moon },
  { value: "auto", label: "Rendszer szerint", icon: Monitor },
];

//! ─── A TÉMA-VÁLASZTÓ ───────────────────────────────────────────────────────
//! A heti léptető mellett, ugyanabban a kerek keretben — egy sorban, három
//! ikonnal. A választás csak ebben az iframe-ben él (a befogadó `theme`
//! üzenetből tudja meg), a látogató saját beállításához nem nyúl.
function ThemePicker({
  value,
  onChange,
}: {
  value: EmbedTheme;
  onChange: (theme: EmbedTheme) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: gombcsoport, nem űrlapmező
    <div
      role="group"
      aria-label="Téma"
      className="inline-flex items-center gap-0.5 rounded-full border border-border bg-card p-0.5"
    >
      {THEME_OPTIONS.map(({ value: option, label, icon: Icon }) => (
        <Button
          key={option}
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={value === option}
          title={label}
          onClick={() => onChange(option)}
          className={cn(
            "size-8 rounded-full touch-target",
            value === option
              ? "bg-foreground/10 text-foreground"
              : "text-muted-foreground",
          )}
        >
          <Icon className="size-4" />
        </Button>
      ))}
    </div>
  );
}
