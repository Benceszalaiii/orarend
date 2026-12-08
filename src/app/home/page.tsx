import { permanentRedirect } from "next/navigation";

//* A nyitólap a `/terminal`-ra költözött; a régi cím (könyvjelzők, a JDLK-68
//* választójának régi linkje) állandóan oda visz.

export default function Page() {
  permanentRedirect("/terminal");
}
