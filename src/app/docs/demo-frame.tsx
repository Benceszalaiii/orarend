"use client";

import { useEffect, useRef, useState } from "react";
import { addDaysKey, focusMondayKey } from "@/components/timetable/shared";
import { EMBED_SOURCE } from "@/lib/embed";

//! ─── AZ ÉLŐ PÉLDA ─────────────────────────────────────────────────────────
//! A változások dátuma a MOSTANI hétre esik — ezért a böngészőben számoljuk,
//! nem a lap elkészítésekor: egy előre elkészített lap a múlt heti dátumokat
//! mutatná, és a példa változásai egyetlen órára sem ülnének fel.
//*
//! UGYANAZ AZ ÚT, AMIT EGY BEFOGADÓ JÁR: iframe, `postMessage`, és a beérkező
//! üzenetek naplója alatta — a leírás így a saját példáját is ellenőrzi.
export function DemoFrame() {
  const ref = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [height, setHeight] = useState(520);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    const monday = focusMondayKey();
    const changes = [
      {
        type: "cancel",
        match: { date: addDaysKey(monday, 1), period: 2 },
        note: "A tanár továbbképzésen van",
      },
      {
        type: "update",
        match: { date: addDaysKey(monday, 2), period: 3 },
        set: { room: "214" },
        note: "Teremcsere",
      },
      {
        type: "add",
        date: addDaysKey(monday, 3),
        start: "14:30",
        end: "16:00",
        subject: "Robotika szakkör",
        room: "Könyvtár",
      },
    ];
    const url = new URL("/embed", window.location.origin);
    url.searchParams.set("class", "13C");
    url.searchParams.set("origin", window.location.origin);
    url.searchParams.set("changes", JSON.stringify(changes));
    setSrc(url.toString());

    const onMessage = (event: MessageEvent) => {
      if (event.source !== ref.current?.contentWindow) return;
      const data = event.data as {
        source?: string;
        type?: string;
        height?: number;
      };
      if (data?.source !== EMBED_SOURCE) return;
      if (data.type === "resize" && data.height) setHeight(data.height);
      setLog((prev) => [JSON.stringify(data), ...prev].slice(0, 6));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-2xl border border-border">
        {src ? (
          <iframe
            ref={ref}
            src={src}
            title="Órarend — példa"
            className="block w-full border-0"
            style={{ height }}
          />
        ) : (
          <div style={{ height }} />
        )}
      </div>
      <div className="rounded-xl bg-muted/50 p-3">
        <p className="text-xs font-semibold text-foreground">
          A példa üzenetei (legújabb elöl)
        </p>
        <pre className="code-view mt-1.5 max-h-40 overflow-auto text-[11px] leading-relaxed">
          {log.length > 0 ? log.join("\n") : "Még nem jött üzenet…"}
        </pre>
      </div>
    </div>
  );
}
