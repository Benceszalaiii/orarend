"use client";

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type CSSProperties,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { JiMark } from "@/components/brand/ji-mark";
import { cn } from "@/lib/utils";
import { shareData, totalsLabel, type WrappedData } from "./data";
import { FIELDS, type Field } from "./fields";
import { LiquidStage } from "./liquid-stage";
import {
  buildSlides,
  SHARE_BACKDROPS,
  type SlideSpec,
  shuffledFields,
} from "./slides";
import { useWrappedOpen } from "./use-wrapped-open";

//* ---------------------------------------------------------------------------
//* A HISTÓRIA-LEJÁTSZÓ
//* ---------------------------------------------------------------------------
//! KOPPINTÁS A JOBB KÉT HARMADBAN = TOVÁBB, A BAL HARMADBAN = VISSZA, NYOMVA
//! TARTÁS = SZÜNET. Ezt a mozdulatsort minden diák ismeri a telefonjáról;
//! asztali gépen ugyanez egérrel, plusz a nyilak és a szóköz.
//!
//! AZ ÚJ DIA ONNAN NYÍLIK, AHOL A DIÁK MEGÉRINTETTE. A következő szín egy
//! körként terjed ki az érintés pontjából (clip-path), és közben a régi
//! domborzat átúszik az újba. Ez a lap egyetlen „nagy" mozdulata.

const HOLD_MS = 200;

type Origin = { x: number; y: number };

