import type { Metadata } from "next";
import { CallbackLoader } from "@/components/account/loader";

export const metadata: Metadata = { title: "Sedang masuk", robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return <CallbackLoader />;
}
