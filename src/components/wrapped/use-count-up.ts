"use client";

import { useEffect, useState } from "react";

const easeOutExpo = (k: number) => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));

//* A nagy szám felpörög a végértékig, és közben MEGSZELÍDÜL: az Allo
//* kerekség-tengelye (`ROND`) 0-ról 40-re nő, a szám szögletesen indul és
//* kereken érkezik. Csökkentett mozgásnál rögtön a végérték áll ott.
export function useCountUp(target: number, durationMs = 1700, delayMs = 250) {
  const [k, setK] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setK(1);
      return;
    }
    let raf = 0;
    const start = performance.now() + delayMs;
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - start) / durationMs));
      setK(easeOutExpo(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, delayMs]);

  return {
    value: target * k,
    round: 40 * k,
    done: k >= 1,
  };
}
