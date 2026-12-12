"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  huNumber,
  lessonsAndTime,
  schoolMinutesOf,
  timeLabel,
  timeShort,
  type WrappedData,
} from "./data";
import { FIELDS, type Field } from "./fields";
import { useCountUp } from "./use-count-up";

//* ---------------------------------------------------------------------------
//* A DIÁK — minden dia egy szín, egy domborzat és egy mondat
//* ---------------------------------------------------------------------------

//! A ZÁRÁS HÁTTERE VÁLASZTHATÓ, DE MIND MÉLY. A zárókártya lime, a
//! megosztott képen fehér a szöveg és lime a nagy szám — ezért itt csak sötét
//! alapú tinta jöhet szóba, a színe a szálakban és a mély tónusban él. Egy
//! világos háttér a lime kártyát és a lime számot is elnyelné.
//*
//* A sorrend a képernyőn a sorrend: az első az alapértelmezett.
//* Minden háttérnek saját mintája van (`pattern`: hol áll a zajmezőben, és
//* melyik pillanatát fagyasztjuk ki), így a hat kép nem ugyanaz a kavarás
//* hatféle színben. A kiemelőszín (`accent`) a nagy szám és a jelölések
//* színe: mindegyik sötét alapon olvasható, és a háttér szálaiból jön.
const ON_DEEP = "#f4f2ea";
export type Backdrop = {
  id: string;
  name: string;
  field: Field;
  pattern: { seed: [number, number]; time: number };
};
export const SHARE_BACKDROPS: Backdrop[] = [
  {
    id: "ejszaka",
    name: "Éjszaka",
    field: FIELDS.night,
    pattern: { seed: [3.1, 1.7], time: 7.3 },
  },
  {
    id: "ocean",
    name: "Óceán",
    field: {
      bg: "#0b2a8f",
      ink: ON_DEEP,
      accent: "#7fe3ff",
      liquid: ["#0b2a8f", "#04103f", "#1f4fd1", "#38c9e8"],
    },
    pattern: { seed: [11.4, 6.2], time: 21.7 },
  },
  {
    id: "naplemente",
    name: "Naplemente",
    field: {
      bg: "#4a0f3a",
      ink: ON_DEEP,
      accent: "#ffb066",
      liquid: ["#4a0f3a", "#1a0414", "#7a1f4f", "#ff6a2b"],
    },
    pattern: { seed: [7.9, 12.3], time: 3.9 },
  },
  {
    id: "erdo",
    name: "Erdő",
    field: {
      bg: "#073b2e",
      ink: ON_DEEP,
      accent: "#6ff0c4",
      liquid: ["#073b2e", "#02160f", "#0f5a44", "#46e3b2"],
    },
    pattern: { seed: [15.2, 2.8], time: 13.1 },
  },
  {
    id: "szilva",
    name: "Szilva",
    field: {
      bg: "#2a0f6b",
      ink: ON_DEEP,
      accent: "#ff9be0",
      liquid: ["#2a0f6b", "#0e0430", "#4a22b8", "#ff6fd2"],
    },
    pattern: { seed: [1.3, 9.6], time: 30.4 },
  },
  {
    id: "grafit",
    name: "Grafit",
    field: {
      bg: "#1c1c1f",
      ink: ON_DEEP,
      accent: "#c8f031",
      liquid: ["#1c1c1f", "#0a0a0b", "#34343a", "#8a8a95"],
    },
    pattern: { seed: [18.7, 5.1], time: 17.6 },
  },
];

