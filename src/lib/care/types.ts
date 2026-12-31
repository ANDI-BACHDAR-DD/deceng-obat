import { z } from "zod";

export const SLOTS = ["MORNING", "NOON", "EVENING", "BEDTIME"] as const;
export type Slot = (typeof SLOTS)[number];

export const FORMS = ["TABLET", "CAPSULE", "SYRUP", "DROPS", "INHALER"] as const;
export type DosageForm = (typeof FORMS)[number];

export const MEAL_TIMINGS = ["BEFORE_MEAL", "WITH_MEAL", "AFTER_MEAL", "ANYTIME", "PRN_AS_NEEDED"] as const;
export type MealTiming = (typeof MEAL_TIMINGS)[number];

export const UNITS = ["tablet", "kapsul", "ml", "tetes", "semprot"] as const;
export type Unit = (typeof UNITS)[number];

export const RELATIONS = ["SELF", "FATHER", "MOTHER", "SPOUSE", "CHILD", "OTHER"] as const;
export type Relation = (typeof RELATIONS)[number];

export const COLOURS = ["white", "yellow", "orange", "red", "pink", "purple", "blue", "green", "brown", "black"] as const;
export type Colour = (typeof COLOURS)[number];

export const BLOOD_TYPES = ["A", "B", "AB", "O"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

const text = (longest: number) => z.string().trim().max(longest, `Paling banyak ${longest} huruf.`);
const amount = z.number("Isi dengan angka.").positive("Harus lebih dari 0.").max(100_000, "Angkanya terlalu besar.");

export const memberSchema = z.object({
  id: z.uuid(),
  relation: z.enum(RELATIONS),
  name: text(60).min(1, "Isi namanya dulu."),
  birth_year: z.number("Isi dengan tahun, misalnya 1958.").int("Isi dengan tahun, misalnya 1958.").min(1900, "Tahunnya terlalu lama.").max(2100, "Tahunnya belum tiba.").nullable(),
  weight_kg: z.number("Isi dengan angka.").min(1, "Paling ringan 1 kg.").max(300, "Paling berat 300 kg.").nullable(),
  blood_type: z.enum(BLOOD_TYPES).nullable(),
  allergies: z.array(text(60).min(1)).max(20),
  conditions: z.array(text(60).min(1)).max(20),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export type Member = z.infer<typeof memberSchema>;

export const medicationSchema = z
  .object({
    id: z.uuid(),
    member_id: z.uuid(),
    brand_name: text(80).min(1, "Isi nama obatnya dulu."),
    generic_active_ingredient: text(120).min(1, "Isi zat aktifnya. Biasanya tertulis kecil di bawah merek."),
    strength_mg: z.number().positive().nullable(),
    /** As printed, for example "500 mg", "120 mg/5 ml" or "1.000 IU". */
    strength_label: text(40),
    dosage_form: z.enum(FORMS),
    /** What it looks like. The second colour is for capsules with two halves. */
    colour: z.enum(COLOURS),
    second_colour: z.enum(COLOURS).nullable(),
    dose_amount: amount,
    unit: z.enum(UNITS),
    meal_timing: z.enum(MEAL_TIMINGS),
    /** Empty for a medicine that is taken as needed. */
    slots: z.array(z.enum(SLOTS)).max(4),
    /** How often a day. For a medicine as needed, the most in 24 hours. */
    frequency_per_day: z.number("Isi dengan angka.").int("Isi dengan angka bulat.").min(1, "Paling sedikit 1.").max(12, "Paling banyak 12."),
    min_gap_hours: z.number("Isi dengan angka.").min(1, "Paling sedikit 1 jam.").max(72, "Paling banyak 72 jam.").nullable(),
    is_antibiotic: z.boolean(),
    total_quantity: amount.nullable(),
    /** How much was there when somebody last counted. What is left follows from this and from the doses taken since. */
    stock_counted: z.number("Isi dengan angka.").min(0, "Tidak bisa kurang dari 0.").max(100_000, "Angkanya terlalu besar."),
    stock_counted_at: z.iso.datetime(),
    plain_indonesian_instructions: text(400),
    food_warnings: z.array(text(200).min(1)).max(8),
    stopped_at: z.iso.datetime().nullable(),
    created_at: z.iso.datetime(),
    updated_at: z.iso.datetime(),
  })
  .refine((value) => value.meal_timing === "PRN_AS_NEEDED" || value.slots.length > 0, { path: ["slots"], message: "Pilih paling sedikit satu waktu minum." })
  .refine((value) => value.meal_timing !== "PRN_AS_NEEDED" || value.min_gap_hours !== null, { path: ["min_gap_hours"], message: "Isi jeda paling pendek di antara dua dosis." });
export type Medication = z.infer<typeof medicationSchema>;

export type DoseLog = {
  id: string;
  member_id: string;
  medication_id: string;
  /** The day it belongs to, as YYYY-MM-DD. */
  care_date: string;
  /** Null for a medicine that is taken as needed. */
  slot: Slot | null;
  amount: number;
  taken_at: string;
};

export type Family = { members: Member[]; medications: Medication[]; logs: DoseLog[] };
