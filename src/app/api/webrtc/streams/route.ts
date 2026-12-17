import { type NextRequest, NextResponse } from "next/server";
import { teacherForHeartbeat } from "@/lib/classroom-store";
import { resolveIdentity } from "@/lib/webrtc-identity";
import {
  isPeerId,
  type StreamSummary,
  sanitizeTitle,
} from "@/lib/webrtc-shared";
import {
  dropStream,
  getStream,
  listStreams,
  putStream,
  webrtcStoreDistributed,
} from "@/lib/webrtc-store";

//! ═══════════════════════════════════════════════════════════════════════════
//! A MEGOSZTÁSOK JEGYZÉKE
//! ═══════════════════════════════════════════════════════════════════════════
//!   GET    — mi megy most (a felfedező lista)
//!   POST   — „élek": bejegyzés létrehozása ÉS szívverése, egyetlen hívásban
//!   DELETE — „vége"
//!
//! A BEJEGYZÉS NEM TARTALMAZ HÁLÓZATI ADATOT. Se IP, se port, se terem — csak
//! cím, a megosztó neve és a postaládája. Ahova a néző csatlakozik, azt az ICE
//! találja meg a két böngésző között; a szervernek ehhez semmi köze.
//!
//! ─── A TANÁRI JELET A SZERVER ADJA ─────────────────────────────────────────
//! Ha a megosztó tanár, a bejegyzés megkapja a JELÉT is — ettől jelenik meg az
//! „élő" jelzés a diákok óráin (lásd `webrtc-live.ts`). A jelet a
//! `teacherForHeartbeat` oldja fel az ADATBÁZISBÓL és a Jedlikinfo tanárlistájából;
//! a kérés törzséből SOHA. Enélkül bárki bármelyik tanár óráira tehetne
//! „most élőben" jelzést — a diákok órarendjére, a tanár tudta nélkül.
//! ═══════════════════════════════════════════════════════════════════════════

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4 * 1024;

//* Az írások válasza személyes (a saját bejegyzésed, a saját ládád): köztes
//* gyorsítótár sosem teheti el. A LISTA más — lásd a `GET`-et.
function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

//! CSAK JSON-T FOGADUNK EL — ugyanaz a védelem, mint az `/api/ora-kiegeszitok`-nál:
//! a JSON-törzsű kérés előzetes CORS-kérdést kényszerít ki, amit nem
//! engedélyezünk, tehát idegen lap a diák sütijével sem tud a nevében megosztást
//! hirdetni.
async function readBody(
  req: NextRequest,
): Promise<Record<string, unknown> | NextResponse> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    return json({ error: "unsupported-media-type" }, 415);
  }
  const raw = await req.text();
  if (new Blob([raw]).size > MAX_BODY_BYTES) {
    return json({ error: "too-large" }, 413);
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    //* Lent egységes a válasz.
  }
  return json({ error: "invalid-json" }, 400);
}

//! ─── A LISTÁT A CDN ADJA KI, NEM A FÜGGVÉNY (JDLK-77) ──────────────────────
//! Ezt a címet kérdezi minden nyitott `/webrtc` fül ÉS minden kinyitott
//! órakártya „élő" jelzése (`webrtc-live.ts`). Amíg minden kérdés egy
//! függvényhívás volt, harminc diák egy osztályteremben másodpercenként
//! nyolcat jelentett — ez ette fel a havi keretet. A válasz mindenkinek
//! ugyanaz (nem olvas munkamenetet), tehát a CDN két másodpercig bárkinek
//! kiadhatja ugyanazt, és még négyig a régit, amíg a háttérben frissül.
//*
//! AMI ENNEK AZ ÁRA: egy új megosztás legfeljebb ~6 másodperc múlva tűnik fel
//! a listán, egy leállított ugyanennyi ideig még látszik (csatlakozáskor a
//! jelzőcsatorna úgyis `no-stream`-mel felel). A böngésző maga nem teheti el
//! (`max-age=0`): a fül minden kérdése a CDN-ig elmegy.
const LIST_CACHE = "public, max-age=0, s-maxage=2, stale-while-revalidate=4";

export async function GET() {
  const streams = await listStreams();
  return NextResponse.json(
    { streams, distributed: webrtcStoreDistributed() },
    { headers: { "Cache-Control": LIST_CACHE } },
  );
}

