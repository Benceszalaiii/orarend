"use client";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  Undo2,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AccountMenu } from "@/components/account-menu";
import { AppearanceMenu } from "@/components/appearance/appearance-menu";
import { SheetDivider, SheetSection } from "@/components/chrome/chrome-sheet";
import { MenuVisibilityMenu } from "@/components/chrome/menu-visibility";
import { PillNav } from "@/components/chrome/pill-nav";
import { RailTips } from "@/components/chrome/rail-tips";
import type { SubjectPickerSpec } from "@/components/chrome/subject-quick-pick";
import { useWideChrome } from "@/components/chrome/use-wide-chrome";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { isViewRoute, saveLastView } from "@/lib/last-view";
import { useHiddenMenu } from "@/lib/use-hidden-menu";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! AZ ÁLLÓ SOR — A FEJLÉC EGYETLEN SORA, MINDEN LAPON
//! ═══════════════════════════════════════════════════════════════════════════
//! MIÉRT NEM ESZKÖZTÁR. A régi sáv laponként nőtt: minden új képesség kapott
//! benne egy gombot, és a sáv addig tördelt, amíg el nem fogyott a lap. Mérve,
//! 2026-09-04-én, éles fejlesztői kiszolgálón:
//!
//!   `/ma`, 375 px-es kijelző → a DOKUMENTUM 445 px széles. A jobb oldali
//!   csoport (harang + osztály + nyitólap + három pirula + fiók) 434 px egy
//!   351 px-es belméretben, és MINDEN gyereke `shrink-0`. A „Tanári" pirula
//!   levágva, a fiókgomb teljesen a képernyőn kívül.
//!
//!   `/orarend`, 375 px → 171 px eszköztár + 133 px ragadó blokk = 304 px a
//!   812-ből. A képernyő 37%-a elmegy, mielőtt EGY óra látszana. A 171 px
//!   ugyanaz a szám, amit a `toolbar-more.tsx` a saját bevezetésével akart
//!   megszüntetni — vagyis a „rejtsünk el négy gombot" válasz nem elég.
//!
//! A BAJ NEM A GOMBOK SZÁMA VOLT, HANEM A SZERKEZET. A váltó két, egymásra
//! merőleges kérdést mosott össze egyetlen pirulasorba: KIÉ az órarend
//! (osztály vagy tanár) és MELYIK nézet (hét vagy ma). Az `/orarend` és a
//! `/tanari` ugyanaz a komponens, csak más `mode`-dal — a negyedik cellának
//! (tanári „Ma") viszont nem maradt hely, csak egy NEGYEDIK pirula egy már
//! túlcsorduló sávban.
//!
//! EZÉRT A FEJLÉC EGY SOR, ÉS A SOR EGY MONDAT: „13C · aug. 31 – szept. 4."
//! Megmondja, kinek és melyik hetét nézed, és ő maga a kapu MINDENHEZ — rá
//! koppintva egy lap nyílik, amiben az alany, a hét és a ritkán nyúlt
//! beállítások gyakoriság szerint vannak sorba rakva.
//!
//! MIÉRT NEM TUD ÚJRA TÚLCSORDULNI. A sor csonkul (`min-w-0` + `truncate`), a
//! jobb oldali csoport pedig FIX: a folyékony váltó (~165 px, lásd
//! `PillNav`) és — ahol nincs lap — a fiók (44 px). 375 px-en a sornak
//! marad ~192 px, fiókkal együtt is ~148. Rajta kívül semmi nem `shrink-0`,
//! tehát a fejléc szélessége a lapok számától független marad.
//! ═══════════════════════════════════════════════════════════════════════════

//! A SÁV MÉRTANA EGY HELYEN ÁLL, ÉS MINDEN LAP INNEN VESZI. Ez a régi
//! `site-nav.tsx` legfontosabb tanulsága, és változatlanul érvényes: a váltó az
//! egyetlen vezérlő, amit egymás után kétszer nyomnak meg (egyszer, hogy
//! elmenj, egyszer, hogy visszagyere). Ha a két lapon máshol van, a második
//! koppintás a semmibe megy. Mérve a régi javítás előtt: 99 px függőleges és
//! 141 px vízszintes ugrás a két lap között.
export const SITE_BAR_MAX = "max-w-[120rem]";
export const SITE_BAR_METRICS = "gap-x-2 px-3 sm:gap-x-3 sm:px-4";

//! A VÁLTÓ (KIÉ ÉS MELYIK, EGY TÁRGYBAN) SAJÁT FÁJLBAN ÁLL: `chrome/pill-nav.tsx`.

