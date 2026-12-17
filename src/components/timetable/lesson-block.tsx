"use client";

import { m } from "framer-motion";
import { MapPin, Route, Sparkles, Users } from "lucide-react";
import { MotionFeatures } from "@/components/motion-features";
import { accentStyle } from "@/lib/accent";
import { terkepLink } from "@/lib/terkep-link";
import { groupLabel, type LessonRun } from "@/lib/timetable-merge";
import { cn } from "@/lib/utils";
import { MergedBadge } from "./merge-controls";
import { CELL_RADIUS, durationLabel, minLabel, rangeLabel } from "./shared";

export type CalendarEvent = {
  id: string;
  title: string;
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  room: string;
  szakkorName: string;
  szakkorSlug: string;
  kozossegi: boolean;
  cancelled: boolean;
};

//* ---------------------------------------------------------------------------
//* Egy blokk a rácson — egy óra vagy egy összefűzött többórás sáv
//* ---------------------------------------------------------------------------
//! A magasság IDŐARÁNYOS, ezért a kártya tartalma sűrűség-fokozatokban él.
//! A tantárgy és az IDŐPONT minden fokozatban látszik: az időpont az az adat,
//! amiért a diák egyáltalán ránéz az órarendre.
//*
//! A FOKOZATOKAT A CSS VÁLTJA, NEM A REACT (JDLK-72). A kártya MINDEN sorát
//! kirajzoljuk, és a `globals.css` („A KÁRTYA SŰRŰSÉGE") a kártya élő
//! magasságából (`--dur` × `--ppm`) dönti el, melyik látszik. Csippentés közben
//! ez FOLYAMATOS — a sorok beúsznak, a betű nő —, nyugalomban egész fokozatra
//! kerekít, a régi 34/56 px-es küszöbökön. Így a nagyítás képkockánként egyetlen
//! CSS-változó, és a kártya mégis minden léptéken teljes mondatot mond.
//*   • szűk (< 34 px): tantárgy + kezdés egy sorban
//*   • idő (≥ 34 px): az idősáv saját sort kap
//*   • teljes (≥ 56 px): tanár / osztály
//*   • mély (≥ ~104 px, csak nagyítva): teljes tárgynév, teljes tanárnév,
//*     csoport, időtartam — a részletlap első fele, a kártyán

//* Csak a jelvény méretéhez (nem folyamatos): a régi „teljes" küszöb.
const DENSE_FULL = 56;

//! IDŐ-MORFOLÓGIA (csak a teljes nézet, `/orarend`).
//! A rács eddig időtlen volt: a 07:10 ugyanúgy nézett ki délután fél háromkor is.
//! Két állapot hozza vissza az időt — és MINDKETTŐ redundáns jelzés, nem csak
//! szín: a lefutott óra HALVÁNYABB (a „most" vonal fölött van), a futó órán
//! GYŰRŰ van (és ugyanaz az elem szerepel a „most" sávban is).
const PAST_TONE = "opacity-45 saturate-[0.55]";
const ACTIVE_TONE = "z-[5] ring-2 ring-brand/45 shadow-sm";

