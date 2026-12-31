"use client";

import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { remainingOf, isAntibiotic } from "@/lib/care/stock";
import { COLOURS, FORMS, MEAL_TIMINGS, medicationSchema, SLOTS, type Colour, type DosageForm, type DoseLog, type MealTiming, type Medication, type Member, type Slot, type Unit } from "@/lib/care/types";
import { COLOUR_NAMES, FORM_NAMES, FORM_UNITS, formatNumber, MEAL_NAMES, parseNumber, SLOT_NAMES, slotClock } from "@/lib/care/words";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";
import { Allergies } from "./facts";
import { problemsOf, without } from "./member-form";
import { PillArt, swatch } from "./pill-art";

const PATHS: Record<string, string> = { brand: "brand_name", ingredient: "generic_active_ingredient", strength: "strength_label", amount: "dose_amount", most: "frequency_per_day", gap: "min_gap_hours", slots: "slots", left: "stock_counted", instructions: "plain_indonesian_instructions", warnings: "food_warnings" };
const SPOONS: Partial<Record<DosageForm, string>> = { SYRUP: "Satu sendok takar besar sama dengan 5 ml. Jangan pakai sendok makan.", DROPS: "Pakai pipet dari kemasan obat ini." };
const START: Record<DosageForm, Colour> = { TABLET: "white", CAPSULE: "red", SYRUP: "orange", DROPS: "blue", INHALER: "blue" };

function Colours({ label, value, onChange }: { label: string; value: Colour; onChange: (value: Colour) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-note font-medium text-muted">{label}: <span className="text-ink">{COLOUR_NAMES[value].toLowerCase()}</span></legend>
      <div className="flex flex-wrap gap-2.5">
        {COLOURS.map((colour) => (
          <button key={colour} type="button" aria-pressed={colour === value} aria-label={COLOUR_NAMES[colour]} title={COLOUR_NAMES[colour]} onClick={() => onChange(colour)} className={cn("size-9 rounded-full border border-line-strong outline-offset-2", colour === value && "outline-[3px] outline-cyan-ink")} style={{ backgroundColor: swatch(colour) }} />
        ))}
      </div>
    </fieldset>
  );
}

