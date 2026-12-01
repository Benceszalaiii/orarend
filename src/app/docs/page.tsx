import type { Metadata } from "next";
import { DocsHeading, DocsShell } from "@/components/docs-shell";
import { PALETTES } from "@/lib/appearance";
import { highlightCode } from "@/lib/code-highlight";
import {
  EMBED_COLOR_TOKENS,
  EMBED_MAX_CHANGES,
  EMBED_MAX_MESSAGE_CHARS,
} from "@/lib/embed";
import { DemoFrame } from "./demo-frame";

//! ═══════════════════════════════════════════════════════════════════════════
//! A BEÁGYAZÁS LEÍRÁSA — `/docs`
//! ═══════════════════════════════════════════════════════════════════════════
//! A befogadó oldalak fejlesztőinek szól, nem a diákoknak. EZÉRT CSAK AZ
//! OLVASNIVALÓK OLDALSÁVJA MUTAT RÁ (`lib/docs-nav.ts`): se a fejléc, se a
//! lábléc, se a sitemap. A kereső sem indexeli (`noindex` + `robots.ts`).
//*
//! A SZERZŐDÉS FORRÁSA A `lib/embed.ts`. Ami itt áll, annak ott kell lennie;
//! a korlátok számai onnan jönnek, nem kézzel beírva.
//! ═══════════════════════════════════════════════════════════════════════════

export const metadata: Metadata = {
  title: "Beágyazás - Jedlik Info",
  description:
    "Hogyan ágyazd be a Jedlik órarendet a saját oldaladba, és hogyan adj át neki óraváltozásokat.",
  robots: { index: false, follow: false },
};

const SNIPPET_HELPER = `<div id="orarend"></div>
<script src="https://jedlik.info/embed.js"></script>
<script>
  const orarend = JedlikOrarend.mount("#orarend", {
    class: "13C",          // vagy teacher: "AA", vagy classroom: "102"
    theme: "auto",         // light | dark | auto
  });

  orarend.on("lesson-click", ({ lesson }) => {
    console.log(lesson.subject, lesson.start, lesson.room);
  });
</script>`;

const SNIPPET_IFRAME = `<iframe
  src="https://jedlik.info/embed?class=13C&theme=dark"
  title="Órarend"
  style="width: 100%; height: 640px; border: 0"
></iframe>`;

const SNIPPET_COLORS = `const orarend = JedlikOrarend.mount("#orarend", {
  class: "13C",
  theme: "dark",
  palette: "mandarin",     // a tantárgyszínek palettája
  radius: "14px",          // a lekerekítés alapja
  colors: {
    background: "transparent",
    card: "#1b1430",
    border: "oklch(0.32 0.04 290)",
    foreground: "#f4efe9",
    mutedForeground: "rgb(244 239 233 / 0.6)",
    primary: "#ff7a3d",
  },
});

// Ha az oldalad témát vált, küldd el az új színeket (a lista egészben cserél):
orarend.set({ theme: "light", colors: { card: "#fff7f0", border: "#f0d9c8" } });`;

const SNIPPET_CHANGES = `orarend.setChanges([
  // Elmarad a kedd 3. óra — a rácson áthúzva marad, „elmarad" jelöléssel.
  { type: "cancel", match: { date: "2026-12-01", period: 3 }, note: "Tanár beteg" },

  // Bontott órán a tárgy dönt, melyik csoportról van szó.
  { type: "update",
    match: { date: "2026-12-02", start: "09:00", subject: "Angol nyelv" },
    set: { room: "214", teacher: "Kiss Péter" },
    note: "Helyettesítés" },

  // Új óra: óraszámmal vagy kezdés + vég időponttal.
  { type: "add", date: "2026-12-03", start: "14:30", end: "16:00",
    subject: "Robotika szakkör", room: "Könyvtár" },

  // Egész napos elmaradás: óraszám és időpont nélkül a nap minden órája.
  { type: "cancel", match: { date: "2026-12-04" }, note: "Pályaorientációs nap" },
]);`;

