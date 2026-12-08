import type { Metadata } from "next";
import { loadSubjectList } from "@/lib/subject-lists";
import { OrarendPage } from "./orarend-client";

//! ─── A `/` IDE VEZET (JDLK-68) ─────────────────────────────────────────────
//! A gyökér mostantól nem nyitólap, hanem egyenes út ide (`proxy.ts`). Ezért
//! ez a lap viseli azt a címet és leírást, amit a kereső a `jedlik.info`
//! találatánál mutat — a nyitólap a `/terminal`-on él tovább.
const TITLE = "Jedlik órarend osztályra és tanárra | Jedlik Info";
const DESCRIPTION =
  "A győri Jedlik Ányos technikum heti órarendje: válaszd ki az osztályod vagy a neved, és a csoportbontások a saját csoportodra szűkülnek. Ingyen, belépés nélkül.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://jedlik.info/orarend" },
  openGraph: {
    type: "website",
    locale: "hu_HU",
    url: "https://jedlik.info/orarend",
    siteName: "Jedlik Info",
    title: TITLE,
    description: DESCRIPTION,
  },
};

//! A NÉVSOR ÓRÁNKÉNT FRISSÜL, NEM LÁTOGATÓNKÉNT. Az osztály- és tanárlista a
//! kiszolgált HTML-ben van (az első megnyitás választójához). A lap maga
//! kérésenként rajzolódik (a gyökér-elrendezés a belépett felhasználó témáját
//! olvassa), de a két lista a `fetch` gyorsítótárából jön, óránként egyszer
//! frissítve (`subject-lists.ts`) — a Jedlikinfo nem kap tőlünk kérést
//! minden megnyitásra.
export default async function Page() {
  const [classes, teachers] = await Promise.all([
    loadSubjectList("class"),
    loadSubjectList("teacher"),
  ]);
  return <OrarendPage classes={classes} teachers={teachers} />;
}
