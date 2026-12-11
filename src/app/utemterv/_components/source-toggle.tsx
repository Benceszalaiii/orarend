"use client";

import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

//* ---------------------------------------------------------------------------
//* AZ ÜTEMTERV FORRÁSA — JEDLIKINFO VAGY AZ ISKOLA GOOGLE NAPTÁRA
//* ---------------------------------------------------------------------------
//! KÉT FORRÁS, EGY LAP. Alapból a Jedlikinfo `timetable/calendarplan` adatából
//! rajzolt saját nézet áll itt; a kapcsolóval az iskola hivatalos, nyilvános
//! Google Naptára (jedlik@jedlik.eu) jelenik meg helyette, beágyazva, ahogy a
//! Google rajzolja. A választás a címben áll (`?forras=google`), így
//! megosztható, és semmit nem tárolunk el.
//*
//! A GOOGLE-NÉZET CSAK KATTINTÁSRA TÖLTŐDIK BE. A beágyazott naptár a Google
//! szerveréről jön (a böngésződ IP-címe és a Google sütijei odakerülnek) —
//! ezért nem ez az alap, és az adatvédelmi tájékoztató külön kimondja.

export type UtemtervSource = "jedlikinfo" | "google";

export const SOURCE_PARAM = "forras";

const CALENDAR_ID = "jedlik@jedlik.eu";
const TZ = "Europe/Budapest";

export const GOOGLE_EMBED_URL = `https://calendar.google.com/calendar/embed?${new URLSearchParams(
  {
    src: CALENDAR_ID,
    ctz: TZ,
    hl: "hu",
    mode: "MONTH",
    showPrint: "0",
    showTitle: "0",
  },
).toString()}`;

const GOOGLE_OPEN_URL = `https://calendar.google.com/calendar/u/0/embed?${new URLSearchParams(
  { src: CALENDAR_ID, ctz: TZ },
).toString()}`;

export function readSource(): UtemtervSource {
  try {
    return new URLSearchParams(window.location.search).get(SOURCE_PARAM) ===
      "google"
      ? "google"
      : "jedlikinfo";
  } catch {
    return "jedlikinfo";
  }
}

const OPTIONS: { value: UtemtervSource; label: string; title: string }[] = [
  {
    value: "jedlikinfo",
    label: "Jedlikinfo",
    title: "A tanév rendje a Jedlikinfo ütemtervéből",
  },
  {
    value: "google",
    label: "Google Naptár",
    title: "Az iskola hivatalos Google Naptára (jedlik@jedlik.eu)",
  },
];

export function SourceToggle({
  value,
  onChange,
  className,
}: {
  value: UtemtervSource;
  onChange: (next: UtemtervSource) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Az ütemterv forrása"
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full bg-foreground/[0.05] p-1 text-[13px]",
        className,
      )}
    >
      {OPTIONS.map((o) => {
        const on = o.value === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: szegmentált kapcsoló, nem űrlapmező
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cn(
              "touch-target rounded-full px-3 py-1 font-medium transition-colors",
              on
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-strong hover:bg-foreground/10",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function GoogleCalendarView({ className }: { className?: string }) {
  return (
    <div className={cn("flex min-h-0 grow flex-col gap-2", className)}>
      <div className="flex min-h-[32rem] grow overflow-hidden rounded-xl border border-border/70 bg-white">
        <iframe
          title="A Jedlik hivatalos Google Naptára"
          src={GOOGLE_EMBED_URL}
          className="h-full min-h-[32rem] w-full grow border-0"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-[12px] text-muted-foreground">
        Az iskola nyilvános naptára (jedlik@jedlik.eu), a Google rajzolja.
        <a
          href={GOOGLE_OPEN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-muted-strong underline underline-offset-2"
        >
          Megnyitás a Google Naptárban
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </p>
    </div>
  );
}
