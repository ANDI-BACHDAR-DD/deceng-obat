import type { Member, Unit } from "@/lib/care/types";
import { formatNumber } from "@/lib/care/words";
import type { Finding } from "@/lib/drugs/check";
import { ageFrom, doseRange, DRUGS, judge, RULES, strengthOf } from "./dose";
import { contains } from "./given";

export const isChild = (member: Pick<Member, "relation" | "birth_year">, now: Date): boolean => member.relation === "CHILD" || (member.birth_year !== null && now.getFullYear() - member.birth_year < 13);

/** Whether a fever syrup in the form fits the weight of the child. Silent as long as anything is unknown, because a guess would be worse. */
export function weightCheck({ member, ingredient, strengthLabel, unit, amount }: { member: Pick<Member, "name" | "relation" | "birth_year" | "weight_kg">; ingredient: string; strengthLabel: string; unit: Unit; amount: number | null }, now: Date): Finding | null {
  if (unit !== "ml" || !isChild(member, now) || member.weight_kg === null || amount === null || !Number.isFinite(amount)) return null;
  const drug = DRUGS.find((entry) => contains({ brand_name: "", generic_active_ingredient: ingredient }, entry));
  const strength = strengthOf(strengthLabel);
  const age = ageFrom(member.birth_year, now);
  if (!drug || !strength || !age) return null;
  const range = doseRange({ drug, kg: member.weight_kg, age, strength, concerns: [] });
  const verdict = range.ok ? judge(amount, range) : "OK";
  if (!range.ok || verdict === "OK") return null;
  const between = `Untuk ${formatNumber(member.weight_kg)} kg, rentangnya ${formatNumber(range.lowMl)} sampai ${formatNumber(range.highMl)} ml.`;
  return {
    id: "weight", kind: "AGE", medicines: [], source: RULES[drug].sources[0]!, level: verdict === "HIGH" ? "SEVERE" : "MODERATE",
    title: verdict === "HIGH" ? `${formatNumber(amount)} ml terlalu banyak untuk ${member.name}` : `${formatNumber(amount)} ml mungkin kurang untuk ${member.name}`,
    effect: between,
    advice: verdict === "HIGH" ? "Cocokkan lagi angkanya dengan etiket. Kalau etiketnya memang begitu, telepon apoteker sebelum memberikannya." : "Cocokkan dengan etiket, dan timbang lagi kalau beratnya sudah lama dicatat.",
  };
}