//! A DIÁK SZÍNE MINDEN LEJÁTSZÁSKOR MÁS. A sorrend nem a diához kötött: a
//! tartalom ugyanaz, a színek kevert zsákból jönnek, így a második
//! végignézés is új. Három szabály tartja rendben:
//!   1. két egymás utáni dia nem kaphatja ugyanazt (a váltás láthatatlan lenne);
//!   2. a zsák előbb kiürül, és csak utána ismétlődik szín, így mind a nyolc
//!      sorra kerül, mielőtt bármelyik másodszor jönne;
//!   3. a zárás előtti dia nem lehet a zárás színe (tinta-fekete).
//* A szöveg színe a mezővel együtt utazik (`Field.ink`), ezért bármelyik dia
//* bármelyik színen olvasható marad.
const POOL: Field[] = [
  FIELDS.crest,
  FIELDS.lime,
  FIELDS.tangerine,
  FIELDS.pink,
  FIELDS.mint,
  FIELDS.violet,
  FIELDS.yolk,
  FIELDS.ink,
];

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function shuffledFields(count: number, before: Field): Field[] {
  for (;;) {
    const out: Field[] = [];
    let bag: Field[] = [];
    while (out.length < count) {
      if (bag.length === 0) bag = shuffle(POOL);
      const prev = out[out.length - 1];
      const j = Math.max(
        0,
        bag.findIndex((f) => f !== prev),
      );
      out.push(bag.splice(j, 1)[0]);
    }
    const ok = out.every((f, i) => i === 0 || f !== out[i - 1]);
    if (ok && out[count - 1] !== before) return out;
  }
}

export type SlideSpec = {
  id: string;
  field: Field;
  /** Auto-továbblépés ideje; `null` = a diák maga lép tovább (nyitás és zárás). */
  durationMs: number | null;
  /** Felolvasható összefoglaló a képernyőolvasónak. */
  label: string;
  render: () => ReactNode;
};