//! ─── A LAP CSAK OTT VAN, AHOL KELL ────────────────────────────────────────
//! A LAPOT EGY 375 PX-ES MÉRÉS SZÜLTE, ÉS ELŐSZÖR MINDEN MÉRETRE ÉRVÉNYES
//! VOLT — ez hiba volt. 1280 px-en a sáv közepén ~700 px üresen állt, miközben
//! az osztályválasztó, a naptár és a négy beállítás EGY koppintás mögé volt
//! rejtve. Progresszív feltárás ott, ahol nincs miért: a kattintás ára megvan,
//! a haszna nincs.
//*
//! ÉS A MAGASSÁG NEM AZ ELLENSÉG — EZT ELŐSZÖR ELRONTOTTAM. Az eredeti 304 px
//! nem attól volt rossz, hogy HÁROM sor volt, hanem attól, hogy tizenkét
//! vezérlő állt benne azonos súllyal, csoport és felirat nélkül. Egy sorba
//! zsúfolni mindent ugyanaz a hiba másik irányból: 1440 px-en a teljes
//! vízszintes sáv (1033 px) a SORT nyomta össze „2026. aug…"-ra, vagyis épp azt
//! a dátumot, amit ki kellene mondania.
//*
//! ASZTALON EZÉRT KÉT SOR VAN, RANGSORRAL. A felső sor AZT MONDJA MEG, HOL
//! VAGY: alany, dátum, léptetők, nézetváltó — címsúlyú betű. Az alsó sor AZT,
//! MIT TEHETSZ: identitás, osztály, naptár, majd a nevesített műveletek —
//! halkabb, kisebb, saját csoportokban. A kettőt hajszálvonal választja el. 40
//! px egy 900 px-es asztali képernyőn 4%: a rangsor ennyit bőven megér, és
//! semmi nem tűnik el egy kattintás mögé.
//*
//! TELEFONON VISZONT MARAD AZ EGY SOR + LAP. Ott a második sor abból a 812
//! px-ből menne el, amiből az órarendnek kell élnie — ez volt az eredeti baj.
//! A küszöb mért, nem választott — ugyanaz a React-elem, két alak, egyetlen
//! példányban (ezért kell a médialekérdezés JS-ben: két párhuzamos példány két
//! állapotot és két azonos `id`-t jelentene).
//*
//! ─── A KÜSZÖB MARAD 80rem, MERT A SÁV MÁR NEM A FELIRATOKBÓL ÉL ───────────
//! MÉRVE 2026-09-10-ÉN, 1280 px-es ablakban, az `/orarend`-en: a kiírt
//! feliratú műveletsor 1351 px — 71 px a képernyőn kívül, és a jobb szélén a
//! „Belépés" felirata vágódik le. A küszöb megemelése (85rem) ezt egyszer
//! elfedte volna, de nem oldja meg: minden ÚJ képesség újabb 100–150 px, és a
//! küszöb nem emelhető a végtelenségig — a laptopok többségétől venné el a
//! sávot.
//*
//! EZÉRT NEM A KÜSZÖB NŐTT, HANEM A SÁV LETT ESZKÖZTÁR. A pirulák felirata a
//! szem elől kikerül (a fában marad, lásd
//! `.chrome-rail .sheet-item-text` a `globals.css`-ben), a gomb az ikonjára
//! zsugorodik, és amit a felirat mondott, azt KÉSLELTETÉS NÉLKÜL a buborék
//! mondja meg, a gyorsbillentyűjével együtt (`chrome/rail-tips.tsx`). Ugyanaz
//! a sor 1351-ről ~690 px-re esett: a sáv szélessége innentől nem a képességek
//! SZÁMÁVAL nő, hanem az ikonjaikéval.
//*
//! AMIÉRT EZ NEM A 2026 ELŐTTI IKONSOR VISSZATÉRÉSE. A régi eszköztár baja nem
//! az volt, hogy ikonokból állt, hanem hogy a diák NEM TUDTA MEG, melyik mit
//! nyit: se felirat, se buborék, csak `aria-label`. Itt mindhárom megvan —
//! azonnali buborék névvel és magyarázattal, gyorsbillentyű, és a felirat
//! olvasónévként. Telefonon és táblagépen pedig változatlanul a névvel kiírt
//! lap fut, mert ott sem egér, sem billentyű nincs hozzá.
//*
//* A küszöb a `chrome/use-wide-chrome.ts`-ben áll: a váltó is onnan dönti el,
//* hogy a helyeket saját cellákra bontja-e.

export type LineContent = {
  /** Az alany, ahogy a sor elején áll: „13C" vagy „Kovács B." */
  subject: string;
  //! AZ ALANY VÁLASZTÓJA A VÁLTÓBAN ÁLL, NEM A LAPBAN. A folyékony váltó aktív
  //! szerepe („13C") maga a kapu: rákoppintva a gyorsválasztó nyílik, vagy —
  //! ha a diák így kérte — a böngésző saját listája (`chrome/subject-quick-pick.tsx`).
  /** A lap alanyválasztója; elhagyva a váltó csak a szerepet mutatja. */
  picker?: SubjectPickerSpec;
  /** A hely az adatban: „aug. 31 – szept. 4." vagy „P 09.04". */
  context?: string;
  /** Az A/B hét betűje, ha a nézett héten értelmezhető. */
  weekLetter?: string;
  /** Hány összevonás SZŰR ki órát a nézetből (lásd lentebb). */
  filtered?: number;
  /** Igaz, ha a rács épp a teljes órarendet mutatja (lásd `glance-controls.tsx`). */
  glance?: boolean;
  /** Igaz, ha nem a mai héten/napon állunk — ilyenkor jön elő a „Ma". */
  offCurrent?: boolean;
  onReturn?: () => void;
  //! A GOMB AZT MONDJA, AHOVA VISZ. Hétvégén a visszatérés nem a mai hétre
  //! megy, hanem a következőre (lásd `focusMondayKey`) — ott a „Ma" hazudna.
  //* Elhagyva marad a „Ma"; a takaró (láthatatlan) doboz UGYANEZT a szöveget
  //* kapja, hogy a léptető nyilak helye a felirattól se csússzon el.
  returnLabel?: string;
  returnTitle?: string;
  /** Asztali `‹ ›`. Elhagyva nincs léptető. */
  onStep?: (direction: -1 | 1) => void;
  /** A hétválasztó (naptár). Asztalon a dátumra kattintva nyílik; a `close`
   *  választás után csukja be a buborékot. Telefonon a menü lapjában van. */
  weekPicker?: (close: () => void) => React.ReactNode;
  disabled?: boolean;
};

