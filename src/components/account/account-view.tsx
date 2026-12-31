"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { NoticeBar } from "@/components/shell/notice";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/switch";
import { useFamily } from "@/hooks/use-family";
import { cloudConfigured } from "@/lib/supabase";
import { useCare } from "@/stores/care";
import { useSync } from "@/stores/sync";
import { AuthForm, NewPassword } from "./auth-form";
import { syncText } from "./sync-note";

const title = "text-xl font-semibold tracking-[-0.02em]";

/** The clear yes before anything about somebody's health leaves the phone. */
function Consent() {
  const { foreign, state, turnOn } = useSync();
  const say = useCare((store) => store.say);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function start(how: "TOGETHER" | "REPLACE") {
    setBusy(true);
    await turnOn(how);
    setBusy(false);
    say("Sinkronisasi menyala. Masuk dengan akun yang sama di HP lain.");
  }
  return (
    <div className="space-y-5">
      <h2 className={title}>{state === "WIPED" ? "Data di akun sudah dihapus" : "Nyalakan sinkronisasi?"}</h2>
      {state === "WIPED" ? <p className="text-body text-muted">Seseorang menghapus data keluarga dari akun ini lewat perangkat lain. Salinan di perangkat ini masih utuh. Nyalakan lagi kalau ingin mengunggahnya kembali.</p> : null}
      {foreign ? <p className="rounded-2xl bg-amber/12 px-4 py-3 text-body font-medium text-amber-ink">Perangkat ini berisi keluarga dari akun lain. Pilih mana yang dipakai.</p> : null}
      <SwitchField label="Saya setuju data kesehatan ini disimpan di akun" hint="Nama, umur, berat, alergi, kondisi medis, obat, dan catatan minumnya." checked={agreed} onChange={setAgreed} />
      <div className="grid gap-2">
        {foreign ? <Button variant="primary" size="lg" disabled={!agreed || busy} onClick={() => void start("REPLACE")}>Pakai data akun ini, hapus yang di perangkat</Button> : null}
        <Button variant={foreign ? "secondary" : "primary"} size="lg" disabled={!agreed || busy} onClick={() => void start("TOGETHER")}>{busy ? "Menyamakan jadwal" : foreign ? "Gabungkan keduanya" : "Nyalakan"}</Button>
      </div>
    </div>
  );
}

function Running() {
  const sync = useSync();
  const say = useCare((store) => store.say);
  const [erasing, setErasing] = useState(false);
  const [busy, setBusy] = useState(false);
  async function erase() {
    setBusy(true);
    const done = await sync.erase();
    setBusy(false);
    setErasing(false);
    say(done ? "Data keluarga sudah dihapus dari akun. Salinan di perangkat ini tetap ada." : "Belum terhapus. Periksa internet, lalu coba lagi.", done ? "good" : "bad");
  }
  return (
    <div className="space-y-5">
      <h2 className={title}>Sinkronisasi menyala</h2>
      <p role="status" className="text-body font-medium">{syncText(sync)}</p>
      <Button className="w-full" disabled={sync.state === "RUNNING"} onClick={() => void sync.run()}><RefreshCw className={sync.state === "RUNNING" ? "animate-spin" : undefined} />Samakan sekarang</Button>
      <div className="grid gap-1 border-t pt-4">
        <Button variant="ghost" onClick={() => void sync.turnOff()}>Matikan di perangkat ini</Button>
        {erasing ? (
          <div role="group" aria-label="Hapus data dari akun" className="space-y-3 rounded-2xl border border-line-strong p-4">
            <p className="text-body">Semua perangkat berhenti disamakan, dan salinan di server hilang untuk selamanya. Jadwal di setiap perangkat tetap ada.</p>
            <Button variant="danger" className="w-full" disabled={busy} onClick={() => void erase()}>Hapus dari akun</Button>
            <Button variant="ghost" className="w-full" onClick={() => setErasing(false)}>Tidak jadi</Button>
          </div>
        ) : <Button variant="ghost" className="text-coral-ink" onClick={() => setErasing(true)}>Hapus data keluarga dari akun</Button>}
      </div>
    </div>
  );
}

function Leave() {
  const { email, signOut } = useSync();
  const [clear, setClear] = useState(false);
  return (
    <div className="space-y-4 border-t pt-5">
      <p className="text-note text-muted">Masuk sebagai <b className="font-semibold break-all text-ink">{email}</b></p>
      <SwitchField label="Hapus juga jadwal dari perangkat ini" hint="Pilih ini kalau perangkatnya milik orang lain." checked={clear} onChange={setClear} />
      <Button onClick={() => void signOut(clear)}>Keluar</Button>
    </div>
  );
}

export function AccountView() {
  useFamily();
  const { account, on } = useSync();
  const [choosePassword, setChoosePassword] = useState(false);
  useEffect(() => setChoosePassword(new URLSearchParams(location.search).get("view") === "password"), []);
  const row = "grid gap-1 py-4 sm:grid-cols-[11rem_1fr]";
  return (
    <>
      <div aria-hidden="true" data-slot="NOON" className="daylight pointer-events-none fixed inset-0 -z-10" />
      <div className="grid items-start gap-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-14">
        <div>
          <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-[2.75rem]">Satu jadwal di beberapa HP</h1>
          <p className="mt-4 max-w-[56ch] text-body text-muted">Merawat orang tua bersama saudara? Masuk dengan akun yang sama di setiap HP. Obat yang dicatat di satu HP langsung terlihat di HP lain, dan satu dosis tidak pernah terhitung dua kali.</p>
          <dl className="mt-8 max-w-[40rem] divide-y border-y text-body [&_dd]:text-muted [&_dt]:font-semibold">
            <div className={row}><dt>Tanpa akun</dt><dd>Semua fitur tetap jalan. Jadwalnya hanya ada di perangkat ini.</dd></div>
            <div className={row}><dt>Yang disimpan di akun</dt><dd>Anggota keluarga, obat, dan catatan minumnya. Nomor WhatsApp, kontak darurat, dan foto etiket tidak ikut.</dd></div>
            <div className={row}><dt>Siapa yang bisa membaca</dt><dd>Hanya yang masuk dengan akun Anda. Berbeda dari Deceng Brankas, datanya tidak dienkripsi sampai ke perangkat, jadi pengelola situs ini secara teknis bisa membukanya.</dd></div>
            <div className={row}><dt>Tanpa internet</dt><dd>Catat seperti biasa. Perubahannya menyusul begitu tersambung, dan yang paling baru yang dipakai.</dd></div>
          </dl>
          <p className="mt-5 text-note text-faint">Akun ini sama dengan akun Deceng PDF, Deceng Media, dan aplikasi Deceng lainnya.</p>
        </div>
        <section aria-label="Akun" className="glass space-y-6 rounded-3xl p-5 sm:p-7">
          {!cloudConfigured ? <div className="space-y-2"><h2 className={title}>Akun belum tersambung</h2><p className="text-body text-muted">Situs ini berjalan tanpa akun. Jadwal Anda tetap tersimpan di perangkat.</p><Button asChild><Link href="/">Buka jadwal</Link></Button></div>
            : account === "loading" ? <p role="status" className="py-10 text-center text-body text-muted">Membuka akun</p>
            : account === "guest" ? <AuthForm />
            : choosePassword ? <NewPassword onDone={() => { setChoosePassword(false); history.replaceState(null, "", "/account"); }} />
            : <>{on ? <Running /> : <Consent />}<Leave /></>}
        </section>
      </div>
      <NoticeBar />
    </>
  );
}
