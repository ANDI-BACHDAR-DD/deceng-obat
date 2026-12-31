"use client";

import { Check } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { isActive } from "@/lib/care/schedule";
import { remainingOf, isAntibiotic } from "@/lib/care/stock";
import { COLOURS, FORMS, MEAL_TIMINGS, medicationSchema, SLOTS, type Colour, type DosageForm, type DoseLog, type MealTiming, type Medication, type Member, type Slot, type Unit } from "@/lib/care/types";
import { COLOUR_NAMES, FORM_NAMES, FORM_UNITS, formatNumber, MEAL_NAMES, parseNumber, SLOT_NAMES, slotClock } from "@/lib/care/words";
import { reviewNew } from "@/lib/drugs/check";
import { weightCheck } from "@/lib/pediatric/check";
import type { Doubt, Draft } from "@/lib/scan/shape";
import { FindingLines } from "@/components/check/finding";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";
import { Allergies } from "./facts";
import { problemsOf, without } from "./member-form";
import { PillArt, swatch } from "./pill-art";

const PATHS: Record<string, string> = { brand: "brand_name", ingredient: "generic_active_ingredient", strength: "strength_label", amount: "dose_amount", most: "frequency_per_day", meal: "meal_timing", gap: "min_gap_hours", slots: "slots", left: "stock_counted", instructions: "plain_indonesian_instructions", warnings: "food_warnings" };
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

/** What a scanner read, or what the syrup page worked out. Fields that nobody knows yet stay empty and are marked until somebody fills them in. */
export type Reading = { draft: Draft; doubts: readonly Doubt[]; id?: string; from: "SCAN" | "SYRUP" };