//! A TEREM ELSŐ OSZTÁLYÚ ADAT. Telefonon az órarendet nem „olvassák", hanem
//! MEGNÉZIK: hova kell menni. A terem eddig csak a legmagasabb sűrűség-fokozaton
//! látszott (a tanárral egy sorban, halványan) — vagyis épp a szűk kijelzőn
//! esett ki elsőként. Mostantól a tantárgy mellett áll, saját jelvényen, MINDEN
//! fokozaton.
//* Csak a teljes nézeté (`roomFirst`): az /event beágyazott kártyája változatlan.
function RoomChip({
  rooms,
  compact,
  routeHref,
}: {
  rooms: string[];
  compact?: boolean;
  routeHref?: string | null;
}) {
  if (rooms.length === 0) return null;
  //! TEREMVÁLTÁS A BLOKKON BELÜL. A dupla óra egy kártya; ha közben termet vált
  //! az osztály, azt eddig SEMMI nem mondta meg — a kártya az első termet írta
  //! ki, a diák meg a másodikban keresett volna. A nyíl és a márkaszínű keret
  //! ezért nem dísz: ez a kártya egyetlen figyelmeztetése.
  const moved = rooms.length > 1;
  const label = rooms.join("→");
  const className = cn(
    "shrink-0 rounded-[4px] px-1 py-px font-bold leading-tight tabular-nums",
    //* A betűméret a kártya sűrűségével nő (`.tt-room`); `compact` csak a
    //* fokozatok nélküli fogyasztóké (az esemény-kártya).
    compact === undefined ? "tt-room" : compact ? "text-[10px]" : "text-[11px]",
    moved
      ? "border border-brand/55 bg-brand/12 text-foreground"
      : "bg-foreground/[0.08] text-foreground dark:bg-foreground/15",
  );
  return routeHref ? (
    <a
      href={routeHref}
      referrerPolicy="no-referrer"
      title={`Útvonal ide: ${rooms[0]}`}
      className={cn(
        className,
        "pointer-events-auto inline-flex items-center gap-0.5 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
      )}
    >
      <Route className="size-[1em] shrink-0" aria-hidden />
      {label}
      <span className="sr-only"> — Útvonal ide: {rooms[0]}</span>
    </a>
  ) : (
    <span
      title={
        moved
          ? `Teremváltás a blokkon belül: ${rooms.join(" → ")}`
          : `Terem: ${rooms[0]}`
      }
      className={className}
    >
      {label}
    </span>
  );
}

//! ─── A BEFOGADÓ OLDAL JELÖLÉSE (`/embed`) ──────────────────────────────────
//! A beágyazásban a befogadó oldal mondhatja meg, hogy egy óra elmarad,
//! módosult vagy új (lásd `lib/embed.ts`). Ez NEM a Jedlikinfo adata, ezért a
//! kártya mindig KIMONDJA, szövegben is — a szín itt csak kísérő, a felirat a
//! jelzés. Az elmaradó óra a helyén marad, áthúzva: a diák lássa, mi esett ki.
const EMBED_STATUS: Record<
  NonNullable<NonNullable<LessonRun["lesson"]["embed"]>["status"]>,
  { label: string; chip: string }
> = {
  //* Az elmaradó kártya szürke (lásd lent), ezért a jelölése nem színre,
  //* hanem a legerősebb kontrasztra épít: az szürkén is olvasható.
  cancelled: { label: "elmarad", chip: "bg-foreground text-background" },
  changed: {
    label: "módosítva",
    chip: "bg-card/80 text-foreground ring-1 ring-inset ring-foreground/35",
  },
  added: { label: "új", chip: "bg-brand text-white" },
};

function EmbedStatusChip({
  status,
  compact,
}: {
  status: keyof typeof EMBED_STATUS;
  compact: boolean;
}) {
  const meta = EMBED_STATUS[status];
  return (
    <span
      className={cn(
        "shrink-0 rounded-[4px] px-1 py-px font-semibold leading-tight",
        compact ? "text-[9.5px]" : "text-[10.5px]",
        meta.chip,
      )}
    >
      {meta.label}
    </span>
  );
}

