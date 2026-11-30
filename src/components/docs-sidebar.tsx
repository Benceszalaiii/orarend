"use client";

import { ArrowLeft, ArrowUpRight, ChevronRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { BrandLockup } from "@/components/brand/ji-mark";
import { DOCS, type DocsPage, type DocsPath } from "@/lib/docs-nav";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ OLVASNIVALÓK OLDALSÁVJA — DOKUMENTÁCIÓS FA
//! ═══════════════════════════════════════════════════════════════════════════
//! A dokumentációs oldalak megszokott alakja (Nextra): egy fa, ahol minden lap
//! egy kibontható mappa, alatta a lap szakaszai egy vékony vezetővonal
//! mellett. Az aktív sor halvány alapszínt és alapszínű, félkövér betűt kap;
//! görgetés közben az a szakasz világít, amelyiket épp olvasod.
//*
//! A JELENLEGI LAP NYITVA SZÜLETIK, a többi csukva — a fa így megmutatja, mi
//! van még, de nem önti rá az olvasóra a másik két lap összes címét.
//*
//! TELEFONON UGYANEZ A FA egy teljes képernyős menüben, amit a felső sáv
//! hamburgere nyit (`DocsMobileNav`). Szakaszra koppintva a menü becsukódik,
//! és a lap odagörget.
//! ═══════════════════════════════════════════════════════════════════════════

const REPO_URL = "https://github.com/Benceszalaiii/orarend";

//* Ennyivel a nézetablak teteje alatt számít egy szakasz „elkezdettnek" — a
//* címsorok `scroll-mt-20`-ja (5rem) körül, hogy a horgonyra ugrás után az
//* épp odaugrott szakasz világítson.
const SPY_OFFSET = 96;

//! ─── MELYIK SZAKASZT OLVASOD ──────────────────────────────────────────────
//! Az utolsó szakasz, amelyiknek a teteje már a vonal fölé ért. A lap alján a
//! rövid utolsó szakaszok sosem érnék el a vonalat — ott a legutolsó látható
//! nyer, különben a sáv a lap végén is az utolsó előttit mutatná.
function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join("|");

  // biome-ignore lint/correctness/useExhaustiveDependencies: a kulcs a jel
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const els = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
      let next: string | null = null;
      for (const el of els) {
        if (el.getBoundingClientRect().top <= SPY_OFFSET) next = el.id;
      }
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (atBottom) {
        const visible = els.filter(
          (el) => el.getBoundingClientRect().top < window.innerHeight,
        );
        next = visible.at(-1)?.id ?? next;
      }
      setActive(next);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", schedule);
    };
  }, [key]);

  return active;
}

//* A Nextra sorai: kis betű, kerekített sáv, a nem aktív sor halványabb tinta,
//* rámutatva halvány alap. Az aktív sor az alapszín tónusa.
const ITEM =
  "flex w-full rounded-md px-2 py-1.5 text-sm transition-colors [word-break:break-word] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none";
const IDLE = "text-foreground/65 hover:bg-muted hover:text-foreground";
const ACTIVE = "bg-primary/10 font-semibold text-primary";