/** "500 mg" is 500. A strength per volume, such as 120 mg/5 ml, has no single number. */
export function milligrams(label: string): number | null {
  const found = /^([\d.]+(?:,\d+)?)\s*(mg|g|mcg)$/i.exec(label.trim());
  if (!found?.[1] || !found[2]) return null;
  // A dot before exactly three digits separates thousands: 1.000 mg.
  const value = Number(found[1].replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  const factor = { mg: 1, g: 1000, mcg: 0.001 }[found[2].toLowerCase() as "mg" | "g" | "mcg"];
  return Number.isFinite(value) && value > 0 ? value * factor : null;
}

export function MedicationForm({ member, medication, logs, onDone }: { member: Member; medication?: Medication; logs: DoseLog[]; onDone: () => void }) {
  const save = useCare((state) => state.saveMedication);
  const [form, setForm] = useState(() => {
    const left = medication ? formatNumber(remainingOf(medication, logs)).replace(/\./g, "") : "";
    return {
      brand: medication?.brand_name ?? "", ingredient: medication?.generic_active_ingredient ?? "", strength: medication?.strength_label ?? "",
      shape: medication?.dosage_form ?? ("TABLET" as DosageForm), colour: medication?.colour ?? ("white" as Colour), second: medication?.second_colour ?? ("white" as Colour),
      amount: medication ? formatNumber(medication.dose_amount) : "1", unit: medication?.unit ?? ("tablet" as Unit),
      needed: medication?.meal_timing === "PRN_AS_NEEDED", meal: (medication && medication.meal_timing !== "PRN_AS_NEEDED" ? medication.meal_timing : "AFTER_MEAL") as MealTiming,
      slots: medication?.slots ?? (["MORNING", "NOON", "EVENING"] as Slot[]), most: medication?.meal_timing === "PRN_AS_NEEDED" ? String(medication.frequency_per_day) : "3", gap: medication?.min_gap_hours ? formatNumber(medication.min_gap_hours) : "6",
      left, leftBefore: left, antibiotic: medication?.is_antibiotic ?? false, antibioticTouched: medication !== undefined,
      instructions: medication?.plain_indonesian_instructions ?? "", warnings: medication?.food_warnings.join("\n") ?? "",
    };
  });
  const [problems, setProblems] = useState<Record<string, string>>({});
  const change = (part: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...part }));
    setProblems((old) => without(old, Object.keys(part).map((key) => PATHS[key])));
  };
  const look = { dosage_form: form.shape, colour: form.colour, second_colour: form.shape === "CAPSULE" ? form.second : null };
  // Whoever hasn't touched the switch gets the answer that follows from the active ingredient.
  const antibiotic = form.antibioticTouched ? form.antibiotic : isAntibiotic(`${form.ingredient} ${form.brand}`);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const stamp = new Date().toISOString();
    const left = parseNumber(form.left);
    const counted = !medication || form.left !== form.leftBefore;
    const slots = form.needed ? [] : SLOTS.filter((slot) => form.slots.includes(slot));
    const result = medicationSchema.safeParse({
      id: medication?.id ?? crypto.randomUUID(), member_id: member.id, brand_name: form.brand, generic_active_ingredient: form.ingredient, strength_mg: milligrams(form.strength), strength_label: form.strength, ...look,
      dose_amount: parseNumber(form.amount), unit: form.unit, meal_timing: form.needed ? "PRN_AS_NEEDED" : form.meal, slots,
      frequency_per_day: form.needed ? parseNumber(form.most) : Math.max(1, slots.length), min_gap_hours: form.needed ? parseNumber(form.gap) : null, is_antibiotic: antibiotic,
      total_quantity: medication ? Math.max(medication.total_quantity ?? 0, left ?? 0) || null : left || null,
      stock_counted: counted ? left : medication.stock_counted, stock_counted_at: counted ? stamp : medication.stock_counted_at,
      plain_indonesian_instructions: form.instructions, food_warnings: form.warnings.split("\n").map((line) => line.trim()).filter(Boolean),
      stopped_at: medication?.stopped_at ?? null, created_at: medication?.created_at ?? stamp, updated_at: stamp,
    });
    if (!result.success) {
      setProblems(problemsOf(result.error.issues));
      // After the messages are on the page, so that the first of them can be read out and scrolled to.
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-medication-form] [aria-invalid], [data-medication-form] [role=alert]")?.scrollIntoView({ block: "center" }));
      return;
    }
    if (await save(result.data, medication ? `${result.data.brand_name} sudah diperbarui.` : `${result.data.brand_name} masuk ke jadwal ${member.name}.`)) onDone();
  }

  return (
    <form data-medication-form onSubmit={(event) => void submit(event)} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-20 shrink-0 place-items-center rounded-3xl bg-well"><PillArt look={look} className="size-16" /></span>
        <div className="min-w-0 flex-1 space-y-2"><p className="text-note text-muted">Salin dari etiket. Samakan bentuk dan warnanya supaya mudah dikenali.</p><Allergies names={member.allergies} /></div>
      </div>
      <div className="space-y-5">
        <Field label="Nama di kemasan" placeholder="Sanmol" value={form.brand} problem={problems.brand_name} autoComplete="off" onChange={(event) => change({ brand: event.target.value })} />
        <Field label="Zat aktif" placeholder="Paracetamol" value={form.ingredient} problem={problems.generic_active_ingredient} autoComplete="off" onChange={(event) => change({ ingredient: event.target.value })} />
        <Field label="Kekuatan" placeholder="500 mg atau 120 mg/5 ml" value={form.strength} problem={problems.strength_label} autoComplete="off" onChange={(event) => change({ strength: event.target.value })} />
      </div>
      <Segmented label="Bentuk" columns={3} value={form.shape} onChange={(shape) => change({ shape, unit: FORM_UNITS[shape][0]!, colour: START[shape], ...(shape === "SYRUP" && form.amount === "1" ? { amount: "5" } : {}) })} options={FORMS.map((value) => ({ value, label: FORM_NAMES[value] }))} />
      <Colours label={form.shape === "CAPSULE" ? "Warna separuh pertama" : "Warna"} value={form.colour} onChange={(colour) => change({ colour })} />
      {form.shape === "CAPSULE" ? <Colours label="Warna separuh kedua" value={form.second} onChange={(second) => change({ second })} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sekali minum" inputMode="decimal" value={form.amount} problem={problems.dose_amount} hint={SPOONS[form.shape]} onChange={(event) => change({ amount: event.target.value })} />
        <Select label="Satuan" value={form.unit} onChange={(event) => change({ unit: event.target.value as Unit })} options={FORM_UNITS[form.shape].map((value) => ({ value, label: value }))} />
      </div>

      <Segmented label="Kapan diminum" value={form.needed ? "needed" : "planned"} onChange={(value) => change({ needed: value === "needed" })} options={[{ value: "planned", label: "Terjadwal" }, { value: "needed", label: "Bila perlu" }]} />
      {form.needed ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Paling banyak sehari" inputMode="numeric" value={form.most} problem={problems.frequency_per_day} onChange={(event) => change({ most: event.target.value })} />
          <Field label="Jeda (jam)" inputMode="decimal" value={form.gap} problem={problems.min_gap_hours} hint="Paling pendek di antara dua dosis." onChange={(event) => change({ gap: event.target.value })} />
        </div>
      ) : (
        <>
          <fieldset>
            <legend className="mb-2 text-note font-medium text-muted">Waktu minum</legend>
            <div className="grid grid-cols-2 gap-2">
              {SLOTS.map((slot) => {
                const on = form.slots.includes(slot);
                return (
                  <button key={slot} type="button" aria-pressed={on} onClick={() => change({ slots: on ? form.slots.filter((old) => old !== slot) : [...form.slots, slot] })} className={cn("flex min-h-14 items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition-colors lansia:border-2", on ? "border-mint bg-mint/12" : "border-line-strong hover:bg-raised-2")}>
                    <span className="text-body leading-tight font-semibold">{SLOT_NAMES[slot]}<span className="block font-mono text-note font-normal text-muted tabular-nums">{slotClock(slot)}</span></span>
                    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border", on ? "border-mint bg-mint text-[#02190f]" : "border-line-strong")}>{on ? <Check className="size-4" strokeWidth={3} /> : null}</span>
                  </button>
                );
              })}
            </div>
            {problems.slots ? <p role="alert" className="mt-2 text-note font-medium text-coral-ink">{problems.slots}</p> : null}
          </fieldset>
          <Select label="Dengan makanan" value={form.meal} onChange={(event) => change({ meal: event.target.value as MealTiming })} options={MEAL_TIMINGS.filter((value) => value !== "PRN_AS_NEEDED").map((value) => ({ value, label: MEAL_NAMES[value] }))} />
        </>
      )}

      <Field label={medication ? `Sisa sekarang (${form.unit})` : `Jumlah di kemasan (${form.unit})`} inputMode="decimal" value={form.left} problem={problems.stock_counted} hint="Berkurang sendiri setiap kali satu dosis dicatat." onChange={(event) => change({ left: event.target.value })} />
      <SwitchField label="Antibiotik, wajib dihabiskan" hint={!form.antibioticTouched && antibiotic ? "Dikenali dari zat aktifnya." : "Jadwalnya menghitung mundur sampai butir terakhir."} checked={antibiotic} onChange={(value) => change({ antibiotic: value, antibioticTouched: true })} />
      <TextArea label="Aturan dari etiket" value={form.instructions} problem={problems.plain_indonesian_instructions} maxLength={400} placeholder="3 kali sehari 1 tablet sesudah makan" onChange={(event) => change({ instructions: event.target.value })} />
      <TextArea label="Pantangan makanan atau minuman" rows={2} value={form.warnings} problem={problems.food_warnings} placeholder="Beri jeda 2 jam dari susu" hint="Satu baris untuk satu pantangan." onChange={(event) => change({ warnings: event.target.value })} />
      <Button type="submit" variant="primary" size="lg" className="w-full">{medication ? "Simpan perubahan" : `Tambahkan ke jadwal ${member.name}`}</Button>
    </form>
  );
}