export function LessonBlock({
  run,
  style,
  pxPerMin,
  reduce,
  muted = false,
  past = false,
  active = false,
  roomFirst = false,
  onHoverChange,
  onUndoMerge,
  onOpen,
  registerCard,
}: {
  run: LessonRun;
  style: React.CSSProperties;
  pxPerMin: number;
  //* `prefers-reduced-motion`: az összevonás azonnal átrendez, nem animál.
  reduce: boolean;
  muted?: boolean;
  //* Már véget ért (csak a mai napon értelmes).
  past?: boolean;
  //* Épp ez fut — ugyanez az elem áll a „most" sávban is.
  active?: boolean;
  //* A terem a tantárgy mellé kerül, minden sűrűség-fokozaton (teljes nézet).
  roomFirst?: boolean;
  onHoverChange?: (subject: string, hovering: boolean) => void;
  onUndoMerge: (identities: string[]) => void;
  //* Teljes nézetben a kártya megnyitja a részletlapot. Beágyazva nincs átadva,
  //* így a kártya pontosan a régi, nem interaktív elem marad.
  onOpen?: () => void;
  //* A morf-átmenethez kell a valódi DOM-elem (lásd view-transition.ts).
  registerCard?: (el: HTMLElement | null) => void;
}) {
  //* Az elfogadott (gesztus előtti) magasság — csak a jelvény méretéhez.
  const heightPx = (run.endMin - run.startMin) * pxPerMin - 3;
  //! A MÉLY FOKOZAT AZ ELSŐ SZAKASZBA KELL, HOGY BEFÉRJEN. A dupla óra kártyája
  //! nyugalomban is magas — de a felénél ott a szünet csíkozott sávja, és ami
  //! odáig nem fér ki, az a csíkokra írna. A mély sorok ezért nem a kártya, hanem
  //! az ELSŐ SZÜNETIG tartó szakasz magasságából döntenek (`--seg`): nagyítás
  //! nélkül a dupla óra ugyanazt mondja, mint a szimpla.
  const seg = run.breaks.length
    ? run.breaks[0].startMin - run.startMin
    : run.endMin - run.startMin;
  const { lesson } = run;
  const subjectKey = lesson.subjectShort || lesson.subject;
  const rooms = run.rooms.join(" · ");
  const roomList = run.rooms.filter(Boolean);
  const span = rangeLabel(run.startMin, run.endMin);
  const lessonCount = run.lessonCount;

  //! A FÉL OSZLOP MELLÉ KELL A NÉV IS. A rácson a csoportbontott óra fél
  //! szélességű — ez a jelzés helyből érkezik, és a keskeny kártyán nincs hely
  //! kiírni, MELYIK csoporté. A buborék és a képernyőolvasónak szánt felirat
  //! ezért mindig kimondja; a részletlapon pedig külön sorban is ott van.
  const group = lesson.wholeClass
    ? ""
    : groupLabel(lesson.group, lesson.subject) || lesson.group;

  //! A KÁRTYA MÁSODIK SORA NÉZETENKÉNT MÁST MOND. Az osztály órarendjén az a
  //! kérdés, KI tartja az órát; a tanárén az, MELYIK OSZTÁLYHOZ kell menni. A
  //! forrás mindkettőt ugyanabban a mezőpárban adja, és mindig pontosan az van
  //! kitöltve, amelyik az adott nézetben új (lásd `timetable.ts`) — ezért itt
  //! nincs `mode`, csak az, hogy melyik mező szólal meg.
  //*
  //! A TEREM ÓRARENDJÉN MINDKETTŐ SZÓL: melyik osztály ül bent, és ki tartja.
  //! Ott az osztály áll elöl (az a hangsúlyos), a tanár mögötte.
  const counterpart = lesson.classShort || lesson.teacherShort;
  const secondary = lesson.classShort ? lesson.teacherShort : "";
  const counterpartLong = [
    lesson.className || lesson.classShort,
    lesson.teacher,
  ]
    .filter(Boolean)
    .join(", ");

  const embedStatus = lesson.embed?.status;
  const cancelled = embedStatus === "cancelled";
  //* A mély fokozat sora: a teljes tárgynév, ha a rövid nem ugyanaz.
  const fullName =
    lesson.subjectShort &&
    lesson.subject &&
    lesson.subject.toLowerCase() !== lesson.subjectShort.toLowerCase()
      ? lesson.subject
      : "";

  const title = [
    embedStatus
      ? [EMBED_STATUS[embedStatus].label, lesson.embed?.note]
          .filter(Boolean)
          .join(": ")
      : null,
    lesson.subject,
    group ? `${group} csoport` : null,
    span,
    lessonCount > 1 ? `${lessonCount} egymást követő óra` : null,
    counterpartLong || counterpart || null,
    rooms || null,
  ]
    .filter(Boolean)
    .join(" — ");

  return (
    //! ÁLLAPOTVÁLTÁS (lásd DESIGN.md). Két külön eszköz, szándékosan:
    //!  • a VESZTES kártya kifutását `AnimatePresence` + `exit` adja — ezt CSS
    //!    nem tudja, mert a React már kivette volna a DOM-ból;
    //!  • a NYERTES kártya szélesedését CSS-átmenet, NEM a Motion `layout`-ja.
    //!    A `layout` skálázással animál, ami 180 ms-ig szétnyomná a feliratot;
    //!    a `layout="position"` viszont a szélességet meg sem mozdítaná. Itt a
    //!    `width`/`left` animálása indokolt: abszolút pozicionált elem, az
    //!    újratördelés a naposzlopon belül marad.
    //! A BELÉPÉST egyik sem adja: nincs `initial`, így a szerver-HTML-ben és JS
    //! nélkül is látszik a rács.
    //* A hover-kiemelés dekoratív, egér-only: a szín redundáns, a tantárgy neve
    //* mindig látszik, ezért nem kell billentyű-elérhetőség/role.
    <MotionFeatures>
      <m.div
        ref={registerCard}
        data-reveal
        layout={false}
        initial={false}
        exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
        transition={{ duration: reduce ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
        onMouseEnter={() => onHoverChange?.(subjectKey, true)}
        onMouseLeave={() => onHoverChange?.(subjectKey, false)}
        style={
          {
            ...style,
            ...accentStyle(subjectKey),
            "--seg": seg,
          } as React.CSSProperties
        }
        title={title}
        className={cn(
          "tt-card group absolute overflow-hidden border acc-tint text-left shadow-xs hover:shadow-sm",
          "transition-[width,left,opacity,filter,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          CELL_RADIUS,
          //! Egy tónus egyszerre: a hover-tompítás a felhasználó AKTUÁLIS
          //! szándéka, ezért erősebb, mint az „ez már elmúlt" jelzés.
          muted
            ? "opacity-35 grayscale-[.5]"
            : //! AZ ELMARADÓ ÓRA NEM ÁTLÁTSZÓ, CSAK SZÜRKE. Átlátszósággal a
              //! jelölése is elhalványulna — márpedig a kártyán az a hír.
              cancelled
              ? "grayscale-[0.85] [&_time]:line-through"
              : past && PAST_TONE,
          active && !cancelled && ACTIVE_TONE,
          embedStatus === "added" && "border-dashed border-foreground/45",
        )}
      >
        {/* SZÜNET-SÁVOK: a többórás blokk nem hazudik egybefüggő órát. */}
        {run.breaks.map((gap) => {
          const gapMin = gap.endMin - gap.startMin;
          //* A pár perces sávot is látni kell — legalább 4 px. A hely és a
          //* magasság a rács `--ppm`-jéből jön, ugyanúgy, mint a kártyáé.
          return (
            <div
              key={`${gap.startMin}-${gap.endMin}`}
              className="tt-break pointer-events-none absolute inset-x-0 flex items-center justify-center acc-break"
              style={
                {
                  top: `calc(${gap.startMin - run.startMin} * var(--ppm) * 1px - 1.5px)`,
                  height: `max(4px, calc(${gapMin} * var(--ppm) * 1px))`,
                  "--gap": gapMin,
                } as React.CSSProperties
              }
              aria-hidden
            >
              {/*//* Nagyítva a sáv kimondja, mi ő — ahol már elfér a felirat. */}
              <span className="tt-break-label rounded-[3px] bg-card/85 px-1 text-[9.5px] font-medium leading-[1.3] tabular-nums text-foreground/70">
                szünet
                {/*//* Keskeny (csoportbontott) kártyán csak a szó fér el. */}
                <span className="tt-break-time">
                  {" "}
                  {rangeLabel(gap.startMin, gap.endMin)}
                </span>
              </span>
            </div>
          );
        })}

        {/*//! A megnyitó gomb a kártya EGÉSZ felületét lefedi, de a DOM-ban külön
          //! elem. A tartalom `pointer-events-none`, az összevonás-jelvény
          //! és a terem útvonallinkje visszakapcsolják maguknak. */}
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            aria-label={`${title} — részletek`}
            className={cn(
              "absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
              CELL_RADIUS,
            )}
          />
        )}

        <div
          className={cn(
            "relative flex h-full flex-col px-1.5 py-1",
            onOpen && "pointer-events-none",
          )}
        >
          <div className="flex items-start gap-1">
            <span
              className={cn(
                "tt-subject min-w-0 flex-1 truncate font-semibold leading-tight text-foreground",
                cancelled && "line-through decoration-2",
              )}
            >
              {lesson.subjectShort || lesson.subject}
            </span>
            {/*//* A szűk kártyán a jelölés a tárgy mellé szorul; ahol van hely,
              //* saját sort kap, hogy a tárgy neve ne fogyjon el mellette. */}
            {embedStatus && (
              <span className="tt-z-inline" aria-hidden>
                <EmbedStatusChip status={embedStatus} compact />
              </span>
            )}
            {roomFirst && (
              <RoomChip
                rooms={roomList}
                routeHref={cancelled ? null : terkepLink({ to: roomList[0] })}
              />
            )}
            {/*//* A szűk kártya kezdése. A felolvasó a saját sorát olvassa
              //* (lentebb, mindig a fában van), ezt nem kell kétszer. */}
            <span
              className="tt-z-inline text-[10px] font-medium leading-tight tabular-nums text-foreground/65"
              aria-hidden
            >
              {minLabel(run.startMin)}
            </span>
            <span className={cn(onOpen && "pointer-events-auto")}>
              <MergedBadge
                hidden={run.hidden}
                onUndo={onUndoMerge}
                compact={heightPx < DENSE_FULL}
              />
            </span>
          </div>

          {fullName && (
            <span className="tt-z-deep tt-row tt-clamp-2 text-[11.5px] font-medium leading-[1.25] text-foreground/80">
              {fullName}
            </span>
          )}

          {embedStatus && (
            <span className="tt-z-time tt-row flex">
              <EmbedStatusChip status={embedStatus} compact={false} />
            </span>
          )}

          <time
            className="tt-z-time tt-row block truncate text-[10.5px] font-medium leading-tight tabular-nums text-foreground/65"
            dateTime={minLabel(run.startMin)}
            title={durationLabel(run.endMin - run.startMin)}
          >
            {span}
            {lessonCount > 1 && (
              <span className="ml-1 font-normal tabular-nums text-foreground/55">
                ×{lessonCount}
              </span>
            )}
            {/*//* Mélyen az időtartam is kiíródik — a részletlap első sora. */}
            <span className="tt-z-deep-inline font-normal text-foreground/55">
              {" · "}
              {durationLabel(run.endMin - run.startMin)}
            </span>
          </time>

          {(rooms || counterpart) && (
            <div className="tt-z-full tt-row flex min-w-0 items-center gap-x-1.5 text-[11px] leading-tight text-muted-strong">
              {/*//* Teljes nézetben a terem már a tantárgy mellett áll — itt csak
                //* ismételné. Beágyazva marad a régi sor. */}
              {rooms && !roomFirst && (
                <span className="shrink-0 font-medium text-foreground/70">
                  {rooms}
                </span>
              )}
              {counterpart && (
                //! A RÖVID KÓD MÉLYEN A TELJES NÉVRE VÁLT, ugyanazon a helyen. A
                //! „BB" a rácson elég, de nagyítva a kártya a részletlap első
                //! felévé válik — ott már „Bence Balogh" a jó mondat. A felolvasó
                //! mindig a teljes nevet kapja.
                <span
                  className={cn(
                    "tt-swap min-w-0 flex-1",
                    //! AZ OSZTÁLY NEM MELLÉKES ADAT A TANÁRI RÁCSON. A tanár
                    //! kártyáján ez az EGYETLEN dolog, ami megkülönbözteti a
                    //! heti nyolc „mat" órát egymástól — ezért ott ugyanolyan
                    //! súlyt kap, mint a terem, nem halványabbat.
                    lesson.classShort && "font-medium text-foreground/70",
                  )}
                >
                  <span className="tt-swap-short" aria-hidden>
                    {counterpart}
                    {secondary && (
                      <span className="ml-1.5 font-normal text-muted-strong">
                        {secondary}
                      </span>
                    )}
                  </span>
                  <span className="tt-swap-long">
                    {counterpartLong || counterpart}
                  </span>
                </span>
              )}
            </div>
          )}

          {group && (
            <span className="tt-z-deep tt-row flex min-w-0 items-center gap-1 text-[11px] leading-tight text-muted-strong">
              <Users className="size-2.5 shrink-0" aria-hidden />
              <span className="truncate">{group}</span>
            </span>
          )}
        </div>
      </m.div>
    </MotionFeatures>
  );
}

