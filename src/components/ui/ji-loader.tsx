"use client";

import { useId, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { MARK } from "@/lib/brand-mark";
import { cn } from "@/lib/utils";

//! ═══════════════════════════════════════════════════════════════════════════
//! A BETÖLTŐ: A JEL, AMI KETYEG (JDLK-61)
//! ═══════════════════════════════════════════════════════════════════════════
//! A lap betöltője maga a ji jel. Három szakasza van:
//!   1. MEGÍRÓDIK. A j-t egy toll húzza meg (szár, majd horog), az i szára a
//!      vonalról nő fel, a két pont leesik és lepattan.
//!   2. KETYEG. A két pont felváltva ugrik — tik, tak —, és a piros pont a
//!      KÉSZÜLÉK ÓRÁJÁNAK minden egész másodpercére ér le. A piros az appban a
//!      „most" jele; a pont pontos.
//!   3. ÁTADJA A LAPOT. Amikor az adat megjön és a betöltő eltűnik, a betűk a
//!      vonalra hajlanak, a piros pont pedig átrepül a lap saját „most"
//!      jelzőjére (`data-now-dot`: a sín pöttye, a rács időcímkéje, a mai nap
//!      vonala…). Az órák onnan kifelé ülnek be (`data-reveal`).
//*
//! A PONTOK HTML-ELEMEK, NEM SVG-KÖRÖK. A betöltés alatt a fő szál dolgozik (a
//! hét feldolgozása, a rács első rajza). Egy SVG-gyerek `transform`-ját a
//! böngésző a fő szálon animálja, egy HTML-elemét a kompozitor — így a ketyegés
//! akkor sem akad meg, amikor a lap épp a legnehezebbet csinálja. A betűk SVG-k
//! maradnak (a horog ív), de azok csak a bevezetőben mozognak.
//*
//! MOZGÁSCSÖKKENTÉSNÉL a jel áll, csak a piros pont halványul-élénkül, és nincs
//! átadás: a lap egyszerűen megjelenik.
//! ═══════════════════════════════════════════════════════════════════════════

const { width: W, height: H, jDot, iDot, baseline } = MARK;

//* A `MARK.letters` két alakzat egy útvonalban (j, majd az i szára); a
//* betöltő külön mozgatja őket, ezért a második `M` előtt szétvágjuk.
const CUT = MARK.letters.indexOf("ZM") + 1;
const J_PATH = MARK.letters.slice(0, CUT);
const I_PATH = MARK.letters.slice(CUT);

//! A TOLL ÚTJA A j KÖZÉPVONALA, és a jel geometriájából jön: a szár közepe
//! (x = a j pontjáé), majd a horog íve a két sugár (200 és 82) átlagán, 141-gyel,
//! ugyanabból a középpontból (200; 473,8), a horog vágásáig (~170°). Ha a jel
//! változik a `brand-mark.ts`-ben, ez is változik.
const PEN = `M${jDot.cx} 186V${baseline}A141 141 0 0 1 60.4 493.4`;

const pct = (n: number) => `${(n / W) * 100}%`;
const DOT = pct(jDot.r * 2);
const J_LEFT = pct(jDot.cx - jDot.r);
const I_LEFT = pct(iDot.cx - iDot.r);

const OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const FALL = "cubic-bezier(0.55, 0, 1, 0.45)";
const FOLD = "cubic-bezier(0.55, 0, 0.75, 0.2)";

//* A pontok mozgása a SAJÁT méretük százalékában: a jel bármekkora, a
//* mozdulat aránya ugyanaz.
const DROP: Keyframe[] = [
  { offset: 0, transform: "translateY(-400%) scale(0.9, 1.12)", opacity: 0 },
  {
    offset: 0.04,
    transform: "translateY(-385%) scale(0.9, 1.12)",
    opacity: 1,
    easing: FALL,
  },
  {
    offset: 0.4,
    transform: "translateY(0) scale(0.92, 1.1)",
    easing: "cubic-bezier(0, 0, 0.3, 1)",
  },
  {
    offset: 0.48,
    transform: "translateY(0) scale(1.24, 0.72)",
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
  },
  {
    offset: 0.64,
    transform: "translateY(-54%) scale(0.96, 1.05)",
    easing: FALL,
  },
  {
    offset: 0.76,
    transform: "translateY(0) scale(1.1, 0.9)",
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
  },
  {
    offset: 0.86,
    transform: "translateY(-11%) scale(0.99, 1.01)",
    easing: FALL,
  },
  {
    offset: 0.93,
    transform: "translateY(0) scale(1.03, 0.97)",
    easing: "ease-out",
  },
  { offset: 1, transform: "none", opacity: 1 },
];

//! A LEÉRKEZÉS A CIKLUS FELÉNÉL VAN (`HOP_LAND`). Erre igazítjuk a piros pontot
//! a másodpercekhez — ha a görbe változik, ez a szám is.
const HOP_LAND = 500;
const HOP: Keyframe[] = [
  { offset: 0, transform: "none", easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
  {
    offset: 0.07,
    transform: "scale(1.12, 0.86)",
    easing: "cubic-bezier(0.15, 0.6, 0.35, 1)",
  },
  {
    offset: 0.29,
    transform: "translateY(-92%) scale(0.97, 1.04)",
    easing: "cubic-bezier(0.6, 0, 0.9, 0.55)",
  },
  {
    offset: 0.5,
    transform: "scale(0.95, 1.06)",
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
  },
  {
    offset: 0.56,
    transform: "scale(1.16, 0.84)",
    easing: "cubic-bezier(0.3, 0.6, 0.3, 1)",
  },
  { offset: 0.68, transform: "scale(0.98, 1.02)", easing: "ease-out" },
  { offset: 0.78, transform: "none" },
  { offset: 1, transform: "none" },
];
const RING: Keyframe[] = [
  {
    offset: 0,
    transform: "scale(1)",
    opacity: 0.5,
    easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
  },
  { offset: 0.65, transform: "scale(2.4)", opacity: 0 },
  { offset: 1, transform: "scale(2.4)", opacity: 0 },
];

//! ─── KÖZÖS ÁLLAPOT A BETÖLTŐK KÖZÖTT ───────────────────────────────────────
//! Több lap két betöltőt mutat egymás után (előbb a kód töltődik, aztán az
//! adat: `/utemterv`, `/ma`). Ha az egyik eltűnik és a következő ugyanabban a
//! pillanatban megjelenik, az nem két betöltés, hanem egy: a második nem írja
//! újra a jelet, csak ketyeg tovább, és az első nem adja át a lapot.
let alive = 0;
let lastGoneAt = Number.NEGATIVE_INFINITY;
//* Fejlesztői `StrictMode`-ban a React leszereli és azonnal újra felszereli
//* ugyanazt az elemet. Ez nem eltűnés: az elem itt jelzi, hogy visszajött.
const remounting = new WeakSet<Element>();

const subscribeNothing = () => () => {};

type Parts = {
  pen: SVGPathElement;
  i: SVGPathElement;
  jDot: HTMLElement;
  iDot: HTMLElement;
  ring: HTMLElement;
};

function partsOf(root: ParentNode): Parts {
  const q = <T extends Element>(key: string) =>
    root.querySelector(`[data-ji="${key}"]`) as T;
  return {
    pen: q("pen"),
    i: q("i"),
    jDot: q("j-dot"),
    iDot: q("i-dot"),
    ring: q("ring"),
  };
}

function intro(p: Parts): Promise<unknown> {
  //* A legelső 120 ms üres: a gyors (gyorsítótárból jövő) betöltésnél így a
  //* jel fel sem villan.
  const D0 = 120;
  p.pen.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
    duration: 480,
    delay: D0,
    easing: "cubic-bezier(0.65, 0, 0.35, 1)",
    fill: "backwards",
  });
  p.i.animate([{ transform: "scaleY(0)" }, { transform: "none" }], {
    duration: 380,
    delay: D0 + 100,
    easing: OUT,
    fill: "backwards",
  });
  p.jDot.animate(DROP, { duration: 640, delay: D0 + 260, fill: "backwards" });
  return p.iDot.animate(DROP, {
    duration: 640,
    delay: D0 + 330,
    fill: "backwards",
  }).finished;
}

