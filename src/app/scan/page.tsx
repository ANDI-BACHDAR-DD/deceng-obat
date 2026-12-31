import type { Metadata } from "next";
import { ScannerLoader } from "@/components/scan/loader";

export const metadata: Metadata = { title: "Pindai etiket obat", description: "Foto etiket apotek atau puskesmas. Nama, dosis, dan aturan minumnya terisi sendiri, lalu dicek dengan alergi dan obat lain sebelum disimpan." };

export default function Page() {
  return <ScannerLoader />;
}