export function EventCard({
  event,
  style,
  heightPx,
  past = false,
  active = false,
  roomFirst = false,
  onOpen,
  registerCard,
}: {
  event: CalendarEvent;
  style: React.CSSProperties;
  //* A kártya magassága képpontban, ha a `style` CSS-kifejezést hordoz.
  heightPx?: number;
  past?: boolean;
  active?: boolean;
  roomFirst?: boolean;
  onOpen?: () => void;
  registerCard?: (el: HTMLElement | null) => void;
}) {
  const height = heightPx ?? (style.height as number) ?? 0;
  const compact = height < DENSE_FULL;
  const span = rangeLabel(event.startMin, event.endMin);

  const cardStyle = event.cancelled
    ? style
    : { ...style, ...accentStyle(event.szakkorSlug) };
  const title = `${event.title} — ${event.szakkorName} — ${span}${
    event.room ? ` (${event.room})` : ""
  }`;
  const className = cn(
    "group absolute flex flex-col overflow-hidden border px-1.5 py-1 text-left shadow-xs transition-[transform,box-shadow,opacity,filter] hover:-translate-y-px hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    CELL_RADIUS,
    event.cancelled
      ? "border-destructive/40 bg-destructive/10 text-destructive line-through"
      : "acc-tint-strong text-foreground",
    past && PAST_TONE,
    active && ACTIVE_TONE,
  );

  const body = (
    <>
      <div className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight">
        <span
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            event.cancelled ? "bg-destructive" : "acc-dot",
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate">{event.title}</span>
        {roomFirst && event.room && (
          <RoomChip rooms={[event.room]} compact={compact} />
        )}
      </div>
      <time
        className="mt-px block text-[10.5px] font-medium leading-tight tabular-nums text-foreground/65"
        dateTime={minLabel(event.startMin)}
      >
        {span}
      </time>
      {!compact && (
        <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] leading-tight text-muted-strong">
          {event.kozossegi && !event.cancelled && (
            <Sparkles className="size-2.5 shrink-0 text-brand" aria-hidden />
          )}
          {event.room && !roomFirst && (
            <>
              <MapPin className="size-2.5 shrink-0" aria-hidden />
              <span>{event.room}</span>
              <span aria-hidden>·</span>
            </>
          )}
          <span className="truncate">{event.szakkorName}</span>
        </div>
      )}
    </>
  );

  return (
    <button
      type="button"
      ref={registerCard}
      data-reveal
      onClick={onOpen}
      style={cardStyle}
      title={title}
      aria-label={`${title} — részletek`}
      className={cn(className, "cursor-pointer")}
    >
      {body}
    </button>
  );
}
