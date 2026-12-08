import { redirect } from "next/navigation";

//! ─── A `/` NEM LAP, HANEM ÚT (JDLK-68) ─────────────────────────────────────
//! A döntést a `proxy.ts` hozza meg, még a lap kirajzolása ELŐTT: aki már járt
//! valamelyik nézetben, oda megy vissza, mindenki más az `/orarend`-re. Ide
//! csak akkor jut kérés, ha a proxy valamiért nem futott le (például egy
//! jövőbeli `matcher`-módosítás kihagyja a gyökeret) — ilyenkor is az
//! órarendre visz, nem egy üres lapra. A nyitólap a `/terminal`-on él.
export default function Page() {
  redirect("/orarend");
}
