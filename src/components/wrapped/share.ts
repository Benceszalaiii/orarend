import { CREST, MARK } from "@/lib/brand-mark";
import { huNumber, schoolMinutesOf, timeLabel, type WrappedData } from "./data";
import { paintLiquid } from "./liquid";
import type { Backdrop } from "./slides";

//* ---------------------------------------------------------------------------
//* A MEGOSZTHATÓ KÉP — 1080 × 1920, egy story mérete
//* ---------------------------------------------------------------------------
//! A KÉP A KÉSZÜLÉKEN KÉSZÜL, A SZERVER NEM LÁTJA. Vászonra rajzoljuk, és a
//! böngésző saját megosztó ablaka (Web Share) vagy egy letöltés viszi tovább.
//! Így a diák tanéve nem hagyja el a telefonját, amíg ő maga el nem küldi.
//*
//! A ZÁRÁS KÁRTYÁJA EZ A KÉP, NEM EGY HASONMÁSA. A zárás pontosan ezt a vásznat
//! mutatja előnézetként: amit a diák lát, azt osztja meg. Ezért nincs külön
//! „kártya" és „kép" — egyetlen elrendezés van, és az itt él.
//*
//! AZ INSTAGRAM STORY BIZTONSÁGOS SÁVJA. A story fölött fent a haladássáv és a
//! profil (~250 px), lent a válaszmező (~250 px) ül; ami oda kerül, azt
//! eltakarják. Ezért a fejléc 300 px alatt kezdődik, és a lábléc is 1670 px
//! fölött véget ér — a háttér kitölti a teljes képet, a szöveg nem.
//*
//! PLAKÁT, NEM ŰRLAP. A régi kép egymás alá rakott címke–érték párokból állt,
//! mint egy kitöltött adatlap. Itt egy szám a főszereplő (a háttér saját
//! kiemelőszínében), egy mondat mondja ki, mit jelent, és a négy kedvenc egy
//! 2 × 2-es rácsban áll, két hajszálvonal között.

const W = 1080;
const H = 1920;
const M = 84;
const INK = "#f4f2ea";
const MUTED = "rgb(244 242 234 / 0.66)";
const RULE = "rgb(244 242 234 / 0.24)";
//* A lábléc alapvonala: a story válaszmezője fölött.
const FOOT = 1664;

type Fonts = { display: string; body: string };

