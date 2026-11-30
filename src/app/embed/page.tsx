import type { Metadata } from "next";
import { Suspense } from "react";
import { EmbedClient } from "./embed-client";

//! A BEÁGYAZOTT RÁCS NEM KERESŐBE VALÓ. Ugyanaz az adat, mint az `/orarend`,
//! csak keret nélkül — a kereső a teljes lapot indexelje, ne ezt a darabját.
export const metadata: Metadata = {
  title: "Órarend beágyazva - Jedlik Info",
  description: "A Jedlik heti órarendje más oldalakba ágyazva.",
  robots: { index: false, follow: false },
};

export default function Page() {
  //* A `useSearchParams` miatt kell a határ: a váz előre elkészül, a rács a
  //* böngészőben rajzolódik ki a cím alapján.
  return (
    <Suspense fallback={null}>
      <EmbedClient />
    </Suspense>
  );
}
