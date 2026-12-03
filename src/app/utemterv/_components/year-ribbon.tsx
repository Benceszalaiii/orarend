"use client";

import type { FreeRun, SchoolYear } from "@/lib/school-year";
import { schoolYearMonths } from "@/lib/school-year";
import { cn } from "@/lib/utils";
import { monthName, rangeLabel } from "./format";
import { seasonClass, seasonOf } from "./season";
import { Weather } from "./weather";

//* ---------------------------------------------------------------------------
//* AZ ÉV EGY SÁVBAN
//* ---------------------------------------------------------------------------
//! A HÓNAPRÁCS A NAPOKAT MUTATJA, EZ AZ ARÁNYOKAT. Szeptembertől augusztusig
//! egyetlen vonal, minden nap egy szelete: a tanítás halvány, a szünet kék
//! tömb. Így látszik az, amit a tizenkét doboz egymás mellett nem mond ki:
//! hogy a nyár a tanév negyede, és hogy a tél és a tavasz között tizenegy hét
//! megszakítás nélküli tanítás áll.

type Segment = {
  start: number;
  length: number;
  tone: "teaching" | "run" | "unknown";
  run: FreeRun | null;
};

function segmentsOf(year: SchoolYear): Segment[] {
  const out: Segment[] = [];
  year.days.forEach((day, i) => {
    //* A hétvége a rácsban számít, itt nem: a szalag egy folytonos tanítási
    //* pálya, amiből csak a szabad szakaszok ugranak ki.
    const run = day.runId !== null ? (year.runs[day.runId] ?? null) : null;
    const tone: Segment["tone"] =
      day.kind === "unknown" ? "unknown" : run ? "run" : "teaching";
    const last = out.at(-1);
    if (last && last.tone === tone && last.run === run) last.length++;
    else out.push({ start: i, length: 1, tone, run });
  });
  return out;
}

export function YearRibbon({
  year,
  today,
  onPickRun,
}: {
  year: SchoolYear;
  today: string;
  onPickRun: (run: FreeRun) => void;
}) {
  const total = year.days.length;
  const pct = (i: number) => `${(i / total) * 100}%`;
  const todayIndex = year.days.findIndex((d) => d.dateKey === today);
  const segments = segmentsOf(year);
  const indexOf = (key: string) =>
    year.days.findIndex((d) => d.dateKey === key);

  return (
    <div className="relative select-none pt-5">
      {/*//* A szünetek neve a sáv fölött — csak amelyikhez elég hely jut. A
          //* tárolólekérdezés dönt, nem egy kiszámolt képpontszám: a felirat
          //* akkor tűnik el, amikor tényleg nem fér ki. */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-4">
        {year.runs
          .filter((r) => r.tier === "break")
          .map((r) => {
            const s = indexOf(r.start);
            return (
              <div
                key={r.id}
                className="@container absolute top-0 h-4"
                style={{ left: pct(s), width: pct(r.length) }}
              >
                <span className="hidden truncate text-[10px] font-semibold leading-4 text-muted-strong @[2.25rem]:block">
                  <span className="@[5rem]:hidden">{r.name.split(" ")[0]}</span>
                  <span className="hidden @[5rem]:inline">{r.name}</span>
                </span>
              </div>
            );
          })}
      </div>

      <div className="yr-wipe relative h-7 overflow-hidden rounded-lg">
        {segments.map((s) => (
          <span
            key={s.start}
            aria-hidden
            className={cn(
              "absolute inset-y-0 overflow-hidden",
              s.tone === "teaching" && "bg-foreground/[0.16]",
              s.tone === "unknown" &&
                "bg-[repeating-linear-gradient(135deg,var(--border)_0_2px,transparent_2px_5px)]",
              s.run && "yr-swatch",
              s.run && seasonClass(s.run),
              s.run && s.run.tier !== "break" && "opacity-60",
            )}
            style={{ left: pct(s.start), width: pct(s.length) }}
          >
            {s.run && s.length >= 7 && (
              <Weather
                season={seasonOf(s.run)}
                cols={Math.max(2, Math.round(s.length / 3))}
                size="mini"
                seed={`rb${s.run.id}`}
              />
            )}
          </span>
        ))}
        {/*//* A múlt halványabb: ami elmúlt, az már nem kérdés. */}
        {todayIndex > 0 && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 bg-background/45"
            style={{ width: pct(todayIndex) }}
          />
        )}
        {year.runs
          .filter((r) => r.tier !== "day")
          .map((r) => (
            <button
              key={r.id}
              type="button"
              aria-label={`${r.name}, ${rangeLabel(r.start, r.end)}, ${r.length} napos`}
              onClick={() => onPickRun(r)}
              className="absolute inset-y-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              style={{ left: pct(indexOf(r.start)), width: pct(r.length) }}
            />
          ))}
      </div>

      {/*//! A MA PIROS — a lap egyetlen piros vonala, ugyanaz a szerep, mint a
          //! rács „most" jelzőjéé. */}
      {todayIndex >= 0 && (
        <span
          aria-hidden
          data-now-dot
          className="pointer-events-none absolute bottom-[1.125rem] h-9 w-[2px] -translate-x-1/2 rounded-full bg-brand"
          style={{ left: pct(todayIndex + 0.5) }}
        />
      )}

      <div aria-hidden className="relative mt-1.5 h-3.5">
        {schoolYearMonths(year.startYear).map(({ year: y, month }) => {
          const key = `${y}-${String(month).padStart(2, "0")}-01`;
          return (
            <span
              key={key}
              className="absolute top-0 border-l border-border pl-1 text-[10px] leading-3.5 text-muted-foreground"
              style={{ left: pct(indexOf(key)) }}
            >
              {monthName(y, month).slice(0, 3)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
