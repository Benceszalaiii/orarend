"use client";

import dynamic from "next/dynamic";
import { MorphingInfinity } from "@/components/ui/morphing-infinity";

//! AZ ÜTEMTERV CSAK A BÖNGÉSZŐBEN RAJZOLÓDIK (`ssr: false`). A lap minden
//! döntése a NÉZŐ mai napjától függ — melyik tanév, mi a „következő" szünet,
//! melyik nap a mai, mi múlt el —, és ezt a szerver nem tudja: egy kiszolgálón
//! előrenderelt év egy másik nap (és másik időzóna) szerint állna össze, majd
//! a hidratáláskor átugrana. A tanév adata úgyis a böngészőből jön
//! (`/api/jedlik`), a szervernek nincs mit előre kiszámolnia.
const UtemtervPage = dynamic(
  () => import("./utemterv-client").then((m) => m.UtemtervPage),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-[100dvh] items-center justify-center bg-background">
        <MorphingInfinity className="size-20 text-muted-foreground" />
      </main>
    ),
  },
);

export function UtemtervLoader() {
  return <UtemtervPage />;
}
