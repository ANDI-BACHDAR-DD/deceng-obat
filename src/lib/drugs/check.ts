import type { Medication, Member } from "@/lib/care/types";
import { SLOT_HOURS, SLOT_NAMES } from "@/lib/care/words";
import { AGE_RULES, ALLERGY_RULES, CONDITION_RULES, FOOD_RULES, PAIR_RULES, type FoodRule, type Level, type PairRule, type Who } from "./rules";
import type { SourceId } from "./sources";
import { groupsOf, substanceName, substancesIn, type SubstanceId } from "./substances";

export type Checked = Pick<Medication, "id" | "brand_name" | "generic_active_ingredient" | "slots" | "meal_timing">;
export type Person = Pick<Member, "allergies" | "conditions" | "birth_year">;

export type Finding = {
  id: string;
  kind: "DUPLICATE" | "PAIR" | "ALLERGY" | "AGE" | "CONDITION";
  /** SPACED: a pair that needs time between its doses, and has it in this schedule. */
  level: Level | "SPACED";
  title: string;
  effect: string;
  advice: string;
  /** The one or two medicines it is about. */
  medicines: readonly string[];
  source: SourceId | null;
};
export type FoodAdvice = { id: string; medicine: string; rule: FoodRule };
export type Review = {
  findings: Finding[];
  food: FoodAdvice[];
  /** Medicines with no ingredient that the rules know. Nothing can be said about them, and that has to be visible. */
  unknown: string[];
};

const matches = (id: SubstanceId, who: readonly Who[]): boolean => who.some((one) => (one.startsWith("#") ? groupsOf(id).some((group) => `#${group}` === one) : one === id));
const RANK = { SEVERE: 0, MODERATE: 1, SPACED: 2 } as const;

/** Whether the schedule keeps the hours that a rule asks for, at every dose and round the clock. As needed can fall at any time. */
export function keepsGap(a: Checked, b: Checked, gap: NonNullable<PairRule["gap"]>): boolean {
  if (a.slots.length === 0 || b.slots.length === 0) return false;
  return a.slots.every((first) =>
    b.slots.every((second) => {
      const until = (SLOT_HOURS[second] - SLOT_HOURS[first] + 24) % 24;
      return until >= gap.before && 24 - until >= gap.after;
    }),
  );
}

const fill = (text: string, a: string, b = ""): string => text.replaceAll("{a}", a).replaceAll("{b}", b);
/** The brand with its ingredient behind it, unless they are the same word. */
function called(medicine: Checked, substance: SubstanceId): string {
  const name = substanceName(substance);
  return substancesIn(medicine.brand_name).includes(substance) && medicine.brand_name.toLowerCase().startsWith(name.toLowerCase().slice(0, 6)) ? medicine.brand_name : `${medicine.brand_name} (${name.toLowerCase()})`;
}