export default function WrappedStories({
  data,
  startAt = 0,
  demo,
}: {
  demo: boolean;
  data: WrappedData;
  /** Melyik diánál nyit (csak a fejlesztői `?demo=N`). */
  startAt?: number;
}) {
  useWrappedOpen("story", demo || data.sample);
  //! A SZÍNEK SORSOLÁSA A BÖNGÉSZŐÉ. A szerver (és a hidratálás) a diák
  //! alapszíneit rajzolja; a rajzolás előtti hatás még a festés előtt
  //! lecseréli őket, így nincs hidratálási eltérés, és az alapszín egy
  //! képkockára sem villan fel. Az „Újra az elejéről" új sorsolást kap.
  const base = useMemo(() => buildSlides(data), [data]);
  const [fields, setFields] = useState<Field[] | null>(null);
  useLayoutEffect(() => {
    setFields(shuffledFields(base.length, FIELDS.ink));
  }, [base.length]);

  const [backdrop, setBackdrop] = useState(0);
  const slides = useMemo(() => {
    const list = fields
      ? base.map((s, i) => ({ ...s, field: fields[i] ?? s.field }))
      : base;
    return [...list, finaleSlide(data, SHARE_BACKDROPS[backdrop].field)];
  }, [base, fields, data, backdrop]);

  const [rawIndex, setIndex] = useState(() =>
    Math.min(startAt, slides.length - 1),
  );
  //! A DIÁK SZÁMA VÁLTOZHAT. Az üres diák (0 lyukasóra, 0. óra nélkül)
  //! kimaradnak, így ha az adat cserélődik (a minta helyére megjön a tanév), a
  //! lista rövidebb lehet a mostani sorszámnál — a sorszám a végére szorul.
  const index = Math.min(rawIndex, slides.length - 1);
  const [prev, setPrev] = useState<number | null>(null);
  const [origin, setOrigin] = useState<Origin>({ x: 50, y: 50 });
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [round, setRound] = useState(0);
  const [liquid, setLiquid] = useState(false);
  const frameRef = useRef<HTMLElement>(null);
  const holdTimer = useRef<number | null>(null);
  const didHold = useRef(false);

  const slide = slides[index];
  const isLast = index === slides.length - 1;

  const go = useCallback(
    (next: number, from?: Origin) => {
      if (next < 0 || next >= slides.length || next === index) return;
      if (index === 0) setPaused(false);
      setPrev(index);
      setOrigin(from ?? { x: next > index ? 82 : 18, y: 50 });
      setIndex(next);
    },
    [index, slides.length],
  );

  const restart = useCallback(() => {
    setPrev(index);
    setOrigin({ x: 50, y: 50 });
    setIndex(0);
    setPaused(false);
    setRound((r) => r + 1);
    setFields(shuffledFields(base.length, FIELDS.ink));
  }, [index, base.length]);

  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState !== "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,textarea"))
        return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(index - 1);
      } else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (index === 0) go(1);
        else setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  const stopped = paused || held || hidden;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    didHold.current = false;
    holdTimer.current = window.setTimeout(() => {
      didHold.current = true;
      setHeld(true);
    }, HOLD_MS);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    if (didHold.current) {
      setHeld(false);
      return;
    }
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 30) go(index - 1, { x, y });
    else go(index + 1, { x, y });
  };

  const onPointerCancel = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHeld(false);
  };

  return (
    <div
      className={cn("wr-stage", liquid && "wr-liquid")}
      style={{ "--stage": slide.field.bg } as CSSProperties}
    >
      {/*//! EGY VÁSZON A TELJES SZÍNPAD MÖGÖTT. A tinta a kereten belül
          //! teljes erővel folyik, kívül (asztalon) ugyanaz a tinta sötétítve
          //! ömlik tovább: a keret egy ablak ugyanarra a folyadékra. Ha nincs
          //! WebGL, a `wr-liquid` osztály el sem jön, és a diák a régi sima
          //! színnel és körös nyitással váltanak. */}
      {/*//* A tinta új szétfolyást kap, ha a kulcs változik: lapozáskor, új
          //* körben, és a zárásnál háttércserekor (a kulcs része a választott
          //* háttér is, de csak ott — a többi diát nem érinti). */}
      <LiquidStage
        palette={slide.field.liquid}
        ink={slide.field.ink}
        slideIndex={index + round * 1000 + (isLast ? backdrop * 100 : 0)}
        origin={origin}
        frameRef={frameRef}
        paused={stopped}
        onReady={() => setLiquid(true)}
        onFail={() => setLiquid(false)}
      />
      <div aria-hidden className="wr-grain" />

      <button
        type="button"
        className="wr-side wr-side-prev"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label="Előző dia"
      >
        <ChevronLeft aria-hidden />
      </button>

      <section
        ref={frameRef}
        className="wr-frame"
        aria-roledescription="történet"
        aria-label="Jedlik Wrapped"
      >
        {/*//! A KULCS A DIA SORSZÁMA, NEM A SZEREPE. Lapozáskor a régi dia
            //! ugyanaz a példány marad (csak alulra kerül), így nem játssza le
            //! újra a beúszást és a számlálót, amíg az új szín betakarja. */}
        {(prev !== null && prev !== index && slides[prev]
          ? [prev, index]
          : [index]
        ).map((i) => {
          const current = i === index;
          return (
            <SlideLayer
              key={`layer-${i}-${round}`}
              slide={slides[i]}
              liquid={liquid}
              opening={current && prev !== null}
              origin={origin}
              onOpened={current ? () => setPrev(null) : undefined}
              onPointerDown={current ? onPointerDown : undefined}
              onPointerUp={current ? onPointerUp : undefined}
              onPointerCancel={current ? onPointerCancel : undefined}
              inert={!current}
              live={current}
            />
          );
        })}

        <header
          className="wr-chrome"
          style={{ color: slide.field.ink } as CSSProperties}
        >
          <div className="wr-progress" aria-hidden>
            {slides.map((s, i) => (
              <span key={s.id} className="wr-seg">
                <span
                  key={i === index ? `run-${index}-${round}` : "idle"}
                  className={cn(
                    "wr-seg-fill",
                    i < index && "wr-seg-done",
                    i === index && s.durationMs && "wr-seg-run",
                    i === index && !s.durationMs && "wr-seg-done",
                  )}
                  style={
                    i === index && s.durationMs
                      ? ({
                          "--dur": `${s.durationMs}ms`,
                          animationPlayState: stopped ? "paused" : "running",
                        } as CSSProperties)
                      : undefined
                  }
                  onAnimationEnd={() => go(index + 1)}
                />
              </span>
            ))}
          </div>
          <div className="wr-bar">
            <span className="wr-brand">
              <JiMark className="wr-brand-mark" />
              <span>Wrapped</span>
              {data.sample && <span className="wr-sample">Minta adatok</span>}
            </span>
            <span className="wr-bar-actions">
              {index === 0 && (
                <Link
                  href="/testreszabas?from=wrapped"
                  prefetch={false}
                  className="wr-icon-btn"
                  aria-label="Testreszabás"
                  title="Testreszabás"
                >
                  <SlidersHorizontal aria-hidden />
                </Link>
              )}
              {!isLast && index !== 0 && (
                <button
                  type="button"
                  className="wr-icon-btn"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Lejátszás" : "Szünet"}
                  aria-pressed={paused}
                >
                  {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
                </button>
              )}
              <Link
                href="/orarend"
                className="wr-icon-btn"
                aria-label="Bezárás, vissza az órarendhez"
              >
                <X aria-hidden />
              </Link>
            </span>
          </div>
        </header>

        {index === 0 && (
          <button type="button" className="wr-start" onClick={() => go(1)}>
            <span className="wr-btn wr-btn-primary">
              <Play aria-hidden />
              Indítás
            </span>
          </button>
        )}

        {isLast && (
          <Finale
            data={data}
            onRestart={restart}
            backdrop={backdrop}
            onBackdrop={(i, from) => {
              setOrigin(from);
              setBackdrop(i);
            }}
            frameRef={frameRef}
          />
        )}

        <p className="sr-only" aria-live="polite">
          {index + 1}. dia a {slides.length}-ból. {slide.label}
        </p>
      </section>

      <button
        type="button"
        className="wr-side wr-side-next"
        onClick={() => go(index + 1)}
        disabled={isLast}
        aria-label="Következő dia"
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}

function SlideLayer({
  slide,
  liquid,
  opening = false,
  origin,
  onOpened,
  inert,
  live,
  ...pointer
}: {
  slide: SlideSpec;
  /** Tintával a dia átlátszó: a színt a vászon adja. */
  liquid: boolean;
  opening?: boolean;
  origin?: Origin;
  onOpened?: () => void;
  inert?: boolean;
  live?: boolean;
  onPointerDown?: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel?: () => void;
}) {
  return (
    <div
      className={cn("wr-layer", opening && "wr-layer-opening")}
      inert={inert}
      aria-hidden={!live}
      style={
        {
          background: liquid ? undefined : slide.field.bg,
          color: slide.field.ink,
          "--accent": slide.field.accent,
          "--ox": `${origin?.x ?? 50}%`,
          "--oy": `${origin?.y ?? 50}%`,
        } as CSSProperties
      }
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) onOpened?.();
      }}
      {...pointer}
    >
      <div className="wr-content">{slide.render()}</div>
    </div>
  );
}

