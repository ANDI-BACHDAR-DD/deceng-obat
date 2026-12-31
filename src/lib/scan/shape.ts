import { z } from "zod";
import { COLOURS, FORMS, MEAL_TIMINGS, SLOTS, UNITS, type Medication, type Slot } from "@/lib/care/types";
import { FORM_UNITS } from "@/lib/care/words";
import { isAntibiotic } from "@/lib/care/stock";

/** One medicine as it stands on a label. Null means that the label doesn't say it, or that it can't be read. Nobody fills such a gap by guessing. */
export const LabelMedicine = z.object({
  brand_name: z.string().max(80).nullable().describe("Name of the medicine as printed or written, without the strength"),
  generic_active_ingredient: z.string().max(120).nullable().describe("Active ingredient. Several are separated by ' + '"),
  strength_label: z.string().max(40).nullable().describe("Strength as printed, such as '500 mg' or '120 mg/5 ml'"),
  strength_mg: z.number().positive().nullable().describe("Milligrams in one tablet or capsule. Null for liquids"),
  dosage_form: z.enum(FORMS).nullable(),
  colour: z.enum(COLOURS).nullable().describe("Main colour of the tablet, capsule or liquid, only if it is visible in the picture"),
  second_colour: z.enum(COLOURS).nullable().describe("Colour of the other half of a capsule, only if it is visible"),
  dose_amount: z.number().positive().nullable().describe("How much to take at once, in dose_unit"),
  dose_unit: z.enum(UNITS).nullable(),
  frequency_per_day: z.number().int().min(1).max(12).nullable(),
  slots: z.array(z.enum(SLOTS)).max(4).describe("Only times of day that the label names itself. Empty otherwise"),
  only_as_needed: z.boolean().describe("True if the label says prn, bila perlu, bila demam, jika nyeri or similar, also when it names a frequency or a meal too"),
  meal_timing: z.enum(MEAL_TIMINGS).nullable().describe("PRN_AS_NEEDED whenever only_as_needed is true"),
  min_gap_hours: z.number().min(1).max(72).nullable().describe("Shortest time between two doses, if the label says 'tiap 8 jam' or similar"),
  is_antibiotic: z.boolean(),
  total_quantity: z.number().positive().nullable().describe("Number of tablets, or millilitres in the bottle"),
  plain_indonesian_instructions: z.string().max(400).describe("What the label says about taking it, as one or two complete Indonesian sentences for somebody without medical training, with Latin and abbreviations written out"),
  food_warnings: z.array(z.string().max(200)).max(5).describe("Warnings about food and drink that are printed on the label"),
});
export type LabelMedicine = z.infer<typeof LabelMedicine>;

export const LabelReading = z.object({
  is_medicine_label: z.boolean().describe("Whether the picture shows a pharmacy label or the package of a medicine"),
  medicines: z.array(LabelMedicine).max(4),
});
export type LabelReading = z.infer<typeof LabelReading>;

/** "prn", "bila perlu", "jika demam". */
export const saysAsNeeded = (text: string): boolean => /\b(?:p\.?\s?r\.?\s?n\.?|b\.?p\.?)(?![\p{L}])|\b(?:bila|jika|kalau|saat|selama)\s+(?:perlu|demam|panas|nyeri|sakit|pusing|mual|batuk|sesak|gatal)/iu.test(text);

/** "SANMOL SIRUP" as "Sanmol Sirup". Short capitals, such as CTM, are names of their own. */
const calm = (name: string): string => (/\p{Ll}/u.test(name) ? name : name.replace(/\p{L}{5,}/gu, (word) => word[0]! + word.slice(1).toLowerCase()));

const BY_FREQUENCY: Record<number, readonly Slot[]> = { 1: ["MORNING"], 2: ["MORNING", "EVENING"], 3: ["MORNING", "NOON", "EVENING"], 4: SLOTS };

