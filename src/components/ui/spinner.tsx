import { cn } from "@/lib/utils";

//! ─── A KIS PÖRGŐ: UGYANAZ A TIK-TAK, GOMBMÉRETBEN (JDLK-61) ────────────────
//! A lap betöltője (`JiLoader`) a ji két pontja; ez ugyanaz a két pont, egy
//! gomb ikonjának a helyén. Tiszta CSS (`globals.css`, `.ji-spinner`), mert
//! gombban, menüben és szerver-HTML-ben is ugyanúgy kell járnia, JS nélkül.
//*
//! A MÁSODIK PONT PIROS, KIVÉVE KÉK GOMBON. A címerpiros a gomb kékjén nem
//! olvasható; ott a pont a gomb betűszínét veszi fel: `tone="ink"`.
function Spinner({
  className,
  label = "Betöltés",
  tone = "brand",
  ...props
}: React.ComponentProps<"output"> & {
  /** A képernyőolvasó felirata. Ha mellette szöveg mondja ki, add `aria-hidden`-nel. */
  label?: string;
  /** `ink`: mindkét pont a szövegszínt viseli (kék, `primary` gombon). */
  tone?: "brand" | "ink";
}) {
  return (
    //* `<output>`: a „státusz" szerep natív eleme, és gombban is érvényes.
    <output
      aria-label={label}
      data-tone={tone}
      className={cn("ji-spinner size-4", className)}
      {...props}
    >
      <span />
      <span />
    </output>
  );
}

export { Spinner };