export async function POST(req: NextRequest) {
  const body = await readBody(req);
  if (body instanceof NextResponse) return body;

  const who = await resolveIdentity(body.peer, body.nickname);
  if (!who.ok) return json({ error: who.reason }, 400);

  const id = body.id;
  if (!isPeerId(id)) return json({ error: "bad-stream" }, 400);
  const title = sanitizeTitle(body.title) ?? "Képernyőmegosztás";

  //! ─── A BEJEGYZÉS TULAJDONOSA A POSTALÁDA ────────────────────────────────
  //! Egy létező megosztást CSAK az írhat felül, aki ugyanazt a `hostPeer`-t
  //! hozza. Enélkül bárki, aki látja a listát, átírhatná más megosztásának a
  //! címét — vagy ami rosszabb, a `hostPeer`-t a SAJÁT ládájára, és a nézők
  //! hozzá csatlakoznának. Mivel a néző azonosítója véletlen és sosem
  //! nyilvános, ez a feltétel elég.
  const existing = await getStream(id);
  if (existing && existing.hostPeer !== who.identity.peer) {
    return json({ error: "taken" }, 409);
  }

  //* A nézők számát a megosztó gépe tudja (annyi kapcsolata van), ezért ő
  //* küldi. Ez a szám tájékoztatás a listában, nem elszámolás: hamisan is
  //* felküldhető, és semmi nem múlik rajta.
  const viewers = Number(body.viewers);

  //! A TANÁRI JELET A SZÍVVERÉS ÖT PERCENKÉNT OLDJA FEL ÚJRA (JDLK-77, lásd
  //! `teacherForHeartbeat`). Egy visszavont tanári jog így legfeljebb öt
  //! percig látszik még a diákok óráin; korábban minden szívverés (30 mp) egy
  //! adatbázis-kör volt ugyanarra a válaszra.
  const teacher = await teacherForHeartbeat();

  const stream: StreamSummary & { updatedAt: number } = {
    id,
    title,
    hostPeer: who.identity.peer,
    host: { name: who.identity.name, verified: who.identity.verified },
    //* Az indulás ideje az ELSŐ bejegyzésé — a szívverés nem tolja maga előtt,
    //* különben minden megosztás örökké „most kezdődött" lenne.
    startedAt: existing?.startedAt ?? Date.now(),
    viewers: Number.isFinite(viewers) ? Math.max(0, Math.min(500, viewers)) : 0,
    teacher: teacher?.short ?? null,
    //! A ZÁR TÉNYE A KLIENSTŐL JÖN, ÉS EZ RENDBEN VAN: a bejegyzés csak
    //! MEGMONDJA a nézőnek, hogy jelszót fog kérni. A tényleges ellenőrzés a
    //! megosztó gépén történik (lásd `joinProof`), ahol a kép is van — egy
    //! hamisan „nyitottnak" hirdetett megosztáshoz sem lehet jelszó nélkül
    //! csatlakozni.
    locked: body.locked === true,
    updatedAt: Date.now(),
  };

  //! A TÁROLÓ KIESÉSE 503, NEM 500. A kettő különbsége nem kozmetikai: az
  //! 500 azt jelenti, „elromlottunk", és a kliens jogosan próbálkozik újra
  //! azonnal; az 503 azt, „most nem megy", és a kliens erre RITKÍT (lásd a
  //! szivattyúk hibaszámlálóit). Egy Redis-kiesés így nem fordul át kérés-
  //! özönné.
  //* Az írás a láda hosszát is visszaadja (egy úton — lásd `putStream`).
  const mail = await putStream(stream);
  if (mail === null) {
    return json({ error: "store-unavailable" }, 503);
  }

  //! ─── A SZÍVVERÉS VÁLASZA MEGMONDJA, VÁR-E LEVÉL ─────────────────────────
  //! EZ A MEZŐ SZÜNTET MEG EGY MÁSODIK, ÁLLANDÓ KÉRÉST. A megosztónak eddig
  //! külön kellett a ládájára kérdeznie, másodpercenként — és az esetek
  //! túlnyomó részében üreset kapott. Most ugyanabban a válaszban megtudja,
  //! amit amúgy is kérdezni akart, és a ládához csak akkor nyúl, ha van miért.
  //*
  //! A SZÁM NEM TITOK, ÉS NEM IS ÁRUL EL SEMMIT: a saját postaládájáé, aminek
  //! a címét csak ő ismeri. A tartalmát ez a válasz nem hozza.
  return json({ stream, mail });
}

export async function DELETE(req: NextRequest) {
  const body = await readBody(req);
  if (body instanceof NextResponse) return body;

  const id = body.id;
  const peer = body.peer;
  if (!isPeerId(id) || !isPeerId(peer)) return json({ error: "bad" }, 400);

  //! Ugyanaz a feltétel, mint a felülírásnál: csak a sajátját veheti le. Ha
  //! nem övé, NEM HIBÁZUNK — a válasz ugyanaz, mintha nem is létezne. Egy
  //! idegen így abból sem tud következtetni, hogy egy azonosító él-e.
  const existing = await getStream(id);
  if (existing && existing.hostPeer === peer) await dropStream(id);
  return new Response(null, { status: 204 });
}
