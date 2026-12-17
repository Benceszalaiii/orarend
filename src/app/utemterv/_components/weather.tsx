"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef } from "react";
import { type Season, seeded } from "./season";

//* ---------------------------------------------------------------------------
//* IDŐJÁRÁS A SÁVBAN
//* ---------------------------------------------------------------------------
//! A SZÜNET SÁVJA EGY KIS ABLAK AZ ÉVSZAKRA. Ősszel levelek pörögnek át rajta,
//! télen hó szitál, nyáron a nap izzása vándorol végig, hőremegés söpör át, és
//! fénypöttyök szállnak fel. A sáv ettől nem lesz más adat — ugyanaz a
//! szakasz, ugyanaz a hossz —, csak megtalálni lesz könnyebb, és jó ránézni.
//*
//! CSAK TRANSZFORM ÉS ÁTTETSZŐSÉG, A KOMPOZITOR SZÁLÁN. Minden részecske egy
//! `<i>` (zuhanás) és benne egy `<b>` (lengés, pörgés); a pálya a doboz saját
//! méretéhez mért (`cqh`, `cqw` — a `.wx` tárolólekérdezés-doboz), tehát
//! ugyanaz a mozgás egy 22 px-es évnézeti sávban és egy 120 px-es havi cellában
//! is kiér a széléig. Elrendezést soha nem animálunk, a fő szálat nem
//! terheljük.
//*
//! MOZGÁSCSÖKKENTÉS: nincs részecske. A szín és a név marad — az információ
//! egy része sem a mozgásban van.
//*
//! AMI NEM LÁTSZIK, AZ ÁLL. Egy tanévben 150–430 részecske van egyszerre a
//! lapon, és a böngésző a képernyőn kívülieket is lépteti: a havi nézet
//! görgetője mind a tizenkét hónapot tartja, telefonon az évnézet három
//! képernyőnyi. A `content-visibility: auto` ezt nem fogja meg, mert a
//! böngésző a nézet másfélszeresén belül mindent „közelinek" vesz. Egy
//! közös `IntersectionObserver` ezért `data-off`-ot tesz a látómezőn kívüli
//! ablakokra, és a CSS ott megállítja a mozgást (`utemterv.css`). A
//! görgetők levágását is figyelembe veszi: a havi görgetőből kicsúszott
//! hónap is áll. Visszagörgetve onnan folytatódik, ahol megállt.

let offscreen: IntersectionObserver | null = null;

function offscreenObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === "undefined") return null;
  offscreen ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        entry.target.toggleAttribute("data-off", !entry.isIntersecting);
      }
    },
    { rootMargin: "48px" },
  );
  return offscreen;
}

type Size = "mini" | "full";

type Particle = {
  x: number;
  dur: number;
  delay: number;
  scale: number;
  sway: number;
  rot: number;
  drift: number;
  tone: number;
};

//* Részecske-sűrűség oszloponként (nap-szélességenként).
const DENSITY: Record<Season, Record<Size, number>> = {
  autumn: { mini: 1.1, full: 3.2 },
  winter: { mini: 2.2, full: 6 },
  summer: { mini: 0.9, full: 2.6 },
  spring: { mini: 0, full: 0 },
};

export function Weather({
  season,
  cols,
  size,
  seed,
}: {
  season: Season | null;
  /** Hány nap széles a sáv-darab. */
  cols: number;
  size: Size;
  seed: string;
}) {
  const reduce = useReducedMotion();
  //* A nap és a fénysöprés is saját fázist kap sávdarabonként — különben a
  //* nyár minden sorában ugyanott állna a nap, egy oszlopba rendeződve.
  const lag = useMemo(() => {
    const rand = seeded(`${seed}:lag`);
    return { sun: rand() * 22, sheen: rand() * 7 };
  }, [seed]);
  const particles = useMemo<Particle[]>(() => {
    if (!season) return [];
    const rand = seeded(`${seed}:${season}:${size}`);
    const n = Math.max(1, Math.round(cols * DENSITY[season][size]));
    return Array.from({ length: n }, (_, i) => {
      const slot = (i + rand() * 0.9) / n;
      return {
        x: slot * 100,
        dur:
          season === "winter"
            ? 5 + rand() * 4
            : season === "autumn"
              ? 5.5 + rand() * 4.5
              : 4 + rand() * 4,
        delay: rand() * 10,
        scale: 0.6 + rand() * 0.7,
        sway: 3 + rand() * (size === "full" ? 14 : 5),
        rot: rand() * 360,
        drift: (rand() - 0.35) * (size === "full" ? 60 : 18),
        tone: Math.floor(rand() * 3),
      };
    });
  }, [season, cols, size, seed]);

  const ref = useRef<HTMLSpanElement>(null);
  const live =
    season !== null && season !== "spring" && !reduce && particles.length > 0;
  useEffect(() => {
    const el = ref.current;
    const io = offscreenObserver();
    if (!live || !el || !io) return;
    io.observe(el);
    return () => io.unobserve(el);
  }, [live]);

  if (!live) return null;

  return (
    <span
      ref={ref}
      aria-hidden
      className={`wx wx-${season} wx-${size}`}
      style={
        {
          "--sun-lag": `${(-lag.sun).toFixed(2)}s`,
          "--sheen-lag": `${(-lag.sheen).toFixed(2)}s`,
        } as React.CSSProperties
      }
    >
      {season === "summer" && (
        <>
          <span className="wx-sun" />
          <span className="wx-sheen" />
        </>
      )}
      {particles.map((p, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: a részecskék sorrendje rögzített, a kulcs a helyük
          key={i}
          className="wx-p"
          data-tone={p.tone}
          style={
            {
              "--x": `${p.x}%`,
              "--d": `${p.dur.toFixed(2)}s`,
              "--delay": `${(-p.delay).toFixed(2)}s`,
              "--s": p.scale.toFixed(2),
              "--sway": `${p.sway.toFixed(1)}px`,
              "--r": `${p.rot.toFixed(0)}deg`,
              "--drift": `${p.drift.toFixed(1)}px`,
            } as React.CSSProperties
          }
        >
          <b />
        </i>
      ))}
    </span>
  );
}
