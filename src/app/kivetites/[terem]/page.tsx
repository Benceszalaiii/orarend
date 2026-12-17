import type { Metadata } from "next";
import { Suspense } from "react";
import { KivetitesRoom, KivetitesRoomFromUrl } from "../kivetites-client";

type Props = {
  params: Promise<{ terem: string }>;
};

function roomOf(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

//! NINCS ELŐRE GYÁRTOTT TEREM, DE AMI EGYSZER ELKÉSZÜLT, AZ MARAD (JDLK-77). Az
//! üres lista azt mondja ki, hogy a terem lapja az első megnyitáskor készül el,
//! és onnantól a CDN-ről jön — nem kérésenként renderelve.
export async function generateStaticParams(): Promise<{ terem: string }[]> {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = roomOf((await params).terem);
  return {
    title: `Kivetítés · ${room}`,
    description: `A ${room} terem tanári képernyője, ugyanarról a wifiről.`,
    //* Egy terem helyi IP-címe senki keresőjébe nem tartozik.
    robots: { index: false, follow: false },
  };
}

//! A `?tanar=` A BÖNGÉSZŐBEN OLVASÓDIK (JDLK-77): a szerveroldali
//! `searchParams` minden megnyitást kérésenként renderelt lappá tenne. Így a
//! terem lapja az első megnyitás után a CDN-ről jön.
export default async function Page({ params }: Props) {
  const room = roomOf((await params).terem);
  return (
    <Suspense fallback={<KivetitesRoom room={room} teacher={null} />}>
      <KivetitesRoomFromUrl room={room} />
    </Suspense>
  );
}
