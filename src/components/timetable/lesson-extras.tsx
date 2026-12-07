"use client";

import {
  Cast,
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  Link2,
  Lock,
  LogIn,
  Maximize2,
  MonitorUp,
  Pencil,
  Plus,
  Presentation,
  Radar,
  School,
  Users,
  Video,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/lib/auth-client";
import {
  classKeys,
  extrasKey,
  formatScreenAddress,
  type LessonLink,
  type LinkService,
  linkDisplayName,
  linkService,
  linkShortName,
  linksFor,
  meetFirst,
  parseScreenAddress,
  type ScreenAddress,
  type ScreenHost,
  type SharedScreen,
  sanitizeLinkLabel,
  sanitizeLinkUrl,
  screenFor,
  screenTaskPageUrl,
  sharedScreenFor,
  type TeacherLink,
  teacherLinksFor,
} from "@/lib/lesson-extras";
import {
  addLessonLink,
  type MutationResult,
  removeLessonLink,
  removeScreenHost,
  saveScreenHost,
  useLessonExtras,
} from "@/lib/lesson-extras-store";
import {
  type DiscoveryProgress,
  discoverScreen,
  discoveryAddresses,
  SCHOOL_HOST_PREFIX,
  thirdOctetCandidates,
} from "@/lib/screen-discovery";
import {
  addTeacherLink,
  removeRoomScreen,
  removeTeacherLink,
  saveRoomScreen,
  useSharedExtras,
  useTeacherSelf,
} from "@/lib/shared-extras-store";
import { cn } from "@/lib/utils";
import { liveStreamOfTeacher, useLiveStreams } from "@/lib/webrtc-live";
import type { StreamSummary } from "@/lib/webrtc-shared";
import { canViewInPage } from "./screentask-viewer";

//* ---------------------------------------------------------------------------
//* Linkek, Meet, kivetítés és képernyőmegosztás a részletlapon (JDLK-71)
//* ---------------------------------------------------------------------------
//! KÉT KÜLÖN KULCS, ÉS A LAP KIMONDJA, MELYIK MIHEZ TARTOZIK. A link a tanár +
//! tantárgy párhoz (minden órájukon ott van), a kivetítő címe a tanár + terem
//! párhoz (a ScreenTask a terem gépén fut). Lásd `src/lib/lesson-extras.ts`.
//!
//! BELÉPÉS NÉLKÜL IS MŰKÖDIK, CSAK HELYBEN. Vendégként a sorok a készülék
//! `localStorage`-ába kerülnek; belépve a fiókba, és minden eszközön
//! megjelennek (a vendég sorai a belépéskor átköltöznek — lásd
//! `lesson-extras-store.ts`). A felület a kettőt ugyanúgy kezeli; a vendég
//! egy sort kap arról, mit nyerne a belépéssel.
//!
//! ─── EGY SOR JELVÉNY, NEM HÁROM SZAKASZ ────────────────────────────────────
//! Eddig a Linkek, a Kivetítés és a Képernyőmegosztás egy-egy teljes szakasz
//! volt, magyarázó bekezdéssel akkor is, ha üres — egy átlagos órán a lap fele
//! arról szólt, mi NINCS. Most minden mentett elem maga a jelvény, és egy
//! koppintással nyílik; ami üres, az egy halk, szaggatott „+" jelvény. Az
//! űrlap és a szerkesztés csak koppintásra nyílik ki a sor alatt. Ide kerül
//! majd a többi kiegészítő is: egy új fajta egy új jelvény, nem egy új szakasz.

const INPUT =
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 sm:text-sm dark:bg-input/30";

const ICON_ACTION = "shrink-0 text-muted-foreground pointer-coarse:size-9";

//* A jelvény alapja. Érintőképernyőn magasabb: a mutatóeszközt kérdezzük, nem
//* a szélességet (lásd `.touch-target` a `globals.css`-ben).
const CHIP =
  "inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-10 [&_svg]:size-3.5 [&_svg]:shrink-0";
//* Mentett adat: telt, egy koppintás és nyílik.
const CHIP_DATA = cn(
  CHIP,
  "bg-foreground/[0.08] text-foreground hover:bg-foreground/[0.14]",
);
//* Üres fajta: halk, szaggatott keret. Kinyitva telik be, mint egy adat.
const CHIP_ADD = cn(
  CHIP,
  "border border-dashed border-foreground/25 text-muted-strong hover:border-foreground/40 hover:text-foreground aria-expanded:border-solid aria-expanded:border-transparent aria-expanded:bg-foreground/[0.14] aria-expanded:text-foreground",
);
//* Tanári művelet (még nincs mit nézni, de ő indíthatja): egyszerű keret.
const CHIP_ACTION = cn(
  CHIP,
  "border border-foreground/20 text-foreground hover:bg-foreground/[0.08]",
);

const SERVICE_ICONS: Record<
  LinkService,
  React.ComponentType<{ className?: string }>
> = {
  meet: Video,
  classroom: School,
  teams: Users,
  drive: FolderOpen,
  docs: FileText,
  sheets: FileSpreadsheet,
  slides: Presentation,
  forms: ClipboardList,
};

type Panel =
  | { kind: "link" }
  | { kind: "screen"; room: string }
  | { kind: "edit" }
  | null;

function samePanel(a: Panel, b: Panel) {
  if (!a || !b || a.kind !== b.kind) return false;
  return a.kind !== "screen" || (b.kind === "screen" && a.room === b.room);
}

type RoomScreen = {
  room: string;
  //* A terem közös címe — egy tanár állította be, mindenkinek ez nyílik.
  shared: SharedScreen | null;
  //! A DIÁK SAJÁT CÍME CSAK TARTALÉK. Ott kell, ahol még egyik tanár sem
  //! állította be a termet; amint van közös cím, az nyer, és a saját elbújik.
  personal: ScreenHost | null;
  screen: ScreenAddress | null;
  //* Tanár a TEREM címét írja; diák csak a sajátját, és csak ha nincs közös.
  canEdit: boolean;
};

export function LessonExtrasSection({
  teacher,
  subject,
  classes,
  rooms,
}: {
  //* A tanár jele: a diák nézetében a kártyáról, a tanáriban a nézett tanáré.
  teacher: string;
  subject: string;
  //* Az óra osztálya(i): a diák nézetében a nézett osztály, a tanáriban a
  //* kártyáé. A tanári linkek osztályra szűkítéséhez kell.
  classes: string[];
  rooms: string[];
}) {
  const { data: session, isPending } = useSession();
  const userId = session?.user.id ?? null;
  const { status, extras } = useLessonExtras(userId);
  const { status: sharedStatus, shared } = useSharedExtras();
  const self = useTeacherSelf(userId, session?.user.isTeacher === true);
  //* Közös, lassú lekérdezés — akárhány doboz kérdezi, egy kérés megy (lásd
  //* `webrtc-live.ts`).
  const live = liveStreamOfTeacher(useLiveStreams(), teacher);
  const [panel, setPanel] = useState<Panel>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  //* A lap közepe görget (lásd `LessonSheet`): a kinyílt rész kerüljön is
  //* szem elé, ne a hajtás alatt nyíljon ki.
  const panelKey = panel
    ? `${panel.kind}:${"room" in panel ? panel.room : ""}`
    : "";
  useEffect(() => {
    if (!panelKey) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    panelRef.current?.scrollIntoView({
      block: "nearest",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [panelKey]);

  //! TANÁR NÉLKÜL NINCS KULCS. Mindkét sor a tanárhoz kötődik; ha a forrás nem
  //! adott tanárt, nincs mihez menteni — a sor ilyenkor meg sem jelenik.
  if (!extrasKey(teacher) || isPending) return null;

  const loading = status === "loading" || sharedStatus === "loading";
  const failed = status === "error";
  const distinctRooms = [...new Set(rooms.filter((room) => extrasKey(room)))];
  //* Teremváltásos blokknál termenként külön cím kell — ott kiírjuk, melyik.
  const showRoom = distinctRooms.length > 1;
  //! A SAJÁT ÓRA A TANÁR JELÉN MÚLIK, NEM A NÉZETEN. Egy tanár más tanár
  //! órarendjét is megnyithatja — oda nem tehet fel linket.
  const ownLesson = self.short !== null && self.short === extrasKey(teacher);
  const hasSubject = extrasKey(subject) !== null;
  const lessonClasses = classKeys(classes);

  const teacherLinks: TeacherLink[] = hasSubject
    ? meetFirst(teacherLinksFor(shared, teacher, subject, classes))
    : [];
  const links: LessonLink[] = hasSubject
    ? meetFirst(linksFor(extras, teacher, subject))
    : [];
  const screens: RoomScreen[] = distinctRooms.map((room) => {
    const sharedScreen = sharedScreenFor(shared, room);
    const personal = screenFor(extras, teacher, room);
    return {
      room,
      shared: sharedScreen,
      personal,
      screen: sharedScreen ?? personal,
      canEdit: self.isTeacher || !sharedScreen,
    };
  });
  const screenLabel = (room: string) =>
    showRoom ? `Kivetítés · ${room}` : "Kivetítés";

  const editable =
    (ownLesson && teacherLinks.length > 0) ||
    links.length > 0 ||
    screens.some((s) => s.screen && s.canEdit);

  const toggle = (next: Exclude<Panel, null>) => {
    setError(null);
    setPanel((current) => (samePanel(current, next) ? null : next));
  };

  const act = async (id: string, action: () => Promise<MutationResult>) => {
    setBusyId(id);
    setError(null);
    const result = await action();
    setBusyId(null);
    if (!result.ok) setError(result.message);
    return result;
  };

  const editingScreen =
    panel?.kind === "screen"
      ? (screens.find((s) => s.room === panel.room) ?? null)
      : null;

  return (
    <div className="px-4 py-3">
      <ul
        aria-label="Az órához"
        className="flex flex-wrap items-center gap-1.5"
      >
        <ShareChip
          live={live}
          ownLesson={ownLesson}
          subject={subject}
          classes={classes}
          rooms={distinctRooms}
        />
        {screens.map(
          (s) =>
            s.screen && (
              <li key={`screen-${s.room}`} className="max-w-full">
                <ScreenChip
                  room={s.room}
                  teacher={teacher}
                  screen={s.screen}
                  isShared={s.shared !== null}
                  label={screenLabel(s.room)}
                />
              </li>
            ),
        )}
        {teacherLinks.map((link) => (
          <li key={link.id} className="max-w-full">
            <LinkChip link={link} fromTeacher />
          </li>
        ))}
        {links.map((link) => (
          <li key={link.id} className="max-w-full">
            <LinkChip link={link} />
          </li>
        ))}

        {loading ? (
          <li className="flex h-8 items-center px-1.5 pointer-coarse:h-10">
            <Spinner className="size-3.5" />
          </li>
        ) : (
          <>
            {hasSubject && (
              <li>
                <AddChip
                  label="Link"
                  name={ownLesson ? "Link a diákoknak" : "Link hozzáadása"}
                  expanded={panel?.kind === "link"}
                  controls={panelId}
                  onClick={() => toggle({ kind: "link" })}
                />
              </li>
            )}
            {screens.map(
              (s) =>
                !s.screen && (
                  <li key={`add-screen-${s.room}`}>
                    <AddChip
                      label={screenLabel(s.room)}
                      name={
                        self.isTeacher
                          ? `A ${s.room} terem kivetítőjének címe`
                          : `Kivetítő címének megadása (${s.room})`
                      }
                      expanded={
                        panel?.kind === "screen" && panel.room === s.room
                      }
                      controls={panelId}
                      onClick={() => toggle({ kind: "screen", room: s.room })}
                    />
                  </li>
                ),
            )}
            {editable && (
              <li>
                <button
                  type="button"
                  className={cn(
                    CHIP_ADD,
                    "w-8 justify-center px-0 pointer-coarse:w-10",
                  )}
                  aria-label="Linkek és kivetítés szerkesztése"
                  title="Szerkesztés"
                  aria-expanded={panel?.kind === "edit"}
                  aria-controls={panel?.kind === "edit" ? panelId : undefined}
                  onClick={() => toggle({ kind: "edit" })}
                >
                  <Pencil aria-hidden />
                </button>
              </li>
            )}
          </>
        )}
      </ul>

      {failed && !loading && links.length === 0 && (
        <p className="mt-2 text-pretty text-xs text-muted-foreground">
          Most nem sikerült betölteni a mentett linkjeidet.
        </p>
      )}

      {panel && (
        <div
          ref={panelRef}
          id={panelId}
          className="mt-2.5 scroll-mb-3 rounded-xl bg-foreground/[0.04] px-3 py-3 animate-in fade-in-0 slide-in-from-top-1 duration-150 motion-reduce:animate-none"
        >
          {panel.kind === "link" && (
            <LinkForm
              classes={ownLesson ? lessonClasses : null}
              onCancel={() => setPanel(null)}
              onSubmit={async (url, label, onlyTheseClasses) => {
                const result = ownLesson
                  ? await addTeacherLink({
                      teacher,
                      subject,
                      classes: onlyTheseClasses ? lessonClasses : [],
                      url,
                      label,
                    })
                  : await addLessonLink(userId, {
                      teacher,
                      subject,
                      url,
                      label,
                    });
                if (result.ok) setPanel(null);
                return result;
              }}
            />
          )}

          {panel.kind === "screen" && editingScreen && (
            <ScreenForm
              key={editingScreen.room}
              className=""
              initial={
                editingScreen.screen
                  ? formatScreenAddress(editingScreen.screen)
                  : ""
              }
              room={editingScreen.room}
              hint={
                self.isTeacher
                  ? `A ${editingScreen.room} terem címe lesz mindenkinek, amíg egy tanár át nem írja. A ScreenTask ablakában látható; port nélkül 7070.`
                  : "Csak neked mentjük. A tanári gépen, a ScreenTask ablakában látható. Port nélkül 7070."
              }
              onCancel={() => setPanel(null)}
              onSubmit={async (address) => {
                const result = await act(`screen-${editingScreen.room}`, () =>
                  self.isTeacher
                    ? saveRoomScreen(editingScreen.room, address)
                    : saveScreenHost(userId, {
                        teacher,
                        room: editingScreen.room,
                        ...address,
                      }),
                );
                if (result.ok) setPanel(null);
                return result;
              }}
            />
          )}

          {panel.kind === "edit" && (
            <ul className="space-y-0.5">
              {/*//* Ugyanabban a sorrendben, mint a jelvények. */}
              {screens.map((s) => {
                if (!s.screen || !s.canEdit) return null;
                const editsShared = self.isTeacher;
                const removable = editsShared ? s.shared : s.personal;
                return (
                  <EditRow
                    key={`edit-screen-${s.room}`}
                    icon={Cast}
                    name={screenLabel(s.room)}
                    meta={
                      <>
                        <span className="font-mono">
                          {formatScreenAddress(s.screen)}
                        </span>
                        {!s.shared && " · saját"}
                      </>
                    }
                    busy={busyId === `screen-${s.room}`}
                    editLabel={
                      editsShared
                        ? "A terem címének módosítása"
                        : "Cím módosítása"
                    }
                    onEdit={() => toggle({ kind: "screen", room: s.room })}
                    removeLabel={
                      editsShared ? "A terem címének törlése" : "Cím törlése"
                    }
                    onRemove={
                      removable
                        ? () =>
                            void act(`screen-${s.room}`, () =>
                              s.shared && editsShared
                                ? removeRoomScreen(s.room)
                                : s.personal
                                  ? removeScreenHost(userId, s.personal)
                                  : Promise.resolve({ ok: true } as const),
                            )
                        : undefined
                    }
                  />
                );
              })}
              {ownLesson &&
                teacherLinks.map((link) => (
                  <EditRow
                    key={link.id}
                    icon={serviceIcon(link.url)}
                    name={linkDisplayName(link)}
                    //! KIMONDJUK, KI LÁTJA. A tanár ne azt higgye, hogy a
                    //! szűkített link minden osztálynál ott van.
                    meta={
                      link.classes.length > 0
                        ? link.classes.join(", ").toUpperCase()
                        : "minden osztály"
                    }
                    busy={busyId === link.id}
                    onRemove={() =>
                      void act(link.id, () => removeTeacherLink(link.id))
                    }
                  />
                ))}
              {links.map((link) => (
                <EditRow
                  key={link.id}
                  icon={serviceIcon(link.url)}
                  name={linkDisplayName(link)}
                  busy={busyId === link.id}
                  onRemove={() =>
                    void act(link.id, () => removeLessonLink(userId, link.id))
                  }
                />
              ))}
            </ul>
          )}

          {!userId && <GuestNote />}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function serviceIcon(url: string) {
  const service = linkService(url);
  return service ? SERVICE_ICONS[service] : Link2;
}

//! ═══════════════════════════════════════════════════════════════════════════
//! „ÉLŐ KÉPERNYŐ" — ÉS „MEGOSZTOM A KÉPERNYŐM"
//! ═══════════════════════════════════════════════════════════════════════════
//! UGYANAZ A JELVÉNY MÁST MOND A KÉT OLDALNAK, mert ugyanarra a helyzetre két
//! kérdés van. A diáké: „látom valahol, amit a tanár mutat?" A tanáré: „hogy
//! mutassam meg?" A diák a tanári gombot nem értené, a tanár meg a saját
//! óráján a diák szemszögét látná.
//!
//! A PIROS PÖTTY ITT IS A „MOST". Az alkalmazásban a piros egyetlen dolgot
//! jelent: ami épp most történik. Az élő adás pontosan az.
//!
//! ─── A MEGOSZTÁS A TANÁRHOZ TARTOZIK, NEM EHHEZ AZ ÓRÁHOZ ──────────────────
//! Ezért elég a KÁRTYA TANÁRÁT megkérdezni: ha ő épp megoszt, a jelzés
//! megjelenik — akkor is, ha épp két osztálynak tartja ugyanazt az órát, és
//! akkor is, ha a diák egy másik csoport kártyáján nézi. Nem kell eldönteni,
//! „melyik" óráé a megosztás, mert nem óráé.
//!
//! ─── AMIT A GOMB CSAK ELŐKÉSZÍT ────────────────────────────────────────────
//! A gomb nem indítja el a megosztást, csak ÁTVISZ a `/webrtc` lapra, kész
//! címmel. Nem lustaságból: a képernyő megosztását a böngésző csak KÖZVETLEN
//! felhasználói mozdulatra engedi, és egy oldalváltás után a mozdulat már nem
//! számít „közvetlennek". Az utolsó koppintás ezért ott történik, ahol a kép
//! is megjelenik.
function ShareChip({
  live,
  ownLesson,
  subject,
  classes,
  rooms,
}: {
  live: StreamSummary | null;
  ownLesson: boolean;
  subject: string;
  classes: string[];
  rooms: string[];
}) {
  if (live) {
    const name = `${live.title}${live.locked ? " · jelszóval" : ""}`;
    return (
      <li className="max-w-full">
        <Link
          href={`/webrtc?adas=${encodeURIComponent(live.id)}`}
          className={cn(CHIP, "bg-brand/15 text-foreground hover:bg-brand/25")}
          aria-label={`Élő képernyő megnyitása: ${name}`}
          title={name}
        >
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full bg-brand"
          />
          Élő képernyő
          {live.locked && <Lock className="text-muted-strong" aria-hidden />}
        </Link>
      </li>
    );
  }
  //* Semmi mondanivaló: se élő adás, se jog indítani.
  if (!ownLesson) return null;

  //! A CÍM AZ ÓRÁBÓL ÁLL ÖSSZE, HOGY A TANÁRNAK NE KELLJEN GÉPELNIE. Tantárgy,
  //! osztály(ok), terem — pont az a három dolog, amivel egy diák a listában
  //! felismeri a saját óráját. Több osztálynál MIND ott van, mert a megosztás
  //! is mindnek szól.
  const suggested = [
    subject,
    classes.filter(Boolean).join(", ").toUpperCase(),
    rooms.join(", "),
  ]
    .filter((part) => part.length > 0)
    .join(" · ");

  return (
    <li className="max-w-full">
      <Link
        href={`/webrtc?cim=${encodeURIComponent(suggested)}`}
        className={CHIP_ACTION}
        title="Telepítés nélkül, a böngészőből. A diákjaid az óráik mellett látják meg."
      >
        <MonitorUp aria-hidden />
        Megosztom a képernyőm
      </Link>
    </li>
  );
}

function LinkChip({
  link,
  fromTeacher = false,
}: {
  link: Pick<LessonLink, "url" | "label">;
  //* A tanár által feltett link — mindenki látja, csak ő törölheti.
  fromTeacher?: boolean;
}) {
  const Icon = serviceIcon(link.url);
  const name = linkShortName(link);
  //* A jelvényen csak a név fér el; a teljes cím a buborékban.
  const where = linkDisplayName({ url: link.url, label: null });
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={CHIP_DATA}
      aria-label={`${name} (új lapon${fromTeacher ? ", a tanár linkje" : ""})`}
      title={`${name === where ? where : `${name} · ${where}`}${fromTeacher ? " · a tanár linkje" : ""}`}
    >
      <Icon aria-hidden />
      <span className="min-w-0 truncate">{name}</span>
      {fromTeacher && (
        <GraduationCap className="text-muted-strong" aria-hidden />
      )}
    </a>
  );
}

//! ─── A KIVETÍTÉS JELVÉNYE ──────────────────────────────────────────────────
//! A BÖNGÉSZŐ DÖNTI EL, NEM A PRÓBÁLKOZÁS. Ahol a lapba ágyazott képet a
//! böngésző `https`-re írná át, ott a néző sosem kapna képkockát — ezért
//! ott rögtön a ScreenTask saját oldala nyílik (lásd `canViewInPage`). A
//! kérdés csak a kliensen dönthető el, ezért effektben.
//!
//! SAJÁT LAP, NEM ABLAK. A kivetítés a terem lapján nyílik (`/kivetites/…`):
//! könyvjelzőzhető, a vissza gomb az órarendre hoz, és ugyanaz a néző fut,
//! mint a QR-kódos megnyitásnál. A tanár jele a diák saját (tartalék)
//! címéhez kell — lásd `KivetitesRoom`.
function ScreenChip({
  room,
  teacher,
  screen,
  isShared,
  label,
}: {
  room: string;
  teacher: string;
  screen: ScreenAddress;
  isShared: boolean;
  label: string;
}) {
  const [inPage, setInPage] = useState(false);
  useEffect(() => {
    setInPage(canViewInPage(screen.host));
  }, [screen.host]);
  const pageHref = `/kivetites/${encodeURIComponent(room)}?tanar=${encodeURIComponent(teacher)}`;
  const title = `${formatScreenAddress(screen)}${isShared ? "" : " · saját mentett cím"}`;

  if (inPage) {
    return (
      <Link href={pageHref} className={CHIP_DATA} title={title}>
        <Cast aria-hidden />
        {label}
      </Link>
    );
  }
  return (
    <span className="inline-flex max-w-full items-center gap-px">
      {/*//! ÖNÁLLÓ `http` LAP, NEM BEÁGYAZOTT KÉP — erre a vegyes tartalom
          //! szabálya nem vonatkozik, így minden böngészőben megnyílik. */}
      <a
        href={screenTaskPageUrl(screen)}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(CHIP_DATA, isShared && "rounded-r-md pr-2.5")}
        aria-label={`${label} (új lapon)`}
        title={title}
      >
        <Cast aria-hidden />
        {label}
        <ExternalLink className="size-3! text-muted-strong" aria-hidden />
      </a>
      {isShared && (
        <Link
          href={pageHref}
          className={cn(
            CHIP_DATA,
            "w-8 justify-center rounded-l-md px-0 pointer-coarse:w-10",
          )}
          aria-label={`${label} külön lapon`}
          title="Külön lapon"
        >
          <Maximize2 aria-hidden />
        </Link>
      )}
    </span>
  );
}

function AddChip({
  label,
  name,
  expanded,
  controls,
  onClick,
}: {
  label: string;
  //* A képernyőolvasó felirata — a látható „+ Link" mellé kimondja, mit tesz.
  name: string;
  expanded: boolean;
  controls: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={CHIP_ADD}
      aria-label={name}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={onClick}
    >
      <Plus aria-hidden />
      {label}
    </button>
  );
}

function EditRow({
  icon: Icon,
  name,
  meta,
  busy,
  editLabel,
  onEdit,
  removeLabel,
  onRemove,
}: {
  icon: React.ComponentType<{ className?: string }>;
  name: string;
  meta?: React.ReactNode;
  busy: boolean;
  editLabel?: string;
  onEdit?: () => void;
  removeLabel?: string;
  onRemove?: () => void;
}) {
  return (
    <li className="flex min-h-9 items-center gap-2.5">
      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 py-1 text-sm text-foreground">
        <span className="wrap-anywhere">{name}</span>
        {meta && (
          <span className="ml-2 text-[11px] text-muted-strong">{meta}</span>
        )}
      </span>
      {onEdit && (
        <Button
          size="icon-xs"
          variant="ghost"
          className={ICON_ACTION}
          aria-label={editLabel ?? `„${name}” módosítása`}
          disabled={busy}
          onClick={onEdit}
        >
          <Pencil aria-hidden />
        </Button>
      )}
      {onRemove && (
        <Button
          size="icon-xs"
          variant="ghost"
          className={ICON_ACTION}
          aria-label={removeLabel ?? `„${name}” törlése`}
          disabled={busy}
          onClick={onRemove}
        >
          <X aria-hidden />
        </Button>
      )}
    </li>
  );
}

//! A VENDÉGNEK KI KELL MONDANI, HOL VAN A MENTÉSE. Enélkül a gépén hiába
//! keresné a telefonon felvett linket — és azt hinné, elveszett. Ott mondjuk,
//! ahol ment vagy töröl: a kinyitott űrlap és a szerkesztés alján.
function GuestNote() {
  const pathname = usePathname();
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/60 pt-2.5 text-pretty text-[11px] text-muted-foreground">
      <span>Belépés nélkül csak ezen az eszközön mentődik.</span>
      <Link
        href={`/belepes?tovabb=${encodeURIComponent(pathname)}`}
        className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
      >
        <LogIn className="size-3" aria-hidden />
        Lépj be, és minden eszközödön ott lesz
      </Link>
    </p>
  );
}

function LinkForm({
  classes,
  onSubmit,
  onCancel,
}: {
  //* Tanári linknél az óra osztályai (a szűkítés ajánlatához); `null` = saját
  //* könyvjelző, nincs mire szűkíteni.
  classes: string[] | null;
  onSubmit: (
    url: string,
    label: string | null,
    onlyTheseClasses: boolean,
  ) => Promise<MutationResult>;
  onCancel: () => void;
}) {
  const scopeId = useId();
  const canScope = classes !== null && classes.length > 0;
  const [onlyTheseClasses, setOnlyTheseClasses] = useState(canScope);
  const urlId = useId();
  const labelId = useId();
  const errorId = useId();
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    urlRef.current?.focus();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = sanitizeLinkUrl(url);
    if (!clean) {
      setError(
        "Ez nem érvényes webcím. Adj meg egy http:// vagy https:// kezdetű linket.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onSubmit(
      clean,
      sanitizeLinkLabel(label),
      canScope && onlyTheseClasses,
    );
    setBusy(false);
    if (!result.ok) setError(result.message);
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label htmlFor={urlId} className="sr-only">
        Webcím
      </label>
      <input
        ref={urlRef}
        id={urlId}
        type="text"
        inputMode="url"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="https://classroom.google.com/…"
        className={INPUT}
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        disabled={busy}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      <label htmlFor={labelId} className="sr-only">
        Felirat (nem kötelező)
      </label>
      <input
        id={labelId}
        type="text"
        autoComplete="off"
        maxLength={80}
        placeholder="Felirat (nem kötelező)"
        className={INPUT}
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        disabled={busy}
      />
      {classes === null && (
        //* A saját könyvjelző kulcsa a tanár + tárgy — ezt is kimondjuk, hogy
        //* ne keresse a következő héten egy másik tanár óráján.
        <p className="text-pretty text-[11px] text-muted-foreground">
          Ehhez a tanárhoz és tárgyhoz mented: minden órájukon itt lesz.
        </p>
      )}
      {classes !== null && (
        //! KIMONDJUK, KI LÁTJA. A tanár ne azt higgye, hogy csak magának ment.
        <div className="space-y-1 text-pretty text-[11px] text-muted-foreground">
          {canScope && (
            <label
              htmlFor={scopeId}
              className="flex items-center gap-2 text-xs text-foreground"
            >
              <input
                id={scopeId}
                type="checkbox"
                className="size-4 accent-primary"
                checked={onlyTheseClasses}
                onChange={(event) => setOnlyTheseClasses(event.target.checked)}
                disabled={busy}
              />
              Csak ennek az osztálynak: {classes.join(", ").toUpperCase()}
            </label>
          )}
          <p>
            {canScope && onlyTheseClasses
              ? "Ennek az osztálynak minden diákja látja ennél a tárgynál, belépés nélkül is."
              : "A tárgy minden órájánál látja minden diák, belépés nélkül is."}
          </p>
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <FormButtons
        busy={busy}
        canSubmit={url.trim() !== ""}
        onCancel={onCancel}
      />
    </form>
  );
}

//* ---------------------------------------------------------------------------
//* Kivetítő címe — a részletlapon és a kivetítés lapján is ez az űrlap
//* ---------------------------------------------------------------------------
export function ScreenForm({
  initial,
  hint,
  room,
  onSubmit,
  onCancel,
  className = "mt-2 pl-7",
}: {
  initial: string;
  hint: string;
  //* A terem neve — ebből tippeli a keresés a cím harmadik számát.
  room: string;
  onSubmit: (address: ScreenAddress) => Promise<MutationResult>;
  onCancel: () => void;
  //* A kivetítés lapja a régi behúzással használja; a részletlap panelje nélküle.
  className?: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  //! Keresni csak ott lehet, ahol a néző is működne — ugyanazt a képet tölti.
  const [canSearch, setCanSearch] = useState(false);
  useEffect(() => {
    setCanSearch(canViewInPage(`${SCHOOL_HOST_PREFIX}0.1`));
  }, []);
  const [progress, setProgress] = useState<DiscoveryProgress | null>(null);
  const searchRef = useRef<AbortController | null>(null);
  useEffect(() => () => searchRef.current?.abort(), []);

  const search = async () => {
    if (searchRef.current) {
      searchRef.current.abort();
      return;
    }
    const octets = thirdOctetCandidates(room, value);
    setError(null);
    setNotice(null);
    if (octets.length === 0) {
      setError(
        `A terem nevéből nem derül ki a cím. Írd be az elejét (pl. ${SCHOOL_HOST_PREFIX}12.), és keress újra.`,
      );
      return;
    }
    const controller = new AbortController();
    searchRef.current = controller;
    const result = await discoverScreen(discoveryAddresses(octets), {
      signal: controller.signal,
      onProgress: setProgress,
    });
    searchRef.current = null;
    setProgress(null);
    const ranges = octets.map((o) => `${SCHOOL_HOST_PREFIX}${o}.x`).join(", ");
    switch (result.status) {
      case "found":
        setValue(formatScreenAddress(result.address));
        setNotice(
          result.confirmed
            ? "Megvan! Ellenőrizd, és mentsd el."
            : "Ezen a címen válaszolt egy gép, de képet nem adott — jelszavas ScreenTask lehet. Ellenőrizd, mielőtt mented.",
        );
        break;
      case "not-found":
        setError(
          `Nem válaszolt ScreenTask (${ranges}). Fut a tanári gépen, és egy hálózaton vagy vele? Ha tudod a terem számát, írd be (pl. ${SCHOOL_HOST_PREFIX}12.), és keress újra.`,
        );
        break;
      case "denied":
        setError(
          "A böngésző nem engedi a helyi hálózat elérését. Engedélyezd a címsor melletti ikonnál, és keress újra.",
        );
        break;
      case "aborted":
        break;
    }
  };
  const searching = progress !== null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const address = parseScreenAddress(value);
    if (!address) {
      setError(
        "Helyi hálózati IP-címet adj meg, pl. 192.168.1.20 vagy 192.168.1.20:7070.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    const result = await onSubmit(address);
    setBusy(false);
    if (!result.ok) setError(result.message);
  };

  return (
    <form onSubmit={submit} noValidate className={cn("space-y-2", className)}>
      <label htmlFor={inputId} className="sr-only">
        A ScreenTask címe
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="192.168.1.20:7070"
        className={`${INPUT} font-mono`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        disabled={busy || searching}
        aria-invalid={error ? true : undefined}
        aria-describedby={hintId}
      />
      <p id={hintId} className="text-pretty text-[11px] text-muted-foreground">
        {error ? (
          <span role="alert" className="text-destructive">
            {error}
          </span>
        ) : progress?.phase === "permission" ? (
          <output>
            Engedélyezd a böngészőnek a helyi hálózat elérését a felugró
            ablakban.
          </output>
        ) : progress ? (
          <output>
            Keresés a hálózaton… {progress.done}/{progress.total}
          </output>
        ) : notice ? (
          <output>{notice}</output>
        ) : (
          hint
        )}
      </p>
      <FormButtons
        busy={busy}
        canSubmit={!searching && value.trim() !== ""}
        onCancel={onCancel}
        extra={
          canSearch && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="mr-auto gap-1.5 rounded-full px-3"
              disabled={busy}
              onClick={() => void search()}
            >
              {searching ? (
                <Spinner className="size-3.5" />
              ) : (
                <Radar className="size-3.5" aria-hidden />
              )}
              {searching ? "Leállítás" : "Keresés a hálózaton"}
            </Button>
          )
        }
      />
    </form>
  );
}

function FormButtons({
  busy,
  canSubmit,
  onCancel,
  extra,
}: {
  busy: boolean;
  canSubmit: boolean;
  onCancel: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex justify-end gap-2">
      {extra}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="rounded-full px-3"
        disabled={busy}
        onClick={onCancel}
      >
        Mégse
      </Button>
      <Button
        type="submit"
        size="sm"
        className="rounded-full px-3"
        disabled={busy || !canSubmit}
      >
        {busy ? "Mentés…" : "Mentés"}
      </Button>
    </div>
  );
}
