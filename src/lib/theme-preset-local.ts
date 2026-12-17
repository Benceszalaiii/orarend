//! ═══════════════════════════════════════════════════════════════════════════
//! A FIÓK PRESETJE A BÖNGÉSZŐBEN (JDLK-77)
//! ═══════════════════════════════════════════════════════════════════════════
//! A belépett felhasználó tweakcn-presetje eddig a gyökér-layoutban, a
//! SZERVEREN dőlt el (`ThemeStyle`): munkamenetet olvasott, és ettől a lap
//! EGYETLEN oldala sem lehetett statikus. Minden megnyitás, minden előtöltés
//! egy függvényhívás volt a Vercelen — akkor is, ha a látogató sosem lépett be.
//*
//! MOST A PRESET CSS-E ITT LAKIK, a `localStorage`-ban, és a festés előtti
//! szkript (`lib/appearance.ts`) teszi a `<head>`-be, mielőtt bármi kirajzolódna.
//! A lap HTML-je így mindenkinek ugyanaz, és a CDN-ről jöhet.
//*
//! A SZŰRÉS NEM KÖLTÖZIK. A CSS továbbra is a szerveren, a `theme-presets.ts`
//! szűrőjén megy át (a `getThemePreviewCssAction`-ön), és csak a már szűrt
//! szöveg kerül ide. A tárolóba írni csak az tud, aki a lapon szkriptet futtat
//! — annak pedig ez a tároló a legkisebb gondja.
//*
//! AZ ÁR, KIMONDVA: egy ÚJ eszközön, a belépés utáni ELSŐ lapon a beépített
//! paletta látszik egy pillanatig, amíg a beállítás-szinkron (`prefs-sync.ts`)
//! le nem hozza a presetet. Utána a festés előtti szkript már tudja.
//*
//! A SÚLY: a tárolt CSS a `getThemePreviewCss` alakja (`:root:root`,
//! `.dark.dark`), mert a festés előtti szkript a `<head>` ELEJÉRE teszi, a
//! `globals.css` elé. Azonos súlynál ott veszítene; így a helyétől függetlenül
//! nyer.
//! ═══════════════════════════════════════════════════════════════════════════

export const PRESET_STORAGE_KEY = "orarend:theme-preset:v1";

//* A `<style>` jelölője. Az előnézet (`appearance-menu.tsx`) erről találja meg,
//* hogy a mentett blokkot az előnézet idejére kikapcsolja.
export const PRESET_STYLE_ATTR = "data-theme-preset";

export type StoredPreset = { slug: string; css: string };

//! Egy preset CSS-e ~2 kB. Ami ennél nagyságrenddel nagyobb, az nem tőlünk
//! jött — nem tesszük a lap elejére.
const MAX_CSS_LENGTH = 32 * 1024;

function isStoredPreset(value: unknown): value is StoredPreset {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.slug === "string" &&
    v.slug.length > 0 &&
    typeof v.css === "string" &&
    v.css.length > 0 &&
    v.css.length <= MAX_CSS_LENGTH
  );
}

export function loadStoredPreset(): StoredPreset | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isStoredPreset(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

//* A lapon élő `<style>` cseréje. A `textContent` nyers szöveg: egy `</style>`
//* a CSS-ben itt nem zár le semmit.
function paint(preset: StoredPreset | null): void {
  const head = typeof document === "undefined" ? null : document.head;
  if (!head) return;
  let style = head.querySelector<HTMLStyleElement>(
    `style[${PRESET_STYLE_ATTR}]`,
  );
  if (!preset) {
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    head.append(style);
  }
  style.setAttribute(PRESET_STYLE_ATTR, preset.slug);
  style.textContent = preset.css;
  style.disabled = false;
}

/** A választott preset mentése ÉS azonnali alkalmazása. Üres slug/CSS = törlés. */
export function saveStoredPreset(slug: string, css: string): void {
  const preset = slug && css ? { slug, css } : null;
  try {
    if (preset && isStoredPreset(preset)) {
      window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(preset));
    } else {
      window.localStorage.removeItem(PRESET_STORAGE_KEY);
    }
  } catch {
    //* Privát mód / tele tároló: ezen a betöltésen így is látszik.
  }
  paint(preset && isStoredPreset(preset) ? preset : null);
}

/** Kijelentkezéskor: a preset a fiókhoz tartozik, nem az eszközhöz. */
export function clearStoredPreset(): void {
  if (typeof window === "undefined") return;
  saveStoredPreset("", "");
}

/** A tárolt preset slugja, vagy `""`, ha a beépített palettán állunk. */
export function storedPresetSlug(): string {
  return loadStoredPreset()?.slug ?? "";
}

//! ─── UGYANEZ, DE SZÖVEGKÉNT, A FESTÉS ELŐTTI SZKRIPTNEK ────────────────────
//! A `lib/appearance.ts` szkriptje fűzi a sajátja mögé. Szándékosan ES5 és
//! tömör: a festést blokkolja. A beágyazott rácsban (`/embed`) nem fut — ott
//! a befogadó adja a színeket, nem a látogató fiókja.
export function presetScript(): string {
  return [
    `try{if(location.pathname!=="/embed"){var w=JSON.parse(localStorage.getItem(${JSON.stringify(PRESET_STORAGE_KEY)})||"null");`,
    `if(w&&typeof w.slug==="string"&&w.slug&&typeof w.css==="string"&&w.css&&w.css.length<=${MAX_CSS_LENGTH}){`,
    `var y=document.createElement("style");y.setAttribute(${JSON.stringify(PRESET_STYLE_ATTR)},w.slug);y.textContent=w.css;document.head.appendChild(y)}}}catch(e){}`,
  ].join("");
}
