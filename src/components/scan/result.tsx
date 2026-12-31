"use client";

import { CircleCheckBig, CircleHelp, Utensils } from "lucide-react";
import { DoseAmount } from "@/components/care/facts";
import { PillArt } from "@/components/care/pill-art";
import { FindingLines } from "@/components/check/finding";
import { Button } from "@/components/ui/button";
import { formatNumber, MEAL_NAMES, SLOT_NAMES } from "@/lib/care/words";
import type { Medication } from "@/lib/care/types";
import type { Finding, FoodAdvice } from "@/lib/drugs/check";
import { DOUBT_NAMES, type Doubt, type Draft } from "@/lib/scan/shape";

export type Scanned = { id: string; draft: Draft; doubts: readonly Doubt[] };

/** What was read, next to what is missing and what speaks against it. Nothing here is saved yet. */
export function ResultCard({ scanned, person, findings, food, saved, onCheck }: { scanned: Scanned; person: string; findings: readonly Finding[]; food: readonly FoodAdvice[]; saved: boolean; onCheck: () => void }) {
  const { draft, doubts } = scanned;
  const needed = draft.meal_timing === "PRN_AS_NEEDED";
  const slots = draft.slots ?? [];
  const when = needed
    ? ["Bila perlu", draft.frequency_per_day ? `paling banyak ${draft.frequency_per_day} kali sehari` : null, draft.min_gap_hours ? `jeda ${formatNumber(draft.min_gap_hours)} jam` : null].filter(Boolean).join(", ")
    : slots.length > 0 ? slots.map((slot) => SLOT_NAMES[slot]).join(", ") : null;
  const look = { dosage_form: draft.dosage_form ?? "TABLET", colour: draft.colour ?? (draft.dosage_form === "SYRUP" ? "orange" : draft.dosage_form === "CAPSULE" ? "red" : "white"), second_colour: draft.second_colour ?? null } as const;
  const dose = draft.dose_amount && draft.unit ? ({ ...look, dose_amount: draft.dose_amount, unit: draft.unit } as Medication) : null;
  const rows = [
    { term: "Sekali minum", value: dose ? <DoseAmount medication={dose} /> : null },
    { term: "Kapan", value: when },
    { term: "Dengan makanan", value: !needed && draft.meal_timing ? MEAL_NAMES[draft.meal_timing] : null },
    { term: "Di kemasan", value: draft.stock_counted && draft.unit ? `${formatNumber(draft.stock_counted)} ${draft.unit}` : null },
  ].filter((row) => row.value);
  return (
    <article className="glass animate-settle space-y-5 rounded-3xl p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-well"><PillArt look={look} className="size-13" /></span>
        <div className="min-w-0">
          <h3 className="text-xl leading-tight font-bold tracking-[-0.025em]">{draft.brand_name || "Nama tidak terbaca"}</h3>
          <p className="mt-0.5 text-body text-muted">{[draft.generic_active_ingredient !== draft.brand_name ? draft.generic_active_ingredient : null, draft.strength_label].filter(Boolean).join(", ") || "Zat aktif tidak terbaca"}</p>
          {draft.is_antibiotic ? <span className="mt-1.5 inline-block rounded-md bg-coral-deep px-2 py-0.5 text-note font-bold text-white">Antibiotik, wajib dihabiskan</span> : null}
        </div>
      </div>
      <FindingLines findings={findings} />
      <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">{rows.map(({ term, value }) => <div key={term}><dt className="text-note text-muted">{term}</dt><dd className="text-body font-semibold">{value}</dd></div>)}</dl>
      {draft.plain_indonesian_instructions ? <p className="border-t pt-4 text-body leading-relaxed text-pretty">{draft.plain_indonesian_instructions}</p> : null}
      {food.length > 0 || (draft.food_warnings?.length ?? 0) > 0 ? (
        <ul className="space-y-2 text-note text-muted">
          {draft.food_warnings?.map((warning) => <li key={warning} className="flex gap-2.5"><Utensils className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden="true" />{warning}</li>)}
          {food.map(({ id, rule }) => <li key={id} className="flex gap-2.5"><Utensils className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden="true" /><span><b className="font-semibold text-ink">{rule.name}.</b> {rule.advice}</span></li>)}
        </ul>
      ) : null}
      {doubts.length > 0 && !saved ? <p className="flex items-start gap-2.5 rounded-2xl bg-amber/12 px-3.5 py-3 text-note font-medium text-amber-ink lansia:border-2 lansia:border-current"><CircleHelp className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><span>Tidak terbaca: {doubts.map((doubt) => DOUBT_NAMES[doubt]).join(", ")}. Isi sendiri dari kemasannya.</span></p> : null}
      {saved ? <p role="status" className="flex items-center gap-2.5 text-body font-bold text-mint-ink"><CircleCheckBig className="size-6 shrink-0" aria-hidden="true" />Sudah masuk jadwal {person}</p> : <Button variant={findings.some((finding) => finding.level === "SEVERE") ? "secondary" : "primary"} size="lg" className="w-full" onClick={onCheck}>Periksa dan simpan untuk {person}</Button>}
    </article>
  );
}