function tick(p: Parts) {
  //! A PIROS PONT A KÉSZÜLÉK ÓRÁJÁRA ÉR LE: a leérkezése (`HOP_LAND`) a
  //! következő egész másodpercre esik, onnan pedig minden másodpercre.
  //*
  //! KEZDŐIDŐ, NEM KÉSLELTETÉS. Egy új animáció a következő szabad képkockán
  //! indul, és betöltés közben a fő szál foglalt: késleltetéssel a pont mérten
  //! ~150 ms-ot csúszott hidratáláskor. A `startTime` a dokumentum
  //! idővonalára rögzíti a ciklust, így a foglaltság nem tolja el.
  const now = performance.now();
  const wall = Date.now() - now;
  let iStart = Math.ceil((now + wall) / 1000) * 1000 - wall - HOP_LAND;
  while (iStart < now) iStart += 1000;
  //* A j fél ütemmel jár: előtte, ha az még nem múlt el, különben utána.
  const jStart = iStart - 500 >= now ? iStart - 500 : iStart + 500;
  const loop = { duration: 1000, iterations: Number.POSITIVE_INFINITY };
  p.iDot.animate(HOP, loop).startTime = iStart;
  p.jDot.animate(HOP, loop).startTime = jStart;
  p.ring.animate(RING, loop).startTime = iStart + HOP_LAND;
}