export function StandingLine({
  line,
  sheet,
  surface = "bar",
  className,
  attention,
}: {
  line?: LineContent;
  /** Telefonon egy pötty a Menü gombon: a lapban valami kész és vár (pl. a
   *  Wrapped, lásd `use-wrapped-nudge.ts`). A szöveg a gomb nevében is áll. */
  attention?: string;
  /** Amit a sorra koppintva kinyíló lap tartalmaz. Enélkül a sor nem gomb. */
  sheet?: React.ReactNode;
  surface?: "bar" | "floating";
  className?: string;
}) {
  const pathname = usePathname();
  const floating = surface === "floating";
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  //* Az eszköztár-alak doboza. A buborék és a gyorsbillentyűk EZEN belül
  //* keresik a vezérlőket (`chrome/rail-tips.tsx`) — a lap-alakban nincs mit
  //* keresni, ott a sorok ki vannak írva.
  const railRef = useRef<HTMLDivElement>(null);
  const sheetId = useId();
  const wide = useWideChrome();
  //* Sáv-alakban nincs mit kinyitni: a tartalom kint van.
  const collapsible = !floating && !wide;
  const [weekOpen, setWeekOpen] = useState(false);
  //! A LAP SAJÁT SORAIT IS A DIÁK SZABJA MEG. Ugyanaz a horog, amit a rács és a
  //! `/ma` is megkérdez a maga soraira — a döntés egy helyen áll, a szűrés ott,
  //! ahol a sor születik (lásd `lib/use-hidden-menu.ts`).
  const menu = useHiddenMenu();

  //! A FIÓK MINDKÉT ALAKBAN UGYANONNAN JÖN. Amíg csak a buborékba volt
  //! beágyazva, sáv-alakban NYOMTALANUL eltűnt — a belépés elérhetetlenné vált
  //! asztali gépen. A törzs ezért egy helyen áll össze, és a két tároló
  //! (buborék vagy sáv) ugyanazt kapja.
  //*
  //! ÉS MINDEN LAPON UGYANAZ A KÉT SZAKASZ. Amíg az „Az oldal" és a „Fiók" csak
  //! a saját `sheet`-et adó lapokon (`/orarend`, `/ma`) állt össze, az
  //! ügyeleten, a teremkeresőn és a kivetítésen a fejléc MÁS ALAKÚ volt: se
  //! második sor asztalon, se lap telefonon, a fiók pedig egy magányos gomb a
  //! váltó mellett. A lap saját szakaszai elöl állnak, ha vannak; a közös rész
  //! mindig. Csak a lebegő tábla (nyitólap) marad nélküle.
  const shared = !floating;
  const sheetBody = shared ? (
    <>
      {sheet && (
        <>
          {sheet}
          <SheetDivider />
        </>
      )}
      {/*//! AZ ALKALMAZÁS SZINTJE JOBBRA, A VÁLTÓ ALÁ. Asztalon a második sor
          //! két térfélre oszlik: balra az, ami EZT az órarendet alakítja
          //! (összevonás, duális, értesítés, naptár), jobbra az, ami az egész
          //! alkalmazásról szól (megjelenés, testreszabás, fiók). A
          //! beállításokat és a fiókot a jobb felső sarokban keresik — ott
          //! is vannak, a nézetváltó alatt (lásd `.rail-end`, `globals.css`). */}
      <SheetSection title="Az oldal" className="rail-end">
        {/*//! A MEGJELENÉS AZ „AZ OLDAL" SZAKASZBA TARTOZIK, NEM A NÉZETEK
            //! MELLÉ. A világos/sötét és a tantárgyszínek nem arról szólnak,
            //! KIT vagy MELYIK HETET nézed — a lapról magáról szólnak. */}
        {menu.shows("appearance") && <AppearanceMenu />}
        {/*//! A HELYEK NEM ITT VANNAK, HANEM A VÁLTÓBAN. Egy darabig itt is
            //! álltak, gyorsgombként — asztalon így ugyanaz a hat hivatkozás
            //! kétszer szerepelt: a váltó buborékában és alatta, ikonsorként.
            //! Most a folyékony váltó viszi őket (`chrome/pill-nav.tsx`):
            //! asztalon saját cellában, telefonon az iránytű buborékában. A
            //! testreszabó jelei maradtak, és ott a váltót rövidítik. */}
        {/*//! A TESTRESZABÓ A SZAKASZ VÉGÉN ÁLL, ÉS SOSEM REJTHETŐ EL. Ez a
            //! szakasz utolsó sora, mert ez az, amihez a legritkábban nyúlnak —
            //! de ott KELL lennie mindenhol, ahol lap van: ez az EGYETLEN út
            //! vissza egy elrejtett sorhoz — a sávban is, ahol egy ikonnyit
            //! vesz el, és akárhányat vissza tud adni. */}
        <MenuVisibilityMenu menu={menu} />
      </SheetSection>
      <SheetDivider />
      {/*//! A FIÓK IS EGY SOR, NEM SORBA TETT GOMB: a gomb veszi fel a sor
          //! alakját, a felirat a gombON BELÜL van. A sor a belépés OKÁT
          //! mondja ki, nem a műveletet — a diáknak nem „fiókra" van
          //! szüksége, hanem arra, hogy a telefonján beállított összevonások a
          //! gépén is meglegyenek. */}
      <SheetSection title="Fiók">
        <AccountMenu variant="row" />
      </SheetSection>
    </>
  ) : null;

  //! A VÁLTÓ AZ EGYETLEN HELY, AHOL MINDEN NÉZET ÁTMEGY — ezért itt jegyezzük
  //! meg, melyiket nézte utoljára a diák, hogy a `/` oda vigye vissza.
  useEffect(() => {
    if (isViewRoute(pathname)) saveLastView(pathname);
  }, [pathname]);

  //* A lap becsukása kívülről. A logika a `toolbar-more.tsx`-ből jön, és
  //* szándékosan ugyanaz: a lapban álló vezérlők MIND saját buborékot vagy
  //* párbeszédet nyitnak, azok portálba kerülnek, és a rájuk eső koppintás a
  //* lap HASZNÁLATA, nem az elhagyása.
  useEffect(() => {
    if (!open) return;
    const layered =
      "[role=dialog],[role=alertdialog],[data-slot=popover-content],[data-radix-popper-content-wrapper]";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      //! AZ ESC A LEGFELSŐ RÉTEGET CSUKJA BE, NEM MINDET.
      if (document.querySelector(layered)) return;
      setOpen(false);
    };
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target) return;
      if (boxRef.current?.contains(target)) return;
      if (target.closest(layered)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open]);

  //* Lapváltáskor a lap magától becsukódik: ami benne állt, a másik nézetről
  //* szólt.
  // biome-ignore lint/correctness/useExhaustiveDependencies: az útvonal a jel
  useEffect(() => setOpen(false), [pathname]);

  //! A FELIRAT CSAK AKKOR TŰNIK EL, HA TÉNYLEG NEM FÉR KI. A második sor
  //! kiírja, mi micsoda — egy felirat nélküli ikonsorban a diákok nem
  //! találták meg az értesítést vagy a naptárat. A sor szélessége viszont a
  //! képességek számával nő (belépve hosszabb a fiók, szűréssel megjelenik a
  //! „Teljes nézet"), ezért a sor MÉRI magát, és fokozatosan zsugorít: előbb
  //! a jobb oldali, ritkán használt csoport (megjelenés, testreszabás, fiók)
  //! vált ikonra, és csak ha ez sem elég, a bal oldali is. A rejtett felirat
  //! a fában marad, és a buborék (`RailTips`) ki is mondja.
  const hasRail = Boolean(sheetBody) && wide;
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!hasRail || !rail) return;
    const fit = () => {
      for (const level of ["", "end", "end all"]) {
        rail.dataset.compact = level;
        if (rail.scrollWidth <= rail.clientWidth + 1) return;
      }
    };
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(rail);
    //* A tartalom is változhat (belépés, szűrésszám). Attribútumot nem
    //* figyelünk, így a saját `data-compact` írásunk nem indít újabb mérést.
    const mutate = new MutationObserver(fit);
    mutate.observe(rail, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => {
      resize.disconnect();
      mutate.disconnect();
    };
  }, [hasRail]);

  return (
    <div
      ref={boxRef}
      className={cn(
        //! `z-50`: AZ ÁLLÓ SOR A LAP LEGFELSŐ RÉTEGE. A lapja és a váltó
        //! buboréka is belőle nyílik lefelé, a rács ragadó fejléce (`z-40`,
        //! lásd `calendar.tsx`) fölé — amíg a sor maga nem volt réteg, a
        //! buborék a rács fejléce ALÁ csúszott.
        "relative z-50 w-full",
        !floating && "flex flex-col",
        floating && "flex items-center",
        floating && SITE_BAR_METRICS,
        floating &&
          //! A LEBEGŐ ALAK SAJÁT, ZÁRT SZÍNVILÁGOT KAP (`.nav-glass`). A lap
          //! alatta papírról kobaltra válthat; a vezérlők kódja egy sorral sem
          //! változik tőle.
          "nav-glass h-auto w-auto gap-1 rounded-full border border-white/14 bg-[oklch(0.17_0.014_250/0.82)] px-1 py-1 shadow-[0_10px_30px_-14px_oklch(0_0_0/0.8)] backdrop-blur-xl",
        className,
      )}
    >
      {/*//! ELSŐ SOR — HOL VAGY. */}
      <div
        className={cn(
          "flex h-11 w-full items-center",
          !floating && SITE_BAR_METRICS,
        )}
      >
        {/*//! A MENÜNEK SAJÁT, MENÜNEK LÁTSZÓ GOMBJA VAN. Eddig a dátum (a `/ma`-n
            //! a nap neve) volt a lap kapuja, egy lefelé mutató nyíllal. Ez
            //! dátumválasztót ígért — a diák a hetet kereste mögötte, nem az
            //! értesítést, a megjelenést vagy a belépést. 375 px-en ráadásul
            //! csak egy „A ▾" fért ki belőle. Most a lapnak saját gombja van,
            //! a világon mindenhol ismert három vonallal, telefonon felül
            //! „Menü" felirattal is — a sor szövege pedig az marad, ami volt:
            //! állítás arról, hol vagy. */}
        {collapsible && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={sheetId}
            aria-label={attention ? `Menü — ${attention}` : "Menü"}
            title="Menü: hét, beállítások, megjelenés, fiók"
            onClick={() => setOpen((v) => !v)}
            className={cn(
              MENU_BUTTON,
              open && "border-ring bg-muted text-foreground",
            )}
          >
            <Menu aria-hidden className="size-4 shrink-0" />
            <span aria-hidden className="max-sm:hidden">
              Menü
            </span>
            {attention && !open && (
              <span
                aria-hidden
                className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-[#4f7d00] ring-2 ring-background dark:bg-[#c8f031] motion-safe:animate-pulse"
              />
            )}
          </button>
        )}

        {line ? (
          //! A LÉPTETŐK A DÁTUMOT FOGJÁK KÖZRE, NEM A SÁVOT. Amíg a `‹` és a
          //! `›` a sor KÜLSŐ két oldalán állt, a nyúló sor széthúzta őket:
          //! 1440 px-en ~1200 px választotta el a két nyilat egymástól —
          //! egy összetartozó páros a képernyő két végén. Egy csoportban
          //! maradnak ezért, a sorral együtt.
          //*
          //! A CSOPORT NYÚLIK, NEM A TARTALMÁHOZ IGAZODIK — ÉS EZ HIBAJAVÍTÁS.
          //! Amíg `xl`-től `flex-none` volt, a csoport szélessége a benne álló
          //! SZÖVEGÉ lett, a szöveg pedig hetente más hosszú: mérve 1440 px-en
          //! a „›" 317.9 px-ről 330.8-ra ugrott egyetlen lapozástól. Vagyis a
          //! lapozó nyíl a lapozás hatására csúszott ki az ujj alól. Nyúló
          //! csoportban a szélesség a sávtól függ, nem a dátumtól; a felső
          //! korlát (`34rem`) pedig gondoskodik arról, hogy széles kijelzőn se
          //! szakadjon el egymástól a két nyíl. A csonkulást a dátum viseli —
          //! abból egy fél is olvasható (lásd `LineButton`).
          <div className="flex min-w-0 flex-1 items-center gap-1 max-sm:-ml-1 sm:gap-1.5 xl:max-w-[34rem] xl:flex-none">
            {/*//! ASZTALON A LÉPTETŐ A SOR MELLETT MARAD. A hetelés tervezés
              //! közben másodpercenkénti művelet; egy lap mögé tenni ott
              //! büntetés. Telefonon nincs: ott a rács húzása lapoz, és a 44
              //! px-es célpontokra nincs hely a sor mellett.
              //*
              //! A KÉT NYÍL EGY PÁR, ÉS A SOR ELEJÉN ÁLL. Amíg a dátumot fogták
              //! közre, a `›` helye a dátum hosszától függött — ezért kellett a
              //! csoportnak nyúlnia, és ezért állt a két nyíl 34rem-re
              //! egymástól. A sor elején egyik változó szélességű rész sincs
              //! ELŐTTÜK: minden héten ugyanannál az x-nél állnak, a csoport
              //! pedig a tartalmához igazodhat. */}
            {line.onStep && (
              <div className="flex shrink-0 items-center max-sm:hidden">
                <button
                  type="button"
                  aria-label="Előző hét"
                  title="Előző hét (←)"
                  disabled={line.disabled}
                  onClick={() => line.onStep?.(-1)}
                  className={STEP}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Következő hét"
                  title="Következő hét (→)"
                  disabled={line.disabled}
                  onClick={() => line.onStep?.(1)}
                  className={STEP}
                >
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </div>
            )}

            {/*//! A DÁTUM ASZTALON MAGA A HÉTVÁLASZTÓ. A naptár eddig a második
                //! sor bal szélén ült, egy ikon mögött — a hét két helyre
                //! szakadt: a dátum fent, az ugrás lent. Most a szöveg, ami
                //! megmondja, melyik hetet nézed, ugyanaz, amire kattintva
                //! másikat választasz. Keskenyebb kijelzőn a sor csak állítás
                //! (a hét a menüben van), 640 px alatt el is marad: ott a
                //! napsáv mondja ki a dátumot, a menü lapja az A/B hetet. */}
            <div className="flex min-w-0 flex-1 items-center gap-1.5 max-sm:hidden">
              {wide && line.weekPicker ? (
                <Popover open={weekOpen} onOpenChange={setWeekOpen}>
                  <PopoverTrigger asChild>
                    <LineButton
                      line={line}
                      open={weekOpen}
                      interactive
                      railShown={Boolean(sheet)}
                      subjectInNav={Boolean(line.picker)}
                      title="Ugrás másik hétre"
                      disabled={line.disabled}
                    />
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto p-1">
                    {line.weekPicker(() => setWeekOpen(false))}
                  </PopoverContent>
                </Popover>
              ) : (
                <LineButton
                  line={line}
                  open={false}
                  interactive={false}
                  railShown={Boolean(sheet) && wide}
                  subjectInNav={Boolean(line.picker)}
                />
              )}
            </div>

            {/*//! A „MA" A DÁTUM UTÁN ÁLL. Csak akkor létezik, ha elnavigáltunk —
              //! a megjelenése a nyilak MÖGÖTT történik, tehát semmit nem tol
              //! el az ujj alól. */}
            {line.onReturn && line.offCurrent && (
              //! „MAI HÉT", NEM „MA". Ugyanebben a sorban, a nézetváltóban áll
              //! egy „Ma" pirula, ami a mai nap NÉZETÉT nyitja. Két azonos
              //! feliratú gomb két különböző dologra — a diák a rosszat nyomta.
              //! Telefonon a felirat nem fér ki (a sor bal oldala 65 px), ott a
              //! gomb ikonra vált; a piros ugyanazt mondja, mint az alkalmazás
              //! többi részén: „most".
              <button
                type="button"
                aria-label={line.returnTitle ?? "Vissza a mai hétre (T)"}
                title={line.returnTitle ?? "Vissza a mai hétre (T)"}
                disabled={line.disabled}
                onClick={line.onReturn}
                className={cn(
                  RETURN_PILL,
                  "bg-brand/15 text-brand transition-colors hover:bg-brand/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none",
                )}
              >
                <Undo2 aria-hidden className="size-4 sm:hidden" />
                <span aria-hidden className="max-sm:hidden">
                  {line.returnLabel ?? "Mai hét"}
                </span>
              </button>
            )}
          </div>
        ) : (
          //* Sor nélkül (nyitólap, designlap) a csoport jobbra tapad — a lebegő
          //* táblán viszont nincs mit kitölteni: ott a tábla maga akkora, mint a
          //* benne álló vezérlők.
          !floating && <span className="min-w-0 flex-1" />
        )}

        {/*//* A sor csoportja `xl`-től a tartalmához igazodik — ez tolja a
            //* nézetváltót a sáv jobb végére. */}
        {line && <span aria-hidden className="hidden flex-1 xl:block" />}

        {/*//! A JOBB OLDALI CSOPORT FIX SZÉLESSÉGŰ, ÉS EZ A TÚLCSORDULÁS ELLENI
          //! BIZTOSÍTÉK. Két pirula és a fiók — se harang, se osztályválasztó,
          //! se nyitólap-ikon. Ami kimaradt, az a lapban van, névvel kiírva. */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <PillNav floating={floating} picker={line?.picker} />
          {/*//! A FIÓK NEM NÉZET, ÉS NEM IS A NÉZETEK TESTVÉRE. A belépésnek
            //! ebben az alkalmazásban EGYETLEN haszna van: átviszi a
            //! beállításokat a másik készülékre (lásd `account-menu.tsx` —
            //! „a belépés itt eszköz, nem cél"). Egy szinkron-kapcsoló viszont
            //! nem érdemel állandó helyet a sávban a „Hét" és a „Ma" mellett:
            //! ott azt ígéri, hogy a lap harmadik fő funkciója.
            //*
            //! EZÉRT A LAPBA KÖLTÖZIK, A SAJÁT NEVE ALÁ — és cserébe 44 px
            //! szabadul fel a sornak minden képernyőn. Ahol NINCS lap (a
            //! nyitólap lebegő táblája), ott marad a helyén: ott a lap az
            //! egyetlen hely, ahol egyáltalán elérhető lenne. */}
          {floating && <AccountMenu />}
        </div>
      </div>

      {/*//! MÁSODIK SOR — MIT TEHETSZ. Ugyanaz a `sheetBody`, csak nem
          //! buborékban: a `.chrome-rail` vízszintes, tömör alakra állítja a
          //! szakaszokat (szakaszcím és magyarázat elmarad, a sorokból pirula
          //! lesz) — lásd `globals.css`. A csoportosítás megmarad: a szakaszok
          //! külön csoportként állnak egymás MELLETT.
          //*
          //! A RANGSOR A KÉT SOR KÖZÖTT VAN, NEM A SORON BELÜL: fent a
          //! címsúlyú állítás, itt a halkabb műveletek, közöttük hajszálvonal.
          //! Ettől olvasható a sáv anélkül, hogy bármit el kellene rejteni. */}
      {sheetBody && wide && (
        <div
          ref={railRef}
          data-compact=""
          className={cn(
            "chrome-rail h-10 w-full border-t border-border/60",
            SITE_BAR_METRICS,
          )}
        >
          {sheetBody}
          <RailTips railRef={railRef} />
        </div>
      )}

      {/*//! A LAP NEM PORTÁLOZOTT RÉTEG, ÉS EZ SZÁNDÉKOS — ugyanaz az érv, amit
          //! a `toolbar-more.tsx` egyszer már megfizetett: a benne álló
          //! vezérlők MIND saját buborékot nyitnak, és ha a lap maga is
          //! elbocsátható réteg lenne, a belőle nyíló buborék kívülre esne, a
          //! lap becsukódna, és vele a még meg sem nyílt tartalom szerelne le a
          //! fáról. Egy sima, a saját fájában maradó doboz ezt a versenyt meg
          //! sem rendezi. */}
      {/*//! A BETÖLTÉS NEM VEHET EL HELYET. A régi sávban egy pörgő korong állt
          //! a hét címkéje mellett: megjelenéskor odébb tolta a mellette álló
          //! vezérlőket, vagyis pont abban a pillanatban mozdult el minden,
          //! amikor a diák épp a lapozó nyilat nyomkodta. Ez a csík a sáv ALSÓ
          //! ÉLÉN fut, kívül a folyamon: nulla képpontot kér, és pontosan azt a
          //! szélességet takarja, ami tölt. */}
      {line?.disabled && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"
        >
          <span className="site-bar-progress block h-full w-1/3 rounded-full bg-brand" />
        </span>
      )}

      {collapsible && open && (
        <div
          id={sheetId}
          className={cn(
            "absolute top-full left-3 z-50 mt-1 w-full max-w-[22rem] sm:left-4 overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-[0_24px_48px_-20px_oklch(0_0_0/0.85)] ring-1 ring-border",
            "max-sm:right-1 max-sm:left-1 max-sm:w-auto max-sm:max-w-none",
          )}
        >
          <div className="max-h-[min(78dvh,40rem)] overflow-y-auto overscroll-contain p-1.5">
            {sheetBody}
          </div>
        </div>
      )}
    </div>
  );
}

