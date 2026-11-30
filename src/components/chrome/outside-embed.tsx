"use client";

import { usePathname } from "next/navigation";

//! ─── A LAP KERETE NEM MEGY BE AZ IFRAME-BE ─────────────────────────────────
//! A gyökér-layout minden nézet alá odateszi a közleményeket, a service
//! workert, a beállítás-, naptár- és értesítés-szinkront és a telepítési
//! tippet. Egy idegen oldalba ágyazott rácsban (`/embed`) egyiknek sincs
//! helye: a közlemény a befogadó lapján zaj, a szinkron a látogató SAJÁT
//! beállításait vinné egy olyan nézetbe, ami nem az övé, a service worker
//! pedig egy harmadik féltől származó keretben amúgy is elszigetelten futna.
//*
//* Kliensoldali kapu, mert a layout egyetlen gyökér: a szerverkomponens
//* gyerekek ugyanúgy átadhatók neki, csak nem rajzolódnak ki.
export function OutsideEmbed({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/embed" || pathname.startsWith("/embed/")) return null;
  return children;
}
