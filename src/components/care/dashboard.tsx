"use client";

import { Pencil, Plus, RotateCcw, ScanLine, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NoticeBar } from "@/components/shell/notice";
import { ReminderBar } from "@/components/remind/reminder-bar";
import { SyncNote } from "@/components/account/sync-note";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useFamily } from "@/hooks/use-family";
import { useLansia } from "@/hooks/use-look";
import { useToday, type Today } from "@/hooks/use-today";
import { careDate, dateAt } from "@/lib/care/days";
import { isActive, isScheduled, weekOf } from "@/lib/care/schedule";
import { ageOf, formatDay, formatNumber } from "@/lib/care/words";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";
import { SafetyBanner } from "@/components/check/safety-banner";
import { SpeakButton } from "@/components/voice/speak-button";
import { daySpeech } from "@/lib/voice/text";
import { AsNeededList, Timeline } from "./dose-list";
import { Dial } from "./dial";
import { Allergies } from "./facts";
import { LansiaView } from "./lansia-view";
import { MedicationForm } from "./medication-form";
import { MedicationDetail } from "./medication-panel";
import { MemberForm } from "./member-form";
import { MemberPills } from "./member-pills";
import { Week } from "./week";

type Sheet = { kind: "add-member" | "edit-member" | "add-medication" } | { kind: "medication" | "edit-medication"; id: string };

function DemoBar() {
  const { stored, resetDemo, load } = useCare();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-note text-muted">
      <p className="max-w-[62ch]"><b className="font-semibold text-ink">Keluarga Budi, data contoh.</b> {stored ? "Silakan dicoba. Catatan Anda sendiri disimpan terpisah." : "Browser ini tidak mengizinkan penyimpanan, jadi perubahan hilang saat halaman ditutup."}</p>
      <span className="flex flex-wrap gap-1.5">
        {stored ? <Button size="sm" className="rounded-full" onClick={() => void load("family")}><Users />Buat keluarga saya</Button> : null}
        <Button size="sm" variant="ghost" className="rounded-full" onClick={() => void resetDemo()}><RotateCcw />Ulangi contoh</Button>
      </span>
    </div>
  );
}

function FirstMember() {
  const load = useCare((state) => state.load);
  return (
    <div className="mx-auto grid max-w-[60rem] gap-x-16 gap-y-8 pt-8 lg:grid-cols-[1fr_24rem] lg:pt-16">
      <div>
        <h1 className="text-[2.25rem] leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-5xl">Siapa yang minum obat?</h1>
        <p className="mt-5 max-w-[46ch] text-body text-muted">Mulai dari satu orang. Anggota lain bisa ditambahkan kapan saja, dan masing-masing punya jadwal sendiri. Semuanya tersimpan di perangkat ini.</p>
        <div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => void load("demo")}>Kembali ke keluarga contoh</Button><Button asChild variant="ghost"><Link href="/account">Ambil dari HP lain</Link></Button></div>
      </div>
      <div className="glass rounded-3xl p-5 sm:p-6"><MemberForm onDone={() => undefined} /></div>
    </div>
  );
}

function Person({ today, onEdit }: { today: Today; onEdit: () => void }) {
  const { member, now } = today;
  const age = ageOf(member.birth_year, now);
  const facts = [age === null ? null : `${age} tahun`, member.weight_kg === null ? null : `${formatNumber(member.weight_kg)} kg`, member.blood_type === null ? null : `golongan darah ${member.blood_type}`].filter((fact) => fact !== null);
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="text-body font-semibold">{member.name}</h2><p className="mt-0.5 text-note text-muted">{facts.length > 0 ? facts.join(", ") : "Belum ada data diri"}</p>{member.conditions.length > 0 ? <p className="mt-0.5 text-note text-muted">{member.conditions.join(", ")}</p> : null}</div>
      <Button size="sm" variant="ghost" className="-mr-2" onClick={onEdit} aria-label={`Ubah data ${member.name}`}><Pencil />Ubah</Button>
    </div>
  );
}

function Empty({ name, onAdd, finished }: { name: string; onAdd: () => void; finished: boolean }) {
  return (
    <div className="glass grid justify-items-start gap-4 rounded-3xl p-6 sm:p-8">
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">{finished ? "Tidak ada obat hari ini" : `Belum ada obat untuk ${name}`}</h2>
      <p className="max-w-[48ch] text-body text-muted">{finished ? "Semua obat yang tercatat sudah tuntas." : "Foto etiket dari apotek, atau salin sendiri nama, dosis, dan waktu minumnya."}</p>
      <div className="flex flex-wrap gap-2"><Button asChild variant="primary" size="lg"><Link href="/scan"><ScanLine />Pindai etiket</Link></Button><Button size="lg" onClick={onAdd}><Plus />Tulis sendiri</Button></div>
    </div>
  );
}

