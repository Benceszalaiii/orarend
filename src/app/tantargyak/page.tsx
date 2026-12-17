import type { Metadata } from "next";
import { TantargyakPage } from "./tantargyak-client";

export const metadata: Metadata = {
  title: "Tantárgyak - Jedlik Info",
  description:
    "Ki mit tanít, kinek, heti hány órában — tantárgyanként, osztályonként és tanáronként, az órarendekre vezető linkekkel.",
};

export default function Page() {
  return <TantargyakPage />;
}
