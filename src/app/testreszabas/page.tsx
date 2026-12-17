import type { Metadata } from "next";
import { Suspense } from "react";
import { Customization, CustomizationFromUrl } from "./customization";

export const metadata: Metadata = { title: "Testreszabás - Jedlik Info" };

//! STATIKUS LAP (JDLK-77). A `?from=` és a `?class=` a böngészőben olvasódik
//! (`CustomizationFromUrl`), nem itt: a szerveroldali `searchParams` minden
//! megnyitást egy függvényhívássá tenne a Vercelen. A HTML-be az alapállapot
//! kerül (vissza az órarendre, mentett osztály); a cím a hidratáláskor ér el.
export default function Page() {
  return (
    <Suspense fallback={<Customization wrapped={false} linked={null} />}>
      <CustomizationFromUrl />
    </Suspense>
  );
}
