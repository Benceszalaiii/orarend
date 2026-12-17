"use client";

import { domAnimation, LazyMotion } from "framer-motion";
import type { ReactNode } from "react";

//! ─── A MOTION CSAK AZT TÖLTI BE, AMIT HASZNÁLUNK (JDLK-77) ───────────────────
//! A `motion.div` a Motion MINDEN képességét a csomagba húzza (húzás, `layout`,
//! görgetés-követés) — ~47 kB gzip, holott ezek közül egyiket sem használjuk. A
//! `m.div` ugyanaz a komponens képességek nélkül; a képességeket ez a szolgáltató
//! adja hozzá, és a `domAnimation` csak az animációt, a változatokat (`variants`),
//! a kilépést (`exit`) és a hover/tap/fókusz-gesztusokat tartalmazza. Ennyit
//! használunk: ~14 kB-tal kevesebb a `/orarend` és a `/ma` kezdő JS-éből, és
//! egyetlen animáció sem viselkedik másképp.
//*
//! SZINKRON, NEM `() => import(...)`. A lusta betöltés még többet spórolna,
//! de addig az `m` elemek mozdulatlanok: a lap első animációi (a nyitó
//! beúszások) elmaradnának. Ez a csere nem változtathat a mozgás érzetén.
//*
//! MINDEN `m.*` FÖLÖTT LEGYEN EGY. `MotionFeatures` nélkül egy `m.div` nem
//! dob hibát — egyszerűen nem animál. Ezért nem egy közös gyökérre tettük,
//! hanem minden komponensre, amely `m.*`-ot rajzol; az egymásba ágyazott
//! szolgáltatók ártalmatlanok. Új `m.*`-ot rajzoló komponensnél is így kell.
//! `drag` vagy `layout` kellene? Akkor `domMax` — és ez a megjegyzés is.
//*
//! `framer-motion`-BŐL IMPORTÁLUNK, SOHA NEM `motion/react`-BŐL. A kettő
//! ugyanaz a kód (a `motion` csomag csak továbbadja), de a `motion/react`
//! `import * as fm`-mel, és az `fm.motion` olvasása miatt a Turbopack a
//! teljes `motion` komponenst a csomagban hagyja — akkor is, ha csak egy
//! `useReducedMotion`-t kérünk belőle. Egyetlen ilyen import elég, és a ~14 kB
//! visszajön; a `motion-features.test.ts` ezt fogja meg.
export function MotionFeatures({ children }: { children: ReactNode }) {
  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}