const SNIPPET_MESSAGES = `const frame = document.querySelector("iframe");

// Be: egyetlen üzenettípus, részleges beállítással.
frame.contentWindow.postMessage(
  {
    source: "jedlik-orarend",
    type: "set",
    config: { teacher: "AA", week: "2026-12-07", changes: [] },
  },
  "https://jedlik.info",
);

// Ki: ready, view, resize, lesson-click, theme, error.
window.addEventListener("message", (event) => {
  if (event.origin !== "https://jedlik.info") return;
  const msg = event.data;
  if (msg?.source !== "jedlik-orarend") return;
  if (msg.type === "resize") frame.style.height = msg.height + "px";
});`;

const SNIPPET_TYPES = `type LessonMatch = {
  date: "YYYY-MM-DD";       // kötelező
  period?: number;          // a csengetés száma (0–15), vagy
  start?: "HH:MM";          // egy időpont az órán belül
  subject?: string;         // bontott órán: melyik tárgy (ékezet nem számít)
};

type Change =
  | { type: "cancel"; match: LessonMatch; note?: string }
  | { type: "update"; match: LessonMatch; note?: string;
      set: { subject?; subjectShort?; teacher?; teacherShort?; room? } }
  | { type: "add"; date: "YYYY-MM-DD"; note?: string;
      period?: number; start?: "HH:MM"; end?: "HH:MM";
      subject: string; subjectShort?; teacher?; teacherShort?; room? };`;

const URL_PARAMS: [string, string][] = [
  ["class=13C", "Egy osztály órarendje (kis- és nagybetű, pont nem számít)."],
  ["teacher=AA", "Egy tanár órarendje: rövid jel vagy teljes név."],
  ["classroom=102", "Egy terem órarendje."],
  [
    "week=2026-12-03",
    "Melyik hét — a hét bármelyik napja jó. Alapból a mostani.",
  ],
  ["theme=light|dark|auto", "A téma. Az `auto` a látogató rendszerét követi."],
  ["toolbar=0", "Elrejti a fejléc sort (hét-léptető és téma-választó)."],
  ["themePicker=0", "Csak a téma-választót rejti el."],
  [
    "colors={…}",
    "Saját színek URL-kódolt JSON-ként — lásd a Saját színek részt.",
  ],
  [
    `palette=${PALETTES.join("|")}`,
    "A tantárgyszínek palettája. Alapból a látogató saját beállítása.",
  ],
  ["radius=14px", "A lekerekítés alapja (`px`, `rem` vagy `em`)."],
  [
    "origin=https://pelda.hu",
    "A befogadó oldal eredete: üzenetet csak innen fogad, és csak ide küld. Az `embed.js` magától beállítja.",
  ],
  [
    "changes=[…]",
    "Óraváltozások URL-kódolt JSON-ként — változatlan beágyazáshoz.",
  ],
];

//* A színkulcsok a szerződésből jönnek, hogy a táblázat ne maradhasson le.
const COLOR_ROWS: [string, string][] = Object.entries(EMBED_COLOR_TOKENS).map(
  ([key, variable]) => [key, `\`${variable}\``],
);

const OUT_MESSAGES: [string, string][] = [
  ["ready", "Az iframe figyel — innentől küldhetsz `set` üzenetet."],
  [
    "view",
    "`{ kind, subject: { short, name }, weekStart }` — melyik hetet látják éppen, a rácson belüli lapozás után is.",
  ],
  [
    "resize",
    "`{ height }` — a tartalom magassága képpontban, az automatikus méretezéshez.",
  ],
  [
    "lesson-click",
    "`{ lesson }` — a megérintett óra: nap, kezdés, vég, tárgy, tanár, terem, csoport, `status` (`normal`, `cancelled`, `changed`, `added`) és `note`.",
  ],
  ["theme", "`{ theme }` — a látogató átváltotta a témát a választóban."],
  [
    "error",
    "`{ kind, message }` — `params` (hibás cím), `message` (hibás üzenet), `changes` (egy változás nem talált órát ezen a héten), `subject` (az órarend nem tölthető be).",
  ],
];

