"use client";

import { Bell, Send, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, TextArea } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import type { Today } from "@/hooks/use-today";
import type { Slot } from "@/lib/care/types";
import { SLOT_NAMES } from "@/lib/care/words";
import { reminder, showNumber, usualReader, waLink, waNumber, type Reader } from "@/lib/remind/message";
import { cn } from "@/lib/utils";
import { useRemind } from "@/stores/remind";

/** Sends what is still open today with one tap, and has a panel for whoever wants to change the words, the number or the scope. */
export function ReminderBar({ today, large = false }: { today: Today; large?: boolean }) {
  const { member, doses, now } = today;
  const [open, setOpen] = useState(false);
  const number = useRemind((state) => state.numbers[member.id] ?? state.numberOf(member.id));
  const text = reminder({ member, doses, now });
  const size = large ? "lg" : "md";
  return (
    <>
      <span className={cn("flex flex-wrap items-center", large ? "gap-3" : "gap-1.5")}>
        {text ? <Button asChild size={size} className={large ? "max-w-full px-3.5" : undefined}><a href={waLink(text, number)} target="_blank" rel="noreferrer"><Send />{large ? "Kirim pengingat WA" : <span><span className="max-sm:hidden">Kirim pengingat WA</span><span className="sm:hidden">Pengingat WA</span></span>}</a></Button> : null}
        <Button size={size} variant={text && !large ? "ghost" : "secondary"} className={text && !large ? "px-3" : undefined} aria-label={text && !large ? "Atur pengingat" : undefined} onClick={() => setOpen(true)}>{text && !large ? <SlidersHorizontal /> : <><Bell />Atur pengingat</>}</Button>
      </span>
      <Panel open={open} onOpenChange={setOpen} title={`Pengingat untuk ${member.name}`}>
        <ReminderForm key={member.id} today={today} />
      </Panel>
    </>
  );
}

function ReminderForm({ today }: { today: Today }) {
  const { member, doses, now, slot: current } = today;
  const { numberOf, keepNumber, alarm, setAlarm } = useRemind();
  const [typed, setTyped] = useState(() => {
    const kept = numberOf(member.id);
    return kept ? showNumber(kept) : "";
  });
  const [reader, setReader] = useState<Reader>(usualReader(member));
  const [scope, setScope] = useState<"DAY" | Slot>("DAY");
  const [own, setOwn] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);

  const number = waNumber(typed);
  const wrong = typed.trim() !== "" && number === null;
  const made = reminder({ member, doses, now, reader, slot: scope === "DAY" ? null : scope });
  const text = own ?? made;

  async function ring(on: boolean) {
    const answer = await setAlarm(on);
    setRefused(answer === "DENIED" ? "Izin notifikasi ditolak. Izinkan lewat ikon di sebelah alamat situs, lalu coba lagi." : answer === "UNKNOWN" ? "Browser ini belum mendukungnya. Di iPhone, pasang dulu aplikasinya ke Layar Utama." : null);
  }

  return (
    <div className="space-y-6">
      {made === null && own === null ? <p className="text-body text-muted">Semua obat {member.name} hari ini sudah diminum. Tidak ada yang perlu diingatkan.</p> : (
        <>
          <Field
            label="Nomor WhatsApp tujuan" type="tel" inputMode="tel" autoComplete="off" placeholder="0812-3456-7890" value={typed}
            problem={wrong ? "Nomor ini belum lengkap. Contoh: 0812-3456-7890." : undefined}
            hint="Hanya tersimpan di perangkat ini. Kalau kosong, WhatsApp menanyakan penerimanya."
            onChange={(event) => {
              setTyped(event.target.value);
              const next = waNumber(event.target.value);
              if (next !== null || event.target.value.trim() === "") keepNumber(member.id, next);
            }}
          />
          <Segmented label="Siapa yang membaca pesan ini" value={reader} onChange={(value) => { setReader(value); setOwn(null); }} options={[{ value: "PERSON", label: member.name }, { value: "CARER", label: "Yang merawat" }]} />
          {current && doses.some((dose) => !dose.log && dose.slot !== current) ? <Segmented label="Obat yang mana" value={scope} onChange={(value) => { setScope(value); setOwn(null); }} options={[{ value: "DAY", label: "Semua hari ini" }, { value: current, label: `Hanya ${SLOT_NAMES[current].toLowerCase()}` }]} /> : null}
          <TextArea label="Isi pesan" rows={11} value={text ?? ""} maxLength={1800} onChange={(event) => setOwn(event.target.value)} hint="Boleh diubah. Tanda bintang membuat huruf tebal di WhatsApp." />
          {text?.trim() && !wrong ? <Button asChild variant="primary" size="lg" className="w-full"><a href={waLink(text, number)} target="_blank" rel="noreferrer"><Send />Buka di WhatsApp</a></Button> : <Button variant="primary" size="lg" className="w-full" disabled><Send />Buka di WhatsApp</Button>}
          <p className="text-note text-faint">Pesan ini memuat nama obat, jadi kirim hanya kepada orang yang boleh tahu. Pengiriman terakhir tetap Anda tekan sendiri di WhatsApp.</p>
        </>
      )}
      <div className="border-t pt-5">
        <SwitchField label="Notifikasi di perangkat ini" hint="Muncul saat jam minum tiba, untuk semua anggota. Aplikasi harus tetap terbuka, boleh di latar belakang. Untuk obat penting, pakai juga alarm ponsel." checked={alarm} onChange={(on) => void ring(on)} />
        {refused ? <p role="alert" className="mt-2 text-note font-medium text-coral-ink">{refused}</p> : null}
      </div>
    </div>
  );
}
