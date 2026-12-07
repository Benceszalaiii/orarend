"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import {
  anchoredScroll,
  clampZoom,
  rubberBand,
  type Spring,
  settleTarget,
  springAtRest,
  springStep,
  type ZoomBounds,
} from "./time-zoom";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ IDŐTENGELY NAGYÍTÁSA — A GESZTUS (JDLK-72)
//! ═══════════════════════════════════════════════════════════════════════════
//! A RÁCS EGYETLEN SZÁMBÓL ÉL, ÉS A GESZTUS ALATT CSAK EZT ÍRJUK. Minden, ami
//! időarányos — a kártyák helye és magassága, az óravonalak, a „most" vonal, a
//! szünetsávok —, a `--ppm` CSS-változóból számol (lásd `calendar.tsx`,
//! `y()`/`len()`). A csippentés képkockánként EGY `setProperty`-t ír a
//! keretre: nincs React-renderelés, nincs negyven kártya újraépítése, csak a
//! böngésző elrendezése fut. A React csak a gesztus VÉGÉN tudja meg az új
//! léptéket (`onCommit`), egyetlen rendereléssel.
//!
//! A BEMENETEK, ÉS MIÉRT MIND KELL:
//!  • érintés, két ujj — telefon és tablet;
//!  • `wheel` + `ctrlKey` — a Chrome/Edge/Firefox ÍGY adja az érintőpados
//!    csippentést, és ugyanez a Ctrl + görgő egérrel;
//!  • `gesturestart/change/end` — a macOS Safari érintőpados csippentése, ami
//!    NEM jön `wheel`-ként. Enélkül Safari az egész lapot nagyítaná.
//! ═══════════════════════════════════════════════════════════════════════════

type GestureLike = Event & { scale: number; clientY: number };

type Options = {
  enabled: boolean;
  /** A keret: ide íródik a `--ppm`, és itt ülnek a figyelők. */
  frameRef: RefObject<HTMLElement | null>;
  /** A rács teste: a teteje a nap első perce. */
  gridRef: RefObject<HTMLElement | null>;
  /** A React által ismert (elfogadott) lépték. */
  ppm: number;
  bounds: ZoomBounds;
  reduce: boolean;
  /** A gesztus és a rugó után egyszer: ez az új lépték. */
  onCommit: (ppm: number) => void;
};

//* Ennyi csend (ms) után a görgő-sorozat véget ért, és jöhet a beállás.
const WHEEL_IDLE_MS = 160;
//* Egy görgő-esemény legfeljebb ennyit léphet (logaritmusban, ≈ ±20%) — az
//* egér egy fogása ±100-as `deltaY`-t ad, az érintőpad ±1–10-et.
const WHEEL_STEP_MAX = 0.18;
//* Az elengedés előtt ennél régebbi mozdulat már nem lendület, csak tartás.
const FLICK_STALE_MS = 80;