async function Code({
  code,
  language,
}: {
  code: string;
  language: "xml" | "javascript" | "typescript";
}) {
  const html = await highlightCode(code, language);
  return (
    <pre className="code-view overflow-x-auto rounded-xl border border-border bg-muted/40 p-3 text-[12px] leading-relaxed">
      {html ? (
        // biome-ignore lint/security/noDangerouslySetInnerHtml: a highlight.js minden karaktert kódol, csak a saját <span>-jait teszi hozzá (lásd `code-highlight.ts`); a bemenet ennek a lapnak a saját szövege.
        <code dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <code>{code}</code>
      )}
    </pre>
  );
}

//* A szakaszcím (`DocsHeading`) a gyerekek közt áll, a `lib/docs-nav.ts`-ből —
//* a `docs-nav.test.ts` a lap forrásában keresi.
function Section({ children }: { children: React.ReactNode }) {
  return <section className="flex flex-col gap-3">{children}</section>;
}

//* A táblázat szövegében a `…` közötti rész kód — páratlan darab a kód.
function withInlineCode(text: string): React.ReactNode {
  return text.split("`").map((part, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: a darabok sorrendje rögzített, a szöveg állandó
      <code key={i} className="font-mono text-[12px] text-foreground">
        {part}
      </code>
    ) : (
      part
    ),
  );
}