export function Dashboard() {
  const care = useCare();
  const { phase, space, members, load, chooseMember } = care;
  useFamily();
  const today = useToday();
  const lansia = useLansia();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // The panel keeps its content while it slides away.
  const [shown, setShown] = useState<Sheet | null>(null);
  const open = (next: Sheet) => {
    care.dismiss();
    setShown(next);
    setSheet(next);
  };
  const close = () => setSheet(null);

  const week = useMemo(() => (today ? weekOf(today.medications, today.logs, today.now) : []), [today]);
  if (phase === "loading") return null;
  if (!today) return space === "family" ? <><FirstMember /><NoticeBar /></> : <><Empty name="keluarga ini" finished={false} onAdd={() => void care.resetDemo()} /><NoticeBar /></>;

  const { member, medications, logs, doses, now, count, slot } = today;
  const needed = medications.filter((row) => isActive(row) && !isScheduled(row));
  const detail = shown && "id" in shown ? medications.find((row) => row.id === shown.id) : undefined;
  const onOpen = (id: string) => open({ kind: "medication", id });
  const nothing = doses.length === 0 && needed.length === 0;
  const title: Record<Sheet["kind"], string> = { "add-member": "Anggota baru", "edit-member": `Data ${member.name}`, "add-medication": `Obat untuk ${member.name}`, medication: detail?.brand_name ?? "", "edit-medication": `Ubah ${detail?.brand_name ?? "obat"}` };

  return (
    <>
      <div aria-hidden="true" data-slot={slot ?? "BEDTIME"} className="daylight pointer-events-none fixed inset-0 -z-10" />
      <div className="space-y-4 pt-2 sm:pt-3">
        <MemberPills members={members} current={member.id} onChoose={chooseMember} onAdd={lansia ? null : () => open({ kind: "add-member" })} />
        {space === "demo" && !lansia ? <DemoBar /> : null}
        <SafetyBanner member={member} medications={medications} now={now} />
      </div>

      {lansia ? (
        <div className="mt-7 space-y-8">
          <LansiaView today={today} needed={needed} onOpen={onOpen} />
          <div className="flex flex-wrap gap-3">{doses.length > 0 ? <ReminderBar today={today} large /> : null}<Button asChild size="lg"><Link href="/scan"><ScanLine />Pindai etiket</Link></Button><Button size="lg" onClick={() => open({ kind: "add-medication" })}><Plus />Tambah obat</Button><Button size="lg" onClick={() => open({ kind: "edit-member" })}><Pencil />Ubah data {member.name}</Button><Button size="lg" onClick={() => open({ kind: "add-member" })}><Users />Tambah anggota</Button></div>
          {space === "demo" ? <div className="border-t-2 pt-6"><DemoBar /></div> : null}
        </div>
      ) : (
        <>
          <div className="mt-8 mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mt-10">
            <div>
              <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] sm:text-[2.75rem]">Obat {member.name} hari ini</h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2"><p className="text-body text-muted">{formatDay(dateAt(careDate(now)))}</p><Allergies names={member.allergies} /></div>
            </div>
            <div className="flex flex-wrap gap-2"><Button asChild size="lg"><Link href="/scan"><ScanLine />Pindai etiket</Link></Button><Button size="lg" onClick={() => open({ kind: "add-medication" })}><Plus />Tambah obat</Button></div>
          </div>
          {doses.length > 0 ? <div className="-mt-1 mb-6 flex flex-wrap items-center gap-1.5"><SpeakButton id="day" lines={() => daySpeech(member.name, doses)} what="jadwal hari ini" label={<span>Bacakan<span className="max-sm:hidden"> jadwal</span></span>} /><ReminderBar today={today} /></div> : null}
          <div className="grid items-start gap-7 lg:grid-cols-[23rem_minmax(0,1fr)] lg:gap-10">
            <aside aria-label="Ringkasan" className={cn("glass rounded-3xl p-5 sm:p-6 lg:sticky lg:top-20", nothing && "max-lg:order-last")}>
              <div className="mx-auto max-w-[20rem] px-2 pt-2"><Dial key={member.id} doses={doses} count={count} now={now} /></div>
              <div className="mt-7 border-t pt-5"><p className="mb-3.5 text-note text-muted">Tujuh hari terakhir</p><Week days={week} /></div>
              <div className="mt-6 border-t pt-4"><Person today={today} onEdit={() => open({ kind: "edit-member" })} /></div>
            </aside>
            <div>
              {nothing ? <Empty name={member.name} finished={medications.length > 0} onAdd={() => open({ kind: "add-medication" })} /> : <Timeline doses={doses} slot={slot} logs={logs} now={now} onOpen={onOpen} />}
              <AsNeededList medications={needed} logs={logs} now={now} onOpen={onOpen} />
            </div>
          </div>
        </>
      )}
      {space === "family" ? <div className="mt-10 flex flex-wrap items-center gap-x-2 gap-y-1"><SyncNote /><Button variant="ghost" size="sm" onClick={() => void load("demo")}><Users />Lihat keluarga contoh</Button></div> : null}

      <Panel open={sheet !== null} onOpenChange={(next) => (next ? undefined : close())} title={shown ? title[shown.kind] : ""}>
        {shown?.kind === "add-member" ? <MemberForm relation={members.some((row) => row.relation === "SELF") ? "MOTHER" : "SELF"} onDone={close} /> : null}
        {shown?.kind === "edit-member" ? <MemberForm key={member.id} member={member} onDone={close} /> : null}
        {shown?.kind === "add-medication" ? <MedicationForm member={member} logs={logs} onDone={close} /> : null}
        {shown?.kind === "medication" && detail ? <MedicationDetail medication={detail} logs={logs} now={now} onEdit={() => open({ kind: "edit-medication", id: detail.id })} onDone={close} /> : null}
        {shown?.kind === "edit-medication" && detail ? <MedicationForm member={member} medication={detail} logs={logs} onDone={close} /> : null}
      </Panel>
      <NoticeBar />
    </>
  );
}
