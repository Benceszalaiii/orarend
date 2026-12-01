//* ---------------------------------------------------------------------------
//* A SERVICE WORKER BEJEGYZÉSE — EGY HELYEN
//* ---------------------------------------------------------------------------
//! KÉT HÍVÓJA VAN, ÉS UGYANAZT A WORKERT KELL KAPNIUK. A lap betöltésekor a
//! `RegisterSW` jegyzi be (a váz és az offline nyitás miatt), az értesítés
//! bekapcsolásakor pedig a `push.ts` kér rá egy MÁSODIK esélyt — ha a diák
//! azonnal a harangra koppint, a betöltéskori bejegyzés még el sem indult.
//! Amíg a cím két helyen volt leírva, egy eltérés két KÜLÖN bejegyzést hozott
//! volna létre ugyanazon a hatókörön; ezért lakik itt, egyetlen sorban.
//*
//* A `?dev=1` a workernek szól: fejlesztésben fusson, de a kéréseket ne
//* gyorsítótárazza (lásd `public/sw.js`). A workerben nincs `process.env`, a
//* saját címe viszont mindig megvan — ezért a címben utazik a jelzés.
const SW_URL =
  process.env.NODE_ENV === "production" ? "/sw.js" : "/sw.js?dev=1";

export function supportsWorker(): boolean {
  return typeof navigator !== "undefined" && "serviceWorker" in navigator;
}

//* ---------------------------------------------------------------------------
//* ÚJ KIADÁS A MENTETT VÁZ ALATT
//* ---------------------------------------------------------------------------
//! A worker a nézeteket a mentett vázból indítja (`public/sw.js`), tehát egy
//! kiadás után az ELSŐ megnyitás még a régi buildet mutatja. Amint a worker a
//! háttérben az újat látja, ezt az üzenetet küldi. UGYANEZ A KÉT SZÖVEG ÁLL A
//! `public/sw.js`-BEN — a worker nem tud importálni.
export const NEW_BUILD_MESSAGE = "orarend:new-build";
//* A lap kérdése feliratkozás után: a worker jelzése ugyanis gyakran előbb
//* indul el, mint ahogy a lap figyelni kezd — akkor elveszne.
export const CHECK_BUILD_MESSAGE = "orarend:check-build";

//* Ennyi ideig számít a lap „épp megnyitottnak". Ezen belül az újratöltés egy
//* villanás a betöltés végén; utána már azt dobná el, amit a diák néz.
export const FRESH_PAGE_MS = 10_000;

export function isNewBuildMessage(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { type?: unknown }).type === NEW_BUILD_MESSAGE
  );
}

//! CSAK A FRISS, ÉRINTETLEN LAPOT TÖLTJÜK ÚJRA. Aki már koppintott, görgetett
//! vagy gépelt, annak a keze alól nem húzzuk ki a lapot. Neki sem marad régi
//! elrendezés sokáig: a következő navigációnál a Next.js eltérő buildet lát,
//! teljes betöltést kér, és a worker addigra az új vázat adja.
export function shouldReloadForNewBuild(
  sinceLoadMs: number,
  interacted: boolean,
): boolean {
  return !interacted && sinceLoadMs < FRESH_PAGE_MS;
}

//* Csendben bukik el: a lap worker nélkül is teljes értékű, csak nem indul el
//* hálózat nélkül, és nem tud értesítést fogadni.
export async function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!supportsWorker()) return null;
  try {
    //* Ugyanarra a hatókörre ismételten hívható: a böngésző ilyenkor a MEGLÉVŐ
    //* bejegyzést adja vissza (és frissíti), nem csinál másodikat.
    return await navigator.serviceWorker.register(SW_URL, {
      scope: "/",
      updateViaCache: "none",
    });
  } catch {
    return null;
  }
}