function Table({
  rows,
  head,
}: {
  rows: [string, string][];
  head: [string, string];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-[13px]">
        <thead className="bg-muted/40 text-foreground">
          <tr>
            <th className="px-3 py-2 font-semibold">{head[0]}</th>
            <th className="px-3 py-2 font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, text]) => (
            <tr key={key} className="border-t border-border align-top">
              <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] text-foreground">
                {key}
              </td>
              <td className="px-3 py-2">{withInlineCode(text)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocsPage() {
  return (
    <DocsShell current="/docs" wide>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Az órarend beágyazása
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-strong">
        A heti rács bármelyik oldalba betehető iframe-ként. A befogadó oldal
        megmondhatja, kinek az órarendjét mutassa, és saját óraváltozásokat is
        ráhúzhat: elmaradó, módosult és új órákat. Ezek csak az iframe-ben
        látszanak, és a rácson meg is vannak jelölve.
      </p>

      <div className="mt-8 flex flex-col gap-10 text-sm leading-relaxed text-muted-strong">
        <Section>
          <DocsHeading page="/docs" id="elo-pelda" />
          <p>
            A 13C e heti órarendje, három kitalált változással (kedd 2. óra
            elmarad, szerda 3. óra más teremben, csütörtökön új szakkör).
          </p>
          <DemoFrame />
        </Section>

        <Section>
          <DocsHeading page="/docs" id="gyors-kezdes" />
          <p>
            A legegyszerűbb a segédszkript: megépíti az iframe-et, a magasságát
            a tartalomhoz igazítja, és sorba állítja az üzeneteket, amíg a rács
            betölt.
          </p>
          <Code code={SNIPPET_HELPER} language="xml" />
          <p>
            Szkript nélkül egy sima iframe is elég; ilyenkor a magasságot te
            adod meg, és a beállítás a címből jön.
          </p>
          <Code code={SNIPPET_IFRAME} language="xml" />
        </Section>

        <Section>
          <DocsHeading page="/docs" id="szelesseg" />
          <p>
            A szélességgel nincs teendőd: a rács a saját keretét méri, nem a
            képernyőt, és sosem görget oldalra. Annyi napot mutat, amennyi
            olvashatóan kifér:
          </p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>kb. 750 px-től az egész hetet,</li>
            <li>560 és 750 px között három-négy napot,</li>
            <li>560 px alatt (telefonon) egy napot.</li>
          </ul>
          <p>
            Ha nem fér ki a hét, a rács fölött nap-sáv jelenik meg: mutatja,
            melyik napok látszanak, és egy koppintással odébb lép. Induláskor a
            mai nap látszik. Az iframe kapjon{" "}
            <code className="font-mono text-foreground">width: 100%</code>-ot; a
            magasságot a segédszkript a{" "}
            <code className="font-mono text-foreground">resize</code> üzenetből
            állítja.
          </p>
        </Section>

        <Section>
          <DocsHeading page="/docs" id="parameterek" />
          <p>
            Egyszerre csak egy alany adható meg. Alany nélkül a 13C látszik.
          </p>
          <Table head={["Paraméter", "Mit csinál"]} rows={URL_PARAMS} />
        </Section>

        <Section>
          <DocsHeading page="/docs" id="sajat-szinek" />
          <p>
            A rács a te oldalad színeire is festhető. A{" "}
            <code className="font-mono text-foreground">colors</code> a felület
            tokenjeit állítja (bármelyik elhagyható), a{" "}
            <code className="font-mono text-foreground">palette</code> a
            tantárgyszíneket, a{" "}
            <code className="font-mono text-foreground">radius</code> a
            lekerekítést. A színek a témától függetlenül érvényesek: ha az
            oldalad világos és sötét között vált, küldd el a{" "}
            <code className="font-mono text-foreground">theme</code>-et és a
            hozzá tartozó színeket együtt. Az{" "}
            <code className="font-mono text-foreground">embed.js</code> a címben
            adja át őket, így már az első képkocka a te színeiddel jelenik meg.
          </p>
          <Code code={SNIPPET_COLORS} language="javascript" />
          <p>
            Értéknek csak szín jöhet: hex, egy színfüggvény (
            <code className="font-mono text-foreground">rgb()</code>,{" "}
            <code className="font-mono text-foreground">hsl()</code>,{" "}
            <code className="font-mono text-foreground">oklch()</code>,{" "}
            <code className="font-mono text-foreground">color()</code>…)
            beágyazás nélkül, vagy{" "}
            <code className="font-mono text-foreground">transparent</code>.{" "}
            <code className="font-mono text-foreground">var()</code> nem működik
            — a saját változóidat előbb oldd fel (például{" "}
            <code className="font-mono text-foreground">getComputedStyle</code>
            -gal egy elemen). Hibás vagy ismeretlen kulcs esetén a színek
            kimaradnak, és{" "}
            <code className="font-mono text-foreground">error</code> üzenet jön.
          </p>
          <Table head={["Kulcs", "Token"]} rows={COLOR_ROWS} />
          <p>
            Az óraváltozások jelölése („elmarad”, „módosítva”, „új”) és a Jedlik
            Info jele minden színnel látható marad.
          </p>
        </Section>

        <Section>
          <DocsHeading page="/docs" id="oravaltozasok" />
          <p>
            A változások listáját mindig egészben küldöd: a{" "}
            <code className="font-mono text-foreground">setChanges</code> (vagy
            a <code className="font-mono text-foreground">set</code> üzenet{" "}
            <code className="font-mono text-foreground">changes</code> mezője)
            lecseréli az előzőt. Ami nem a látott hétre esik, az csendben
            kimarad, így a teljes listát nyugodtan elküldheted. Legfeljebb{" "}
            {EMBED_MAX_CHANGES} változás fér bele.
          </p>
          <Code code={SNIPPET_CHANGES} language="javascript" />
          <Code code={SNIPPET_TYPES} language="typescript" />
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              <span className="font-medium text-foreground">elmarad</span> — az
              óra a helyén marad, áthúzva és halványítva.
            </li>
            <li>
              <span className="font-medium text-foreground">módosítva</span> —
              az új adatok látszanak a kártyán, „módosítva” jelöléssel.
            </li>
            <li>
              <span className="font-medium text-foreground">új</span> —
              szaggatott keretes kártya. Ha egy másik órával ütközik, a kettő
              egymás mellett, fél szélességben áll.
            </li>
            <li>
              Minden óra kitölti a nap oszlopát — a csoportbontott is, ha abban
              az időben nincs mellette másik csoport órája. Fél szélességet csak
              az egyszerre futó órák kapnak.
            </li>
            <li>
              A <code className="font-mono text-foreground">note</code> a kártya
              buborékjában és a{" "}
              <code className="font-mono text-foreground">lesson-click</code>{" "}
              üzenetben jelenik meg.
            </li>
          </ul>
        </Section>

        <Section>
          <DocsHeading page="/docs" id="uzenetek" />
          <p>
            Ha nem a segédszkriptet használod, közvetlenül is beszélhetsz az
            iframe-mel. Minden üzenet{" "}
            <code className="font-mono text-foreground">
              source: "jedlik-orarend"
            </code>{" "}
            jelölést visel; befelé egyetlen típus van,{" "}
            <code className="font-mono text-foreground">set</code>, ami
            részleges beállítást fogad (alany, hét, téma, kapcsolók, változások,
            színek).
          </p>
          <Code code={SNIPPET_MESSAGES} language="javascript" />
          <Table head={["Kifelé", "Tartalom"]} rows={OUT_MESSAGES} />
        </Section>

        <Section>
          <DocsHeading page="/docs" id="segedszkript" />
          <p>
            <code className="font-mono text-foreground">
              JedlikOrarend.mount(elem, beállítás)
            </code>{" "}
            egy vezérlőt ad vissza:{" "}
            <code className="font-mono text-foreground">set(config)</code>,{" "}
            <code className="font-mono text-foreground">setChanges(lista)</code>
            , <code className="font-mono text-foreground">on(típus, fn)</code>{" "}
            (a leiratkozó függvényt adja vissza),{" "}
            <code className="font-mono text-foreground">destroy()</code> és maga
            az <code className="font-mono text-foreground">iframe</code>. A
            beállításban a cím paraméterein túl{" "}
            <code className="font-mono text-foreground">changes</code>,{" "}
            <code className="font-mono text-foreground">height</code> (fix
            magasság),{" "}
            <code className="font-mono text-foreground">autoHeight: false</code>{" "}
            és <code className="font-mono text-foreground">title</code> is
            megadható.
          </p>
        </Section>

        <Section>
          <DocsHeading page="/docs" id="biztonsag" />
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              Az <code className="font-mono text-foreground">/embed</code>{" "}
              bárhonnan keretezhető; a lap többi része nem ilyen célra készült.
            </li>
            <li>
              A beágyazott rács semmit nem ír a látogató böngészőjébe (se
              választott osztály, se csoportdöntés, se mentett hét), és nem
              számít bele az osztályonkénti használati statisztikába.
            </li>
            <li>
              A te óraváltozásaid az iframe-ben maradnak: nem mennek a
              szerverünkre, és más látogató sem látja őket.
            </li>
            <li>
              Üzenetet csak a közvetlen szülőablaktól fogadunk; ha megadtad az{" "}
              <code className="font-mono text-foreground">origin</code>{" "}
              paramétert, csak attól az eredettől. Minden üzenetet séma
              ellenőriz, legfeljebb {EMBED_MAX_MESSAGE_CHARS / 1024} KB méretig.
            </li>
            <li>
              Az órarend adatai a Jedlikinfóból jönnek, élőben. A rács nem
              hivatalos: a befogadó oldal felel azért, amit ráhúz.
            </li>
          </ul>
        </Section>
      </div>
    </DocsShell>
  );
}
