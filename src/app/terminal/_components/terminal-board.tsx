"use client";

import { useRouter } from "next/navigation";
import { FirstPick } from "@/components/timetable/first-pick";
import { saveIdentity } from "@/lib/identity";
import {
  SUBJECT_URL_PARAM,
  saveCachedSubject,
  type TimetableSubject,
} from "@/lib/timetable";

//! ─── A TERMINAL MAGA A TÁBLA (JDLK-73) ──────────────────────────────────────
//! A `/terminal` UGYANAZ az élő osztály- és tanártábla, mint
//! az `/orarend` első megnyitásakor (`first-pick.tsx`) — nem egy külön,
//! egyszerűbb csemperács. Egy tábla, egy kinézet, két helyen.
//*
//! CSAK A TÁBLA (a felhasználó döntése, 2026-12-08). A régi, görgetős
//! bemutató nyitólap (film, „Ami most már működik", helyek, ajtók) kikerült:
//! a TerminÃ¡l nem magyaráz, hanem mutatja, mi van most az iskolában.
//*
//! A különbség csak a kattintásban van: az `/orarend`-en a csempe helyben
//! alakul át a rács pirulájává, itt viszont a rács egy másik lapon van, ezért
//! a választás elmentődik, és a böngésző oda navigál. A tanári cella amúgy is
//! valódi link (`/tanari?teacher=`), azt a `FirstPick` maga intézi.
export function TerminalBoard({
  classes,
  teachers,
}: {
  classes: TimetableSubject[];
  teachers: TimetableSubject[];
}) {
  const router = useRouter();
  return (
    <FirstPick
      classes={classes}
      teachers={teachers}
      onPickClass={(short) => {
        saveCachedSubject("class", short);
        saveIdentity("class");
        router.push(
          `/orarend?${SUBJECT_URL_PARAM.class}=${encodeURIComponent(short)}`,
        );
      }}
    />
  );
}
