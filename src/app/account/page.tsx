import type { Metadata } from "next";
import { AccountLoader } from "@/components/account/loader";

export const metadata: Metadata = { title: "Satu jadwal di beberapa HP", description: "Akun opsional untuk menyamakan jadwal obat keluarga di beberapa perangkat." };

export default function Page() {
  return <AccountLoader />;
}
