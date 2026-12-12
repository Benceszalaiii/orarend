import { Brygada_1918 } from "next/font/google";
import localFont from "next/font/local";

//* ---------------------------------------------------------------------------
//* A WRAPPED KÉT HANGJA
//* ---------------------------------------------------------------------------
//! TÉNY ÉS ELBESZÉLÉS, KÉT KÜLÖN BETŰVEL. A számok, nevek és termek az
//! Allóban állnak (Josh Puckett, 2026, Inter-alapú, SIL OFL 1.1): ennek a
//! betűnek a KEREKSÉG is tengelye (`ROND` 0–100), és a felpörgő szám ezen a
//! tengelyen szelídül meg: szögletesen indul, kereken érkezik. Ami a diákhoz
//! beszél („Ebben a tanévben…"), az egy közép-európai könyvbetű dőltjében áll
//! (Brygada 1918): így a dia nem plakát, hanem egy elmesélt mondat.
//!
//! AZ ALLO SAJÁT, KARCSÚSÍTOTT PÉLDÁNY. A teljes változó fájl 952 kB; a
//! `public/fonts/AlloDisplay-latin.woff2` csak a latin és a közép-európai
//! betűket tartja (ő, ű), az optikai méretet a kijelzőméretre (32) rögzíti, a
//! vastagságot 500–900-ra szűkíti, a kerekséget teljes egészében megtartja:
//! 207 kB. Licenc: `public/fonts/Allo-OFL.txt` (nincs fenntartott betűnév).
//!
//! CSAK EZEN A LAPON TÖLTŐDNEK BE; az app többi része nem fizet értük.
export const wrappedDisplay = localFont({
  src: "../../../public/fonts/AlloDisplay-latin.woff2",
  weight: "500 900",
  style: "normal",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
  variable: "--font-wr-display",
});

export const wrappedText = Brygada_1918({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  preload: false,
  display: "swap",
  variable: "--font-wr-text",
});
