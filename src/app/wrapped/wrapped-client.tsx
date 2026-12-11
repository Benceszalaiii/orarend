"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { JiMark } from "@/components/brand/ji-mark";
import { JiLoader } from "@/components/ui/ji-loader";
import { SAMPLE_WRAPPED, type WrappedData } from "@/components/wrapped/data";
import { FIELDS } from "@/components/wrapped/fields";
import { LiquidStage } from "@/components/wrapped/liquid-stage";
import { useWrappedGate } from "@/components/wrapped/use-wrapped-gate";
import { useWrappedYear } from "@/components/wrapped/use-wrapped-year";
import { cn } from "@/lib/utils";
import { wrappedDisplay, wrappedText } from "./fonts";
import "./wrapped.css";

//* ---------------------------------------------------------------------------
//* /wrapped — a kapu és a történet
//* ---------------------------------------------------------------------------
//! A `demo` CSAK FEJLESZTÉS KÖZBEN létezik (`?demo` a címben, lásd `page.tsx`):
//! a lap tervezéséhez kell, hogy a zárt kapu mögé is be lehessen nézni.

const loadStories = () => import("@/components/wrapped/stories");
const WrappedStories = lazy(loadStories);

export function WrappedClient({ demo }: { demo: number | null }) {
  const { gate, retry } = useWrappedGate();

  //! A TANÉV CSAK NYITOTT KAPUNÁL TÖLTŐDIK. A zárt kapu mögött a diák még nem
  //! döntött minden bontásról, és egy félig feloldott tanév számai nem az övéi.
  //* (A `?demo` a tervezéshez itt is betölti, ha van osztály.)
  const yearClass =
    gate.state === "open" || (demo !== null && gate.state === "locked")
      ? gate.classShort
      : null;
  const { year, retry: retryYear } = useWrappedYear(yearClass);

  //* A lejátszó és az adatfájl párhuzamosan érkezhet a nyitott kapuhoz.
  useEffect(() => {
    if (yearClass) void loadStories().catch(() => {});
  }, [yearClass]);

  //! A MINTA CSAK A TERVEZŐI NÉZETÉ. Éles úton a lap a diák saját tanévét
  //! mutatja, vagy semmit — minta számot valódinak láttatni hazugság lenne
  //! (lásd `data.ts`).
  const data: WrappedData | null =
    year.state === "ready" ? year.data : demo !== null ? SAMPLE_WRAPPED : null;

  return (
    <main
      className={cn("wr-root", wrappedDisplay.variable, wrappedText.variable)}
    >
      {data && (demo !== null || gate.state === "open") ? (
        <Suspense fallback={<WrappedLoading />}>
          <WrappedStories data={data} startAt={demo ?? 0} />
        </Suspense>
      ) : gate.state === "open" && year.state === "missing" ? (
        <Gate
          title={
            <>
              Erre az osztályra
              <br />
              még nincs tanév.
            </>
          }
          body={`A ${gate.classShort} tanévét még nem számoltuk össze. A Wrapped a rendes osztályokra készül el először.`}
          action={
            <Link href="/orarend" className="wr-btn wr-btn-primary">
              Vissza az órarendhez
            </Link>
          }
        />
      ) : gate.state === "open" && year.state === "error" ? (
        <Gate
          title={
            <>
              Nem jött meg
              <br />a tanév.
            </>
          }
          body="A Wrapped adatai nem töltődtek be. Lehet, hogy most nincs net, vagy épp frissítjük az adatokat."
          action={
            <button
              type="button"
              className="wr-btn wr-btn-primary"
              onClick={retryYear}
            >
              <RotateCcw aria-hidden />
              Újra
            </button>
          }
        />
      ) : gate.state === "loading" || gate.state === "open" ? (
        <WrappedLoading />
      ) : gate.state === "locked" ? (
        <Gate
          title={
            <>
              Ez még nem
              <br />a te órarended.
            </>
          }
          count={gate.undecided}
          body={
            <>
              A {gate.classShort} órarendjében{" "}
              {gate.undecided === 1
                ? "egy csoportbontás"
                : `${gate.undecided} csoportbontás`}{" "}
              vár döntésre. A Wrapped a saját órarendedből számol, és amíg két
              csoport órái fedik egymást, nem tudjuk, melyik a tiéd.
            </>
          }
          action={
            <Link href="/orarend" className="wr-btn wr-btn-primary">
              Döntsd el az órarendben
              <ArrowRight aria-hidden />
            </Link>
          }
          foot="Ha mindegyiket eldöntötted, ez a lap magától kinyílik."
        />
      ) : gate.state === "no-class" ? (
        <Gate
          title={
            <>
              Kié legyen
              <br />a tanév?
            </>
          }
          body="A Wrapped egy osztály órarendjéből készül. Válaszd ki a tiédet, döntsd el a csoportbontásaidat, és utána gyere vissza."
          action={
            <Link href="/orarend" className="wr-btn wr-btn-primary">
              Osztály választása
              <ArrowRight aria-hidden />
            </Link>
          }
        />
      ) : (
        <Gate
          title={gate.error.title}
          body={
            <>
              {gate.error.message}
              {gate.error.hint ? ` ${gate.error.hint}` : ""}
            </>
          }
          action={
            gate.error.retryable ? (
              <button
                type="button"
                className="wr-btn wr-btn-primary"
                onClick={retry}
              >
                <RotateCcw aria-hidden />
                Újra
              </button>
            ) : (
              <Link href="/orarend" className="wr-btn wr-btn-primary">
                Vissza az órarendhez
              </Link>
            )
          }
        />
      )}
    </main>
  );
}

