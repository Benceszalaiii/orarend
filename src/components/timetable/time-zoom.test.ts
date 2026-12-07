import { describe, expect, test } from "bun:test";
import {
  anchoredScroll,
  avoidRamps,
  DENSITY_RAMPS,
  rubberBand,
  settleTarget,
  springAtRest,
  springStep,
  ZOOM_FLOOR_PPM,
  zoomBounds,
} from "./time-zoom";

//* A 45 perces kártya magassága egy adott léptéken (lásd `CARD_GAP`).
const card45 = (ppm: number) => 45 * ppm - 3;
const inRamp = (h: number) =>
  DENSITY_RAMPS.some(([lo, hi]) => h > lo && h < hi);

describe("zoomBounds", () => {
  test("álló telefonon az alaplépték az alsó határ — nincs mit kicsinyíteni", () => {
    const b = zoomBounds(1.21, 1.21);
    expect(b.min).toBe(1.21);
    expect(b.fit).toBe(1.21);
  });

  test("fekvő telefonon kicsinyíthető, de csak az olvashatósági határig", () => {
    //* 390 px magas ablak: a nap 0,5 px/percen férne ki, az alap 1,05.
    const b = zoomBounds(1.05, 0.5);
    expect(b.min).toBe(ZOOM_FLOOR_PPM);
    expect(b.fit).toBe(1.05);
  });
});

describe("rubberBand", () => {
  const b = zoomBounds(1.2, 1.2);
  test("a határok között nem nyúl hozzá", () => {
    expect(rubberBand(2, b)).toBe(2);
  });
  test("a határon túl enged, de telítődve", () => {
    const far = rubberBand(100, b);
    expect(far).toBeGreaterThan(b.max);
    expect(far).toBeLessThan(b.max * 1.2);
    expect(rubberBand(0.1, b)).toBeLessThan(b.min);
    expect(rubberBand(0.1, b)).toBeGreaterThan(b.min / 1.2);
  });
});

describe("settleTarget", () => {
  const b = zoomBounds(1.2, 1.2);

  test("az alaplépték közelében az alapra kattan", () => {
    expect(settleTarget(1.26, 0, b)).toBe(1.2);
  });

  test("a gumiszalagról visszaáll a határra", () => {
    expect(settleTarget(7, 0, b)).toBeCloseTo(b.max);
    expect(settleTarget(0.9, 0, b)).toBeCloseTo(b.min);
  });

  test("a lendület előre viszi a beállást", () => {
    expect(settleTarget(2, 3, b)).toBeGreaterThan(2);
    expect(settleTarget(2, -3, b)).toBeLessThan(2);
  });

  test("a 45 perces óra sosem áll rámpa közepén", () => {
    for (let ppm = 0.8; ppm < 5; ppm += 0.01) {
      const settled = settleTarget(ppm, 0, b);
      if (settled === b.fit) continue;
      expect(inRamp(card45(settled))).toBe(false);
    }
  });
});

describe("avoidRamps", () => {
  test("a közelebbi szélre tol", () => {
    //* 45 × 1.35 − 3 = 57.75 px: az 52–60-as rámpában, a 60-hoz közelebb.
    expect(card45(avoidRamps(1.35))).toBeCloseTo(60.05);
    //* 45 × 1.3 − 3 = 55.5 px: az 52-höz közelebb.
    expect(card45(avoidRamps(1.3))).toBeCloseTo(51.95);
    //* 45 × 1.22 − 3 = 51.9 px: rámpán kívül, érintetlen.
    expect(avoidRamps(1.22)).toBe(1.22);
  });
});

describe("springStep", () => {
  test("beáll a célra, és nem szalad el", () => {
    let state = { x: Math.log(1), v: 0 };
    const goal = Math.log(2);
    let peak = state.x;
    for (let i = 0; i < 120 && !springAtRest(state, goal); i++) {
      state = springStep(state, goal, 1 / 60);
      peak = Math.max(peak, state.x);
    }
    expect(springAtRest(state, goal)).toBe(true);
    //* Hajszálnyi túllendülés jó (anyag), de 3%-nál több már ugrálás.
    expect(peak - goal).toBeLessThan(0.03);
  });
});

describe("anchoredScroll", () => {
  test("az ujjak alatti perc a helyén marad", () => {
    //* A rács a dokumentum 200. pontján kezdődik, a fókusz a képernyő 400-án.
    const before = { ppm: 1.2, scroll: 0 };
    const minute = (400 - (200 - before.scroll)) / before.ppm;
    const scroll = anchoredScroll(200, minute, 2.4, 400);
    //* Az új léptéken ugyanaz a perc ugyanott áll a képernyőn.
    expect(200 - scroll + minute * 2.4).toBeCloseTo(400);
  });
});
