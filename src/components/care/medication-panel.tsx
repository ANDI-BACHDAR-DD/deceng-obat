"use client";

import { Pencil, Square, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { DoseLog, Medication } from "@/lib/care/types";
import { slotClock, SLOT_NAMES } from "@/lib/care/words";
import { medicineSpeech, spoken } from "@/lib/voice/text";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/voice/speak-button";
import { useCare } from "@/stores/care";
import { Course, DoseAmount, MealNote, StockNote } from "./facts";
import { PillArt } from "./pill-art";

export function MedicationDetail({ medication, logs, now, onEdit, onDone }: { medication: Medication; logs: DoseLog[]; now: Date; onEdit: () => void; onDone: () => void }) {
  const [ending, setEnding] = useState(false);
  const { saveMedication, removeMedication, say } = useCare();
  const planned = medication.meal_timing !== "PRN_AS_NEEDED";

  async function stop() {
    const stamp = new Date().toISOString();
    if (await saveMedication({ ...medication, stopped_at: stamp, updated_at: stamp })) {
      onDone();
      say(`${medication.brand_name} tidak lagi dijadwalkan.`, "good", () => void saveMedication(medication, `${medication.brand_name} kembali ke jadwal.`));
    }
  }

  const row = "grid gap-0.5 py-3 text-body";
  const term = "text-note text-muted";
  return (
    <div className="space-y-6">
      <div className="grid place-items-center rounded-3xl bg-well py-7"><PillArt look={medication} className="size-32" /></div>
      <SpeakButton id={`detail:${medication.id}`} lines={() => [...medicineSpeech(medication), ...(medication.plain_indonesian_instructions ? ["Menurut etiket:", spoken(medication.plain_indonesian_instructions)] : [])]} what={medication.brand_name} label="Bacakan aturan minum" className="w-full" />
      {medication.plain_indonesian_instructions ? <p className="text-lg leading-relaxed font-medium text-pretty">{medication.plain_indonesian_instructions}</p> : null}
      {medication.food_warnings.length > 0 ? (
        <ul className="space-y-2.5 rounded-2xl bg-amber/12 px-4 py-3.5 lansia:border-2">
          {medication.food_warnings.map((warning) => <li key={warning} className="flex items-start gap-2.5 text-body font-medium text-amber-ink"><TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{warning}</li>)}
        </ul>
      ) : null}
      {medication.is_antibiotic ? <Course medication={medication} logs={logs} now={now} /> : null}
      <dl className="divide-y border-y">
        <div className={row}><dt className={term}>Zat aktif</dt><dd className="font-medium">{medication.generic_active_ingredient} {medication.strength_label}</dd></div>
        <div className={row}><dt className={term}>Sekali minum</dt><dd className="font-medium"><DoseAmount medication={medication} /></dd></div>
        <div className={row}><dt className={term}>Waktu minum</dt><dd className="flex flex-wrap gap-x-4 gap-y-1 font-medium">{planned ? <>{medication.slots.map((slot) => <span key={slot}>{SLOT_NAMES[slot]} <span className="font-mono text-muted tabular-nums">{slotClock(slot)}</span></span>)}</> : `Bila perlu, paling banyak ${medication.frequency_per_day} kali dalam 24 jam, jeda ${medication.min_gap_hours} jam`}<MealNote medication={medication} /></dd></div>
        {medication.is_antibiotic ? null : <div className={row}><dt className={term}>Persediaan</dt><dd><StockNote medication={medication} logs={logs} /></dd></div>}
      </dl>
      <p className="text-note text-faint">Etiket dari apotek yang berlaku kalau berbeda dengan catatan ini. Tanyakan apoteker bila ragu.</p>
      {ending ? (
        <div role="group" aria-label="Akhiri obat ini" className="space-y-3 rounded-2xl border border-line-strong p-4">
          {medication.is_antibiotic ? <p className="text-body font-medium text-coral-ink">Antibiotik sebaiknya dihabiskan. Bicarakan dulu dengan dokter atau apoteker sebelum berhenti.</p> : <p className="text-body">Untuk obat rutin, bicarakan dulu dengan dokter sebelum berhenti.</p>}
          <Button className="w-full" onClick={() => void stop()}>Berhenti dijadwalkan, riwayat tetap ada</Button>
          <Button variant="danger" className="w-full" onClick={() => void removeMedication(medication.id).then(onDone)}>Salah catat, hapus dengan riwayatnya</Button>
          <Button variant="ghost" className="w-full" onClick={() => setEnding(false)}>Tidak jadi</Button>
        </div>
      ) : <div className="grid gap-2 sm:grid-cols-2"><Button onClick={onEdit}><Pencil />Ubah</Button><Button variant="ghost" onClick={() => setEnding(true)}><Square />Akhiri obat ini</Button></div>}
    </div>
  );
}
