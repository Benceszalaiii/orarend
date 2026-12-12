"use client";

import { useEffect, useRef } from "react";
import { reportWrappedOpen } from "@/lib/usage";
import { markWrappedSeen } from "./use-wrapped-nudge";

// Egy megnyitás egyszer számít, újrarajzolás és újrajátszás esetén is.
// Háttérben betöltött lap csak akkor számít, amikor láthatóvá válik.
export function useWrappedOpen(event: "visit" | "story", demo: boolean) {
  const reported = useRef(false);
  useEffect(() => {
    if (demo || reported.current) return;
    function report() {
      if (document.visibilityState !== "visible" || reported.current) return;
      reported.current = true;
      if (event === "story") markWrappedSeen();
      reportWrappedOpen(event);
    }
    report();
    document.addEventListener("visibilitychange", report);
    return () => document.removeEventListener("visibilitychange", report);
  }, [demo, event]);
}
