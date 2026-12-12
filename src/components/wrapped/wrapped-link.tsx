import Link from "next/link";
import type { CSSProperties } from "react";
import { JiMark } from "@/components/brand/ji-mark";
import { sheetItem } from "@/components/chrome/chrome-sheet";
import { cn } from "@/lib/utils";

//! A SÁV EGYETLEN SZÍNES FELIRATA, ÉS CSAK A FELIRATA. Az eszköztár többi sora
//! halvány szöveg egy szürke ikonnal: beállítás, amit félévente egyszer nyit
//! meg az ember. A Wrapped esemény, ezért kitűnik — de a háttere ugyanaz,
//! mint a szomszédaié, így nem kiabál bele a sávba minden egyes nap, amikor a
//! diák csak az órarendjét nézi. A szín a Wrapped lime-ja, a zárókártyáé.
//*
//! A JEL A JI, NEM EGY ÚJ IKON. A Wrapped a Jedlik Info tanéve, és a ji maga
//! a márka: a betűi a lime-ot kapják, a pöttye marad címerpiros, ahogy a jel
//! minden más helyén.
//*
//! VILÁGOS TÉMÁBAN MÁS A LIME. A #c8f031 fehér papíron olvashatatlan (1,3:1),
//! ezért ott ugyanannak a zöldnek a mély árnyalata áll, ami 4,9:1-et ad.
//*
//* A szín stílusban áll, változón át: a sáv szabálya
//* (`.chrome-rail .sheet-item-text`) különben halványra írná át a feliratot.
const ACCENT = { color: "var(--wr-accent)" } as CSSProperties;

export function WrappedLink({ ready = false }: { ready?: boolean }) {
  return (
    <Link
      href="/wrapped"
      prefetch={false}
      className={cn(
        sheetItem(),
        "[--wr-accent:#4f7d00] dark:[--wr-accent:#c8f031]",
        "hover:bg-[color-mix(in_oklab,var(--wr-accent)_14%,transparent)]",
      )}
    >
      <JiMark
        className="h-4 w-auto shrink-0"
        style={{ "--logo-ink": "var(--wr-accent)" } as CSSProperties}
      />
      <span className="sheet-item-text min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold" style={ACCENT}>
          Wrapped
        </span>
        <span className="sheet-hint block truncate text-xs font-normal text-muted-foreground">
          {ready ? "Nézd meg az eddigi tanéved!" : "Az eddigi tanéved"}
        </span>
      </span>
      {ready && (
        <span className="shrink-0 rounded-full bg-[#395a00] px-2 py-0.5 text-[0.6875rem] font-semibold text-white dark:bg-(--wr-accent) dark:text-black">
          Kész
        </span>
      )}
    </Link>
  );
}