//* ---------------------------------------------------------------------------
//* ZÁRÁS — a megosztható kártya
//* ---------------------------------------------------------------------------

function finaleSlide(data: WrappedData, field: Field): SlideSpec {
  return {
    id: "finale",
    field,
    durationMs: null,
    label: `Összefoglaló: ${totalsLabel(data)}, típus: ${data.persona.title}. Megoszthatod vagy elmentheted képként.`,
    render: () => null,
  };
}

type ShareState = "idle" | "working" | "done" | "error";

function Finale({
  data: original,
  onRestart,
  backdrop,
  onBackdrop,
  frameRef,
}: {
  data: WrappedData;
  onRestart: () => void;
  backdrop: number;
  /** A választott háttér, és honnan folyjon szét (a keret %-ában). */
  onBackdrop: (index: number, from: Origin) => void;
  frameRef: React.RefObject<HTMLElement | null>;
}) {
  const [includeDetails, setIncludeDetails] = useState(false);
  const data = useMemo(
    () => shareData(original, includeDetails),
    [original, includeDetails],
  );
  const [state, setState] = useState<ShareState>("idle");
  const [canShare, setCanShare] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const chosen = SHARE_BACKDROPS[backdrop];
  const previewDetails = [
    totalsLabel(data),
    data.classShort,
    data.topSubjects[0]?.name,
    data.topTeacher.name,
    data.topRoom.name,
    data.persona.title,
  ]
    .filter(Boolean)
    .join(", ");

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  const fonts = useCallback(() => {
    const el = rootRef.current;
    const style = el ? getComputedStyle(el) : null;
    return {
      display:
        style?.getPropertyValue("--font-wr-display").trim() || "sans-serif",
      body: style?.getPropertyValue("--font-wr-text").trim() || "serif",
    };
  }, []);

  //! A KÁRTYA A KÉSZ KÉP. Minden háttérváltáskor újrarajzoljuk a teljes
  //! 1080 × 1920-as képet, és PONTOSAN azt mutatjuk — nincs „nagyjából ilyen
  //! lesz". A kész PNG-t meg is tartjuk: a Megosztás gomb így nem rajzol,
  //! hanem azonnal küld, és ez nem csak gyorsabb. A Safari a megosztó ablakot
  //! csak közvetlenül a koppintás után engedi megnyitni; egy közbeiktatott,
  //! fél másodperces rajzolás után már elutasíthatja.
  const [image, setImage] = useState<{
    data: WrappedData;
    id: string;
    url: string;
    file: File;
  } | null>(null);
  // Az előző, esetleg névvel készült kép a váltás pillanatában eltűnik.
  const preview = image?.data === data && image.id === chosen.id ? image : null;
  useEffect(() => {
    let alive = true;
    let url: string | undefined;
    setState("idle");
    import("./share")
      .then(({ renderShareImage }) => renderShareImage(data, fonts(), chosen))
      .then((blob) => {
        if (!alive) return;
        const name = [
          "jedlik-wrapped",
          data.classShort,
          data.schoolYear.replace("/", "-"),
        ]
          .filter(Boolean)
          .join("-");
        const file = new File([blob], `${name}.png`, { type: "image/png" });
        url = URL.createObjectURL(file);
        setImage({ data, id: chosen.id, url, file });
      })
      .catch(() => {
        if (alive) setState("error");
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [data, chosen, fonts]);

  function download() {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview.url;
    a.download = preview.file.name;
    a.click();
    setState("done");
  }

  async function share() {
    if (!preview) return;
    setState("working");
    try {
      // Csak a kép kerül a natív megosztóba, így a Story cél is elérhető.
      const files = [preview.file];
      await navigator.share(
        navigator.canShare?.({ files })
          ? { files }
          : {
              title: "Jedlik Wrapped",
              text: `Az eddigi tanévem (${data.period}): ${totalsLabel(data)}. jedlik.info/wrapped`,
            },
      );
      setState("done");
    } catch (error) {
      setState(
        error instanceof DOMException && error.name === "AbortError"
          ? "idle"
          : "error",
      );
    }
  }

  return (
    <div ref={rootRef} className="wr-finale">
      <figure
        className="wr-preview wr-rise"
        style={{ "--d": "120ms", "--bg": chosen.field.bg } as CSSProperties}
      >
        {preview && (
          // biome-ignore lint/performance/noImgElement: a készüléken rajzolt kép blob-címe; a next/image ezt nem tudja kiszolgálni
          <img
            key={preview.url}
            src={preview.url}
            alt={`A megosztható kép előnézete, ${chosen.name} háttérrel: ${previewDetails}.`}
            className="wr-preview-img"
            width={1080}
            height={1920}
          />
        )}
      </figure>

      {/*//! A HÁTTÉR A KÉP RÉSZE, EZÉRT A KÁRTYA ÉS A GOMBOK KÖZÖTT ÁLL. Amit
          //! itt választ a diák, az kerül a megosztott képre is — a tinta
          //! onnan folyik szét, ahol a színpöttyre koppintott. */}
      <fieldset
        className="wr-backdrops wr-rise"
        style={{ "--d": "260ms" } as CSSProperties}
      >
        <legend className="wr-backdrops-label">
          Háttér: <span>{SHARE_BACKDROPS[backdrop].name}</span>
        </legend>
        <div className="wr-backdrops-row">
          {SHARE_BACKDROPS.map((b, i) => {
            const [base, deep, light, spark] = b.field.liquid;
            return (
              <label
                key={b.id}
                className="wr-swatch"
                title={b.name}
                style={
                  {
                    "--ring": b.field.accent,
                    "--sw": `conic-gradient(from 210deg, ${base}, ${light}, ${spark}, ${deep}, ${base})`,
                  } as CSSProperties
                }
              >
                <input
                  type="radio"
                  name="wr-backdrop"
                  value={b.id}
                  checked={i === backdrop}
                  aria-label={b.name}
                  onChange={(e) => {
                    const frame = frameRef.current?.getBoundingClientRect();
                    const dot =
                      e.currentTarget.parentElement?.getBoundingClientRect();
                    const from =
                      frame && dot
                        ? {
                            x:
                              ((dot.left + dot.width / 2 - frame.left) /
                                frame.width) *
                              100,
                            y:
                              ((dot.top + dot.height / 2 - frame.top) /
                                frame.height) *
                              100,
                          }
                        : { x: 50, y: 50 };
                    onBackdrop(i, from);
                  }}
                />
              </label>
            );
          })}
        </div>
      </fieldset>

      <div
        className="wr-actions wr-rise"
        style={{ "--d": "380ms" } as CSSProperties}
      >
        <label className="wr-details">
          <input
            type="checkbox"
            checked={includeDetails}
            onChange={(e) => setIncludeDetails(e.currentTarget.checked)}
          />
          {original.topTeacher.name
            ? "Osztály és tanárnév a képen"
            : "Osztály a képen"}
        </label>
        <div className="wr-export">
          {canShare && (
            <button
              type="button"
              className="wr-btn wr-btn-primary"
              onClick={share}
              disabled={!preview || state === "working"}
            >
              <Share2 aria-hidden />
              Megosztás
            </button>
          )}
          <button
            type="button"
            className={cn("wr-btn", !canShare && "wr-btn-primary")}
            onClick={download}
            disabled={!preview || state === "working"}
          >
            <Download aria-hidden />
            Kép mentése
          </button>
        </div>
        <div className="wr-actions-row">
          <button type="button" className="wr-link" onClick={onRestart}>
            <RotateCcw aria-hidden />
            Újra az elejéről
          </button>
          <Link href="/orarend" className="wr-link">
            Vissza az órarendhez
          </Link>
        </div>
        <output className="wr-status">
          {state === "error"
            ? preview
              ? "Nem sikerült megosztani a képet. Próbáld a Kép mentése gombot."
              : "A kép nem készült el. Próbálj másik hátteret."
            : state === "done"
              ? "Kész. A képet a készülékeden készítettük."
              : ""}
        </output>
      </div>
    </div>
  );
}
