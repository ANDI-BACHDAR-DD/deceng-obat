import type { SourceId } from "@/lib/drugs/sources";
import { formatNumber } from "@/lib/care/words";

/**
 * How many millilitres of a fever syrup a child may have, from the weight and the number on the bottle.
 * Only the two medicines that are sold for this without a prescription. Where labels differ, the stricter limit counts.
 */
export type Drug = "PARACETAMOL" | "IBUPROFEN";
export type Age = "UNDER_3_MONTHS" | "3_TO_5_MONTHS" | "6_TO_11_MONTHS" | "FROM_1_YEAR";
export type Concern = "DENGUE" | "CHICKENPOX" | "DEHYDRATED" | "ASTHMA" | "LIVER";
/** Milligrams in so many millilitres, as on the bottle: 120 mg in 5 ml. */
export type Strength = { mg: number; ml: number };

type Rule = {
  name: string;
  /** Milligrams per kilogram for one dose. */
  low: number;
  high: number;
  /** No single dose above this, however heavy the child is. */
  topDose: number;
  times: number;
  /** Hours that have to pass at least, and the usual advice. */
  gap: number;
  usualGap: string;
  leastKg: number;
  ages: readonly Age[];
  /** Milligrams in one millilitre that syrups and drops really have. Anything else is a slip of the finger. */
  plausible: readonly [number, number];
  strengths: readonly { value: Strength; name: string }[];
  concerns: readonly Concern[];
  sources: readonly SourceId[];
};

export const MOST_KG = 44;
export const RULES: Record<Drug, Rule> = {
  PARACETAMOL: {
    name: "Paracetamol", low: 10, high: 15, topDose: 500, times: 4, gap: 4, usualGap: "4 sampai 6 jam", leastKg: 4,
    ages: ["3_TO_5_MONTHS", "6_TO_11_MONTHS", "FROM_1_YEAR"], plausible: [20, 100],
    strengths: [
      { value: { mg: 120, ml: 5 }, name: "Sirup 120 mg/5 ml" },
      { value: { mg: 160, ml: 5 }, name: "Sirup 160 mg/5 ml" },
      { value: { mg: 250, ml: 5 }, name: "Forte 250 mg/5 ml" },
      { value: { mg: 100, ml: 1 }, name: "Tetes 100 mg/ml" },
    ],
    concerns: ["LIVER"], sources: ["childParacetamol", "childDoses"],
  },
  // 10 mg/kg three times is the 30 mg/kg a day of European labels. The Indonesian label starts at 7 kg, SickKids at 6 months.
  IBUPROFEN: {
    name: "Ibuprofen", low: 5, high: 10, topDose: 300, times: 3, gap: 6, usualGap: "6 sampai 8 jam", leastKg: 7,
    ages: ["6_TO_11_MONTHS", "FROM_1_YEAR"], plausible: [20, 40],
    strengths: [
      { value: { mg: 100, ml: 5 }, name: "Sirup 100 mg/5 ml" },
      { value: { mg: 200, ml: 5 }, name: "Forte 200 mg/5 ml" },
    ],
    concerns: ["DENGUE", "CHICKENPOX", "DEHYDRATED", "ASTHMA"], sources: ["childIbuprofen", "childDoses", "childIbuprofenLocal"],
  },
};
export const DRUGS = Object.keys(RULES) as Drug[];

export const AGE_NAMES: Record<Age, string> = { UNDER_3_MONTHS: "Di bawah 3 bulan", "3_TO_5_MONTHS": "3 sampai 5 bulan", "6_TO_11_MONTHS": "6 sampai 11 bulan", FROM_1_YEAR: "1 tahun ke atas" };
export const AGES = Object.keys(AGE_NAMES) as Age[];

export const CONCERNS: Record<Concern, { ask: string; why: string; source: SourceId }> = {
  DENGUE: { ask: "Mungkin demam berdarah, atau belum tahu sebab demamnya", why: "Pada demam berdarah, ibuprofen membuat perdarahan lebih mudah terjadi. Selama sebabnya belum jelas, pakai paracetamol.", source: "dengue" },
  CHICKENPOX: { ask: "Sedang cacar air", why: "Ibuprofen tidak dianjurkan saat cacar air. Pakai paracetamol.", source: "childSafety" },
  DEHYDRATED: { ask: "Muntah, diare, atau kurang minum", why: "Saat kurang cairan, ibuprofen bisa merusak ginjal. Pakai paracetamol, dan beri minum sedikit demi sedikit.", source: "childSafety" },
  ASTHMA: { ask: "Punya asma", why: "Ibuprofen bisa memicu sesak pada sebagian anak dengan asma. Tanyakan dokter atau apoteker dulu.", source: "childSafety" },
  LIVER: { ask: "Punya penyakit hati", why: "Paracetamol diolah di hati. Tanyakan dokter dulu berapa yang boleh.", source: "childSafety" },
};