export function MedicationForm({ member, medication, reading, logs, onDone }: { member: Member; medication?: Medication; reading?: Reading; logs: DoseLog[]; onDone: () => void }) {
  const save = useCare((state) => state.saveMedication);
  const medications = useCare((state) => state.medications);
  const [doubts, setDoubts] = useState<readonly Doubt[]>(reading?.doubts ?? []);
  const [form, setForm] = useState(() => {
    const from: Draft | undefined = medication ?? reading?.draft;
    // A form without any source starts with the most common answers. After a scan, a gap stays a gap.
    const text = (value: number | null | undefined, common: string) => (value === null || value === undefined ? (from ? "" : common) : formatNumber(value).replace(/\./g, ""));
    const left = medication ? text(remainingOf(medication, logs), "") : text(reading?.draft.stock_counted, "");
    const shape: DosageForm = from?.dosage_form ?? "TABLET";
    const needed = from?.meal_timing === "PRN_AS_NEEDED";
    const meal: MealTiming | "" = needed ? "AFTER_MEAL" : (from?.meal_timing ?? (from ? "" : "AFTER_MEAL"));
    return {
      brand: from?.brand_name ?? "", ingredient: from?.generic_active_ingredient ?? "", strength: from?.strength_label ?? "",
      shape, colour: from?.colour ?? (from ? START[shape] : ("white" as Colour)), second: from?.second_colour ?? ("white" as Colour),
      amount: text(from?.dose_amount, "1"), unit: from?.unit ?? ("tablet" as Unit), needed, meal,
      slots: from?.slots ?? (["MORNING", "NOON", "EVENING"] as Slot[]), most: needed ? text(from?.frequency_per_day, "3") : "3", gap: needed ? text(from?.min_gap_hours, "6") : "6",
      left, leftBefore: left, antibiotic: from?.is_antibiotic ?? false, antibioticTouched: from !== undefined,
      instructions: from?.plain_indonesian_instructions ?? "", warnings: from?.food_warnings?.join("\n") ?? "",
    };
  });
  const [problems, setProblems] = useState<Record<string, string>>({});
  const change = (part: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...part }));
    const names = Object.keys(part).map((key) => PATHS[key]);
    setProblems((old) => without(old, names));
    setDoubts((old) => old.filter((name) => !names.includes(name)));
  };
  const unread = (name: Doubt) => (doubts.includes(name) ? (reading?.from === "SYRUP" ? "Isi dari kemasannya." : "Tidak terbaca di etiket. Isi dari kemasannya.") : undefined);
  const look = { dosage_form: form.shape, colour: form.colour, second_colour: form.shape === "CAPSULE" ? form.second : null };
  // Whoever hasn't touched the switch gets the answer that follows from the active ingredient.
  const antibiotic = form.antibioticTouched ? form.antibiotic : isAntibiotic(`${form.ingredient} ${form.brand}`);

  // Checked with every letter, so that a clash shows before the medicine is in the schedule.
  const findings = useMemo(() => {
    const others = medications.filter((row) => row.member_id === member.id && isActive(row));
    const own = { id: medication?.id ?? "new", brand_name: form.brand.trim(), generic_active_ingredient: form.ingredient, slots: form.needed ? [] : form.slots, meal_timing: form.needed ? ("PRN_AS_NEEDED" as const) : form.meal || ("ANYTIME" as const) };
    return own.brand_name.length + own.generic_active_ingredient.length < 3 ? [] : reviewNew(own.brand_name ? own : { ...own, brand_name: form.ingredient }, others, member).filter((finding) => finding.level !== "SPACED");
  }, [medications, medication, member, form.brand, form.ingredient, form.needed, form.slots, form.meal]);

  const weighed = weightCheck({ member, ingredient: `${form.ingredient} ${form.brand}`, strengthLabel: form.strength, unit: form.unit, amount: parseNumber(form.amount) }, new Date());
  const severe = weighed?.level === "SEVERE" || findings.some((finding) => finding.level === "SEVERE");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const stamp = new Date().toISOString();
    const left = parseNumber(form.left);
    const counted = !medication || form.left !== form.leftBefore;
    const slots = form.needed ? [] : SLOTS.filter((slot) => form.slots.includes(slot));
    const result = medicationSchema.safeParse({
      id: medication?.id ?? reading?.id ?? crypto.randomUUID(), member_id: member.id, brand_name: form.brand, generic_active_ingredient: form.ingredient, strength_mg: milligrams(form.strength), strength_label: form.strength, ...look,
      dose_amount: parseNumber(form.amount), unit: form.unit, meal_timing: form.needed ? "PRN_AS_NEEDED" : form.meal, slots,
      frequency_per_day: form.needed ? parseNumber(form.most) : Math.max(1, slots.length), min_gap_hours: form.needed ? parseNumber(form.gap) : null, is_antibiotic: antibiotic,
      total_quantity: medication ? Math.max(medication.total_quantity ?? 0, left ?? 0) || null : left || null,
      stock_counted: counted ? left : medication.stock_counted, stock_counted_at: counted ? stamp : medication.stock_counted_at,
      plain_indonesian_instructions: form.instructions, food_warnings: form.warnings.split("\n").map((line) => line.trim()).filter(Boolean),
      stopped_at: medication?.stopped_at ?? null, created_at: medication?.created_at ?? stamp, updated_at: stamp,
    });
    if (!result.success) {
      const found = problemsOf(result.error.issues);
      // Zod looks at the rules between fields only after every field is fine by itself.
      if (!form.needed && slots.length === 0) found.slots ??= "Pilih paling sedikit satu waktu minum.";
      setProblems(found.meal_timing ? { ...found, meal_timing: "Pilih salah satu." } : found);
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
        <div className="min-w-0 flex-1 space-y-2"><p className="text-note text-muted">{reading ? (reading.from === "SYRUP" ? "Takarannya dari kalkulator. Lengkapi yang kuning dari botolnya." : "Cocokkan setiap baris dengan etiketnya. Yang kuning belum terbaca.") : "Salin dari etiket. Samakan bentuk dan warnanya supaya mudah dikenali."}</p><Allergies names={member.allergies} /></div>
      </div>
      <div className="space-y-5">
        <Field label="Nama di kemasan" placeholder="Sanmol" value={form.brand} problem={problems.brand_name} flag={unread("brand_name")} autoComplete="off" onChange={(event) => change({ brand: event.target.value })} />
        <Field label="Zat aktif" placeholder="Paracetamol" value={form.ingredient} problem={problems.generic_active_ingredient} flag={unread("generic_active_ingredient")} autoComplete="off" onChange={(event) => change({ ingredient: event.target.value })} />
        <Field label="Kekuatan" placeholder="500 mg atau 120 mg/5 ml" value={form.strength} problem={problems.strength_label} autoComplete="off" onChange={(event) => change({ strength: event.target.value })} />
      </div>
      <Segmented label="Bentuk" columns={3} value={form.shape} onChange={(shape) => change({ shape, unit: FORM_UNITS[shape][0]!, colour: START[shape], ...(shape === "SYRUP" && form.amount === "1" ? { amount: "5" } : {}) })} options={FORMS.map((value) => ({ value, label: FORM_NAMES[value] }))} />
      <Colours label={form.shape === "CAPSULE" ? "Warna separuh pertama" : "Warna"} value={form.colour} onChange={(colour) => change({ colour })} />
      {form.shape === "CAPSULE" ? <Colours label="Warna separuh kedua" value={form.second} onChange={(second) => change({ second })} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sekali minum" inputMode="decimal" value={form.amount} problem={problems.dose_amount} flag={unread("dose_amount")} hint={SPOONS[form.shape]} onChange={(event) => change({ amount: event.target.value })} />
        <Select label="Satuan" value={form.unit} onChange={(event) => change({ unit: event.target.value as Unit })} options={FORM_UNITS[form.shape].map((value) => ({ value, label: value }))} />
      </div>

      <Segmented label="Kapan diminum" value={form.needed ? "needed" : "planned"} onChange={(value) => change({ needed: value === "needed" })} options={[{ value: "planned", label: "Terjadwal" }, { value: "needed", label: "Bila perlu" }]} />
      {form.needed ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Paling banyak sehari" inputMode="numeric" value={form.most} problem={problems.frequency_per_day} flag={unread("frequency_per_day")} onChange={(event) => change({ most: event.target.value })} />
          <Field label="Jeda (jam)" inputMode="decimal" value={form.gap} problem={problems.min_gap_hours} flag={unread("min_gap_hours")} hint="Paling pendek di antara dua dosis." onChange={(event) => change({ gap: event.target.value })} />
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
            {unread("slots") && !problems.slots ? <p className="mt-2 text-note font-medium text-amber-ink">Waktunya tidak jelas di etiket. Pilih yang benar.</p> : null}
            {problems.slots ? <p role="alert" className="mt-2 text-note font-medium text-coral-ink">{problems.slots}</p> : null}
          </fieldset>
          <Select label="Dengan makanan" value={form.meal} problem={problems.meal_timing} flag={unread("meal_timing")} onChange={(event) => change({ meal: event.target.value as MealTiming })} options={[...(form.meal === "" ? [{ value: "", label: "Belum dipilih" }] : []), ...MEAL_TIMINGS.filter((value) => value !== "PRN_AS_NEEDED").map((value) => ({ value, label: MEAL_NAMES[value] }))]} />
        </>
      )}

      <Field label={medication ? `Sisa sekarang (${form.unit})` : `Jumlah di kemasan (${form.unit})`} inputMode="decimal" value={form.left} problem={problems.stock_counted} flag={unread("stock_counted")} hint="Berkurang sendiri setiap kali satu dosis dicatat." onChange={(event) => change({ left: event.target.value })} />
      <SwitchField label="Antibiotik, wajib dihabiskan" hint={!form.antibioticTouched && antibiotic ? "Dikenali dari zat aktifnya." : "Jadwalnya menghitung mundur sampai butir terakhir."} checked={antibiotic} onChange={(value) => change({ antibiotic: value, antibioticTouched: true })} />
      <TextArea label="Aturan dari etiket" value={form.instructions} problem={problems.plain_indonesian_instructions} maxLength={400} placeholder="3 kali sehari 1 tablet sesudah makan" onChange={(event) => change({ instructions: event.target.value })} />
      <TextArea label="Pantangan makanan atau minuman" rows={2} value={form.warnings} problem={problems.food_warnings} placeholder="Beri jeda 2 jam dari susu" hint="Satu baris untuk satu pantangan." onChange={(event) => change({ warnings: event.target.value })} />
      {findings.length > 0 || weighed ? <div role="status" className="space-y-2"><p className="text-body font-bold">Sebelum disimpan, baca ini dulu</p><FindingLines findings={weighed ? [weighed, ...findings] : findings} /></div> : null}
      <Button type="submit" variant={severe ? "secondary" : "primary"} size="lg" className="w-full">{medication ? "Simpan perubahan" : `${severe ? "Tetap tambahkan" : "Tambahkan"} ke jadwal ${member.name}`}</Button>
    </form>
  );
}
