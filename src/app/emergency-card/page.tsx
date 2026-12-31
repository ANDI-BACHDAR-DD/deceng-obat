import type { Metadata } from "next";
import { EmergencyLoader } from "@/components/card/loader";

export const metadata: Metadata = { title: "Kartu obat darurat", description: "Alergi, kondisi medis, dan obat yang sedang diminum dalam satu kartu untuk petugas IGD. Bisa dicetak, dipasang di layar kunci, dan dibuka tanpa internet." };

export default function Page() {
  return <EmergencyLoader />;
}