const STEP =
  "flex size-8 shrink-0 touch-target items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 motion-reduce:transition-none";

//* Telefonon a két gomb látható mérete 30 px, 4 px réssel — a 375 px-es sor
//* bal oldalán (65 px) ennyi fér el egymás mellett úgy, hogy a nézetváltótól
//* is maradjon 8 px. Mérve 32 px-es gombokkal a „Mai hét" a váltóhoz ért. Durva mutatóval a célpont egy
//* láthatatlan réteggel 44 px-re nő, ugyanaz a fogás, mint a `/ma` napsávján.
const COARSE_HIT =
  "[@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-1.5 [@media(pointer:coarse)]:after:content-['']";

const RETURN_PILL = cn(
  "relative flex shrink-0 items-center justify-center rounded-full text-xs font-semibold max-sm:size-7.5 sm:px-2.5 sm:py-1",
  COARSE_HIT,
);

const MENU_BUTTON = cn(
  "relative flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-input text-sm font-medium text-muted-strong transition-colors dark:bg-input/30 max-sm:size-7.5 sm:px-3",
  "hover:bg-muted hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none",
  COARSE_HIT,
);

//! ─── A SOR MAGA ───────────────────────────────────────────────────────────
//! EZ EGYSZERRE CÍM, ÁLLAPOT ÉS KAPU. Az alany a lap CÍME (ezért `h1`-súlyú
//! betű), a mellette álló szöveg pedig megmondja, hol állsz az adatban. A
//! kettő EGY gomb: az a szöveg nyitja a választót, amelyik magát az állapotot
//! kimondja — nem egy külön ikon mellette.
function LineButton({
  line,
  open,
  interactive,
  railShown,
  subjectInNav,
  className,
  ...button
}: React.ComponentProps<"button"> & {
  line: LineContent;
  open: boolean;
  interactive: boolean;
  /** Igaz, ha alatta a sáv-alak áll: ott az alany és a szűrések száma már kint van. */
  railShown: boolean;
  //! HA A VÁLTÓ AKTÍV SZEREPE VISELI AZ ALANYT („102 ▾"), A SOR NEM ISMÉTLI.
  //! Mérve 375 px-en a `/terem`-en: a kettő együtt a sort egy „102 · B"
  //! pöttyé nyomta, a dátum teljesen eltűnt. Ugyanaz a szabály, mint a
  //! sáv-alaknál: ami kint áll, az a sorban csak a képernyőolvasónak marad.
  subjectInNav: boolean;
}) {
  const body = (
    <>
      {/*//! AZ ALANY SOHA NEM CSONKUL A HELY ELŐTT. Mérve 375 px-en: amíg
          //! mindkét szöveg egyformán zsugorodhatott, a flex a HOSSZABBNAK
          //! hagyta a helyet, és a sor „1… · aug. 31. – szept…." lett — az
          //! osztály neve, a sor legfontosabb szava, három pontra fogyott,
          //! miközben a dátum majdnem teljes maradt. A sorrend fordítva
          //! helyes: a dátum csonkuljon, mert abból egy fél is olvasható
          //! („aug. 31. – szept…"), az alanyból viszont nem.
          //*
          //* A felső korlát a tanári névé: a „13C" 28 px, a „Baranyainé Beck
          //* Gabriella" 190 — enélkül egy hosszú név kiszorítaná az egész
          //* dátumot. 9rem-nél a név is csonkul, de csak azután, hogy a dátum
          //* már elfogyott. */}
      {/*//! AMI A SÁVBAN KINT ÁLL, AZ A SORBAN NEM ISMÉTLŐDIK. Asztalon közvetlenül
          //! alatta az alany választója mutatja ugyanazt a „13C"-t — a sor ott
          //! csak a hetet mondja. A képernyőolvasónak a név megmarad. */}
      <span
        className={cn(
          "max-w-[9rem] shrink-0 truncate font-bold tracking-tight text-foreground",
          (railShown || subjectInNav) && "sr-only",
        )}
      >
        {line.subject}
      </span>
      {line.context && (
        <>
          {!railShown && !subjectInNav && (
            <span aria-hidden className="shrink-0 text-muted-foreground">
              ·
            </span>
          )}
          {/*//! IDŐ MINDIG `tabular-nums`. A sor a hetelés közben minden
              //! lépésnél átíródik; arányos számjegyekkel a mellette álló
              //! vezérlők néhány képpontot ugranának hetenként. */}
          <span className="min-w-0 flex-1 truncate font-medium tabular-nums text-muted-strong">
            {line.context}
          </span>
        </>
      )}
      {line.weekLetter && (
        //! A HÉT BETŰJE ÁLLÍTÁS, NEM LÁBJEGYZET. A duális diáknak ez dönti el,
        //! iskolában vagy munkahelyen van — egy 11 px-es, 10%-os pötty a dátum
        //! végén elveszett. Ahol van hely, kiírva áll („B hét"); telefonon a
        //! betű marad, de ugyanazzal a súllyal.
        <span className="flex h-6 min-w-6 shrink-0 items-center justify-center gap-1 rounded-full bg-primary/18 px-2 text-xs font-bold text-primary ring-1 ring-primary/35 ring-inset">
          <span className="tabular-nums">{line.weekLetter}</span>
          <span className="max-sm:sr-only font-semibold">hét</span>
        </span>
      )}
      {/*//! A SZŰRÉS SZÁMA A SORON MARAD, MERT A SOR AZ EGYETLEN FEJLÉC. Az
          //! összevonás órákat TÜNTET EL a nézetből; ha ennek az egyetlen
          //! nyoma egy becsukott lapban van, a diák egy hiányos órarendet lát,
          //! és nincs miből rájönnie, hogy ő maga szűrte. Ez a `toolbar-more`
          //! badge-ének az érve, és a sor eltűnésével nem szűnt meg. */}
      {/*//* Sáv-alakban a szám az összevonás ikonján ül jelvényként
          //* (`preferences-menu.tsx`) — ott, ahol a szűrés kapcsolható. */}
      {Boolean(line.filtered) && !railShown && (
        //* Telefonon csak a szám fér ki — a „szűrés" szó a lapban, az
        //* Összevonások jelvényénél áll. Kobalt, nem piros: állapot, nem hiba.
        <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
          <span className="sr-only">
            {line.filtered} összevonás szűr a nézetben
          </span>
          <span aria-hidden>
            {line.filtered}
            <span className="max-sm:hidden"> szűrés</span>
          </span>
        </span>
      )}
      {/*//! A SZŰRETLEN NÉZET IS A SORON JELEZ, ugyanazért: a rács ilyenkor a
          //! diák órarendjénél TÖBBET mutat, és a sor az egyetlen fejléc, ami
          //! ezt a lap kinyitása nélkül kimondhatja. Körvonalas, nem tömör —
          //! ne legyen összetéveszthető a szűrések számával. */}
      {line.glance && (
        <span className="shrink-0 rounded-full border border-primary/40 px-1.5 py-px text-[11px] font-semibold text-primary">
          <span className="sr-only">A teljes órarend látszik</span>
          <span aria-hidden>teljes</span>
        </span>
      )}
    </>
  );

  const shape =
    "flex min-w-0 flex-1 touch-target items-center gap-1.5 rounded-full py-1 text-[15px] leading-tight";

  if (!interactive) {
    return <span className={cn(shape, "px-1")}>{body}</span>;
  }

  return (
    //! A SOR NEM CÍM, HANEM VEZÉRLŐ, ÉS EZT LÁTNI KELL RAJTA. Az első
    //! változatban a sor csupasz szöveg volt: `title` és egy hover-háttér volt
    //! az egyetlen jele annak, hogy meg lehet nyomni — érintőképernyőn
    //! MINDKETTŐ láthatatlan, tehát a lapnak nulla jelzése volt. Egy fejléc,
    //! aminek nem látszik, hogy kapu, nem kapu.
    //*
    //* A megoldás a lap SAJÁT vezérlő-nyelve, nem egy új jel: az
    //* osztályválasztó és minden más lenyíló ebben az alkalmazásban
    //* `rounded-full border border-input` + `ChevronDown`. A sor ugyanezt
    //* viseli — így nem kell megtanulni, hogy vezérlő: már ismerős.
    //* A gomb a hétválasztó buborékának kapuja (`PopoverTrigger asChild`):
    //* a Radix a kattintást, az `aria-expanded`-et és a `ref`-et a
    //* továbbadott tulajdonságokon keresztül teszi rá.
    <button
      type="button"
      {...button}
      className={cn(
        shape,
        "border border-input px-2.5 text-left transition-colors dark:bg-input/30",
        "hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60 motion-reduce:transition-none",
        open && "border-ring bg-muted",
        className,
      )}
    >
      {body}
      <ChevronDown
        aria-hidden
        className={cn(
          "ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </button>
  );
}
