import { getThemePreviewCssAction } from "@/components/appearance/actions";
import { saveStoredPreset, storedPresetSlug } from "./theme-preset-local";

//! ─── A FIÓK PRESETJE ÁTJÖN EGY MÁSIK ESZKÖZRŐL (JDLK-77) ───────────────────
//! A beállítás-szinkron (`prefs-sync.ts`) hozza a fiók presetjének a slugját.
//! Ha az eszközön tárolt ugyanaz, nincs dolgunk, és nem is megy ki kérés —
//! ez a rendes eset. Ha eltér, a szerver szűrőjén át lekérjük a CSS-t, és a
//! tárolóba ÉS a lapra is kitesszük.
//*
//! Lustán töltődik be (`import()`), mert a szerverakció hivatkozását csak ez a
//! ritka kör igényli.
export async function reconcilePreset(slug: string): Promise<void> {
  if (storedPresetSlug() === slug) return;
  if (!slug) {
    saveStoredPreset("", "");
    return;
  }
  let css = "";
  try {
    css = await getThemePreviewCssAction(slug);
  } catch {
    //* Offline vagy épp nincs munkamenet: a következő szinkronkör pótolja.
    return;
  }
  //! Közben a választóban átállíthatta: a lassabb válasz ne írja felül.
  if (storedPresetSlug() === slug) return;
  if (css) saveStoredPreset(slug, css);
}
