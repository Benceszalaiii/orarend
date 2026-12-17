import { after } from "next/server";
import { jsonUtf8 } from "@/lib/json-response";
import {
  filterSubjects,
  findClass,
  findSubject,
  findTeacher,
} from "@/lib/subjects";
import {
  loadSubjectCatalog,
  refreshSubjectCatalog,
} from "@/lib/subjects-source";

//! ─── KI MIT TANÍT, KINEK, HETI HÁNY ÓRÁBAN ─────────────────────────────────
//! A válasz az órarend SABLONJÁBÓL jön (miért, azt a `lib/subject-catalog.ts`
//! fejléce írja le), naponta egyszer, mindenki helyett (`subjects-source.ts`).
//! A böngésző egy kérést küld, és abban mindhárom nézet benne van.
//*
//* Nyilvános végpont, mint maga az órarend: tantárgy, tanár, osztály — semmi,
//* ami egy diákról szólna.
//*
//* Paraméter nélkül: a teljes katalógus (`subjects`, `classes`, `teachers`).
//* `?tantargy=<név>` — egy tárgy pontos neve (kis-nagybetű, ékezet mindegy).
//* `?osztaly=<jel>` — egy osztály (`10A`, `9a`, `13.c` is jó).
//* `?tanar=<jel vagy név>` — egy tanár.
//* `?kereses=<szöveg>` — a tárgyak, amelyek nevében vagy jelében ez szerepel.

//! A CDN-EN EGY ÓRÁIG ÁLL. Az adat naponta változik; egy óra csúszás éjfél
//! után senkinek nem árt, viszont a lap minden megnyitása így a CDN-ről
//! jön, nem a függvényből (lásd JDLK-77). A tegnapi, épp frissülő katalógus
//! csak egy percig — a frissítés után az új menjen ki.
const FRESH = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";
const STALE = "public, max-age=0, s-maxage=60";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const loaded = await loadSubjectCatalog();
  if (!loaded) {
    //* Se friss, se régi katalógus — a Jedlikinfo nem érhető el, és nem a
    //* látogató hibájából. Az 503 megmondja, hogy érdemes később próbálni.
    return jsonUtf8(
      {
        error: "A Jedlikinfo API-ból most nem sikerült lekérni a tantárgyakat.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  //* A régit kiadjuk, az újat a válasz után kérjük le — senki nem vár rá.
  if (!loaded.fresh) after(() => refreshSubjectCatalog());

  const { catalog } = loaded;
  const headers = { "Cache-Control": loaded.fresh ? FRESH : STALE };

  //! MENNYIRE RÉGI EZ A VÁLASZ — egy sikertelen frissítés után a tegnapi
  //! katalógus is kimehet, és ezt ki kell írni. A lap a `fetchedAt`-ből
  //! maga számol (a CDN-en álló válasz `ageMinutes`-a egy órát késhet).
  const meta = {
    validFrom: catalog.validFrom,
    fetchedAt: catalog.fetchedAt,
    ageMinutes: Math.max(
      0,
      Math.floor((Date.now() - catalog.fetchedAt) / 60_000),
    ),
    unknown: catalog.unknown,
  };

  const notFound = (error: string) =>
    jsonUtf8({ error }, { status: 404, headers });

  const subjectName = params.get("tantargy")?.trim();
  if (subjectName) {
    const subject = findSubject(catalog.subjects, subjectName);
    if (!subject) {
      return notFound(
        "Nincs ilyen nevű tantárgy a mostani órarendben. A `kereses` paraméterrel vagy paraméter nélkül a teljes lista kérhető.",
      );
    }
    return jsonUtf8({ ...meta, subject }, { headers });
  }

  const className = params.get("osztaly")?.trim();
  if (className) {
    const found = findClass(catalog.classes, className);
    if (!found) {
      return notFound(
        "Nincs ilyen osztály a mostani órarendben. Paraméter nélkül a teljes lista kérhető (`classes`).",
      );
    }
    return jsonUtf8({ ...meta, class: found }, { headers });
  }

  const teacherName = params.get("tanar")?.trim();
  if (teacherName) {
    const teacher = findTeacher(catalog.teachers, teacherName);
    if (!teacher) {
      return notFound(
        "Nincs ilyen jelű vagy nevű tanár a mostani órarendben. Paraméter nélkül a teljes lista kérhető (`teachers`).",
      );
    }
    return jsonUtf8({ ...meta, teacher }, { headers });
  }

  const query = params.get("kereses");
  if (query !== null) {
    return jsonUtf8(
      { ...meta, subjects: filterSubjects(catalog.subjects, query) },
      { headers },
    );
  }

  return jsonUtf8(
    {
      ...meta,
      subjects: catalog.subjects,
      classes: catalog.classes,
      teachers: catalog.teachers,
    },
    { headers },
  );
}