/** The fields a person has to look at again before anything is saved, named as in the form. */
export type Doubt = "brand_name" | "generic_active_ingredient" | "dose_amount" | "slots" | "meal_timing" | "frequency_per_day" | "min_gap_hours" | "stock_counted";
export type Draft = Partial<Omit<Medication, "id" | "member_id" | "created_at" | "updated_at" | "stock_counted_at">>;

/** Turns a reading into the start of a form. What is missing stays empty and is named, so that it can't slip through unnoticed. */
export function toDraft(label: LabelMedicine): { draft: Draft; doubts: Doubt[] } {
  const doubts = new Set<Doubt>();
  const form = label.dosage_form ?? (label.dose_unit === "kapsul" ? "CAPSULE" : label.dose_unit === "ml" ? "SYRUP" : label.dose_unit === "tetes" ? "DROPS" : label.dose_unit === "semprot" ? "INHALER" : "TABLET");
  const unit = label.dose_unit && FORM_UNITS[form].includes(label.dose_unit) ? label.dose_unit : FORM_UNITS[form][0]!;
  // "3 dd 1 tab pc prn" names a meal and is still as needed. Planning it three times a day would be the worse mistake, so any sign of it counts.
  const needed = label.only_as_needed || label.meal_timing === "PRN_AS_NEEDED" || saysAsNeeded(label.plain_indonesian_instructions);
  const meal = needed ? "PRN_AS_NEEDED" : label.meal_timing;
  const planned = label.slots.length > 0 ? SLOTS.filter((slot) => label.slots.includes(slot)) : [...(BY_FREQUENCY[label.frequency_per_day ?? 0] ?? [])];
  if (!label.brand_name && !label.generic_active_ingredient) doubts.add("brand_name");
  if (!label.generic_active_ingredient) doubts.add("generic_active_ingredient");
  // A dose in another unit than the form knows, such as spoons of a tablet, is a misreading.
  const dose = label.dose_unit === null || label.dose_unit === unit ? label.dose_amount : null;
  if (dose === null) doubts.add("dose_amount");
  if (!needed && planned.length === 0) doubts.add("slots");
  // Five times a day and more doesn't fit into four slots.
  if (!needed && label.frequency_per_day !== null && label.frequency_per_day !== planned.length) doubts.add("slots");
  if (meal === null) doubts.add("meal_timing");
  if (needed && label.frequency_per_day === null) doubts.add("frequency_per_day");
  if (needed && label.min_gap_hours === null) doubts.add("min_gap_hours");
  if (label.total_quantity === null) doubts.add("stock_counted");
  return {
    draft: {
      brand_name: calm(label.brand_name ?? label.generic_active_ingredient ?? ""), generic_active_ingredient: calm(label.generic_active_ingredient ?? ""), strength_mg: label.strength_mg, strength_label: label.strength_label ?? "",
      dosage_form: form, colour: label.colour ?? undefined, second_colour: form === "CAPSULE" ? label.second_colour : null, dose_amount: dose ?? undefined, unit, meal_timing: meal ?? undefined, slots: needed ? [] : planned,
      frequency_per_day: label.frequency_per_day ?? undefined, min_gap_hours: label.min_gap_hours, is_antibiotic: label.is_antibiotic || isAntibiotic(`${label.generic_active_ingredient ?? ""} ${label.brand_name ?? ""}`),
      stock_counted: label.total_quantity ?? undefined, plain_indonesian_instructions: label.plain_indonesian_instructions, food_warnings: label.food_warnings,
    },
    doubts: [...doubts],
  };
}

export const DOUBT_NAMES: Record<Doubt, string> = { brand_name: "nama obat", generic_active_ingredient: "zat aktif", dose_amount: "sekali minum", slots: "waktu minum", meal_timing: "aturan makan", frequency_per_day: "batas sehari", min_gap_hours: "jeda antardosis", stock_counted: "jumlah di kemasan" };
