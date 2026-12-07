//! ═══════════════════════════════════════════════════════════════════════════
//! AZ IDŐTENGELY NAGYÍTÁSA — A MATEMATIKA (JDLK-72)
//! ═══════════════════════════════════════════════════════════════════════════
//! A rács magassága IDŐARÁNYOS: egy perc `ppm` képpont (pixel per minute). A
//! csippentés ezt az egy számot nyújtja. Ez a fájl csak számol — nem nyúl a
//! DOM-hoz, nem ismer eseményt —, hogy a gesztus minden döntése tesztelhető
//! legyen (`time-zoom.test.ts`).
//!
//! MINDEN LOGARITMIKUS TÉRBEN TÖRTÉNIK. A csippentés aránya szorzó: két ujj
//! kétszeres távolsága kétszeres léptéket ad, bárhonnan indult. Lineáris térben
//! a rugó és a gumiszalag a nagy léptéknél lomhának, a kicsinél idegesnek
//! érződne; a logaritmus ezt kiegyenlíti, és a „×2" mindenhol ugyanakkora
//! mozdulat.
//! ═══════════════════════════════════════════════════════════════════════════

//! AZ ALSÓ HATÁR AZ OLVASHATÓSÁG, NEM A KIFÉRÉS. 0,78 px/percnél a 45 perces óra
//! 32 px: a tantárgy neve és a kezdés még egy sorban áll. Ez alá nem engedünk —
//! a PRODUCT.md 5. elve szerint a rács nem zsugorodik oda, ahol a tantárgy neve
//! elfogy.
export const ZOOM_FLOOR_PPM = 0.78;
//* A felső határ: 5 px/perc, a 45 perces óra ~220 px. Fölötte már nincs több
//* mondanivalója a kártyának, csak üresebb lesz.
export const ZOOM_CEIL_PPM = 5;

//! A „KIFÉR A NAP" LÉPTÉK MÁGNESES. Aki ennek a közelébe engedi el a
//! csippentést, az oda akart visszatérni — pont odáig, nem 6%-kal mellé.
//* Logaritmusban: ±0,065 ≈ ±6,7%.
export const FIT_DETENT = 0.065;

//* A gumiszalag legnagyobb kitérése a határon túl, logaritmusban (≈ ±17%).
const BAND = 0.16;

//! A KÁRTYA SŰRŰSÉG-RÁMPÁI, KÁRTYAMAGASSÁGBAN (px). Ugyanezek a számok állnak
//! a `globals.css` „A KÁRTYA SŰRŰSÉGE" blokkjában — ha az egyik változik, a
//! másik is. A rámpa közepe a régi, ugrásszerű küszöb (34 és 56 px), tehát
//! nyugalomban, kerekítve PONTOSAN a régi kártyát kapjuk.
export const DENSITY_RAMPS: readonly (readonly [number, number])[] = [
  [30, 38], //* szűk → időpont saját sorban
  [52, 60], //* időpont → tanár/osztály sora
  [92, 116], //* teljes → mély: teljes név, csoport, időtartam
];

//! A LEGGYAKORIBB KÁRTYA A 45 PERCES ÓRA. Ha a beálló lépték épp egy rámpa
//! közepére ejtené, a rács MINDEN egyes órája félig átlátszó sort mutatna.
//! A beállás ezért a rámpa közelebbi szélére tolja a léptéket — a nagyítás
//! fokozatokba „kattan", ahol a kártya teljes mondatot mond.
const COMMON_LESSON_MIN = 45;
//* A kártya függőleges rése (fent 1,5 + lent 1,5 px) — lásd `calendar.tsx`.
const CARD_GAP = 3;

export type ZoomBounds = {
  /** A legkisebb engedett lépték (px/perc). */
  min: number;
  /** A legnagyobb engedett lépték (px/perc). */
  max: number;
  /** Az alaplépték: ahol a nap kifér (vagy az olvashatósági határ). */
  fit: number;
};

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * A nagyítás határai.
 *
 * @param base Az alaplépték, amit a rács nagyítás nélkül használna.
 * @param fitRaw A „férjen ki a nap" lépték határ nélkül — fekvő telefonon ez
 *   jóval az olvashatósági határ ALATT van.
 */
export function zoomBounds(base: number, fitRaw: number): ZoomBounds {
  //! KICSINYÍTENI CSAK ODA LEHET, AHOL A NAP MÉG NEM FÉRT KI. Álló telefonon és
  //! asztalon az alaplépték már az egész napot mutatja: alatta a rács csak
  //! üres sávot hagyna a képernyő alján. Fekvő telefonon viszont az
  //! alaplépték az olvashatósági határon áll, és a nap lelóg — ott van mit
  //! kicsinyíteni, egészen a `ZOOM_FLOOR_PPM`-ig.
  const min = Math.min(base, Math.max(ZOOM_FLOOR_PPM, fitRaw));
  return { min, max: Math.max(ZOOM_CEIL_PPM, base), fit: base };
}

/**
 * Gumiszalag a határokon túl: a lépték követi az ujjat, de telítődve — a
 * határon túl egyre kevésbé enged, és sosem szalad el.
 */