//! ─── AZ ÁTADÁS ─────────────────────────────────────────────────────────────

function findNowTarget(): HTMLElement | null {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  for (const el of document.querySelectorAll<HTMLElement>("[data-now-dot]")) {
    const r = el.getBoundingClientRect();
    if (
      r.width &&
      r.height &&
      r.bottom > 0 &&
      r.top < vh &&
      r.right > 0 &&
      r.left < vw
    ) {
      return el;
    }
  }
  return null;
}

function fly(
  from: DOMRect,
  target: HTMLElement,
): { x: number; y: number; at: number } {
  const to = target.getBoundingClientRect();
  //* Három réteg, mert három mozgás: vízszintes (`outer`), függőleges (`dot`)
  //* és alak (`shape`) — mindegyik a saját görbéjén.
  const outer = document.createElement("div");
  const dot = document.createElement("div");
  const shape = document.createElement("div");
  outer.setAttribute("aria-hidden", "true");
  Object.assign(outer.style, {
    position: "fixed",
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    zIndex: "61",
    pointerEvents: "none",
  });
  Object.assign(dot.style, { width: "100%", height: "100%" });
  Object.assign(shape.style, {
    width: "100%",
    height: "100%",
    borderRadius: "9999px",
    background: "var(--brand)",
  });
  dot.append(shape);
  outer.append(dot);
  document.body.append(outer);

  const x = to.left + to.width / 2;
  const y = to.top + to.height / 2;
  const dx = x - (from.left + from.width / 2);
  const dy = y - (from.top + from.height / 2);
  //* Hosszabb útra több idő, de korlátok között: 520–760 ms.
  const D = Math.round(
    Math.min(760, Math.max(520, 380 + Math.hypot(dx, dy) * 0.6)),
  );
  const land = Math.round(D * 0.88);

  //! ÍV, NEM EGYENES. A vízszintes és a függőleges mozgás más görbét kap: a
  //! függőleges korán lassul, a vízszintes középen a leggyorsabb. A pont így
  //! nem csúszik, hanem ívben ér a helyére, mint amit odadobtak.
  outer.animate([{ transform: "none" }, { transform: `translateX(${dx}px)` }], {
    duration: D,
    easing: "cubic-bezier(0.55, 0.05, 0.35, 1)",
    fill: "forwards",
  });
  dot.animate([{ transform: "none" }, { transform: `translateY(${dy}px)` }], {
    duration: D,
    easing: "cubic-bezier(0.2, 0.8, 0.25, 1)",
    fill: "forwards",
  });
  //! A PONT KEREK MARAD AZ ÚTON, és csak a végén veszi fel a cél alakját (a
  //! „Most" pirula, a mai nap vonala). Ha végig a cél arányai felé nyúlna, egy
  //! lapos folt repülne, nem pont. Előbb a cél kisebbik méretére zsugorodik,
  //! leérkezéskor nyúlik ki, és ott adja át a helyét a valódinak.
  const sMin = Math.min(to.width, to.height) / from.width;
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  shape.animate(
    [
      { transform: "none", opacity: 1, easing: "cubic-bezier(0.3, 0, 0.2, 1)" },
      {
        transform: `scale(${sMin})`,
        opacity: 1,
        offset: 0.72,
        easing: "ease-out",
      },
      { transform: `scale(${sx}, ${sy})`, opacity: 1, offset: 0.88 },
      { transform: `scale(${sx}, ${sy})`, opacity: 0 },
    ],
    { duration: D, fill: "forwards" },
  );
  //* A cél a repülés alatt nem látszik — a pont érkezik a helyére, nem kettő
  //* van belőle. Leérkezéskor egyet dobban; a kis pötty nagyot, a pirula és a
  //* vonal csak alig (`scale`: a célok helyzetét a `translate` adja, azt nem
  //* szabad felülírni).
  const pulse = Math.min(
    1.9,
    Math.max(1.12, 12 / Math.max(to.width, to.height)),
  );
  target.animate([{ opacity: 0 }, { opacity: 0 }], { duration: land });
  target.animate([{ scale: String(pulse) }, { scale: "1" }], {
    duration: 460,
    delay: land,
    easing: OUT,
  });
  window.setTimeout(() => outer.remove(), D + 60);
  return { x, y, at: Math.round(D * 0.3) };
}

