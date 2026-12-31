"use client";

import { FileDown, ImageDown, Share2, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { MemberPills } from "@/components/care/member-pills";
import { NoticeBar } from "@/components/shell/notice";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";
import { useFamily } from "@/hooks/use-family";
import { useNow } from "@/hooks/use-now";
import type { Member } from "@/lib/care/types";
import { cardOf, formatShort, type EmergencyCard } from "@/lib/card/card";
import { cardPdf } from "@/lib/card/pdf";
import { drawWallpaper, toPng } from "@/lib/card/wallpaper";
import { fileName, saveBlob, shareFile } from "@/lib/save";
import { useCare } from "@/stores/care";
import { useRemind } from "@/stores/remind";
import { Paper } from "./paper";
import { StockList } from "./stock-list";

function ContactForm({ member }: { member: Member }) {
  const { contactOf, keepContact } = useRemind();
  const [form, setForm] = useState(() => contactOf(member.id));
  const change = (part: Partial<typeof form>) => {
    const next = { ...form, ...part };
    setForm(next);
    keepContact(member.id, next);
  };
  return (
    <div className="space-y-4">
      <div><h2 className="text-lg font-semibold tracking-[-0.02em]">Siapa yang dihubungi</h2><p className="mt-1 text-note text-muted">Langsung masuk ke kartu, dan hanya tersimpan di perangkat ini.</p></div>
      <Field label="Nama dan hubungan" placeholder="Andi, anak" maxLength={60} autoComplete="off" value={form.name} onChange={(event) => change({ name: event.target.value })} />
      <Field label="Nomor telepon" type="tel" inputMode="tel" placeholder="0812-3456-7890" maxLength={24} autoComplete="off" value={form.phone} onChange={(event) => change({ phone: event.target.value })} />
      <TextArea label="Catatan untuk dokter" rows={3} maxLength={300} placeholder="Pakai alat pacu jantung. Dokter langganan: dr. Contoh." value={form.note} onChange={(event) => change({ note: event.target.value })} />
      <p className="text-note text-faint">Umur, golongan darah, alergi, dan kondisi medis diubah di <Link href="/" className="underline underline-offset-4 hover:text-ink">data anggota</Link>.</p>
    </div>
  );
}

function LockScreen({ card }: { card: EmergencyCard }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const say = useCare((state) => state.say);
  // The minute changes twice a minute and isn't in the picture, so it is no reason to draw again.
  const key = JSON.stringify([formatShort(card.made), card.name, card.facts, card.allergies, card.conditions, card.contact, card.medicines.map((entry) => [entry.name, entry.mark])]);
  const latest = useRef(card);
  latest.current = card;
  useEffect(() => {
    if (canvas.current) void drawWallpaper(canvas.current, latest.current).then(() => setReady(true)).catch(() => setReady(false));
  }, [key]);
  async function save() {
    if (!canvas.current) return;
    const picture = await toPng(canvas.current);
    const name = fileName("layar-kunci", `${card.name}.png`);
    if (!(await shareFile(picture, name))) saveBlob(picture, name);
    say("Gambarnya siap. Pasang sebagai layar kunci dari galeri ponsel.");
  }
  return (
    <div className="flex items-start gap-5 lansia:max-sm:flex-col">
      <canvas ref={canvas} role="img" aria-label={`Gambar layar kunci dengan data darurat ${card.name}`} className="aspect-[1080/2340] w-28 shrink-0 rounded-2xl border border-line-strong bg-[#06090e]" />
      <div className="space-y-3">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Untuk layar kunci</h2>
        <p className="text-note text-muted">Terbaca penolong tanpa membuka ponsel. Siapa pun yang memegang ponsel ini juga bisa membacanya. Ganti gambarnya kalau obatnya berubah.</p>
        <Button size="sm" disabled={!ready} onClick={() => void save()}><ImageDown />Simpan gambar</Button>
      </div>
    </div>
  );
}

export function Emergency() {
  useFamily();
  const now = useNow();
  const { phase, members, medications, logs, memberId, chooseMember, say } = useCare();
  const contacts = useRemind((state) => state.contacts);
  const member = members.find((row) => row.id === memberId) ?? null;
  const [busy, setBusy] = useState(false);
  const make = useMemo(() => (person: Member) => cardOf(person, medications, logs, contacts[person.id] ?? useRemind.getState().contactOf(person.id), new Date(now)), [medications, logs, contacts, now]);
  if (phase === "loading") return null;
  if (!member) return <div className="space-y-4 pt-14"><h1 className="text-3xl font-bold tracking-[-0.04em]">Belum ada anggota keluarga</h1><p className="text-body text-muted">Tambahkan satu orang dulu. Kartunya terisi dari data dan obatnya.</p><Button asChild variant="primary" size="lg"><Link href="/">Buka jadwal</Link></Button></div>;
  const card = make(member);

  async function pdf(people: readonly Member[], share: boolean) {
    setBusy(true);
    try {
      const file = await cardPdf(people.map(make));
      const name = fileName("kartu-darurat", `${people.length === 1 ? people[0]!.name : "keluarga"}.pdf`);
      if (!share || !(await shareFile(file, name))) saveBlob(file, name);
    } catch {
      say("PDF-nya belum bisa dibuat. Sambungkan internet sekali, lalu coba lagi.", "bad");
    } finally {
      setBusy(false);
    }
  }
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  return (
    <>
      <div aria-hidden="true" data-slot="BEDTIME" className="daylight pointer-events-none fixed inset-0 -z-10" />
      <div className="pt-2 sm:pt-3"><MemberPills members={members} current={member.id} onChoose={chooseMember} onAdd={null} /></div>
      <div className="mt-8 mb-6 sm:mt-10">
        <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-[2.75rem]">Kalau harus ke IGD</h1>
        <p className="mt-2.5 max-w-[60ch] text-body text-muted">Tunjukkan halaman ini, atau cetak PDF-nya dan simpan di dompet. Isinya selalu mengikuti jadwal terakhir, juga tanpa internet.</p>
      </div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <div className="min-w-0 space-y-4">
          <Paper card={card} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="lg" disabled={busy} onClick={() => void pdf([member], false)}><FileDown />Unduh PDF</Button>
            {canShare ? <Button size="lg" disabled={busy} onClick={() => void pdf([member], true)}><Share2 />Bagikan</Button> : null}
            {members.length > 1 ? <Button size="lg" variant="ghost" disabled={busy} onClick={() => void pdf(members, false)}><Users />PDF satu keluarga</Button> : null}
          </div>
        </div>
        <aside aria-label="Lengkapi kartu" className="glass min-w-0 space-y-7 rounded-3xl p-5 sm:p-6">
          <ContactForm key={member.id} member={member} />
          <div className="border-t pt-6"><LockScreen card={card} /></div>
        </aside>
      </div>
      <div className="mt-14"><StockList members={members} medications={medications} logs={logs} now={new Date(now)} /></div>
      <NoticeBar />
    </>
  );
}
