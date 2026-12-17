import type { Metadata } from "next";
import { WrappedClient } from "./wrapped-client";

export const metadata: Metadata = {
  title: "Wrapped - Jedlik Info",
  description:
    "Az eddigi tanéved a Jedlik órarendjéből: órák, tantárgyak, tanárok és termek, egy megosztható összefoglalóval.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  //! A KAPU MEGKERÜLÉSE CSAK FEJLESZTÉS KÖZBEN. Éles üzemben a `?demo` nem
  //! csinál semmit: a Wrapped csak eldöntött órarenddel nyílik.
  //*
  //! ÉLESBEN A `searchParams`-HOZ HOZZÁ SEM NYÚLUNK (JDLK-77). Már a
  //! kiolvasása kérésenként renderelt lappá tenné a Wrappedet — decemberben,
  //! a legnagyobb forgalom idején. Így a lap a CDN-ről jön.
  if (process.env.NODE_ENV === "production")
    return <WrappedClient demo={null} />;
  //* `?demo=5` rögtön az ötödik diánál nyit (tervezéshez).
  const params = await searchParams;
  const demo = "demo" in params ? Math.max(0, Number(params.demo) || 0) : null;
  return <WrappedClient demo={demo} />;
}