export type Question = { drug: Drug; kg: number; age: Age; strength: Strength; concerns: readonly Concern[] };
export type Range = {
  ok: true;
  /** What a syringe or spoon can measure, always inside the limits: the lower end rounded up, the upper end rounded down. */
  lowMl: number;
  highMl: number;
  step: number;
  /** An amount in the lower half of the range that a 5 ml spoon with its half marks measures, if there is one. */
  spoonMl: number | null;
  mgPerMl: number;
  times: number;
  gap: number;
  dayMl: number;
};
export type No = { ok: false; urgent: boolean; title: string; advice: string; source: SourceId };

const STEPS = [0.5, 0.1, 0.05] as const;
// Decimal numbers aren't exact: 0.1 + 0.2 is more than 0.3. Without this margin, 7.5 ml would sometimes become 8.
const TINY = 1e-6;
const up = (value: number, step: number) => tidy(Math.ceil(value / step - TINY) * step);
const down = (value: number, step: number) => tidy(Math.floor(value / step + TINY) * step);
const tidy = (value: number) => Math.round(value * 100) / 100;

export function doseRange({ drug, kg, age, strength, concerns }: Question): Range | No {
  const rule = RULES[drug];
  if (age === "UNDER_3_MONTHS") return { ok: false, urgent: true, title: "Bawa ke dokter sekarang", advice: "Bayi di bawah 3 bulan dengan suhu 38 derajat atau lebih harus segera diperiksa, walaupun tampak baik-baik saja. Jangan beri obat penurun panas sendiri.", source: "childFever" };
  if (!rule.ages.includes(age)) return { ok: false, urgent: false, title: `${rule.name} belum untuk umur ini`, advice: "Untuk bayi di bawah 6 bulan, ibuprofen hanya dengan anjuran dokter. Paracetamol bisa dipakai mulai 3 bulan.", source: "childDoses" };
  const concern = rule.concerns.find((entry) => concerns.includes(entry));
  if (concern) return { ok: false, urgent: false, title: `Jangan ${rule.name.toLowerCase()} dulu`, advice: CONCERNS[concern].why, source: CONCERNS[concern].source };
  if (kg < rule.leastKg) return { ok: false, urgent: false, title: "Terlalu ringan untuk dihitung sendiri", advice: `Untuk anak di bawah ${formatNumber(rule.leastKg)} kg, dosis ${rule.name.toLowerCase()} ditentukan dokter.`, source: drug === "IBUPROFEN" ? "childIbuprofenLocal" : "childParacetamol" };
  if (kg > MOST_KG) return { ok: false, urgent: false, title: "Pakai aturan dewasa di kemasan", advice: `Di atas ${MOST_KG} kg, hitungan per kilogram tidak berlaku lagi. Ikuti aturan dewasa di kemasan, atau tanyakan apoteker.`, source: "childDoses" };

  const mgPerMl = strength.mg / strength.ml;
  const least = (rule.low * kg) / mgPerMl;
  const most = Math.min(rule.high * kg, rule.topDose) / mgPerMl;
  // Half millilitres where the range has room for them. Drops and babies need finer marks.
  const step = STEPS.find((size) => (size < 0.5 || most >= 3) && up(least, size) <= down(most, size)) ?? STEPS[2];
  const lowMl = up(least, step);
  const highMl = down(most, step);
  const spoon = up(least, 2.5);
  // The smallest dose that works is the aim, so a round number near the upper end is no reason to give more.
  return { ok: true, lowMl, highMl, step, spoonMl: spoon <= (lowMl + highMl) / 2 + TINY ? spoon : null, mgPerMl, times: rule.times, gap: rule.gap, dayMl: tidy(highMl * rule.times) };
}

/** Where an amount lies, for example the one on the label. */
export function judge(ml: number, range: Range): "LOW" | "OK" | "HIGH" {
  return ml > range.highMl + TINY ? "HIGH" : ml < range.lowMl - TINY ? "LOW" : "OK";
}

export const isPlausible = (drug: Drug, { mg, ml }: Strength): boolean => mg > 0 && ml > 0 && mg / ml >= RULES[drug].plausible[0] - TINY && mg / ml <= RULES[drug].plausible[1] + TINY;

/** "120 mg/5 ml", "120mg / 5 mL", "100 mg/ml". */
export function strengthOf(label: string): Strength | null {
  const found = /([\d.,]+)\s*mg\s*(?:\/|per)\s*([\d.,]+)?\s*ml/i.exec(label);
  if (!found) return null;
  const read = (text: string) => Number(text.replace(",", "."));
  const mg = read(found[1]!);
  const ml = found[2] ? read(found[2]) : 1;
  return mg > 0 && ml > 0 ? { mg, ml } : null;
}

/** Ages from years of birth are uncertain by a year. Whoever could be a baby gets no guess, so that the page has to ask. */
export const ageFrom = (birthYear: number | null, now: Date): Age | null => (birthYear !== null && now.getFullYear() - birthYear >= 2 ? "FROM_1_YEAR" : null);

/** A weight that is far from what children of this age weigh is more often a slip of the finger than a child. Twice the age plus eight is the usual estimate. */
export function isOddWeight(kg: number, birthYear: number | null, now: Date): boolean {
  if (birthYear === null) return false;
  const years = now.getFullYear() - birthYear;
  if (years < 1 || years > 12) return false;
  const usual = 2 * years + 8;
  return kg > usual * 2 || kg < usual * 0.5;
}