function WrappedLoading() {
  return (
    <div className="wr-loading">
      <JiLoader label="A Wrapped betöltése" animateHandoff={false} />
    </div>
  );
}

const GATE_ORIGIN = { x: 50, y: 50 };

function Gate({
  title,
  count,
  body,
  action,
  foot,
}: {
  title: ReactNode;
  count?: number;
  body: ReactNode;
  action: ReactNode;
  foot?: string;
}) {
  //* Éjszakai tinta, a lime csak szálakban: a zárt lap is a Wrapped
  //* folyadéka, csak még nem a diák színeiben.
  const field = FIELDS.night;
  const frameRef = useRef<HTMLDivElement>(null);
  const [liquid, setLiquid] = useState(false);
  return (
    <div
      className={cn("wr-stage", liquid && "wr-liquid")}
      style={{ "--stage": field.bg } as CSSProperties}
    >
      <LiquidStage
        palette={field.liquid}
        ink={field.ink}
        slideIndex={0}
        origin={GATE_ORIGIN}
        frameRef={frameRef}
        onReady={() => setLiquid(true)}
        onFail={() => setLiquid(false)}
      />
      <div aria-hidden className="wr-grain" />
      <div
        ref={frameRef}
        className="wr-frame wr-gate"
        style={{
          background: liquid ? undefined : field.bg,
          color: field.ink,
        }}
      >
        <div className="wr-content wr-gate-content">
          <div
            className="wr-rise wr-gate-top"
            style={{ "--d": "0ms" } as CSSProperties}
          >
            <span className="wr-brand">
              <JiMark className="wr-brand-mark" />
              <span>Wrapped</span>
            </span>
            {count !== undefined && (
              <span className="wr-gate-count">
                <span className="wr-display">{count}</span>
                <span>eldöntetlen</span>
              </span>
            )}
          </div>
          <div>
            <h1
              className="wr-rise wr-display wr-gate-title"
              style={{ "--d": "140ms" } as CSSProperties}
            >
              {title}
            </h1>
            <p
              className="wr-rise wr-aside wr-aside-lg"
              style={{ "--d": "280ms" } as CSSProperties}
            >
              {body}
            </p>
            <div
              className="wr-rise wr-gate-action"
              style={{ "--d": "420ms" } as CSSProperties}
            >
              {action}
              {foot && <p className="wr-gate-foot">{foot}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
