import type { Metadata } from "next";
import { UtemtervLoader } from "./utemterv-loader";

export const metadata: Metadata = {
  title: "Ütemterv - Jedlik Info",
  description:
    "A Jedlik tanéve egy képernyőn: mikor van tanítás, hány napos a hét, mi történik az egyes napokon, és mikor jön a következő szünet.",
};

//! A SZERVER CSAK A CÍMET ÉS A LEÍRÁST ADJA. Az év a böngészőben áll össze
//! (`utemterv-loader.tsx`) — lásd ott, miért.
export default function Page() {
  return <UtemtervLoader />;
}