/** Everything the rules have to say about one person's medicines. It uses no network and gives the same answer every time. */
export function review(medicines: readonly Checked[], person: Person | null = null, now = new Date()): Review {
  const known = medicines.map((medicine) => ({ medicine, substances: substancesIn(medicine.generic_active_ingredient, medicine.brand_name) }));
  const findings: Finding[] = [];
  const add = (finding: Finding) => {
    if (!findings.some((old) => old.id === finding.id)) findings.push(finding);
  };

  for (const [index, first] of known.entries()) {
    for (const second of known.slice(index + 1)) {
      const pair = [first.medicine.id, second.medicine.id] as const;
      for (const substance of first.substances) {
        if (!second.substances.includes(substance)) continue;
        const name = substanceName(substance);
        const mild = groupsOf(substance).some((group) => group === "supplement" || group === "cation");
        add({
          id: `double:${substance}:${pair.join(":")}`, kind: "DUPLICATE", level: mild ? "MODERATE" : "SEVERE", medicines: pair, source: substance === "paracetamol" ? "paracetamol" : null,
          title: `${name} dobel`,
          effect: `${first.medicine.brand_name} dan ${second.medicine.brand_name} sama-sama berisi ${name.toLowerCase()}.${substance === "paracetamol" ? " Bersama-sama, dosisnya bisa merusak hati." : mild ? "" : " Diminum bersama, dosisnya bisa berlebihan."}`,
          advice: mild ? "Pilih salah satu, atau jumlahkan dosisnya bersama apoteker." : "Minum salah satu saja. Kalau keduanya dari dokter yang berbeda, tanyakan dulu.",
        });
      }
      // The first rule that fits a pair of substances speaks for it: the list goes from special to general.
      for (const one of first.substances) {
        for (const other of second.substances) {
          if (one === other) continue;
          const rule = PAIR_RULES.find((entry) => (matches(one, entry.a) && matches(other, entry.b)) || (matches(other, entry.a) && matches(one, entry.b)));
          if (!rule) continue;
          const straight = matches(one, rule.a) && matches(other, rule.b);
          const [a, b] = straight ? [first.medicine, second.medicine] : [second.medicine, first.medicine];
          const [aName, bName] = straight ? [called(a, one), called(b, other)] : [called(a, other), called(b, one)];
          const spaced = rule.gap !== undefined && keepsGap(a, b, rule.gap);
          const shared = rule.gap ? a.slots.filter((slot) => b.slots.includes(slot)) : [];
          add({
            id: `${rule.id}:${pair.join(":")}`, kind: "PAIR", level: spaced ? "SPACED" : rule.level, medicines: pair, source: rule.source,
            title: `${a.brand_name} dan ${b.brand_name}`,
            effect: fill(rule.effect, aName, bName),
            advice: spaced ? `Jadwalnya sudah memberi jeda yang cukup. Pertahankan. ${fill(rule.advice, a.brand_name, b.brand_name)}` : `${fill(rule.advice, a.brand_name, b.brand_name)}${shared.length > 0 ? ` Sekarang keduanya dijadwalkan ${shared.map((slot) => SLOT_NAMES[slot].toLowerCase()).join(" dan ")}.` : ""}`,
          });
        }
      }
    }
  }

  if (person) {
    // Born in 2020 and asked in 2026: five or six years old. The rules get the five.
    const youngest = person.birth_year === null ? null : now.getFullYear() - person.birth_year - 1;
    for (const { medicine, substances } of known) {
      const text = `${medicine.brand_name} ${medicine.generic_active_ingredient}`.toLowerCase();
      const own: Omit<Finding, "id" | "medicines">[] = [];
      for (const allergy of person.allergies) {
        const rules = ALLERGY_RULES.filter((rule) => rule.allergy.test(allergy));
        for (const rule of rules) {
          const substance = substances.find((id) => matches(id, rule.who));
          if (substance) own.push({ kind: "ALLERGY", level: rule.level, title: `Alergi ${allergy}`, effect: fill(rule.effect, called(medicine, substance)), advice: rule.advice, source: rule.source });
        }
        // The very same name, for allergies that no rule is about.
        const same = substancesIn(allergy).some((id) => substances.includes(id)) || (allergy.trim().length > 3 && text.includes(allergy.trim().toLowerCase()));
        if (same && !own.some((finding) => finding.level === "SEVERE")) own.push({ kind: "ALLERGY", level: "SEVERE", title: `Alergi ${allergy}`, effect: `${medicine.brand_name} mengandung zat yang tercatat sebagai alergi.`, advice: "Jangan diminum. Hubungi dokter atau apoteker untuk pengganti.", source: null });
      }
      for (const rule of AGE_RULES) {
        const substance = substances.find((id) => matches(id, rule.who));
        if (substance && youngest !== null && youngest < rule.under) own.push({ kind: "AGE", level: rule.level, title: `${medicine.brand_name} untuk umur ini`, effect: rule.effect, advice: rule.advice, source: rule.source });
      }
      for (const rule of CONDITION_RULES) {
        const condition = person.conditions.find((entry) => rule.condition.test(entry));
        const substance = substances.find((id) => matches(id, rule.who));
        if (condition && substance) own.push({ kind: "CONDITION", level: rule.level, title: `${medicine.brand_name} dan ${condition.toLowerCase()}`, effect: fill(rule.effect, called(medicine, substance)), advice: rule.advice, source: rule.source });
      }
      for (const [index, finding] of own.entries()) add({ ...finding, id: `${finding.kind}:${medicine.id}:${index}`, medicines: [medicine.id] });
    }
  }

  const food = known.flatMap(({ medicine, substances }) => FOOD_RULES.filter((rule) => substances.some((id) => matches(id, rule.who))).map((rule) => ({ id: `${medicine.id}:${rule.name}`, medicine: medicine.id, rule })));
  return {
    findings: findings.sort((a, b) => RANK[a.level] - RANK[b.level] || Number(a.kind !== "ALLERGY") - Number(b.kind !== "ALLERGY")),
    food,
    unknown: known.filter(({ substances }) => substances.length === 0).map(({ medicine }) => medicine.id),
  };
}

/** What a new medicine would add to the ones that are already there. */
export function reviewNew(medicine: Checked, others: readonly Checked[], person: Person | null, now = new Date()): Finding[] {
  return review([...others.filter((other) => other.id !== medicine.id), medicine], person, now).findings.filter((finding) => finding.medicines.includes(medicine.id));
}
