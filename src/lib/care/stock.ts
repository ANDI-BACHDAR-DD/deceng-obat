import type { DoseLog, Medication } from "./types";

/** What is left: the last count, minus every dose taken since. Undoing a dose therefore puts it back by itself. */
export function remainingOf(medication: Medication, logs: readonly DoseLog[]): number {
  const counted = Date.parse(medication.stock_counted_at);
  let left = medication.stock_counted;
  for (const log of logs) if (log.medication_id === medication.id && Date.parse(log.taken_at) > counted) left -= log.amount;
  // Rounded, because 60 - 7.5 - 2.4 is not exact in binary.
  return Math.max(0, Math.round(left * 100) / 100);
}

export const LOW_STOCK_DAYS = 2;

export type Stock = {
  left: number;
  doses: number;
  /** Whole days that the rest covers. Null for a medicine as needed, because nobody knows how often that is. */
  days: number | null;
  level: "EMPTY" | "LOW" | "ENOUGH";
};

export function stockOf(medication: Medication, logs: readonly DoseLog[]): Stock {
  const left = remainingOf(medication, logs);
  const doses = Math.floor(left / medication.dose_amount + 1e-9);
  const days = medication.meal_timing === "PRN_AS_NEEDED" || medication.slots.length === 0 ? null : Math.floor(doses / medication.slots.length);
  const low = days === null ? doses <= LOW_STOCK_DAYS : doses <= LOW_STOCK_DAYS * medication.slots.length;
  return { left, doses, days, level: doses === 0 ? "EMPTY" : low ? "LOW" : "ENOUGH" };
}

// Name stems, because labels write them in Indonesian, in English and with salts: amoksisilin, amoxicillin trihydrate.
const ANTIBIOTICS = [
  "amoxicil", "amoksisil", "ampicil", "ampisil", "cloxacil", "kloksasil", "clavulan", "klavulan", "penicil", "penisil",
  "cefixim", "sefiksim", "cefadroxil", "sefadroksil", "cephalex", "cefalex", "sefaleks", "cefurox", "sefuroks", "cefpodox", "cefdinir", "ceftriax", "seftriak", "cefotax", "sefotak",
  "ciprofl", "siprofl", "levofl", "ofloxa", "ofloksa", "moxifl", "moksifl",
  "azithrom", "azitrom", "erythrom", "eritrom", "clarithrom", "klaritrom", "clindam", "klindam", "lincom", "linkom", "spiram",
  "doxycyc", "doksisik", "tetracyc", "tetrasik", "minocyc", "cotrimox", "kotrimok", "sulfameth", "sulfametoks", "trimethoprim", "trimetoprim",
  "metronidaz", "chloramphen", "kloramfen", "thiamphen", "tiamfen", "fosfom", "nitrofur", "rifamp", "isoniazid",
] as const;

export function isAntibiotic(ingredient: string): boolean {
  const plain = ingredient.toLowerCase();
  return ANTIBIOTICS.some((stem) => plain.includes(stem));
}
