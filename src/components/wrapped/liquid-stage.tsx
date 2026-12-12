"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { createLiquid, isLightInk, type Liquid, seedFor } from "./liquid";

//* A felbontás a CSS-képpontok ennyiszerese (eszközképpont-aránnyal együtt,
//* legfeljebb 2-ig). A tinta lágy, nincs benne éles él: fél felbontáson
//* ugyanolyan, és a telefon GPU-ja negyedannyi képpontot számol.
const RES_SCALE = 0.5;
const REVEAL_MS = 1150;
const easeOutCubic = (k: number) => 1 - (1 - Math.min(1, k)) ** 3;

export type LiquidOrigin = { x: number; y: number };

export function LiquidStage({
  palette,
  ink,
  slideIndex,
  origin,
  frameRef,
  radius = 28,
  paused = false,
  onReady,
  onFail,
}: {
  palette: Liquid;
  /** A dia szövegszíne: ehhez igazodik a tinta kontrasztvédelme. */
  ink: string;
  /** A dia sorszáma: ha változik, az új tinta szétfolyik. */
  slideIndex: number;
  /** Az érintés helye a keret %-ában. */
  origin: LiquidOrigin;
  frameRef: RefObject<HTMLElement | null>;
  /** A keret saroklekerekítése asztalon (CSS px). */
  radius?: number;
  paused?: boolean;
  onReady?: () => void;
  onFail?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canStart, setCanStart] = useState(false);

  //* A böngésző előbb kirajzolhatja a diát; a shader fordítása vár egy képkockát.
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setCanStart(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const s = useRef({
    prev: palette,
    next: palette,
    prevInk: isLightInk(ink),
    nextInk: isLightInk(ink),
    prevSeed: seedFor(slideIndex),
    nextSeed: seedFor(slideIndex),
    revealAt: -Infinity,
    origin,
    paused,
    redraw: () => {},
  });

  //* Új dia: ami eddig a cél volt, az lesz a „régi" tinta. Ha az előző
  //* szétfolyás még tartott, nem várjuk meg: a lapozás nem akadhat meg.
  const lastIndex = useRef(slideIndex);
  useEffect(() => {
    const st = s.current;
    if (lastIndex.current === slideIndex) {
      st.next = palette;
      st.nextInk = isLightInk(ink);
      st.redraw();
      return;
    }
    lastIndex.current = slideIndex;
    st.prev = st.next;
    st.prevInk = st.nextInk;
    st.prevSeed = st.nextSeed;
    st.next = palette;
    st.nextInk = isLightInk(ink);
    st.nextSeed = seedFor(slideIndex);
    st.origin = origin;
    st.revealAt = performance.now();
    st.redraw();
  }, [slideIndex, palette, ink, origin]);

  useEffect(() => {
    s.current.paused = paused;
  }, [paused]);

  //! EGYSZER JÖN LÉTRE A KONTEXTUS. A visszahívások és a keret a ref-en
  //! keresztül frissek maradnak; ha a hatás ezektől függne, minden render
  //! eldobná és újraépítené a WebGL-kontextust.
  const live = useRef({ onReady, onFail, radius, frameRef });
  live.current = { onReady, onFail, radius, frameRef };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canStart || !canvas) return;
    const { onReady, onFail } = live.current;
    const renderer = createLiquid(canvas);
    if (!renderer) {
      onFail?.();
      return;
    }
    const st = s.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = performance.now();
    //* Az idő nem nulláról indul: a mező első képe már egy kavart pillanat.
    let t = 11.3;
    let scale = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      scale = Math.min(2, window.devicePixelRatio || 1) * RES_SCALE;
      canvas.width = Math.max(1, Math.round(rect.width * scale));
      canvas.height = Math.max(1, Math.round(rect.height * scale));
    };

    const paint = (now: number) => {
      const c = canvas.getBoundingClientRect();
      const f = live.current.frameRef.current?.getBoundingClientRect() ?? c;
      const H = canvas.height;
      const fx = (f.left - c.left) * scale;
      const fy = H - (f.bottom - c.top) * scale;
      const fw = f.width * scale;
      const fh = f.height * scale;
      const since = now - st.revealAt;
      const reveal = reduce.matches ? 1 : easeOutCubic(since / REVEAL_MS);
      const ox = fx + (st.origin.x / 100) * fw;
      const oy = fy + (1 - st.origin.y / 100) * fh;
      const inset = f.width < c.width - 2 || f.height < c.height - 2;
      renderer.draw({
        time: t,
        prev: st.prev,
        next: st.next,
        prevInk: st.prevInk,
        nextInk: st.nextInk,
        prevSeed: st.prevSeed,
        nextSeed: st.nextSeed,
        reveal,
        ripple: reduce.matches || !Number.isFinite(since) ? -1 : since / 1000,
        origin: [ox, oy],
        frame: [fx, fy, fw, fh],
        radius: inset ? live.current.radius * scale : 0,
        dark: inset ? 1 : 0,
      });
    };

    st.redraw = () => paint(performance.now());

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      //* Szünetben is folyik, csak lassan: a megállított dia sem fagy meg.
      if (document.visibilityState === "visible")
        t += st.paused ? dt * 0.25 : dt;
      paint(now);
    };

    const start = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      paint(last);
      if (!reduce.matches) raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(() => {
      resize();
      paint(performance.now());
    });
    ro.observe(canvas);
    resize();
    start();
    onReady?.();

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      live.current.onFail?.();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    reduce.addEventListener("change", start);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      reduce.removeEventListener("change", start);
      canvas.removeEventListener("webglcontextlost", onLost);
      st.redraw = () => {};
      renderer.dispose();
    };
  }, [canStart]);

  return canStart ? (
    <canvas ref={canvasRef} aria-hidden className="wr-liquid-canvas" />
  ) : null;
}
