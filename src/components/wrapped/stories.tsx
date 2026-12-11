"use client";

import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  Share2,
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
import { totalsLabel, type WrappedData } from "./data";
import { FIELDS, type Field } from "./fields";
import { LiquidStage } from "./liquid-stage";
import {
  buildSlides,
  SHARE_BACKDROPS,
  type SlideSpec,
  shuffledFields,
} from "./slides";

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
}: {
  data: WrappedData;
  /** Melyik diánál nyit (csak a fejlesztői `?demo=N`). */
  startAt?: number;
}) {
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
        setPaused((p) => !p);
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
        {(prev !== null ? [prev, index] : [index]).map((i) => {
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
              {!isLast && (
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
    label: `Összefoglaló: ${totalsLabel(data)}, a tanév tantárgya ${data.topSubjects[0]?.name}, típus: ${data.persona.title}. Megoszthatod vagy elmentheted képként.`,
    render: () => null,
  };
}

type ShareState = "idle" | "working" | "done" | "error";

function Finale({
  data,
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
  const [state, setState] = useState<ShareState>("idle");
  const [canShare, setCanShare] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const chosen = SHARE_BACKDROPS[backdrop];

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
  const [preview, setPreview] = useState<{
    id: string;
    url: string;
    blob: Blob;
  } | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    import("./share")
      .then(({ renderShareImage }) => {
        if (alive) return renderShareImage(data, fonts(), chosen);
      })
      .then((blob) => {
        if (!alive || !blob) return;
        made = URL.createObjectURL(blob);
        setPreview({ id: chosen.id, url: made, blob });
      })
      .catch(() => alive && setPreview(null));
    return () => {
      alive = false;
      //* A régi kép címét a következő kép megjelenése után engedjük el, hogy
      //* a csere alatt se villanjon üresre a kártya.
      if (made) {
        const old = made;
        setTimeout(() => URL.revokeObjectURL(old), 1500);
      }
    };
  }, [data, chosen, fonts]);

  const makeImage = useCallback(async () => {
    if (preview?.id === chosen.id) return preview.blob;
    const { renderShareImage } = await import("./share");
    return renderShareImage(data, fonts(), chosen);
  }, [preview, chosen, data, fonts]);

  const fileName = `jedlik-wrapped-${data.classShort}-${data.schoolYear.replace("/", "-")}.png`;

  const download = useCallback(async () => {
    setState("working");
    try {
      const blob = await makeImage();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setState("done");
    } catch {
      setState("error");
    }
  }, [makeImage, fileName]);

  //* Közös rész: a kész kép fájlként, és a megosztó ablak bezárása nem hiba.
  const send = useCallback(
    async (build: (file: File) => ShareData) => {
      setState("working");
      try {
        const blob = await makeImage();
        const file = new File([blob], fileName, { type: "image/png" });
        await navigator.share(build(file));
        setState("done");
      } catch (err) {
        setState(
          err instanceof DOMException && err.name === "AbortError"
            ? "idle"
            : "error",
        );
      }
    },
    [makeImage, fileName],
  );

  //* Általános megosztás (üzenet, e-mail): a kép mellé egy mondat is megy.
  const share = useCallback(
    () =>
      send((file) => {
        const text = `Az én tanévem: ${totalsLabel(data)}. jedlik.info/wrapped`;
        return navigator.canShare?.({ files: [file], text })
          ? { files: [file], text }
          : { title: "Jedlik Wrapped", text };
      }),
    [send, data],
  );

  //! INSTAGRAM STORY: CSAK A KÉP, SZÖVEG NÉLKÜL. Ha kép ÉS szöveg is megy,
  //! iOS-en az Instagram ki sem kerül a megosztó ablakba, vagy a szöveget
  //! viszi; Androidon a „Történet" cél a szöveget eldobja.
  //*
  //! KÖZVETLENÜL NEM NYITHATÓ. Az Instagram „Share to Stories" felülete natív
  //! appoknak szól (URL-séma + az app saját vágólap-típusa), weblapról nem
  //! hívható; a Graph API pedig szerverre töltené a képet. A gomb ezért a
  //! rendszer megosztó ablakát nyitja, csak a képpel — ott egy koppintás az
  //! Instagram, aztán a Történet.
  const shareToInstagram = useCallback(
    () => send((file) => ({ files: [file] })),
    [send],
  );

  //* Képet tud-e megosztani a készülék (telefon) — ekkor ér valamit a
  //* tipp, hogy az Instagram a megosztó ablakban van.
  const [canShareImage, setCanShareImage] = useState(false);
  useEffect(() => {
    try {
      const probe = new File([new Blob()], "x.png", { type: "image/png" });
      setCanShareImage(!!navigator.canShare?.({ files: [probe] }));
    } catch {
      setCanShareImage(false);
    }
  }, []);

  return (
    <div ref={rootRef} className="wr-finale">
      <figure
        className="wr-preview wr-rise"
        style={{ "--d": "120ms", "--bg": chosen.field.bg } as CSSProperties}
      >
        {preview && (
          // biome-ignore lint/performance/noImgElement: a készüléken rajzolt kép blob-címe; a next/image ezt nem tudja kiszolgálni
          <img
            key={preview.id}
            src={preview.url}
            alt={`A megosztható kép előnézete, ${chosen.name} háttérrel: ${totalsLabel(data)}, a tanév tantárgya ${data.topSubjects[0]?.name ?? "nincs"}, típus: ${data.persona.title}.`}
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
        {canShare ? (
          <div className="wr-share-row">
            <button
              type="button"
              className="wr-btn wr-btn-primary"
              onClick={share}
              disabled={state === "working"}
            >
              <Share2 aria-hidden />
              {state === "working" ? "Készül a kép…" : "Megosztás"}
            </button>
            {canShareImage && (
              <button
                type="button"
                className="wr-btn wr-btn-ig"
                onClick={shareToInstagram}
                disabled={state === "working"}
                aria-label="Instagram story"
                title="Instagram story"
              >
                <InstagramGlyph />
              </button>
            )}
          </div>
        ) : null}
        <button
          type="button"
          className={cn("wr-btn", !canShare && "wr-btn-primary")}
          onClick={download}
          disabled={state === "working"}
        >
          <Download aria-hidden />
          Kép mentése
        </button>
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
            ? "A kép nem készült el ezen a készüléken. Próbáld a Kép mentése gombot, vagy készíts képernyőképet."
            : state === "done"
              ? "Kész. A kép a készülékeden készült, a szerverre nem került fel."
              : ""}
        </output>
      </div>
    </div>
  );
}

//* Az Instagram jele (lekerekített négyzet, lencse, vaku). A lucide nem
//* hoz márkajeleket, ezért itt rajzoljuk, a gomb szövegszínével.
function InstagramGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.25" />
      <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
