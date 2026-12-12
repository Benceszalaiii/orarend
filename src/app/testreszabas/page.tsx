import type { Metadata } from "next";
import { isClassKey } from "@/lib/prefs-shared";
import { Customization } from "./customization";

export const metadata: Metadata = { title: "Testreszabás - Jedlik Info" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; class?: string }>;
}) {
  const params = await searchParams;
  const wrapped = params.from === "wrapped";
  const linked =
    !wrapped && typeof params.class === "string" && isClassKey(params.class)
      ? params.class
      : null;
  return <Customization wrapped={wrapped} linked={linked} />;
}
