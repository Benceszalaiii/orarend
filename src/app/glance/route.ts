import {
  budapestNow,
  clockLabel,
  esc,
  renderGlanceDay,
  renderGlanceMessage,
} from "@/lib/glance";
import {
  getTimetableWeek,
  mondayOf,
  type TimetableError,
  type TimetableWeek,
} from "@/lib/timetable";

//! ─── /glance?osztaly=13C — A MAI ÓRÁK, EGY KÉRÉSBEN ────────────────────────
//! Siri-parancsból és az iOS Parancsok webnézetéből nyitják meg, pár
//! másodpercre. Ezért nem lap (`page.tsx`), hanem egy kész HTML-t adó
//! végpont: a gyökér-layout stíluslapja, betűi és kliensoldali szinkronja
//! nélkül. A miértek a `lib/glance.ts` fejében állnak.
//*
//! A SEBESSÉG A CDN-BŐL JÖN, NEM A JEDLIKINFÓBÓL. Egy hét lekérése a
//! forrástól 0,5–2 másodperc (osztálylista, kártyák, tanév rendje) — ez
//! egymagában elvinné az egész 1 másodperces keretet. A válaszon ezért
//! `s-maxage` és `stale-while-revalidate` áll: osztályonként (a cím a kulcs)
//! a CDN adja ki, és a frissítés a háttérben történik, a néző nem várja meg.
//! Ha egy nap elavultan maradt bent, a lap szkriptje a mai dátummal kéri
//! újra (lásd `lib/glance.ts`).
//*
//! Nyilvános, mint maga az órarend: nincs benne semmi, ami egy diákról
//! szólna, és a lap nem tárol, nem számol, nem küld semmit.

const FRESH = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";
//* A rossz cím válasza nem változik — azt sokáig ki lehet adni.
const STABLE = "public, max-age=300, s-maxage=86400";
//! A FORRÁS HIBÁJA ÁTMENETI. Rövid ideig így is eltesszük, hogy egy kieső
//! Jedlikinfónál ne minden néző egy újabb 15 másodperces próbát indítson.
const FAILING = "public, max-age=0, s-maxage=30";

const MAX_PARAM_LENGTH = 16;

//! ─── A PÉLDÁNY SAJÁT EMLÉKEZETE ────────────────────────────────────────────
//! A Vercel egy futó példányt több kérésre is használ. Ha a CDN-ben nincs
//! (vagy lejárt) a válasz, de ez a példány nemrég már lekérte ugyanazt a
//! hetet, nem kérdezzük meg újra a forrást. És ha a forrás épp nem válaszol,
//! a legutóbbi jó hetet mutatjuk — kimondva, mikori.
const MEMO_TTL_MS = 5 * 60 * 1000;
const MEMO_MAX = 200;
const memo = new Map<string, { at: number; week: TimetableWeek }>();

async function loadWeek(
  wanted: string,
  weekStart: string,
): Promise<{ week: TimetableWeek; at: number; stale: boolean }> {
  const key = `${wanted.toUpperCase()}@${weekStart}`;
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) {
    return { ...hit, stale: false };
  }
  const week = await getTimetableWeek({
    kind: "class",
    class: wanted,
    weekStart,
  });
  if (week.ok && !week.error) {
    if (memo.size >= MEMO_MAX) memo.clear();
    const fresh = { at: Date.now(), week };
    memo.set(key, fresh);
    return { ...fresh, stale: false };
  }
  //* A rossz osztálynév nem a forrás hibája: arra nincs mit elővenni.
  if (hit && week.error?.kind !== "unknown-class") {
    return { ...hit, stale: true };
  }
  return { week, at: Date.now(), stale: false };
}

function html(body: string, status: number, cache: string): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cache,
      "X-Robots-Tag": "noindex",
    },
  });
}

function messagePage(input: {
  status: number;
  heading: string;
  lines: string[];
  cache: string;
}): Response {
  return html(
    renderGlanceMessage({ heading: input.heading, lines: input.lines }),
    input.status,
    input.cache,
  );
}

const STATUS: Partial<Record<TimetableError["kind"], number>> = {
  "no-class": 400,
  "unknown-class": 404,
  timeout: 504,
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const wanted = (params.get("osztaly") ?? params.get("class") ?? "").trim();
  const now = budapestNow();

  if (!wanted || wanted.length > MAX_PARAM_LENGTH) {
    return messagePage({
      status: 400,
      heading: "Melyik osztály?",
      lines: [
        "Írd az osztály jelét a cím végére, például:",
        `<a href="/glance?osztaly=13C">/glance?osztaly=13C</a>`,
        "Ezt a címet teheted egy Siri-parancsba vagy a Főképernyőre.",
      ],
      cache: STABLE,
    });
  }

  const { week, at, stale } = await loadWeek(wanted, mondayOf(now.dateKey));

  if (!week.ok || week.error || !week.subject) {
    const error = week.error;
    const status = (error && STATUS[error.kind]) ?? 502;
    return messagePage({
      status,
      heading: error?.title ?? "Nem sikerült betölteni",
      lines: [error?.message, error?.hint]
        .filter((l): l is string => Boolean(l))
        .map(esc),
      cache: status === 404 ? STABLE : FAILING,
    });
  }

  const today = week.days.find((d) => d.dateKey === now.dateKey) ?? null;
  const subject = week.subject.short;
  const fetchedAt = clockLabel(budapestNow(new Date(at)).minutes);

  const notes = [
    ...(today?.bells ? [`Ma eltérő csengetés: ${today.bells.name}`] : []),
    ...(today?.notes ?? []),
    ...(stale
      ? [
          `A Jedlikinfo most nem válaszol — ez a ${fetchedAt}-kor letöltött állapot.`,
        ]
      : []),
  ];

  const body = renderGlanceDay({
    week,
    day: today,
    dateKey: now.dateKey,
    classShort: subject,
    notes,
    fetchedAt,
  });
  return html(body, 200, stale ? FAILING : FRESH);
}
