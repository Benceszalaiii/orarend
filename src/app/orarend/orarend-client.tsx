"use client";

import {
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { FirstPick } from "@/components/timetable/first-pick";
import { TimetablePage } from "@/components/timetable/timetable-page";
import { supportsViewTransition } from "@/components/timetable/view-transition";
import { JiLoader } from "@/components/ui/ji-loader";
import { saveIdentity } from "@/lib/identity";
import { onPrefsChanged } from "@/lib/prefs-events";
import {
  loadCachedSubject,
  loadUrlSubject,
  saveCachedSubject,
  type TimetableSubject,
} from "@/lib/timetable";

//* A lap TELJES tartalma a közös rácslapban van (`timetable-page.tsx`) — itt
//* csak az dől el, KINEK az órarendjéről van szó. A tanári párja: `/tanari`.

//! ═══════════════════════════════════════════════════════════════════════════
//! A KAPU: VÁLASZTÓ VAGY RÁCS (JDLK-68)
//! ═══════════════════════════════════════════════════════════════════════════
//! Ha a címben vagy a készüléken van osztály, a rács nyílik, ahogy eddig.
//! Ha egyikben sincs, a „Kié az órarend?" választó (`first-pick.tsx`) — és
//! NEM a `PUBLIC_DEFAULT_CLASS` hete. Egy idegen osztály órarendje az első
//! képernyőn azt üzente, hogy az oldal már tudja, ki vagy, pedig nem tudta.
//*
//! A DÖNTÉS A BÖNGÉSZŐBEN VAN, A HTML A SZERVEREN KÉSZÜL. A kiszolgáló nem
//! látja a `localStorage`-t, ezért MINDKÉT állapotot kiírja: a választót és a
//! betöltőt. Egy soron belüli szkript még a festés ELŐTT eldönti, melyik
//! látsszon (`data-subject-known` a `<html>`-en, CSS a `globals.css`-ben) —
//! ugyanaz a módszer, mint a téma-szkriptnél (`AppearanceScript`). Enélkül
//! annál, akinek van mentett osztálya, minden megnyitáskor felvillanna a
//! választó, mielőtt a React átvált a rácsra.
//*
//! A HIDRATÁLÁS UTÁN a `useLayoutEffect` veszi át, szintén festés előtt: a
//! lapon belüli navigációnál (a nyitólap gombjáról) a szkript nem fut le, de
//! a layout-hatás igen.
//! ═══════════════════════════════════════════════════════════════════════════

const KNOWN_ATTR = "data-subject-known";

//! A SZKRIPT ÉS A `subjectKnown` UGYANAZT KÉRDEZI, KÉT NYELVEN. Ha az egyik
//! változik (új kulcs, új paraméter), a másiknak is kell — különben a
//! szerver-HTML mást mutat, mint amire a React utána átvált.
const KNOWN_SCRIPT = `try{var c=new URLSearchParams(location.search).get("class");if((c&&c.trim())||localStorage.getItem("orarend:class:v1"))document.documentElement.setAttribute("${KNOWN_ATTR}","")}catch(e){}`;

function subjectKnown(): boolean {
  return Boolean(loadUrlSubject("class") || loadCachedSubject("class"));
}

type Phase = "undecided" | "pick" | "grid";

const subscribeNothing = () => () => {};

export function OrarendPage({
  classes,
  teachers,
}: {
  classes: TimetableSubject[];
  teachers: TimetableSubject[];
}) {
  const [phase, setPhase] = useState<Phase>("undecided");
  //! A SZKRIPT CSAK A SZERVER-HTML-BE KERÜL. Lapon belüli navigációnál a
  //! React kliensoldalon rajzolná ki, ahol egy `<script>` soha nem fut le (és
  //! a React figyelmeztet is miatta) — ott a `useLayoutEffect` dönt helyette.
  //! A szerver-pillanatkép csak a szerveren és a hidratáló renderben `true`,
  //! így a hidratálás pontosan azt találja, amit a szerver kiírt.
  const fromServer = useSyncExternalStore(
    subscribeNothing,
    () => false,
    () => true,
  );

  useLayoutEffect(() => {
    setPhase(subjectKnown() ? "grid" : "pick");
    //* A jelölő a szerver-HTML-nek szólt; innentől a React dönt. Bent hagyva
    //* egy későbbi, lapon belüli visszatérésnél elavult választ adna.
    document.documentElement.removeAttribute(KNOWN_ATTR);
  }, []);

  //! A BEÁLLÍTÁS MÁSHONNAN IS MEGÉRKEZHET. Belépés után a fiókból
  //! szinkronizált beállítások (`prefs-sync.tsx`) egy másik gépen választott
  //! osztályt írnak be — vagy egy másik fülön választott valaki. Ilyenkor a
  //! választó magától átadja a helyét a rácsnak.
  useEffect(() => {
    if (phase !== "pick") return;
    return onPrefsChanged(() => {
      if (subjectKnown()) setPhase("grid");
    });
  }, [phase]);

  if (phase === "grid") {
    return <TimetablePage mode="class" heading="Órarend" />;
  }

  //* A tábla adatát (`/api/most`) csak a döntés UTÁN, a ténylegesen látható
  //* választó kéri le — a szerver-HTML rejtett példánya nem.
  const picker = (
    <FirstPick
      classes={classes}
      teachers={teachers}
      live={phase === "pick"}
      onPickClass={(short, tile) => openGrid(short, tile, setPhase)}
    />
  );

  if (phase === "pick") return picker;

  return (
    <>
      {fromServer ? (
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: festés előtti döntés, lásd fent; a tartalma állandó, felhasználói adat nincs benne.
          dangerouslySetInnerHTML={{ __html: KNOWN_SCRIPT }}
        />
      ) : null}
      <div data-first-pick="">{picker}</div>
      <main
        data-first-wait=""
        className="flex min-h-[100dvh] flex-col bg-card pt-[env(safe-area-inset-top)]"
      >
        <div className="flex flex-1 items-center justify-center py-16">
          <JiLoader />
        </div>
      </main>
    </>
  );
}

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ EGY MOZDULAT: A CSEMPE A PIRULÁBA REPÜL
//! ═══════════════════════════════════════════════════════════════════════════
//! A választott csempe nem tűnik el: átalakul a rács tetején álló pirulává
//! („Diák · 13C", `pill-nav.tsx`), ugyanabban a kék színben. Ez nem díszítés,
//! hanem az egyetlen tanítás, amire szükség van: MEGMUTATJA, HOL LEHET
//! LEGKÖZELEBB OSZTÁLYT VÁLTANI. A választó soha többé nem jön elő magától —
//! innentől a pirula a választó.
//*
//! A PIRULA CSAK AKKOR VAN A LAPON, AMIKOR A RÁCS MÁR KIRAJZOLÓDOTT — addig a
//! betöltő áll. Az átmenet frissítő visszahívása ezért megvárja (legfeljebb
//! `PILL_WAIT_MS`-ig), és addig a böngésző a régi képet tartja: a csempe a
//! választott színben áll, ami maga a visszajelzés. Lassú hálózaton a várakozás
//! lejár, és a csempe a betöltőbe olvad át — rosszabb nem történhet.
//*
//! Csökkentett mozgásnál, és ahol nincs View Transitions, egyszerű csere.
//! ═══════════════════════════════════════════════════════════════════════════

const MORPH = "first-pick";
const PILL_WAIT_MS = 1400;

function openGrid(
  short: string,
  tile: HTMLElement,
  setPhase: (phase: Phase) => void,
) {
  const commit = () => {
    //! A MENTÉS AZ ÁTMENETEN BELÜL VAN. A `saveCachedSubject` szinkron jelzést
    //! küld (`onPrefsChanged`), amire a kapu maga is átvált — ha ez a régi
    //! pillanatkép ELŐTT történne, az átmenet a rácsot venné „régi" képnek.
    saveCachedSubject("class", short);
    saveIdentity("class");
    setPhase("grid");
  };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !supportsViewTransition()) {
    commit();
    return;
  }

  const root = document.documentElement;
  tile.style.setProperty("view-transition-name", MORPH);
  root.dataset.firstPick = "";

  const doc = document as Document & {
    startViewTransition: (cb: () => Promise<void>) => {
      finished: Promise<void>;
      ready: Promise<void>;
      updateCallbackDone: Promise<void>;
    };
  };
  const transition = doc.startViewTransition(async () => {
    flushSync(commit);
    await waitForPill();
  });
  transition.ready.catch(() => undefined);
  transition.updateCallbackDone.catch(() => undefined);
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      delete root.dataset.firstPick;
    });
}

//! IDŐZÍTŐVEL, NEM `requestAnimationFrame`-mel. Az átmenet frissítő
//! visszahívása alatt a böngésző felfüggeszti a lap rajzolását, és vele a
//! képkocka-visszahívásokat is — egy rAF-hurok itt sosem lépne tovább, csak a
//! böngésző saját időkorlátja vetne véget neki.
function waitForPill(): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      const pill = document.querySelector("[data-subject-pill]");
      if (
        (pill && pill.getClientRects().length > 0) ||
        performance.now() - started > PILL_WAIT_MS
      ) {
        resolve();
        return;
      }
      setTimeout(tick, 32);
    };
    tick();
  });
}
