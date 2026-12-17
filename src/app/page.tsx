import { redirect } from "next/navigation";

//! ─── A `/` NEM LAP, HANEM ÚT (JDLK-68) ─────────────────────────────────────
//! A döntést a `next.config.ts` `redirects()`-e hozza meg, még a lap kirajzolása
//! ELŐTT, a `orarend_last_view_v2` sütiből — függvényhívás nélkül (JDLK-77): aki
//! már járt valamelyik nézetben, oda megy vissza, mindenki más az `/orarend`-re.
//! Ide csak akkor jut kérés, ha az átirányítás valamiért nem futott le
//! (például egy jövőbeli módosítás kiveszi a listából) — ilyenkor is az
//! órarendre visz, nem egy üres lapra. A nyitólap a `/terminal`-on él.
export default function Page() {
  redirect("/orarend");
}