function PageFolder({
  page,
  current,
  activeSection,
  onNavigate,
}: {
  page: DocsPage;
  current: boolean;
  activeSection: string | null;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(current);
  const listId = useId();
  //! A LAP SORA CSAK AKKOR AKTÍV, HA EGYIK SZAKASZA SEM AZ — a lap tetején,
  //! a cím alatt. Utána a szakasz veszi át a jelölést, ahogy a Nextrában is
  //! a fa levele világít, nem a mappája.
  const pageActive = current && !activeSection;

  return (
    <li className="flex flex-col gap-1">
      <div className="relative">
        <Link
          href={page.href}
          aria-current={current ? "page" : undefined}
          onClick={() => {
            setOpen(true);
            onNavigate?.();
          }}
          className={cn(
            ITEM,
            "pr-8",
            pageActive ? ACTIVE : current ? "text-foreground" : IDLE,
            current && !pageActive && "font-semibold",
          )}
        >
          {page.label}
        </Link>
        {page.sections.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            aria-label={`${page.label}: szakaszok ${open ? "elrejtése" : "megjelenítése"}`}
            onClick={() => setOpen((v) => !v)}
            className="absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center rounded-sm text-foreground/50 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none"
          >
            <ChevronRight
              aria-hidden
              className={cn(
                "size-4 transition-transform duration-200 motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
          </button>
        )}
      </div>
      {open && page.sections.length > 0 && (
        //* A vezetővonal: a gyerekek a mappa alatt, egy hajszálvonal mellett.
        <ul
          id={listId}
          className="relative ms-3 flex flex-col gap-1 ps-3 before:absolute before:inset-y-1 before:start-0 before:w-px before:bg-border"
        >
          {page.sections.map((section) => {
            const active = current && activeSection === section.id;
            return (
              <li key={section.id}>
                <a
                  href={
                    current ? `#${section.id}` : `${page.href}#${section.id}`
                  }
                  aria-current={active ? "location" : undefined}
                  onClick={onNavigate}
                  className={cn(ITEM, active ? ACTIVE : IDLE)}
                >
                  {section.short ?? section.title}
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function DocsTree({
  current,
  onNavigate,
}: {
  current: DocsPath;
  onNavigate?: () => void;
}) {
  const page = DOCS.find((p) => p.href === current);
  const activeSection = useActiveSection(
    page ? page.sections.map((s) => s.id) : [],
  );
  return (
    <>
      {/*//* A Nextra „elválasztója": egy félkövér, nem kattintható felirat. */}
      <p className="mb-2 px-2 py-1.5 text-sm font-semibold text-foreground">
        A lapról
      </p>
      <ul className="flex flex-col gap-1">
        {DOCS.map((doc) => (
          <PageFolder
            key={doc.href}
            page={doc}
            current={doc.href === current}
            activeSection={doc.href === current ? activeSection : null}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </>
  );
}

function SidebarFooter() {
  return (
    <div className="flex flex-col gap-1 border-t border-border px-4 py-3">
      <Link href="/orarend" className={cn(ITEM, IDLE, "items-center gap-2")}>
        <ArrowLeft aria-hidden className="size-4" />
        Vissza az órarendhez
      </Link>
      <a
        href={REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(ITEM, IDLE, "items-center gap-1")}
      >
        Forráskód
        <ArrowUpRight aria-hidden className="size-3.5" />
        <span className="sr-only">(új lapon nyílik)</span>
      </a>
    </div>
  );
}

export function DocsSidebar({ current }: { current: DocsPath }) {
  return (
    <nav aria-label="Olvasnivalók" className="flex h-full flex-col">
      <div className="px-6 pt-6 pb-4">
        <Link
          href="/orarend"
          aria-label="Jedlik Info — vissza az órarendhez"
          className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <BrandLockup className="text-base text-foreground" />
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <DocsTree current={current} />
      </div>
      <SidebarFooter />
    </nav>
  );
}

//! ─── TELEFON: FELSŐ SÁV ÉS TELJES KÉPERNYŐS MENÜ ──────────────────────────
//! Nyitva a lap nem görget alatta (a menü maga görget), az Esc becsukja, és
//! lapváltáskor magától csukódik.
export function DocsMobileNav({ current }: { current: DocsPath }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const menuId = useId();

  // biome-ignore lint/correctness/useExhaustiveDependencies: az útvonal a jel
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="sticky top-0 z-40 lg:hidden">
      <div className="flex h-14 items-center justify-between border-b border-border bg-card/85 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-card/70">
        <Link
          href="/orarend"
          aria-label="Jedlik Info — vissza az órarendhez"
          className="inline-flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <BrandLockup className="text-base text-foreground" />
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Menü bezárása" : "Menü"}
          onClick={() => setOpen((v) => !v)}
          className="grid size-10 place-items-center rounded-md text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none"
        >
          {open ? (
            <X aria-hidden className="size-5" />
          ) : (
            <Menu aria-hidden className="size-5" />
          )}
        </button>
      </div>
      {open && (
        <div
          id={menuId}
          className="fixed inset-x-0 top-14 bottom-0 flex flex-col overflow-y-auto bg-card"
        >
          <div className="flex-1 px-4 py-4">
            <DocsTree current={current} onNavigate={() => setOpen(false)} />
          </div>
          <SidebarFooter />
        </div>
      )}
    </div>
  );
}
