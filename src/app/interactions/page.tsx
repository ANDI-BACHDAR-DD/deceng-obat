import type { Metadata } from "next";
import { CheckerLoader } from "@/components/check/loader";

export const metadata: Metadata = { title: "Cek interaksi obat", description: "Lihat apakah dua obat boleh diminum bersama, apakah zat aktifnya dobel, dan apa pantangan makanannya. Aturannya jalan di perangkat Anda, juga tanpa internet." };

export default function Page() {
  return <CheckerLoader />;
}
