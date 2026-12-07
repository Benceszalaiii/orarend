import { buildClassBoard } from "@/lib/class-board";
import { loadWeekOccupancy } from "@/lib/free-rooms-source";
import { jsonUtf8 } from "@/lib/json-response";
import { budapestNow } from "@/lib/push-plan";
import { mondayOf } from "@/lib/timetable";

//! ─── AZ ISKOLA MOST: A HÉT EGYBEN, FÉLÓRÁNKÉNT ────────────────────────────
//! Az első megnyitás választójának (`first-pick.tsx`) adatai: minden osztály
//! és minden tanár e heti órái teremmel (a tanárnál az osztállyal is). A „most"-ot NEM itt számoljuk — a böngésző teszi a
//! saját órájából (`lib/class-board.ts`) —, ezért a válasz egy egész félórán
//! át ugyanaz, és a CDN tartja.
//*
//! A TERHELÉS FELSŐ KORLÁTJA NEM NŐ. A forrás a teremkereső és a
//! `/tantargyak` közös, óránként frissülő teremseprése; ha az friss, ez a
//! végpont a Jedlikinfónak egyetlen kérésbe sem kerül. Elé pedig a CDN áll:
//! a kiszolgálóig is legfeljebb félóránként jut el egy kérés, akárhányan
//! nyitják meg a választót.
//*
//* Nyilvános végpont: osztály, tantárgy, terem, tanárjel — ugyanaz, amit az
//* órarend bárkinek megmutat. Tanárnevet szándékosan nem ad ki: a „Tanárok"
//* fül a nevet a nyilvános tanárlistából veszi, ide elég a jel (`LM`).
const FRESH = "public, max-age=0, s-maxage=1800, stale-while-revalidate=1800";
//* A hibát rövid ideig tartjuk: fél perc múlva érdemes újra megkérdezni.
const FAILING = "public, max-age=0, s-maxage=30";

export async function GET() {
  const occupancy = await loadWeekOccupancy(mondayOf(budapestNow().dayKey));
  if (!occupancy) {
    return jsonUtf8(
      {
        error:
          "A Jedlikinfo API-ból most nem sikerült lekérni, melyik osztály hol van.",
      },
      { status: 503, headers: { "Cache-Control": FAILING } },
    );
  }
  return jsonUtf8(buildClassBoard(occupancy), {
    headers: { "Cache-Control": FRESH },
  });
}
