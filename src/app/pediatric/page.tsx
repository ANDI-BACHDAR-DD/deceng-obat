import type { Metadata } from "next";
import { CalculatorLoader } from "@/components/pediatric/loader";

export const metadata: Metadata = { title: "Takaran sirup anak", description: "Hitung berapa ml sirup paracetamol atau ibuprofen menurut berat badan anak, berapa kali paling banyak, dan kapan boleh diulang. Jalan tanpa internet." };

export default function Page() {
  return <CalculatorLoader />;
}
