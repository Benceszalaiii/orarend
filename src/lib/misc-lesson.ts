import type { TimetableLesson } from "./timetable";

//! ESEMÉNY, NEM TANÓRA. A szülői értekezlet, a táncpróba, egy kirándulás vagy
//! színházlátogatás a Jedlikinfóban ugyanolyan kártya, mint egy matekóra
//! (`kind: "class"`), külön típusa nincs. Két jelből ismerjük fel:
//!  - a rövid jel maga a teljes, TÖBBSZAVAS név („Szülői értekezlet" /
//!    „Szülői értekezlet") — a rendes tantárgynak van rövid kódja (`mat`,
//!    `fiz`). Egyszavas névnél ez nem jel: akad „Fizika" / „Fizika" kártya is,
//!    és az rendes óra;
//!  - vagy a neve egyértelműen alkalmi programot mond (próba, értekezlet,
//!    kirándulás, látogatás, előadás…), akkor is, ha kapott rövid jelet
//!    („Szalagavató próba" / „Szalagavató").
//! Az ilyen kártya a Wrappedben sehol nem számít: se óra, se idő, se nap.
const EVENT_WORDS =
  /értekezlet|próba|kirándulás|látogatás|előadás|szalagavató|korcsolyázás|karácsony|osztályprogram|színház/i;

export function isMiscLesson(
  lesson: Pick<TimetableLesson, "subject" | "subjectShort">,
): boolean {
  const name = lesson.subject.trim();
  const short = lesson.subjectShort.trim();
  return (short === name && /\s/.test(name)) || EVENT_WORDS.test(name);
}