export async function renderShareCanvas(
  data: WrappedData,
  fonts: Fonts,
  backdrop: Backdrop,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("A vászon nem érhető el.");
  const { field, pattern } = backdrop;

  //* A betűk letöltése a rajz előtt: különben a vászon a tartalékbetűvel ír.
  await Promise.allSettled([
    document.fonts.load(`800 100px ${fonts.display}`),
    document.fonts.load(`italic 400 40px ${fonts.body}`),
  ]);

  ctx.fillStyle = field.bg;
  ctx.fillRect(0, 0, W, H);

  //* A háttér a saját mintájával: ugyanaz a tinta, egy kifagyasztott pillanat.
  //* WebGL nélkül a háttér sima alapszíne marad, és az is rendben van.
  const liquid = paintLiquid(W / 2, H / 2, field.liquid, pattern);
  if (liquid) ctx.drawImage(liquid, 0, 0, W, H);

  //* A szöveg alatt a tinta egy árnyalattal sötétebb, lefelé egyre inkább:
  //* a világos szálak (Óceán ciánja, Grafit szürkéje) se vegyék el a fehér
  //* betűk elől a kontrasztot. Fent, ahol a story-felület a saját fejlécét
  //* teszi a képre, alig sötétít — ott amúgy is csak a jel áll.
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgb(0 0 0 / 0.06)");
  shade.addColorStop(0.3, "rgb(0 0 0 / 0.18)");
  shade.addColorStop(1, "rgb(0 0 0 / 0.5)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  ctx.textBaseline = "alphabetic";

  //* ─── Fejléc: a jel és a „Wrapped", jobbra a tanév és az osztály ───────
  const markH = 72;
  const top = 320;
  const markScale = markH / MARK.height;
  ctx.save();
  ctx.translate(M, top - MARK.baseline * markScale);
  ctx.scale(markScale, markScale);
  ctx.fillStyle = INK;
  ctx.fill(new Path2D(MARK.letters));
  ctx.beginPath();
  ctx.arc(MARK.jDot.cx, MARK.jDot.cy, MARK.jDot.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREST.red;
  ctx.beginPath();
  ctx.arc(MARK.iDot.cx, MARK.iDot.cy, MARK.iDot.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = INK;
  ctx.font = `800 56px ${fonts.display}`;
  ctx.fillText("Wrapped", M + MARK.width * markScale + 20, top);
  ctx.font = `italic 400 40px ${fonts.body}`;
  ctx.fillStyle = MUTED;
  const meta = [data.schoolYear, data.classShort].filter(Boolean).join(" · ");
  ctx.fillText(meta, W - M - ctx.measureText(meta).width, top);

  //* ─── A szám, és a mondat, ami kimondja ────────────────────────────────
  ctx.fillStyle = INK;
  ctx.font = `italic 400 58px ${fonts.body}`;
  ctx.fillText("Eddig ebben a tanévben", M, 600);

  //! AZ IDŐ A FŐSZEREPLŐ, MINT AZ ELSŐ DIÁN: „782 órát töltöttem az
  //! iskolában". Duálisnál a munkahelyi idő is benne van.
  const big = huNumber(Math.round(data.totals.minutes / 60));
  ctx.fillStyle = field.accent;
  const bigSize = fit(ctx, big, `800 {}px ${fonts.display}`, 340, W - 2 * M);
  ctx.font = `800 ${bigSize}px ${fonts.display}`;
  ctx.fillText(big, M - 10, 900);

  ctx.fillStyle = INK;
  ctx.font = `italic 400 58px ${fonts.body}`;
  const where = data.dual?.days
    ? "órát töltöttem iskolában és munkahelyen."
    : "órát töltöttem az iskolában.";
  ctx.font = `italic 400 ${fit(ctx, where, `italic 400 {}px ${fonts.body}`, 58, W - 2 * M, 40)}px ${fonts.body}`;
  ctx.fillText(where, M, 990);
  //* Alatta a tanóraszám, és duálisnál a bontás.
  ctx.fillStyle = MUTED;
  const timeLine = data.dual?.minutes
    ? `${huNumber(data.totals.lessons)} tanóra (${timeLabel(schoolMinutesOf(data))}) + ${timeLabel(data.dual.minutes)} a munkahelyen.`
    : `${huNumber(data.totals.lessons)} tanóra, ${data.totals.schoolDays} tanítási nap.`;
  ctx.font = `italic 400 ${fit(ctx, timeLine, `italic 400 {}px ${fonts.body}`, 44, W - 2 * M, 30)}px ${fonts.body}`;
  ctx.fillText(timeLine, M, 1056);

  //* ─── A négy kedvenc, 2 × 2 ────────────────────────────────────────────
  const gridTop = 1100;
  const gap = 48;
  const colW = (W - 2 * M - gap) / 2;
  const rowH = 240;
  ctx.fillStyle = RULE;
  ctx.fillRect(M, gridTop, W - 2 * M, 2);
  ctx.fillRect(M, gridTop + 2 * rowH + 20, W - 2 * M, 2);

  const cells: [string, string][] = [
    //* Nem „kedvenc": a legtöbb tanóra nem azt jelenti, hogy szerette.
    data.topSubjects[0]
      ? ["A legtöbb órám", data.topSubjects[0].name]
      : ["Tanítási napok", huNumber(data.totals.schoolDays)],
    data.topTeacher.name
      ? ["Akit a legtöbbet láttam", data.topTeacher.name]
      : ["Leghosszabb napom", timeLabel(data.longestDay.spanMinutes)],
    data.topRoom.name
      ? ["Második otthonom", data.topRoom.name]
      : ["Tanórák", huNumber(data.totals.lessons)],
    ["A típusom", data.persona.title],
  ];
  cells.forEach(([label, value], i) => {
    const x = M + (i % 2) * (colW + gap);
    const y = gridTop + 76 + Math.floor(i / 2) * rowH;
    ctx.fillStyle = MUTED;
    ctx.font = `italic 400 ${fit(ctx, label, `italic 400 {}px ${fonts.body}`, 36, colW, 28)}px ${fonts.body}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = INK;
    drawValue(ctx, value, fonts.display, x, y + 78, colW);
  });

  //* ─── Lábléc ───────────────────────────────────────────────────────────
  ctx.font = `italic 400 36px ${fonts.body}`;
  ctx.fillStyle = MUTED;
  ctx.fillText("jedlik.info/wrapped", M, FOOT);
  if (!data.sample)
    ctx.fillText(data.period, W - M - ctx.measureText(data.period).width, FOOT);
  if (data.sample) {
    const tag = "Minta adatok";
    ctx.fillStyle = field.accent;
    ctx.fillText(tag, W - M - ctx.measureText(tag).width, FOOT);
  }

  return canvas;
}

export async function renderShareImage(
  data: WrappedData,
  fonts: Fonts,
  backdrop: Backdrop,
): Promise<Blob> {
  return toPng(await renderShareCanvas(data, fonts, backdrop));
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Üres kép."))),
      "image/png",
    ),
  );
}

//* A legnagyobb méret (lépésenként csökkentve), amin a szöveg kifér.
function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  start: number,
  maxWidth: number,
  min = 36,
): number {
  let size = start;
  while (size > min) {
    ctx.font = font.replace("{}", String(size));
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  }
  return size;
}

//! A HOSSZÚ NÉV KÉT SORBA TÖRIK, NEM ZSUGORODIK OLVASHATATLANRA. A „Magyar
//! nyelv és irodalom" egy fél szélességű cellában egy sorban 30 px körüli
//! betűt kapna; két sorban 50 körül marad. Előbb egy sorban próbálja (64-ről
//! 52-ig), aztán két sorban, a legkiegyensúlyozottabb szóhatáron.
function drawValue(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  x: number,
  y: number,
  maxWidth: number,
) {
  const font = `800 {}px ${family}`;
  const one = fit(ctx, text, font, 64, maxWidth, 52);
  ctx.font = font.replace("{}", String(one));
  const words = text.split(" ");
  if (ctx.measureText(text).width <= maxWidth || words.length < 2) {
    ctx.fillText(text, x, y, maxWidth);
    return;
  }
  let best: [string, string] = [text, ""];
  let bestWidth = Number.POSITIVE_INFINITY;
  ctx.font = font.replace("{}", "52");
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width);
    if (w < bestWidth) {
      bestWidth = w;
      best = [a, b];
    }
  }
  const wider =
    ctx.measureText(best[0]).width > ctx.measureText(best[1]).width
      ? best[0]
      : best[1];
  const size = fit(ctx, wider, font, 56, maxWidth, 36);
  ctx.font = font.replace("{}", String(size));
  ctx.fillText(best[0], x, y, maxWidth);
  ctx.fillText(best[1], x, y + size * 1.02, maxWidth);
}
