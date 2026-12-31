import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-[60dvh] content-center justify-items-start gap-5">
      <h1 className="text-4xl font-bold tracking-[-0.04em]">Halaman ini tidak ada</h1>
      <p className="max-w-[40ch] text-body text-muted">Alamatnya mungkin salah ketik. Jadwal obat Anda ada di halaman utama.</p>
      <Button asChild variant="primary" size="lg"><Link href="/">Buka jadwal obat</Link></Button>
    </div>
  );
}