//! A LAP KIFELÉ ÜL BE, onnan, ahova a pont leért (vagy ahol a jel állt). Csak a
//! látható elemek mozdulnak, és csak `opacity` + `translate`: a kártyák
//! helyét a `top`/`left` adja, a `translate`-et senki más nem használja rajtuk.
//! Egyetlen „from" képkocka: a vég a saját értékük (a halványított, elmúlt
//! óra halvány marad, nem villan fel teljes fényre).
function reveal(origin: { x: number; y: number }, base: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const far = Math.hypot(vw, vh) || 1;
  let n = 0;
  for (const el of document.querySelectorAll<HTMLElement>(
    "[data-reveal], [data-reveal-children] > *",
  )) {
    if (n >= 96) break;
    const r = el.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw)
      continue;
    const d = Math.hypot(
      r.left + r.width / 2 - origin.x,
      r.top + r.height / 2 - origin.y,
    );
    el.animate([{ opacity: 0, translate: "0 10px", offset: 0 }], {
      duration: 520,
      delay: base + Math.round((d / far) * 420),
      easing: OUT,
      fill: "backwards",
    });
    n++;
  }
}

function handOff(root: HTMLElement) {
  if (document.visibilityState !== "visible") return;
  //! A RÉTEGRENDBŐL ADÓDÓ IDŐZÍTÉS. A React a törölt ág gyerekeinek
  //! takarítóit a DOM-ból való eltávolítás ELŐTT futtatja, ezért itt a jel még
  //! a helyén van, és mérhető. Ha mégsem (0 széles doboz), nincs átadás.
  const box = root.getBoundingClientRect();
  if (box.width === 0) return;
  const red = partsOf(root).iDot;
  const redBox = red.getBoundingClientRect();
  const redShown = Number(getComputedStyle(red).opacity) > 0.9;

  //* A futó animációk pillanatnyi állását a másolatba is át kell vinni:
  //* `commitStyles` soron belüli stílussá írja, a `cloneNode` azt viszi.
  for (const a of root.getAnimations({ subtree: true })) {
    try {
      a.commitStyles();
    } catch {
      //* Ami nem rögzíthető, az a másolaton a nyugalmi állásában marad.
    }
  }
  const ghost = root.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("aria-label");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
  });
  document.body.append(ghost);

  requestAnimationFrame(() => {
    //* Fejlesztői újrafelszerelés, vagy egy következő betöltő vette át a
    //* helyét: ilyenkor nincs mit átadni.
    if (root.isConnected || alive > 0) {
      ghost.remove();
      return;
    }
    const g = partsOf(ghost);
    const j = ghost.querySelector<SVGGElement>('[data-ji="j"]');
    j?.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "scaleY(0)", opacity: 0 },
      ],
      { duration: 280, easing: FOLD, fill: "forwards" },
    );
    g.i.animate([{ transform: "scaleY(0)", opacity: 0 }], {
      duration: 280,
      delay: 30,
      easing: FOLD,
      fill: "forwards",
    });
    g.jDot.animate([{ transform: "scale(0)" }], {
      duration: 240,
      easing: FOLD,
      fill: "forwards",
    });
    g.ring.animate([{ opacity: 0 }], { duration: 100, fill: "forwards" });
    window.setTimeout(() => ghost.remove(), 380);

    const target = redShown ? findNowTarget() : null;
    if (target) {
      g.iDot.style.opacity = "0";
      const landing = fly(redBox, target);
      reveal(landing, landing.at);
    } else {
      g.iDot.animate([{ transform: "scale(0)" }], {
        duration: 240,
        delay: 40,
        easing: FOLD,
        fill: "forwards",
      });
      reveal({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, 80);
    }
  });
}