export function useTimeZoom({
  enabled,
  frameRef,
  gridRef,
  ppm,
  bounds,
  reduce,
  onCommit,
}: Options) {
  //* A pillanatnyi (élő) lépték — a gesztus alatt eltér a React-étól.
  const liveRef = useRef(ppm);
  //* Fut-e épp gesztus vagy rugó: ilyenkor a React értéke nem írhatja felül.
  const busyRef = useRef(false);
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!busyRef.current) liveRef.current = ppm;
  }, [ppm]);

  //! ÍRÁS: A LÉPTÉK ÉS A GÖRGETÉS UGYANABBAN A KÉPKOCKÁBAN. A `scrollTo` a
  //! friss elrendezést méri (szinkron kényszeríti ki), tehát a megnőtt lapon
  //! már oda tud görgetni, ahova az új lépték szerint kell.
  const write = useCallback(
    (next: number, anchorMinute: number | null, focalY: number) => {
      const frame = frameRef.current;
      if (!frame) return;
      const grid = gridRef.current;
      const gridDocTop = grid
        ? grid.getBoundingClientRect().top + window.scrollY
        : 0;
      liveRef.current = next;
      frame.style.setProperty("--ppm", String(next));
      if (anchorMinute === null || !grid) return;
      const want = anchoredScroll(gridDocTop, anchorMinute, next, focalY);
      window.scrollTo({ top: Math.max(0, want), behavior: "instant" });
    },
    [frameRef, gridRef],
  );

  //* A horgony: a fókusz alatti perc, a rács tetejétől számolva.
  const anchorAt = useCallback(
    (focalY: number) => {
      const grid = gridRef.current;
      if (!grid) return null;
      const top = grid.getBoundingClientRect().top;
      return Math.max(0, (focalY - top) / liveRef.current);
    },
    [gridRef],
  );

  //! ÉLŐ ÁLLAPOT. A kártyák sűrűsége (`globals.css`, „A KÁRTYA SŰRŰSÉGE")
  //! nyugalomban egész fokozatra kerekít, a gesztus alatt folyamatos. A
  //! görgetés-horgonyzást is lekapcsoljuk: a böngésző a saját horgonyát
  //! keresné, és a mi `scrollTo`-nk után még egyszer odébb rántaná a lapot.
  const begin = useCallback(() => {
    const frame = frameRef.current;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    busyRef.current = true;
    if (frame) frame.dataset.zoom = "live";
    document.documentElement.style.overflowAnchor = "none";
    document.body.style.overflowAnchor = "none";
  }, [frameRef]);

  const finish = useCallback(() => {
    const frame = frameRef.current;
    busyRef.current = false;
    rafRef.current = null;
    if (frame) frame.dataset.zoom = "rest";
    document.documentElement.style.overflowAnchor = "";
    document.body.style.overflowAnchor = "";
    commitRef.current(liveRef.current);
  }, [frameRef]);

  //! A BEÁLLÁS. A rugó a horgonyt végig tartja: a perc, amire rácsippentettek,
  //! a kattanás alatt sem mozdul el az ujj alól.
  const settle = useCallback(
    (
      target: number,
      velocity: number,
      anchorMinute: number | null,
      focalY: number,
    ) => {
      if (reduceRef.current) {
        write(target, anchorMinute, focalY);
        finish();
        return;
      }
      const goal = Math.log(target);
      let state: Spring = { x: Math.log(liveRef.current), v: velocity };
      let last = performance.now();
      const tick = (now: number) => {
        const dt = (now - last) / 1000;
        last = now;
        state = springStep(state, goal, dt);
        if (springAtRest(state, goal)) {
          write(target, anchorMinute, focalY);
          finish();
          return;
        }
        write(Math.exp(state.x), anchorMinute, focalY);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [write, finish],
  );

  //! ─── KÜLSŐ HÍVÁS: BILLENTYŰ ÉS A „VISSZA" GOMB ─────────────────────────────
  //* A fókusz nélküli lépés a képernyő közepét tartja helyben.
  const zoomTo = useCallback(
    (target: number, focalY?: number) => {
      const y = focalY ?? window.innerHeight / 2;
      begin();
      const anchor = anchorAt(y);
      settle(clampZoom(target, boundsRef.current), 0, anchor, y);
    },
    [begin, anchorAt, settle],
  );
  const zoomBy = useCallback(
    (factor: number, focalY?: number) => {
      const next = settleTarget(liveRef.current * factor, 0, boundsRef.current);
      zoomTo(next, focalY);
    },
    [zoomTo],
  );
  const reset = useCallback(() => zoomTo(boundsRef.current.fit), [zoomTo]);

  useEffect(() => {
    if (!enabled) return;
    const frame = frameRef.current;
    if (!frame) return;

    //* Ki viszi a mozdulatot: a két bemenet ugyanazon a gépen egyszerre is
    //* jelezhet (az iOS Safari az érintés MELLÉ gesture-eseményt is küld).
    let mode: "touch" | "gesture" | "wheel" | null = null;
    let anchor: number | null = null;
    let focalY = 0;
    let startDist = 1;
    let startPpm = liveRef.current;
    let lastZ = 0;
    let lastT = 0;
    let velocity = 0;
    let pending: { ppm: number; y: number } | null = null;
    let frameReq: number | null = null;
    let wheelTimer: number | undefined;

    const flush = () => {
      frameReq = null;
      if (!pending) return;
      write(pending.ppm, anchor, pending.y);
      pending = null;
    };
    const schedule = (next: number, y: number) => {
      pending = { ppm: next, y };
      if (frameReq === null) frameReq = requestAnimationFrame(flush);
    };
    const track = (next: number, t: number) => {
      const z = Math.log(next);
      const dt = Math.max(1, t - lastT) / 1000;
      //* Simított sebesség: egy-egy remegő minta ne döntse el a kifutást.
      velocity = 0.6 * ((z - lastZ) / dt) + 0.4 * velocity;
      lastZ = z;
      lastT = t;
    };
    const release = (now: number) => {
      if (frameReq !== null) {
        cancelAnimationFrame(frameReq);
        flush();
      }
      const v = now - lastT > FLICK_STALE_MS ? 0 : velocity;
      const target = settleTarget(liveRef.current, v, boundsRef.current);
      mode = null;
      settle(target, v, anchor, focalY);
    };
    const startSession = (y: number, now: number) => {
      begin();
      startPpm = liveRef.current;
      focalY = y;
      anchor = anchorAt(y);
      lastZ = Math.log(startPpm);
      lastT = now;
      velocity = 0;
    };

    //! ─── KÉT UJJ ────────────────────────────────────────────────────────────
    const geometry = (touches: TouchList) => {
      const a = touches[0];
      const b = touches[1];
      return {
        dist: Math.max(
          1,
          Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        ),
        y: (a.clientY + b.clientY) / 2,
      };
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 2) {
        //* Egy ujj a rugó közben: a lap az övé, a lépték azonnal beáll.
        if (mode === null && busyRef.current && rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          finish();
        }
        return;
      }
      const { dist, y } = geometry(event.touches);
      startSession(y, event.timeStamp);
      mode = "touch";
      startDist = dist;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (mode !== "touch" || event.touches.length < 2) return;
      //! A KÉT UJJ A MIÉNK. Enélkül a böngésző az egész lapot nagyítaná, és
      //! a mi léptékünkkel egyszerre két nagyítás futna.
      if (event.cancelable) event.preventDefault();
      const { dist, y } = geometry(event.touches);
      const next = rubberBand(startPpm * (dist / startDist), boundsRef.current);
      //* A fókusz követi az ujjakat: két ujjal húzva a nap görög is.
      focalY = y;
      track(next, event.timeStamp);
      schedule(next, y);
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (mode !== "touch" || event.touches.length >= 2) return;
      release(event.timeStamp);
    };

    //! ─── GÖRGŐ + CTRL (érintőpados csippentés Chrome-ban, Ctrl + egér) ─────
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      if (mode !== "wheel") {
        startSession(event.clientY, event.timeStamp);
        mode = "wheel";
      }
      //* Minden eseménynél újra horgonyzunk: az egér menet közben is mozoghat.
      focalY = event.clientY;
      anchor = anchorAt(focalY);
      const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? 800 : 1;
      const step = Math.max(
        -WHEEL_STEP_MAX,
        Math.min(WHEEL_STEP_MAX, (-event.deltaY * unit) / 100),
      );
      const next = clampZoom(
        liveRef.current * Math.exp(step),
        boundsRef.current,
      );
      track(next, event.timeStamp);
      write(next, anchor, focalY);
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        if (mode !== "wheel") return;
        mode = null;
        //* A görgő nem pöccint: a lépték oda áll, ahol a sorozat véget ért.
        settle(
          settleTarget(liveRef.current, 0, boundsRef.current),
          0,
          anchor,
          focalY,
        );
      }, WHEEL_IDLE_MS);
    };

    //! ─── SAFARI ÉRINTŐPAD ──────────────────────────────────────────────────
    const onGestureStart = (event: Event) => {
      event.preventDefault();
      if (mode === "touch") return;
      const g = event as GestureLike;
      startSession(g.clientY, event.timeStamp);
      mode = "gesture";
    };
    const onGestureChange = (event: Event) => {
      event.preventDefault();
      if (mode !== "gesture") return;
      const g = event as GestureLike;
      const next = rubberBand(startPpm * g.scale, boundsRef.current);
      track(next, event.timeStamp);
      schedule(next, focalY);
    };
    const onGestureEnd = (event: Event) => {
      event.preventDefault();
      if (mode !== "gesture") return;
      release(event.timeStamp);
    };

    frame.addEventListener("touchstart", onTouchStart, { passive: true });
    frame.addEventListener("touchmove", onTouchMove, { passive: false });
    frame.addEventListener("touchend", onTouchEnd, { passive: true });
    frame.addEventListener("touchcancel", onTouchEnd, { passive: true });
    frame.addEventListener("wheel", onWheel, { passive: false });
    frame.addEventListener("gesturestart", onGestureStart);
    frame.addEventListener("gesturechange", onGestureChange);
    frame.addEventListener("gestureend", onGestureEnd);
    return () => {
      frame.removeEventListener("touchstart", onTouchStart);
      frame.removeEventListener("touchmove", onTouchMove);
      frame.removeEventListener("touchend", onTouchEnd);
      frame.removeEventListener("touchcancel", onTouchEnd);
      frame.removeEventListener("wheel", onWheel);
      frame.removeEventListener("gesturestart", onGestureStart);
      frame.removeEventListener("gesturechange", onGestureChange);
      frame.removeEventListener("gestureend", onGestureEnd);
      window.clearTimeout(wheelTimer);
      if (frameReq !== null) cancelAnimationFrame(frameReq);
    };
  }, [enabled, frameRef, write, anchorAt, begin, finish, settle]);

  //* Elhagyott lap: a futó rugó ne írjon egy már nem létező keretre.
  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      document.documentElement.style.overflowAnchor = "";
      document.body.style.overflowAnchor = "";
    },
    [],
  );

  return { zoomBy, reset };
}
