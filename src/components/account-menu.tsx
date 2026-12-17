"use client";

import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useState } from "react";
import { SheetItemBody, sheetItem } from "@/components/chrome/chrome-sheet";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! A FIÓK — EGY GOMB A SÁVBAN
//! ═══════════════════════════════════════════════════════════════════════════
//! EZ A LEGKISEBB VEZÉRLŐ A LAPON, ÉS EZ SZÁNDÉKOS. Az oldal nem fiókos
//! szolgáltatás: az órarendhez semmi köze a belépésnek. Aki nem akar
//! bejelentkezni, annak ez a gomb legyen könnyen figyelmen kívül hagyható —
//! ezért nincs se felugró ablak, se „hozz létre fiókot" felhívás, se piros
//! pötty. Egy ikon, ami elmondja, mit ad, ha megnyomják.
//!
//! MIT MOND A GOMB: nem azt, hogy „Bejelentkezés" (arra a kérdésre, hogy
//! „minek?", nem válaszol), hanem azt, hogy a beállítások átjönnek a másik
//! készülékre. A belépés itt eszköz, nem cél.
//! ═══════════════════════════════════════════════════════════════════════════

//! KÉT ALAK, EGY VEZÉRLŐ. `icon`: a nyitólap lebegő tábláján, ahol nincs lap
//! és a hely szűk. `row`: a fejléc lapjában, ahol a sor MAGA a gomb — teljes
//! szélességben kattintható, kiírt névvel (lásd `chrome/chrome-sheet.tsx`).
export function AccountMenu({
  className,
  variant = "icon",
}: {
  className?: string;
  variant?: "icon" | "row";
}) {
  const { data: session, isPending } = useSession();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  if (isPending) return <Placeholder className={className} variant={variant} />;

  return session ? (
    <Suspense
      fallback={<Placeholder className={className} variant={variant} />}
    >
      <SignedIn
        className={className}
        variant={variant}
        name={session.user.name}
        image={session.user.image}
        isAdmin={session.user.isAdmin === true}
        open={open}
        onOpenChange={setOpen}
        busy={busy}
        setBusy={setBusy}
      />
    </Suspense>
  ) : (
    //! ODA TÉRÜNK VISSZA, AHONNAN ELINDULT. A belépés nem egy külön „állomás",
    //! amin át kell menni — a diák ugyanazt a lapot kapja vissza, amit nézett,
    //! csak már a saját beállításaival.
    <SignedOut
      className={className}
      variant={variant}
      next={pathname || "/orarend"}
    />
  );
}

//! A SÁVBAN LÉVŐ GOMB NEM KÉR JELSZÓT — ÁTVISZ ODA, AHOL KÉRÜNK. Ez tudatos:
//! iskolai jelszót kizárólag a `/belepes` lapon gépel be a diák, egy saját
//! címen, ahol a böngésző címsora és a jelszókezelője is látszik. Egy sávból
//! kinyíló, jelszót kérő buborék pont azt a szokást alakítaná ki, amire az
//! adathalászat épül — és a jelszókezelő sem ismerné fel megbízhatóan.
function SignedOut({
  className,
  variant,
  next,
}: {
  className?: string;
  variant: "icon" | "row";
  next: string;
}) {
  const row = variant === "row";
  return (
    <Button
      asChild
      variant="ghost"
      size={row ? "default" : "sm"}
      className={
        row
          ? sheetItem(className)
          : cn("h-9 shrink-0 touch-target gap-1.5 px-2.5", className)
      }
    >
      <Link
        href={`/belepes?tovabb=${encodeURIComponent(next)}`}
        data-key={row ? "f" : undefined}
        title="Belépés az iskolai fiókkal — a beállításaid átjönnek a többi eszközödre"
      >
        <User
          className={cn("size-4 shrink-0", row && "text-muted-foreground")}
          aria-hidden
        />
        {row ? (
          <SheetItemBody
            label="Belépés"
            hint="A beállításaid átjönnek a többi eszközödre"
          />
        ) : (
          <span className="text-xs font-medium max-sm:sr-only">Belépés</span>
        )}
      </Link>
    </Button>
  );
}

//! A BETÖLTÉS ALATT SEM UGRÁL A SÁV. A munkamenet lekérdezése (és belépve a
//! fiókmenü kódjának letöltése) egy hálózati kör; amíg tart, ugyanakkora
//! helyet foglalunk, mint utána. Enélkül a mellette álló vezérlők
//! elcsúsznának, amikor a válasz megjön.
function Placeholder({
  className,
  variant,
}: {
  className?: string;
  variant: "icon" | "row";
}) {
  return (
    <div
      className={cn(
        variant === "row" ? "h-11 w-full" : "size-9 shrink-0",
        className,
      )}
      aria-hidden
    />
  );
}

//* A belépett ág lustán jön (lásd `account-menu-signed-in.tsx`). A betöltés
//* alatt ugyanaz a helykitöltő áll, mint a munkamenet lekérdezése alatt.
const SignedIn = lazy(() =>
  import("./account-menu-signed-in").then((m) => ({ default: m.SignedIn })),
);