//* Egy sor, ami a dia megnyílásakor beúszik. A `d` a sorrend: minden lépés
//* 140 ms késleltetés.
function Rise({
  d = 0,
  className,
  children,
  style,
}: {
  d?: number;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn("wr-rise", className)}
      style={{ ...style, "--d": `${180 + d * 140}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}

function Lead({ d, children }: { d?: number; children: ReactNode }) {
  return (
    <Rise d={d} className="wr-lead">
      {children}
    </Rise>
  );
}

function BigNumber({
  value,
  d = 1,
  className,
}: {
  value: number;
  d?: number;
  className?: string;
}) {
  const count = useCountUp(value, 1700, 180 + d * 140);
  return (
    <Rise d={d}>
      <div
        className={cn("wr-display wr-number", className)}
        style={{ fontVariationSettings: `"ROND" ${count.round}` }}
      >
        {huNumber(count.value)}
      </div>
    </Rise>
  );
}

//* A nagy név mérete a leghosszabb szavához igazodik: „Programozás" egy sorban
//* álljon, ne „Progra-mozás". Egy karakter ~0,62 em az Allo kövér vágásában.
function fitName(text: string): CSSProperties {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length), 1);
  const size = Math.min(15, 86 / (longest * 0.62));
  return { "--fit": `${size.toFixed(2)}cqw` } as CSSProperties;
}

//* ---------------------------------------------------------------------------

export function buildSlides(data: WrappedData): SlideSpec[] {
  //* Az iskolai rész: a teljes idő a munkahelyen töltött nélkül.
  const schoolMinutes = schoolMinutesOf(data);
  //! AZ ELSŐ SZÁM AZ IDŐ, NEM A TANÓRA. „400 órát töltöttél az iskolában"
  //! az, ami megüt; a tanóraszám és a bontás az alcímbe kerül. Duális
  //! diáknál a munkahelyen töltött idő is a tanév ideje (`totals.minutes`).
  const hours = Math.round(data.totals.minutes / 60);
  const hoursWhere = data.dual?.days
    ? "órát töltöttél az iskolában és a munkahelyeden."
    : "órát töltöttél az iskolában.";
  const timeLine = data.dual?.days
    ? `Pontosan ${timeLabel(data.totals.minutes)}: ${data.totals.lessons} tanóra ${data.totals.schoolDays} tanítási napon (${timeLabel(schoolMinutes)} tiszta tanítás), és ${timeLabel(data.dual.minutes)} a munkahelyen, ${data.dual.days} duális napon.`
    : `Pontosan ${timeLabel(data.totals.minutes)} tiszta tanítás: ${data.totals.lessons} tanóra, ${data.totals.schoolDays} tanítási napon. Mindegyiket megszámoltuk.`;
  const top = data.topSubjects[0];
  const maxSubject = Math.max(...data.topSubjects.map((s) => s.lessons), 1);
  //* A hét napjai ÁTLAGBAN: hány tanórád volt egy ilyen napon. Az éves
  //* összeg a szünetek és a duális napok miatt semmit sem mondana.
  const week = data.weekdays.map((d) => ({
    ...d,
    avg: d.days ? d.lessons / d.days : 0,
  }));
  const maxAvg = Math.max(...week.map((d) => d.avg), 1);
  const favourite = week.reduce((a, b) => (b.avg > a.avg ? b : a));
  const avgLabel = (avg: number) =>
    avg.toLocaleString("hu-HU", { maximumFractionDigits: 1 });

  const slides: (SlideSpec | null)[] = [
    {
      id: "intro",
      field: FIELDS.crest,
      durationMs: null,
      label: `Jedlik Wrapped, ${data.schoolYear}, ${data.classShort}, ${data.period} Koppints az indításhoz.`,
      render: () => (
        <div className="wr-slide wr-intro justify-end">
          <div>
            <Rise d={1}>
              <h1 className="wr-display wr-title">
                Jedlik
                <br />
                Wrapped
              </h1>
            </Rise>
            <Rise d={2} className="wr-meta">
              <span>{data.schoolYear}</span>
              <span aria-hidden className="wr-dot" />
              <span>{data.classShort}</span>
            </Rise>
            <Lead d={3}>Az eddigi tanéved az órarended alapján.</Lead>
            <Rise d={4} className="wr-aside">
              {data.period}
            </Rise>
          </div>
        </div>
      ),
    },
    {
      id: "lessons",
      field: FIELDS.lime,
      durationMs: 6200,
      label: `Eddig ebben a tanévben ${hours} ${hoursWhere} ${timeLine}`,
      render: () => (
        <div className="wr-slide justify-center">
          <Lead>Eddig ebben a tanévben</Lead>
          <BigNumber value={hours} />
          <Lead d={2}>{hoursWhere}</Lead>
          <Rise d={4} className="wr-aside">
            {timeLine}
          </Rise>
        </div>
      ),
    },
    top
      ? {
          id: "top-subject",
          field: FIELDS.violet,
          durationMs: 6400,
          label: `A legtöbb órád ebből volt: ${top.name}, ${lessonsAndTime(top.lessons, top.minutes)}.`,
          render: () => (
            <div className="wr-slide justify-end">
              <Lead>Egy tantárgy mindent vitt.</Lead>
              <Rise d={2}>
                <h2 className="wr-display wr-name" style={fitName(top.name)}>
                  {top.name}
                </h2>
              </Rise>
              <Rise d={3} className="wr-aside wr-aside-lg">
                {lessonsAndTime(top.lessons, top.minutes)}: ez lett a tanéved
                főszereplője.
              </Rise>
            </div>
          ),
        }
      : null,
    data.topSubjects.length >= 2
      ? {
          id: "top-five",
          field: FIELDS.ink,
          durationMs: 7600,
          label: `A legtöbb órád ezekből volt: ${data.topSubjects
            .map((s) => `${s.name}, ${lessonsAndTime(s.lessons, s.minutes)}`)
            .join("; ")}.`,
          render: () => (
            <div className="wr-slide justify-center">
              <Lead>A legtöbb órád ezekből volt</Lead>
              <ol className="wr-rank">
                {data.topSubjects.map((s, i) => (
                  <Rise key={s.name} d={1 + i}>
                    <li className="wr-rank-row">
                      <span className="wr-display wr-rank-n">{i + 1}</span>
                      <span className="wr-rank-name">{s.name}</span>
                      <span className="wr-rank-count">
                        {s.lessons} tanóra ·{" "}
                        <span className="wr-rank-time">
                          {timeShort(s.minutes)}
                        </span>
                      </span>
                      <span
                        aria-hidden
                        className="wr-rank-bar"
                        style={
                          { "--w": s.lessons / maxSubject } as CSSProperties
                        }
                      />
                    </li>
                  </Rise>
                ))}
              </ol>
            </div>
          ),
        }
      : null,
    data.topTeacher.name && data.topTeacher.lessons
      ? {
          id: "teacher",
          field: FIELDS.pink,
          durationMs: 6400,
          label: `Akit a legtöbbet láttál: ${data.topTeacher.name}, ${lessonsAndTime(data.topTeacher.lessons, data.topTeacher.minutes)}.`,
          render: () => (
            <div className="wr-slide justify-end">
              <Lead>Akit a legtöbbet láttál</Lead>
              <Rise d={1}>
                <h2
                  className="wr-display wr-name"
                  style={fitName(data.topTeacher.name)}
                >
                  {data.topTeacher.name}
                </h2>
              </Rise>
              <Rise d={3} className="wr-aside wr-aside-lg">
                {data.topTeacher.lessons} tanórán át tanított téged, összesen{" "}
                {timeLabel(data.topTeacher.minutes)}. Valószínűleg többször
                láttad, mint egyes rokonaidat.
              </Rise>
            </div>
          ),
        }
      : null,
    data.topRoom.name && data.topRoom.lessons
      ? {
          id: "room",
          field: FIELDS.mint,
          durationMs: 6200,
          label: `A második otthonod: ${data.topRoom.name}, ${lessonsAndTime(data.topRoom.lessons, data.topRoom.minutes)}, ${data.topRoom.distinctRooms} teremből.`,
          render: () => (
            <div className="wr-slide justify-center">
              <Lead>A második otthonod</Lead>
              <Rise d={1}>
                <div className="wr-display wr-room">{data.topRoom.name}</div>
              </Rise>
              <Rise d={3} className="wr-aside wr-aside-lg">
                {data.topRoom.lessons} tanóra, összesen{" "}
                {timeLabel(data.topRoom.minutes)}: ennyit töltöttél itt. Pedig
                összesen {data.topRoom.distinctRooms} különböző terembe jártál.
              </Rise>
            </div>
          ),
        }
      : null,
    //! 0. ÓRA NÉLKÜL NINCS HAJNALI MŰSZAK. Ha egyszer sem kezdett a legelső
    //! csengetéssel, a dia kimarad.
    data.earlyMornings.days === 0
      ? null
      : {
          id: "early",
          field: FIELDS.yolk,
          durationMs: 6200,
          label: `${data.earlyMornings.days} reggel kezdtél ${data.earlyMornings.time}-kor.`,
          render: () => (
            <div className="wr-slide justify-start">
              <Lead>Hajnali műszak</Lead>
              <BigNumber value={data.earlyMornings.days} />
              <Lead d={2}>reggel kezdtél {data.earlyMornings.time}-kor.</Lead>
              <Rise d={4} className="wr-aside">
                A nap még fel sem kelt rendesen. Te már az első tanórán ültél.
              </Rise>
            </div>
          ),
        },
    data.longestDay.lessons
      ? {
          id: "longest",
          field: FIELDS.crest,
          durationMs: 6800,
          label: `A leghosszabb napod: ${timeLabel(data.longestDay.spanMinutes)} az iskolában, ${data.longestDay.label}. ${data.longestDay.lessons} tanóra, ${data.longestDay.start} és ${data.longestDay.end} között.`,
          render: () => (
            <div className="wr-slide wr-longest">
              <div className="wr-longest-copy">
                <Lead>A leghosszabb napod</Lead>
                <Rise d={1}>
                  <h2
                    className="wr-display wr-name"
                    style={fitName(timeLabel(data.longestDay.spanMinutes))}
                  >
                    {timeLabel(data.longestDay.spanMinutes)}
                  </h2>
                </Rise>
                <Lead d={2}>az iskolában, {data.longestDay.label}.</Lead>
                <Rise d={3} className="wr-aside wr-aside-lg">
                  {data.longestDay.lessons} tanóra (
                  {timeLabel(data.longestDay.minutes)} tiszta tanítás),{" "}
                  {data.longestDay.start} és {data.longestDay.end} között.
                </Rise>
              </div>
              <Rise d={2} className="wr-day-rail">
                <div aria-hidden className="wr-day-rail-inner">
                  {Array.from({ length: data.longestDay.lessons }, (_, i) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: fix sorrend
                      key={i}
                      className="wr-day-cell"
                      style={{ "--i": i } as CSSProperties}
                    />
                  ))}
                </div>
                <span className="wr-day-time">{data.longestDay.start}</span>
                <span className="wr-day-time wr-day-time-end">
                  {data.longestDay.end}
                </span>
              </Rise>
            </div>
          ),
        }
      : null,
    favourite.avg
      ? {
          id: "weekday",
          field: FIELDS.tangerine,
          durationMs: 6800,
          label: `Te egy ${favourite.name.toLocaleLowerCase("hu")}i ember vagy: átlagosan ${avgLabel(favourite.avg)} tanórád volt ezen a napon. Napi átlag: ${week.map((d) => `${d.name} ${avgLabel(d.avg)}`).join(", ")}.`,
          render: () => (
            <div className="wr-slide justify-start">
              <Lead>Te egy</Lead>
              <Rise d={1}>
                <h2 className="wr-display wr-name">
                  {favourite.name.toLocaleLowerCase("hu")}i
                </h2>
              </Rise>
              <Lead d={2}>ember vagy.</Lead>
              <Rise d={3} className="wr-aside">
                Egy {favourite.name.toLocaleLowerCase("hu")}i napon átlagosan{" "}
                {avgLabel(favourite.avg)} tanórád volt. Ez volt az egyik
                legsűrűbb napod.
              </Rise>
              <div className="wr-week" aria-hidden>
                {week.map((d, i) => (
                  <Rise key={d.name} d={4 + i * 0.5} className="wr-week-col">
                    <span className="wr-week-avg">{avgLabel(d.avg)}</span>
                    <span
                      className={cn(
                        "wr-week-bar",
                        d === favourite && "wr-week-bar-top",
                      )}
                      style={{ "--h": d.avg / maxAvg } as CSSProperties}
                    />
                    <span className="wr-week-day">{d.name.slice(0, 2)}</span>
                  </Rise>
                ))}
              </div>
            </div>
          ),
        }
      : null,
    //! LYUKASÓRA NÉLKÜL NINCS MIT MONDANI. „0 lyukasóra, összesen 0 perc
    //! szabadidő" úgy hangzana, mintha lett volna — a dia kimarad.
    data.freePeriods === 0
      ? null
      : {
          id: "free",
          field: FIELDS.lime,
          durationMs: 6000,
          label: `${data.freePeriods} lyukasórád volt, összesen ${timeLabel(data.freeMinutes)}.`,
          render: () => (
            <div className="wr-slide justify-end">
              <BigNumber value={data.freePeriods} d={0} />
              <Lead d={1}>lyukasóra.</Lead>
              <Rise d={3} className="wr-aside wr-aside-lg">
                Összesen {timeLabel(data.freeMinutes)} szabadidő a napjaid
                közepén. Nem kérdezzük, mivel telt.
              </Rise>
            </div>
          ),
        },
    {
      id: "persona",
      field: FIELDS.violet,
      durationMs: 7200,
      label: `A te típusod: ${data.persona.title}. ${data.persona.line}`,
      render: () => (
        <div className="wr-slide justify-center">
          <Lead>A te típusod</Lead>
          <Rise d={1}>
            <h2
              className="wr-display wr-persona"
              style={fitName(data.persona.title)}
            >
              {data.persona.title}
            </h2>
          </Rise>
          <Rise d={3} className="wr-aside wr-aside-lg">
            {data.persona.line}
          </Rise>
        </div>
      ),
    },
  ];
  return slides.filter((x): x is SlideSpec => x !== null);
}
