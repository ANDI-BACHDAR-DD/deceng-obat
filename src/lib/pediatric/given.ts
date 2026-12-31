import type { DoseLog, Medication } from "@/lib/care/types";
import { substancesIn } from "@/lib/drugs/substances";
import { RULES, type Drug } from "./dose";

const HOUR = 3_600_000;
const SUBSTANCE = { PARACETAMOL: "paracetamol", IBUPROFEN: "ibuprofen" } as const;

export const contains = (medication: Pick<Medication, "brand_name" | "generic_active_ingredient">, drug: Drug): boolean => substancesIn(medication.generic_active_ingredient, medication.brand_name).includes(SUBSTANCE[drug]);

export type Given = { times: number; last: Date | null; next: Date | null };
/** What the child already had of this substance in 24 hours, from any bottle, and when the next dose is allowed. */
export function givenOf(drug: Drug, medications: readonly Medication[], logs: readonly DoseLog[], now: Date): Given {
  const rule = RULES[drug];
  const same = new Set(medications.filter((row) => contains(row, drug)).map((row) => row.id));
  const taken = logs.filter((log) => same.has(log.medication_id)).map((log) => Date.parse(log.taken_at)).filter((time) => time > now.getTime() - 24 * HOUR && time <= now.getTime()).sort((a, b) => a - b);
  const last = taken.at(-1);
  if (last === undefined) return { times: 0, last: null, next: null };
  const full = taken.length >= rule.times ? taken[taken.length - rule.times]! + 24 * HOUR : 0;
  const next = Math.max(last + rule.gap * HOUR, full);
  return { times: taken.length, last: new Date(last), next: next > now.getTime() ? new Date(next) : null };
}
