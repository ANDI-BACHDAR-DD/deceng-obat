"use client";

import { MotionConfig } from "framer-motion";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { SITE } from "@/lib/site";
import { InstallButton } from "./install";
import { Dock, HeaderNav } from "./nav";
import { Runtime } from "./runtime";
import { AccountLink } from "./account-link";
import { LansiaToggle, ThemeToggle } from "./toggles";

export function AppShell({ children }: { children: ReactNode }) {
  const link = "font-semibold text-muted underline decoration-line-strong underline-offset-4 hover:text-ink";
  return (
    <MotionConfig reducedMotion="user">
      <Runtime />
      <a href="#content" className="sr-only z-[70] rounded-xl bg-ink px-4 py-2 text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Langsung ke isi</a>
      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 backdrop-blur-xl lansia:border-b-2 lansia:bg-canvas lansia:backdrop-blur-none">
          <div className="mx-auto flex h-16 max-w-[76rem] items-center gap-2 px-4 sm:px-6">
            <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-lg text-[1.0625rem] font-bold tracking-[-0.03em] whitespace-nowrap">
              <Logo className="size-7 shrink-0 lansia:max-[359px]:hidden" />
              <span className="max-[379px]:sr-only lansia:max-[639px]:sr-only lansia:lg:max-xl:sr-only">{SITE.name}</span>
            </Link>
            <HeaderNav />
            <div className="ml-auto flex items-center gap-1.5">
              <InstallButton className="hidden rounded-full xl:inline-flex lansia:hidden" />
              <LansiaToggle />
              <ThemeToggle />
              <AccountLink />
            </div>
          </div>
        </header>
        <main id="content" className="mx-auto w-full max-w-[76rem] flex-1 px-4 pb-14 sm:px-6">{children}</main>
        <footer className="border-t lansia:border-t-2">
          <div className="mx-auto grid max-w-[76rem] gap-x-12 gap-y-6 px-4 pt-7 pb-28 text-note text-muted sm:px-6 md:grid-cols-[1.4fr_1fr]">
            <div className="max-w-[62ch] space-y-2.5">
              <p>Deceng Obat membantu mengingat, bukan mengobati. Dosis dan aturan minum mengikuti etiket dari apotek. Bila ragu, tanyakan apoteker atau dokter. Dalam keadaan darurat, hubungi 119.</p>
              <p>Catatan Anda tersimpan di browser perangkat ini. Foto etiket yang Anda pindai dan nama obat yang Anda tanyakan ke AI dibaca Google Gemini, dan tidak kami simpan. Kalau sinkronisasi dinyalakan, salinan jadwalnya disimpan di akun Anda. Pengingat WhatsApp baru terkirim setelah Anda menekan kirim di WhatsApp. Suara dibacakan oleh browser, dan pada sebagian perangkat teksnya diolah penyedia suaranya. Menghapus data browser juga menghapus catatan ini.</p>
            </div>
            <div className="space-y-2.5 md:text-right">
              <p>Dirancang dan dibuat oleh<br /><a className={link} href={SITE.author.url} target="_blank" rel="noreferrer">{SITE.author.name}</a></p>
              <p className="flex flex-wrap gap-x-5 gap-y-1 md:justify-end"><a className={link} href={SITE.author.linkedin} target="_blank" rel="noreferrer">LinkedIn</a><a className={link} href={SITE.repository} target="_blank" rel="noreferrer">Kode sumber</a></p>
              <p className="flex flex-wrap gap-x-5 gap-y-1 md:justify-end"><Link className={link} href="/account">Bagi ke HP lain</Link><Link className={link} href="/pediatric">Takaran sirup anak</Link></p>
              <InstallButton className="xl:hidden lansia:inline-flex" />
            </div>
          </div>
        </footer>
        <Dock />
      </div>
    </MotionConfig>
  );
}