/**
 * A lap betöltője: a ji jel megíródik, ketyeg, és az adat megérkezésekor
 * átadja a lapot. A méretet a `className` szélessége adja (alapból `w-18`).
 */
export function JiLoader({
  className,
  label = "Betöltés",
  animateHandoff = true,
}: {
  className?: string;
  /** A képernyőolvasó felirata; a hely nevével pontosabb („Tantárgyak betöltése"). */
  label?: string;
  /** A betöltő eltűnésekor repüljön-e a piros pont a „most” jelzőre. */
  animateHandoff?: boolean;
}) {
  const rootRef = useRef<HTMLOutputElement>(null);
  const maskId = `ji-pen-${useId().replace(/[^\w-]/g, "")}`;
  //! A SZERVER-HTML-BŐL ÉLEDŐ BETÖLTŐ MÁR LÁTSZOTT, mielőtt a JS megjött: a
  //! jel teljes alakban áll a lapon. Ha ilyenkor újra megírnánk, eltűnne és
  //! újrarajzolódna — ezért ő rögtön ketyeg. A `useSyncExternalStore` szerver-
  //! pillanatképe csak a szerveren és a hidratáló renderben `true`.
  const hydrating = useSyncExternalStore(
    subscribeNothing,
    () => false,
    () => true,
  );
  const fromServer = useRef(hydrating);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const p = partsOf(root);
    const replay = remounting.delete(root);
    if (replay) {
      for (const a of root.getAnimations({ subtree: true })) a.cancel();
      //! CSAK AZ ANIMÁLT TULAJDONSÁGOKAT. Az elemek `style`-jában a React saját
      //! értékei is ülnek (a pontok helye és mérete, a szár forgáspontja).
      for (const el of [p.pen, p.i, p.jDot, p.iDot, p.ring]) {
        for (const prop of ["transform", "opacity", "stroke-dashoffset"]) {
          el.style.removeProperty(prop);
        }
      }
    }
    alive++;
    let stopped = false;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const resumed = !replay && performance.now() - lastGoneAt < 200;

    if (reduce) {
      p.iDot.animate([{ opacity: 1 }, { opacity: 0.4 }], {
        duration: 1200,
        direction: "alternate",
        iterations: Number.POSITIVE_INFINITY,
        easing: "ease-in-out",
      });
    } else if (fromServer.current || resumed) {
      tick(p);
    } else {
      intro(p).then(
        () => {
          if (!stopped) tick(p);
        },
        () => {},
      );
    }

    return () => {
      stopped = true;
      alive--;
      lastGoneAt = performance.now();
      remounting.add(root);
      if (!reduce && animateHandoff) handOff(root);
    };
  }, [animateHandoff]);

  return (
    //* `<output>`: a „státusz" szerep natív eleme — a képernyőolvasó a
    //* feliratot (`label`) mondja be, a rajz díszítés.
    <output
      ref={rootRef}
      aria-label={label}
      className={cn(
        "relative block aspect-[645.9/673.8] w-18 shrink-0",
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden="true"
        focusable="false"
        className="absolute inset-0 size-full overflow-visible"
      >
        <defs>
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x={-100}
            y={-100}
            width={W + 200}
            height={H + 200}
          >
            <path
              data-ji="pen"
              d={PEN}
              fill="none"
              stroke="#fff"
              strokeWidth={134}
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={0}
            />
          </mask>
        </defs>
        <g
          data-ji="j"
          style={{
            transformBox: "view-box",
            transformOrigin: `${jDot.cx}px ${baseline}px`,
          }}
        >
          <path d={J_PATH} fill="var(--logo-ink)" mask={`url(#${maskId})`} />
        </g>
        <path
          data-ji="i"
          d={I_PATH}
          fill="var(--logo-ink)"
          style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}
        />
      </svg>
      <span
        data-ji="ring"
        aria-hidden
        className="absolute top-0 aspect-square rounded-full border-[1.5px] border-brand opacity-0"
        style={{ left: I_LEFT, width: DOT }}
      />
      <span
        data-ji="j-dot"
        aria-hidden
        className="absolute top-0 aspect-square origin-bottom rounded-full bg-logo-ink"
        style={{ left: J_LEFT, width: DOT }}
      />
      <span
        data-ji="i-dot"
        aria-hidden
        className="absolute top-0 aspect-square origin-bottom rounded-full bg-brand"
        style={{ left: I_LEFT, width: DOT }}
      />
    </output>
  );
}