export function rubberBand(ppm: number, bounds: ZoomBounds): number {
  const z = Math.log(ppm);
  const lo = Math.log(bounds.min);
  const hi = Math.log(bounds.max);
  if (z > hi) return Math.exp(hi + BAND * (1 - Math.exp(-(z - hi) / BAND)));
  if (z < lo) return Math.exp(lo - BAND * (1 - Math.exp(-(lo - z) / BAND)));
  return ppm;
}

/** A határok közé zár — kemény fal, gumiszalag nélkül (görgő, billentyű). */
export function clampZoom(ppm: number, bounds: ZoomBounds): number {
  return clamp(ppm, bounds.min, bounds.max);
}

/**
 * A 45 perces kártya ne álljon meg rámpa közepén: a közelebbi szélre tolja.
 * Visszaadja az igazított léptéket (px/perc).
 */
export function avoidRamps(ppm: number): number {
  const h = COMMON_LESSON_MIN * ppm - CARD_GAP;
  for (const [lo, hi] of DENSITY_RAMPS) {
    if (h > lo && h < hi) {
      //* Egy hajszállal a rámpán KÍVÜLRE: a lebegőpontos maradék se hagyjon
      //* 0,001-es átlátszóságot a CSS `clamp()`-jában.
      const edge = h - lo < hi - h ? lo - 0.05 : hi + 0.05;
      return (edge + CARD_GAP) / COMMON_LESSON_MIN;
    }
  }
  return ppm;
}

//! A FELENGEDÉS ELŐRENÉZÉSE. A lendületes csippentés nem ott áll meg, ahol az
//! ujj elengedte, hanem ahova tartott — ugyanaz az elv, mint a natív görgetés
//! kifutásánál. 0,1 s előrenézés: érezhető, de nem viszi el a léptéket.
const PROJECT_S = 0.1;

/**
 * Hova álljon be a lépték a gesztus végén.
 *
 * @param ppm A pillanatnyi lépték.
 * @param velocity A lépték változási sebessége, logaritmusban, 1/s-ban.
 */
export function settleTarget(
  ppm: number,
  velocity: number,
  bounds: ZoomBounds,
): number {
  const lo = Math.log(bounds.min);
  const hi = Math.log(bounds.max);
  const z = clamp(Math.log(ppm) + velocity * PROJECT_S, lo, hi);
  //* Az alaplépték mágnese mindennél erősebb: a „vissza az egész napra"
  //* szándék fontosabb, mint a kártya rámpája.
  if (Math.abs(z - Math.log(bounds.fit)) < FIT_DETENT) return bounds.fit;
  return clampZoom(avoidRamps(Math.exp(z)), bounds);
}

//! ─── A RUGÓ ──────────────────────────────────────────────────────────────
//! Enyhén alulcsillapított (ζ ≈ 0,86): a lépték egy hajszálnyit túllendül és
//! visszaáll — ettől érződik anyagnak, nem animációnak. Erősebb lengés a
//! rácson már zavaró: a kártyák feliratai ugrálnának.
const STIFFNESS = 420;
const DAMPING = 2 * 0.86 * Math.sqrt(STIFFNESS);
//* Belső lépésköz (s): a képkocka-idő ennyire darabolva stabil marad.
const SUBSTEP = 1 / 240;

export type Spring = { x: number; v: number };

/**
 * Egy képkockányi rugó-lépés logaritmikus térben.
 *
 * @param state `x` = ln(ppm), `v` = d ln(ppm) / s
 * @param target A cél ln(ppm)-ben.
 * @param dt Eltelt idő másodpercben.
 */
export function springStep(state: Spring, target: number, dt: number): Spring {
  let { x, v } = state;
  //* Háttérbe tett lap után a `dt` másodpercekre nőhet — ott ne lőjön ki.
  let left = Math.min(dt, 0.064);
  while (left > 0) {
    const h = Math.min(SUBSTEP, left);
    const a = -STIFFNESS * (x - target) - DAMPING * v;
    v += a * h;
    x += v * h;
    left -= h;
  }
  return { x, v };
}

/** Beállt-e a rugó (szemmel már nem látható a maradék). */
export function springAtRest(state: Spring, target: number): boolean {
  return Math.abs(state.x - target) < 4e-4 && Math.abs(state.v) < 0.01;
}

//! ─── A HORGONY ─────────────────────────────────────────────────────────────
//! A CSIPPENTÉS AZ UJJAK ALATTI PERCET TARTJA HELYBEN. A rács a lap tetejéről
//! nőne, és a 12:40-es óra, amire a diák rácsippentett, kiszaladna a képből.
//! Ehelyett a görgetést úgy igazítjuk, hogy a két ujj közötti perc ugyanazon a
//! képernyő-ponton maradjon.

/**
 * Melyik görgetési pozíció tartja a horgony-percet a fókusz alatt.
 *
 * @param gridDocTop A rács tetejének dokumentumbeli helye (px).
 * @param anchorMinute A horgony a rács tetejétől, percben.
 * @param ppm Az új lépték.
 * @param focalY A fókusz a képernyőn (px, `clientY`).
 */
export function anchoredScroll(
  gridDocTop: number,
  anchorMinute: number,
  ppm: number,
  focalY: number,
): number {
  return gridDocTop + anchorMinute * ppm - focalY;
}
