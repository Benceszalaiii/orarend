import type { Metadata } from "next";
import { DocsHeading, DocsShell } from "@/components/docs-shell";
import { DeveloperLink } from "@/components/site-footer";

export const metadata: Metadata = {
  title: "Adatvédelem - Jedlik Info",
  description: "Adatvédelmi tájékoztató a Jedlik Info alkalmazáshoz.",
};

export default function AdatvedelemPage() {
  return (
    <DocsShell current="/adatvedelem">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Adatvédelmi tájékoztató
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Utolsó frissítés: 2026. december 17.
      </p>

      <div className="mt-8 flex flex-col gap-8 text-sm leading-relaxed text-muted-strong">
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="uzemelteto" />
          <p>
            A Jedlik Infót <DeveloperLink /> üzemelteti, magánjellegű, nem
            hivatalos projektként. Az oldal nem az iskola hivatalos
            szolgáltatása, és nem azonos az iskola saját JedlikInfó portáljával
            (jedlikinfo.jedlik.eu); kizárólag a nyilvánosan elérhető
            órarendadatok kényelmesebb megjelenítését szolgálja.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="adatok" />
          <p>
            Az órarend megtekintéséhez semmilyen adat megadására nincs szükség:
            regisztráció nincs, és bejelentkezés nélkül az oldal minden
            funkciója használható. Három olyan lehetőség van, amely
            adatkezeléssel jár, és mindhárom kizárólag akkor lép működésbe, ha
            te magad kéred: az{" "}
            <span className="font-medium text-foreground">Értesítések</span> (a
            böngésződ push-címe), a{" "}
            <span className="font-medium text-foreground">
              Naptár-feliratkozás
            </span>{" "}
            (az órarended és a csoportválasztásaid, hogy a naptáralkalmazásod le
            tudja kérni) és a{" "}
            <span className="font-medium text-foreground">
              Belépés az iskolai fiókkal
            </span>{" "}
            (a beállításaid átvitele másik eszközre). Mindháromról külön szakasz
            szól lentebb.
          </p>
          <p>
            Ha az órakártya teremjelvényéről, az óra részletlapjáról vagy a Ma
            lapról megnyitod az iskolatérképet (map.jedlik.info), az útvonalhoz
            a célterem jele kerül a hivatkozásba, és ha ismert, annak a teremnek
            a jele is, ahonnan indulsz (az előző óráé). Rólad semmi más nem
            kerül bele. A folyékony váltó Térkép hivatkozása célterem nélkül
            nyitja meg a térképet.
          </p>
          <p>
            Az Ütemterv lapon a{" "}
            <span className="font-medium text-foreground">Google Naptár</span>{" "}
            kapcsolóval az iskola nyilvános Google Naptára (jedlik@jedlik.eu)
            jelenik meg, beágyazva. Ez csak akkor töltődik be, ha átváltasz rá:
            ilyenkor a böngésződ közvetlenül a Google (Google Ireland Limited)
            szerveréhez fordul, így a Google megkapja az IP-címedet és a
            böngésződ adatait, és a saját szabályai szerint sütiket is
            használhat. Mi ebből semmit nem látunk és nem tárolunk; a választás
            csak a lap címében áll (<code>?forras=google</code>).
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="analytics" />
          <p>
            Az oldal a Vercel Web Analytics szolgáltatását használja anonim,
            összesített látogatottsági adatok gyűjtésére (pl. megtekintett
            oldalak, hivatkozó oldal, ország szintű helyadat, eszköz típusa). A
            szolgáltatás nem használ cookie-kat, és nem tárol olyan azonosítót,
            amellyel egy látogató a későbbiekben felismerhető lenne. A látogató
            IP-címét a Vercel csak átmenetileg, egy naponta változó, vissza nem
            fejthető kivonat előállítására dolgozza fel, nyers formában nem
            tárolja. Ebben a folyamatban a Vercel Inc. adatfeldolgozóként jár
            el.
          </p>
          <p>
            Bővebben:{" "}
            <a
              href="https://vercel.com/docs/analytics/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              a Vercel Web Analytics adatvédelmi tájékoztatója
            </a>
            .
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="speed-insights" />
          <p>
            Az oldal a Vercel Speed Insights szolgáltatását használja a
            betöltési sebesség mérésére (pl. mennyi idő alatt jelenik meg a
            tartalom, mennyire gyorsan válaszol az oldal az első érintésre). A
            mérés nem használ cookie-t, és nem gyűjt olyan adatot, amiből egy
            látogató munkamenete oldalakon átívelően összeállítható, vagy egy
            látogató felismerhető lenne. Amit a szolgáltatás rögzít: a
            megnyitott útvonal, a hálózat típusa (pl. 4g), a böngésző és eszköz
            típusa, az ország (nem pontosabb helyadat), valamint a mért
            teljesítményértékek. Ebben a folyamatban is a Vercel Inc. jár el
            adatfeldolgozóként.
          </p>
          <p>
            Bővebben:{" "}
            <a
              href="https://vercel.com/docs/speed-insights/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              a Vercel Speed Insights adatvédelmi tájékoztatója
            </a>
            .
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="osztalystatisztika" />
          <p>
            Az oldal összesített statisztikát vezet arról, hogy melyik osztály
            órarendjét nézik a legtöbben. Ehhez az eszközöd naponta és
            osztályonként egyetlen jelzést küld, amely kizárólag az osztály
            nevét tartalmazza (pl. „13C”) — se nevet, se eszköz- vagy
            felhasználóazonosítót, se IP-címet, se pontos időpontot nem tárolunk
            mellé. A jelzések napi bontásban, osztályonkénti darabszámként
            összegződnek, így az adatból sem visszamenőleg, sem összevetéssel
            nem állapítható meg, hogy ki nyitotta meg az oldalt.
          </p>
          <p>
            Hogy ugyanaz az eszköz naponta csak egyszer számítson bele, a
            böngésződ helyben megjegyzi, mely osztályokat jelezte aznap. Ez a
            jelölő kizárólag a te eszközödön marad, elküldésre soha nem kerül.
            Az összesített számokat az üzemeltető legfeljebb két tanévig őrzi
            meg.
          </p>
          <p>
            A Wrapped oldal megnyitását és a történet betöltését külön
            számoljuk, vendégként és bejelentkezve is. A böngésződ helyben
            megjegyzi, hogy ebben a tanévben melyik történt már meg. Csak az
            esemény típusát és azt jelzi, hogy ez volt-e az első alkalom.
            Osztályt, fiókadatot vagy eszközazonosítót nem küld hozzá. A napi
            darabszámokat a tanév utolsó jelzésétől számítva legfeljebb 800
            napig tároljuk.
          </p>
        </section>

        {/*//! EZ AZ EGYETLEN ADAT, AMI EGY KÉSZÜLÉKHEZ KÖTHETŐ — ÉS EZT KI KELL
            //! MONDANI. A lap többi szakasza azzal kezdődik, hogy semmilyen
            //! azonosítót nem tárolunk; a push-végpont ezt megtöri, mert az MAGA
            //! a cím, ahová a jelzés megy. Elhallgatva a fenti mondatok
            //! valótlanná válnának, ezért itt nevesítve áll: mi kerül a
            //! tárolóba, mi nem, meddig, és hogyan lehet visszavonni. */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="ertesitesek" />
          <p>
            Az órarend-értesítés bekapcsolása kizárólag a te döntésed: a
            böngésző engedélykérése csak akkor jelenik meg, ha a harang ikonra
            koppintasz, és a megjelenő ablakban külön megerősíted. Enélkül az
            oldal soha nem kérdez rá, és nem tárol semmit.
          </p>
          <p>
            Ha bekapcsolod, a böngésződ létrehoz egy úgynevezett push-végpontot
            — ez egy cím a böngésződ gyártójának szolgáltatásánál (Google,
            Apple, Mozilla), amelyre az értesítés érkezhet. Ezt a címet, a hozzá
            tartozó titkosítási kulcsokat és az általad kiválasztott osztályok —
            tanárként a tanári jelek — nevét tároljuk. Ez az oldal egyetlen
            olyan adata, amely egy adott készülékhez köthető; enélkül az
            értesítés nem tudna megérkezni. Nevet, e-mail-címet, IP-címet vagy
            eszközleírót nem tárolunk mellé, és az értesítésekből gyűjtött
            adatot semmilyen más célra — statisztikára sem — használjuk fel.
          </p>
          {/*//! A FELIRATKOZÁS A DÖNTÉSEKET IS VISZI, ÉS EZT KI KELL MONDANI. A
              //! lap korábban azt írta, hogy csoportbontás-beállítást nem
              //! tárolunk az értesítés mellé; mióta az értesítés a rács
              //! döntéseivel szól (duális napon hallgat, a másik csoport óráiról
              //! nem szól), ez nem igaz — ezért itt nevesítve áll. */}
          <p>
            Ha a követett osztályhoz beállítottad a{" "}
            <span className="font-medium text-foreground">
              duális beosztásodat
            </span>{" "}
            vagy{" "}
            <span className="font-medium text-foreground">
              csoportbontás-választásaidat
            </span>
            , ezeket is a feliratkozás mellé tesszük — csak a követett
            osztályokét. Erre azért van szükség, hogy az értesítés ugyanazt
            mondja, mint a rács: duális napon ne szóljon az iskolai órákról, és
            ne jelezzen olyan óráról, amelyet a saját órarendedből elrejtettél.
            Ha módosítod őket, a feliratkozás magától frissül; kikapcsoláskor a
            sorral együtt törlődnek.
          </p>
          {/*//! A TANÁRI FELIRATKOZÁS TÖBBET MOND EL EGY EMBERRŐL, MINT EGY
              //! OSZTÁLYOS — ezért külön bekezdést kap. Nem az adat titkos (az
              //! órarend nyilvános), hanem az, hogy ez a lap EGY KONKRÉT
              //! EMBER munkanapját küldi el egy készülékre nap mint nap. Az
              //! ehhez kötött feltételt (iskolai belépés) ezért ki kell
              //! mondani, nem csak a kódban betartani. */}
          <p>
            Tanár órarendjéről csak az kaphat értesítést, aki iskolai
            belépéssel, tanári fiókkal jelentkezett be — a beállítást a
            kiszolgáló ehhez köti, nem csak a felület. A feliratkozás így is
            ugyanannyit tárol, mint az osztályos: a push-címet, a kulcsokat és a
            kiválasztott tanári jelet; azt nem, hogy ki állította be.
          </p>
          <p>
            A tárolt sor legfeljebb 400 napig él, és minden alkalommal
            újraindul, amikor megnyitod az oldalt. Ha kikapcsolod az
            értesítéseket a harangnál, a sor azonnal törlődik; ugyanez történik
            akkor is, ha a böngészőben vonod vissza az engedélyt, vagy törlöd az
            oldal adatait.
          </p>
        </section>

        {/*//! A NAPTÁR-FEED MEGTÖRI EGY EDDIGI ÍGÉRETÜNKET, ÉS EZT KI KELL
            //! MONDANI. A lap eddig végig azt írta — és az igaz is volt —, hogy
            //! a csoportbontás-döntés a böngészőben marad. Egy naptár-feednél ez
            //! LEHETETLEN: a naptáralkalmazás süti nélkül, a készülékedtől
            //! függetlenül kéri le a fájlt, tehát a szűrést csak a kiszolgáló
            //! végezheti el. Elhallgatva a fenti mondat valótlanná válna;
            //! ezért itt nevesítve áll, mi kerül a tárolóba, meddig, ki láthatja,
            //! és hogyan lehet visszavonni. */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="naptar" />
          <p>
            Az órarended felvehető a telefonod (vagy a géped) naptárába. Ez
            kizárólag a te döntésed: a link akkor és csak akkor jön létre,
            amikor a Naptár ablakban megnyomod a{" "}
            <span className="font-medium text-foreground">Link készítése</span>{" "}
            gombot. Amíg ezt nem teszed meg, semmi nem kerül a kiszolgálóra.
          </p>
          <p>
            A link elkészítésekor a kiszolgálóra kerül a választott osztály
            (vagy tanári jel), a{" "}
            <span className="font-medium text-foreground">
              csoportbontás-választásaid
            </span>{" "}
            és — ha beállítottad — a duális beosztásod. Erre azért van szükség,
            mert a naptáralkalmazásod a saját nevében, bejelentkezés nélkül kéri
            le a fájlt: a kiszolgálónak magának kell tudnia, mely órák a tieid.
            Ezen kívül csak a bekapcsolt értesítés viszi el ugyanezeket (lásd
            fentebb). Nevet, e-mail-címet, IP-címet vagy eszközleírót nem
            tárolunk mellé, és nem vezetünk naplót arról, mikor kérte le a
            naptárad a fájlt.
          </p>
          <p>
            A link egy hosszú, véletlen azonosítót tartalmaz, amit nem lehet
            kitalálni és nem lehet visszafejteni belőle, kié.{" "}
            <span className="font-medium text-foreground">
              Aki viszont megkapja a linket, látja ezt az órarendet
            </span>{" "}
            — jelszót nem lehet hozzá kérni, mert egy naptáralkalmazásnak nincs
            hova beírnia. Ezért a linket úgy kezeld, mint egy magánügyet; ha
            mégis kikerült, vond vissza, és kérj újat.
          </p>
          <p>
            Tanár órarendjéhez csak az készíthet naptár-linket, aki iskolai
            belépéssel, tanári fiókkal jelentkezett be — ugyanaz a feltétel,
            mint az értesítéseknél, és ugyanazért: egy folyamatosan frissülő
            link egy konkrét ember munkanapjáról akkor is követés, ha minden
            adata nyilvános.
          </p>
          <p>
            A tárolt sor legfeljebb 400 napig él, és minden lekéréssel
            újraindul; ha a naptárad többé nem kérdezi, magától törlődik. A{" "}
            <span className="font-medium text-foreground">
              Link visszavonása
            </span>{" "}
            gomb azonnal és véglegesen törli: a link ettől kezdve nem ad
            órarendet senkinek.
          </p>
        </section>

        {/*//! A BEJELENTKEZÉS AZ EGYETLEN OLYAN FUNKCIÓ, AMI SZEMÉLYHEZ KÖTHETŐ
            //! ADATOT TÁROL — ezért nem elég egy mondattal elintézni.
            //! Külön ki van mondva, mi történik a JELSZÓVAL, mert ez az oldal
            //! NEM az iskoláé: egy nem hivatalos lap, ami iskolai jelszót kér,
            //! pontosan az a minta, amire gyanakodni kell. Ha ezt elhallgatnánk
            //! vagy szépítenénk, a gyanakvó diáknak lenne igaza. */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="iskolai-fiok" />
          <p>
            A belépés két dolgot ad: az iskola rendszere megmondja, melyik
            osztályba jársz (így nem kell kiválasztanod), és a beállításaid
            átjönnek az egyik eszközödről a másikra. Az órarend enélkül is
            teljes egészében használható, és az oldal soha nem kéri, hogy
            bejelentkezz.
          </p>
          <p>
            A belépéshez az iskolai (Jedlikinfo) felhasználóneved és jelszavad
            kell. A szerverünk ezeket változtatás nélkül továbbadja az iskola
            rendszerének, és az dönti el, hogy helyesek-e.{" "}
            <span className="font-medium text-foreground">
              A jelszavadat nem tároljuk és nem naplózzuk
            </span>{" "}
            — sem nyílt, sem titkosított, sem kivonatolt formában: a belépés
            után nem marad belőle nyoma nálunk. Iskolai jelszót kizárólag a
            belépő oldalon kérünk, és soha nem kérünk e-mailben, üzenetben vagy
            felugró ablakban.
          </p>
          <p>
            Amit a sikeres belépés után eltárolunk: a neved (ha az iskola
            rendszere megadja; ha nem, a felhasználóneved), az iskolai
            felhasználóneved, az iskola rendszere által megadott{" "}
            <span className="font-medium text-foreground">osztályod</span> (és
            hogy tanár vagy-e), valamint a bejelentkezett állapotot fenntartó
            munkamenet — egy süti a böngésződben és egy sor az adatbázisunkban,
            IP-címmel és böngészőazonosítóval, hogy a saját munkameneteidet fel
            tudd ismerni. E-mail-címet nem tárolunk: a fiókodhoz egy technikai,
            nem létező című helykitöltő tartozik, amelyre levelet küldeni nem
            lehet.
          </p>
          <p>
            Az osztályodat minden belépéskor újra megkérdezzük az iskola
            rendszerétől, hogy egy átsorolás után se maradjon rajtad a régi.
          </p>
          {/*//! A BELÉPÉS JELZŐSÜTIJE ÉS A TÉMA HELYI MÁSOLATA (JDLK-77:
                //! `auth-hint.ts`, `theme-preset-local.ts`). Ha a süti valaha
                //! mást tartalmaz egy „1"-esnél, vagy a téma a kijelentkezés
                //! után is megmarad, ez a bekezdés hazudik. */}
          <p>
            A munkamenet sütije mellé belépéskor egy második, tartalom nélküli
            jelzősüti is kerül (
            <span className="font-medium text-foreground">
              orarend_auth_hint
            </span>
            ). Egyetlen „1”-est tárol, és csak annyit mond a lapnak, hogy ebben
            a böngészőben van belépett fiók, tehát érdemes a munkamenetre
            rákérdeznie — nélküle a lap belépés nélküli látogatóként meg sem
            kérdezi a szervert. Nem azonosít, nem ad hozzáférést semmihez (a
            szerver mindig a valódi munkamenetet ellenőrzi), legfeljebb 30 napig
            él, és kijelentkezéskor törlődik. Ha a fiókodhoz egyedi témát
            választottál, annak színei a helyi tárolóba is bekerülnek (
            <span className="font-medium text-foreground">
              orarend:theme-preset:v1
            </span>
            ), hogy a lap már az első pillanattól a te színeidben jelenjen meg;
            kijelentkezéskor ez is törlődik.
          </p>
          <p>
            Belépés után a saját órarend-beállításaid (osztály, összevont
            csoportbontások, duális beosztás, utoljára megnyitott nézet, a
            megjelenés és a testreszabás, például az elrejtett sorok és a
            gyorsválasztás be- vagy kikapcsolása) a fiókodhoz mentődnek. Ezen
            kívül semmi mást nem kötünk a fiókodhoz: sem azt, hogy melyik
            osztály órarendjét mikor nézted meg, sem az
            értesítés-feliratkozásaidat — a használati statisztika és az
            értesítések ugyanúgy névtelenek maradnak, mint bejelentkezés nélkül.
          </p>
          <p>
            Kijelentkezéskor a munkamenet törlődik, a beállításaid pedig
            megmaradnak azon az eszközön, amelyiken vagy. Ha a fiókodat és a
            hozzá mentett beállításokat véglegesen törölni szeretnéd, írj az
            üzemeltetőnek.
          </p>
        </section>

        {/*//! A GOOGLE-BELÉPÉS ÚJ ADATFELDOLGOZÓT VON BE — MAGÁT A GOOGLE-T.
            //! Ez a szakasz azért áll ITT, az iskolai fiókos szakasz UTÁN, mert
            //! ez a belépési mód került be másodikként: a diákok egy része már
            //! ismerte az iskolai belépést, amikor ez megjelent. Mire a
            //! kivezetés véget ér, ez a szakasz kerül előre. */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="google" />
          <p>
            A belépéshez az iskolai Google-fiókodat használjuk (
            <span className="font-mono text-xs">@jedlik.eu</span> vagy{" "}
            <span className="font-mono text-xs">@students.jedlik.eu</span>) —
            más domainű, például személyes Gmail-fiókkal a belépés elutasításra
            kerül. A Google csak azt igazolja vissza, hogy tényleg te vagy;{" "}
            <span className="font-medium text-foreground">
              a jelszavadat mi soha nem látjuk
            </span>{" "}
            — az a Google és közted marad.
          </p>
          <p>
            Amit a Google átad, és amit ebből eltárolunk: a neved, az iskolai
            e-mail-címed és a profilképed (ha van). Nem kérünk és nem kapunk
            hozzáférést a leveleidhez, a naptáradhoz, a meghajtódhoz vagy bármi
            máshoz a Google-fiókodban, és a belépésen túl soha nem küldünk
            kérést a Google felé — nincs olyan jogosultságunk (hozzáférési
            token), amivel ezt megtehetnénk.
          </p>
          <p>
            A Google ebből NEM tudja megmondani, melyik osztályba jársz — ezt
            csak az iskola saját (Jedlikinfo) rendszere adja meg, lásd fent.
            Google-belépés után ezért kézzel kell kiválasztanod az osztályod,
            ahogy bejelentkezés nélkül is tennéd. Azt viszont a Google-fiókod
            domainjéből (<span className="font-mono text-xs">@jedlik.eu</span> a
            tantestület,{" "}
            <span className="font-mono text-xs">@students.jedlik.eu</span> a
            diákok címe) megállapítjuk, hogy tanárként vagy diákként lépsz-e be
            — ez dönti el, kaphatsz-e tanári órarend-értesítést.
          </p>
          <p>
            Ebben a folyamatban a Google (Google Ireland Limited)
            adatfeldolgozóként/harmadik félként jár el, a saját{" "}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              adatvédelmi szabályzata
            </a>{" "}
            szerint.
          </p>
        </section>

        {/*//! A BEJELENTKEZÉST KISZOLGÁLÓ HÁTTÉRSZOLGÁLTATÓ (Better Auth
            //! Infra: `dash()` + `sentinel()`) EGY ÖNÁLLÓ ADATFELDOLGOZÓ, NEM
            //! CSAK EGY KÖNYVTÁR. A `dash()` minden belépésről, kilépésről és
            //! munkamenet-létrehozásról eseményt küld a saját szervereire, ezt
            //! semmilyen kapcsoló nem tiltja le — ezért ezt itt, nevesítve
            //! kell kimondani, nem elég a fenti szakaszokba rejteni. */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="better-auth" />
          <p>
            Az iskolai belépést a Better Auth nevű, nyílt forráskódú
            hitelesítési keretrendszer szolgálja ki, ennek egy kiegészítője (a
            „Better Auth Infra") pedig üzemeltetői rálátást és visszaélés elleni
            védelmet ad hozzá. Ebben a folyamatban a Better Auth (Better Auth,
            Inc.) adatfeldolgozóként jár el.
          </p>
          <p>
            Minden sikeres és sikertelen belépésről, kilépésről és új munkamenet
            létrehozásáról esemény megy a Better Auth szervereire; ez a nevedet
            (vagy a felhasználónevedet), a helykitöltő e-mail-címedet, az
            IP-címedet, az IP-címből származtatott hozzávetőleges város/ország
            adatot és a böngésződ azonosítóját tartalmazza. Erre a funkcióra
            nincs kapcsoló — ameddig az iskolai belépés elérhető, ez az esemény
            minden belépéssel együtt jár.
          </p>
          <p>
            Emellett a lap egy „Sentinel" nevű visszaélés-védelmi kiegészítőt is
            bekapcsolva tart, amely a gyors, jelszó nélküli belépéshez (passkey)
            tartozó kéréseknél az IP-címedet továbbítja a Better Auth ellenőrző
            szolgáltatásának, hogy kiszűrje az automatizált, tömeges
            próbálkozásokat. Jelenleg egyetlen konkrét szabályt (pl. helyszín
            szerinti tiltás, bot- vagy VPN-felismerés) sem kapcsoltunk hozzá — a
            kérés így is elmegy, de érdemi döntést (kizárást, kihívást) egyelőre
            nem hoz belőle a rendszer. Tudatosan NEM használjuk ennek a
            kiegészítőnek a böngésző-ujjlenyomatot vevő kliens felét (ami
            képernyő-, betűkészlet- és hardveradatokból azonosítana egy eszközt)
            — ez nem illene ahhoz, amit ez az oldal a diákok adatairól vállal.
          </p>
          {/*//! A `dash({ activityTracking })` ÉS AZ `admin()` BŐVÍTMÉNY A
                //! FIÓK SORÁBA ÍR — ez nem esemény a Better Auth felé, hanem
                //! nálunk tárolt adat, ezért külön kell kimondani. A
                //! megszemélyesítést különösen: az üzemeltető a diák nevében
                //! láthatja a lapot, és ezt a diáknak tudnia kell. */}
          <p>
            A fiókodhoz a keretrendszer két további adatot is tárol. Az egyik,
            hogy{" "}
            <span className="font-medium text-foreground">
              mikor használtad utoljára az oldalt
            </span>{" "}
            bejelentkezve (egyetlen időpont, amely minden módosító kérésnél
            felülíródik — előzményt nem őrzünk belőle). A másik a fiók
            kezeléséhez tartozó mezők: a szerepköröd, és ha a fiókot visszaélés
            miatt letiltjuk, a letiltás ténye, oka és lejárata. A letiltott
            fiókkal nem lehet belépni; az órarend ettől még bejelentkezés nélkül
            ugyanúgy használható.
          </p>
          <p>
            Az üzemeltető hibakereséshez{" "}
            <span className="font-medium text-foreground">
              beléphet a fiókodba a te nevedben
            </span>{" "}
            (megszemélyesítés), legfeljebb egy órára, hogy lássa, amit te látsz.
            Ehhez a jelszavadra nincs szüksége, és nem is ismeri meg. Az ilyen
            munkamenet mellé feljegyezzük, melyik üzemeltető indította, és a
            belépési eseményekkel együtt a Better Auth naplójába is bekerül.
            Erre kizárólag az üzemeltető kézzel kijelölt fiókja képes.
          </p>
          <p>
            Bővebben:{" "}
            <a
              href="https://better-auth.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2"
            >
              a Better Auth honlapja
            </a>
            .
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="helyi-tarolas" />
          <p>
            A kiválasztott osztály (a tanári és a terem órarendjén a
            kiválasztott tanár, illetve terem), a beállítások (pl. összevont
            csoportbontások, duális beosztás) és az utoljára megnyitott nézet a
            böngésző saját, helyi tárolójában (localStorage) mentődnek,
            kizárólag a te eszközödön. A duális beosztás a napokon kívül — ha
            megadod — a munkanapod kezdetét és végét is tartalmazza; ezt
            pontosan úgy kezeljük, mint a beosztás többi részét. Bejelentkezés
            nélkül ezek a beállítások nem kerülnek elküldésre semmilyen
            szerverre — három kivétellel: a fentebb leírt osztályszintű
            statisztika magát az osztály nevét (és semmi mást) továbbítja, a{" "}
            <span className="font-medium text-foreground">
              naptár-feliratkozás
            </span>{" "}
            és a bekapcsolt{" "}
            <span className="font-medium text-foreground">értesítés</span> pedig
            — ha te magad kéred — a csoportbontás-választásaidat és a duális
            beosztásodat is (lásd a saját szakaszukat fentebb). Ha
            bejelentkezel, ugyanezek a beállítások a fiókodhoz is mentődnek,
            hogy másik eszközön is megjelenjenek — lásd a{" "}
            <span className="font-medium text-foreground">
              Belépés az iskolai fiókkal
            </span>{" "}
            szakaszt. Minden helyben tárolt adat bármikor törölhető a böngésző
            adatainak törlésével.
          </p>
          {/*//! AZ ÓRÁHOZ KÖTÖTT LINKEK ÉS KIVETÍTŐ-CÍMEK KÉT HELYEN ÉLHETNEK
                //! (`lesson-extras-store.ts`), és a költözésük a belépéskor
                //! automatikus — ezt ki kell mondani, nem elég a fenti,
                //! általános mondat alá sorolni. */}
          <p>
            Az órákhoz mentett linkek és a tanári kivetítő (ScreenTask) címe
            bejelentkezés nélkül szintén csak ebben a helyi tárolóban maradnak (
            <span className="font-medium text-foreground">
              orarend:lesson-extras:v1
            </span>
            ). Ha bejelentkezel, a fiókodhoz mentődnek, hogy minden eszközödön
            megjelenjenek — az addig ezen az eszközön mentetteket ilyenkor
            feltöltjük a fiókodba, és a készülékről töröljük. A kivetített képet
            a böngésződ közvetlenül a tanári gépről tölti le a helyi hálózaton;
            az a mi szerverünkön soha nem halad át.
          </p>
          {/*//! A RÁCS NAGYÍTÁSA ESZKÖZHÖZ KÖTÖTT (JDLK-72, `calendar.tsx`
                //! `ZOOM_KEY`). Képernyőméret-függő, ezért szándékosan NEM megy
                //! a fiókkal — ha ez valaha megváltozik, ez a mondat hazudik. */}
          <p>
            A heti rács nagyítása (amit két ujjal csippentve, Ctrl + görgővel
            vagy a + / − billentyűvel állítasz) szintén csak ezen az eszközön
            marad (
            <span className="font-medium text-foreground">orarend:zoom:v1</span>
            ): egyetlen szám, az alapnézethez mért arány. Belépve sem kerül a
            fiókodba — egy másik képernyőn úgysem ugyanaz a jó méret —, és
            semmilyen szerverre nem küldjük el.
          </p>
          {/*//! A TANÁR ÁLTAL BEÁLLÍTOTT SOROK NYILVÁNOSAK — ezt a tanárnak
                //! tudnia kell, mielőtt felteszi (`/api/kozos-kiegeszitok`). */}
          <p>
            A tanárok által beállított sorok ettől eltérnek: egy terem
            kivetítőjének címét és a tanár óráihoz feltett linkeket bárki
            láthatja, aki megnyitja az órarendet, belépés nélkül is. Ezeket csak
            belépett tanár módosíthatja; azt, hogy ki állította be, nem tesszük
            közzé.
          </p>
          {/*//! EZT KI KELL MONDANI, MERT ITT EGY SÜTI VAN. A többi
                //! beállítás a böngésző helyi tárolójában marad, és a
                //! kiszolgáló soha nem látja — ez az egy viszont MINDEN
                //! kéréssel elmegy, tehát nem sorolható a fenti mondat alá. A
                //! szakasz ezért megnevezi a sütit, megmondja, mi van benne,
                //! meddig él, és mi történik, ha nincs. */}
          {/*//! A BELÉPÉS-PRÓBA JELE (JDLK-77, `session.ts`). Minden
                //! látogatónál keletkezik, ezért ide tartozik, nem a belépéshez. */}
          <p>
            A lap egy technikai jelet is tart itt (
            <span className="font-medium text-foreground">
              orarend:auth-probe:v1
            </span>
            ): azt, hogy ezen az eszközön egyszer már megnézte, van-e belépett
            fiók. Így belépés nélkül a későbbi látogatásoknál meg sem kérdezi a
            szervert. Rólad semmit nem tartalmaz, és nem küldjük el sehova.
          </p>
          <p>
            A beállítások közül egyetlen kivétel az utoljára megnyitott nézet,
            amely a localStorage mellett egy sütiben is eltárolódik (
            <span className="font-medium text-foreground">
              orarend_last_view_v2
            </span>
            ). Ennek egyetlen tartalma az utoljára megnyitott nézet címe (pl.{" "}
            <span className="font-medium text-foreground">/orarend</span>), és
            egyetlen dolgot csinál: a nyitóoldal ebből tudja, melyik nézetben
            jártál legutóbb (Hét, Ma vagy tanári nézet), és rögtön oda visz. Nem
            tartalmaz azonosítót, nem alkalmas a felismerésedre, és nem
            használjuk mérésre vagy hirdetésre. A süti legfeljebb 400 napig él,
            és a böngésző adatainak törlésével megszűnik — utána a nyitóoldal a
            heti órarendre visz, ahol újra kiválaszthatod az osztályodat vagy a
            neved.
          </p>
        </section>

        {/*//! A BEÁGYAZÁS (`/embed`) IGÉRETE. Egy idegen oldalba ágyazott rács
            //! nem írhat a látogató böngészőjébe, és a befogadó óraváltozásai
            //! nem jöhetnek a szerverünkre — ha a kód ezt valaha megszegi, ez
            //! a szakasz hazudik (lásd `ephemeral` a `calendar.tsx`-ben). */}
        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="beagyazas" />
          <p>
            Az órarend más weboldalakba is beágyazható (iframe). Ilyenkor a
            beágyazott rács semmit nem ment a böngésződbe — se kiválasztott
            osztályt, se csoportválasztást, se mentett hetet, sütit sem —, és
            nem számít bele az osztályszintű használati statisztikába. A
            látogatottsági statisztika (Vercel Analytics) a beágyazott lap
            megtekintését ugyanúgy, anonim módon számolja, mint bármely más
            oldalét.
          </p>
          <p>
            A beágyazó oldal saját óraváltozásokat (elmaradó, módosult vagy új
            órákat) jeleníthet meg a rácson. Ezek{" "}
            <span className="font-medium text-foreground">
              nem az iskola adatai
            </span>
            , ezért a kártyán mindig jelölve vannak („elmarad”, „módosítva”,
            „új”); csak abban a beágyazásban látszanak, és a mi szerverünkre nem
            kerülnek. A beágyazó oldal üzemeltetője felel azért, amit
            megjelenít, és arra az oldalra a saját adatkezelési szabályai
            vonatkoznak.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="forras" />
          <p>
            Az oldal a Jedlik hivatalos, nyilvánosan elérhető
            órarendrendszeréből tölti be az órarendadatokat (osztályok, órák,
            csoportbontások), az iskolával fennálló saját felhasználói
            kapcsolatod nélkül.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <DocsHeading page="/adatvedelem" id="kapcsolat" />
          <p>
            Az adatkezeléssel kapcsolatos kérdéssel az oldal üzemeltetőjéhez,{" "}
            <DeveloperLink>Szalai Bencéhez</DeveloperLink> fordulhatsz.
          </p>
        </section>
      </div>
    </DocsShell>
  );
}
