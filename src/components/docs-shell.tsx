import type { ReactNode } from "react";
import { DocsMobileNav, DocsSidebar } from "@/components/docs-sidebar";
import { SiteFooter } from "@/components/site-footer";
import { type DocsPath, docsSection } from "@/lib/docs-nav";
import { cn } from "@/lib/utils";

export type { DocsPath } from "@/lib/docs-nav";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ OLVASNIVALÓK KERETE — TÉMÁK, VÁLTOZÁSOK, ADATVÉDELEM
//! ═══════════════════════════════════════════════════════════════════════════
//! Ezek a lapok nem az órarend részei, hanem a LAPRÓL szólnak. Dokumentációs
//! oldalként viselkednek: asztalon a bal szélen teljes magas, ragadós
//! oldalsáv a lapokkal és a szakaszaikkal (`components/docs-sidebar.tsx`),
//! mellette középen a szöveghasáb; telefonon felső sáv hamburgerrel.
//*
//! CSAK ITT VAN OLDALSÁV. Az órarend lapjain a fejléc és a váltó a navigáció;
//! ott egy oldalsáv a rácstól venné el a helyet.
//*
//! A lapok és szakaszaik listája a `lib/docs-nav.ts`-ben él — a szakaszcímet a
//! lapon is onnan kell rajzolni (`DocsHeading`), hogy a sáv horgonyai sose
//! mutassanak a semmibe.
//! ═══════════════════════════════════════════════════════════════════════════

export function DocsShell({
  current,
  wide = false,
  children,
}: {
  current: DocsPath;
  //* Széles hasáb a kódnak és az élő példának (a beágyazás leírása).
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    //! A LÁBLÉC AKKOR IS ALUL VAN, HA A TARTALOM RÖVID. A `flex-col` + a
    //! láblécen ülő `mt-auto` együtt tolja a lap aljára.
    <div className="flex min-h-[100dvh] flex-col">
      <DocsMobileNav current={current} />
      <div className="mx-auto flex w-full max-w-[90rem] flex-1">
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 self-start border-r border-border lg:block">
          <DocsSidebar current={current} />
        </aside>
        <main className="min-w-0 flex-1 px-5 pt-8 pb-16 sm:px-8 lg:px-12 lg:pt-14">
          <div className={cn("mx-auto", wide ? "max-w-4xl" : "max-w-2xl")}>
            {children}
          </div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

//* A szakasz címsora — a cím és a horgony a `lib/docs-nav.ts`-ből. A
//* `scroll-mt-20` a horgonyra ugráskor hagy helyet a telefonos felső sávnak.
export function DocsHeading({ page, id }: { page: DocsPath; id: string }) {
  const section = docsSection(page, id);
  return (
    <h2
      id={section.id}
      className="scroll-mt-20 text-base font-semibold text-foreground"
    >
      {section.title}
    </h2>
  );
}
