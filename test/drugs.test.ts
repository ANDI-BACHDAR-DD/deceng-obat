import { describe, expect, it } from "vitest";
import { demoFamily } from "@/lib/care/demo";
import type { Slot } from "@/lib/care/types";
import { keepsGap, review, reviewNew, type Checked, type Person } from "@/lib/drugs/check";
import { asked, CHOICES, searchMedicines } from "@/lib/drugs/search";
import { AGE_RULES, ALLERGY_RULES, CONDITION_RULES, FOOD_RULES, PAIR_RULES, type Who } from "@/lib/drugs/rules";
import { SOURCES } from "@/lib/drugs/sources";
import { BRANDS, groupsOf, SUBSTANCE_IDS, SUBSTANCES, substancesIn } from "@/lib/drugs/substances";

const NOW = new Date(2026, 11, 31, 12);
const drug = (brand_name: string, generic_active_ingredient = "", slots: Slot[] = ["MORNING"]): Checked => ({ id: brand_name, brand_name, generic_active_ingredient, slots, meal_timing: slots.length ? "AFTER_MEAL" : "PRN_AS_NEEDED" });
const person = (change: Partial<Person> = {}): Person => ({ allergies: [], conditions: [], birth_year: 1980, ...change });
const found = (medicines: Checked[], who: Person | null = null) => review(medicines, who, NOW).findings.map((finding) => [finding.kind, finding.level, finding.title]);

describe("reading ingredients", () => {
  it.each([
    ["Amoksisilin trihidrat", ["amoxicillin"]],
    ["Amlodipine besilat", ["amlodipine"]],
    ["Esomeprazole", ["esomeprazole"]],
    ["Klorfeniramin maleat", ["chlorpheniramine"]],
    ["Dexchlorpheniramine", ["chlorpheniramine"]],
    ["Asam asetilsalisilat", ["aspirin"]],
    ["Aluminium hidroksida, magnesium hidroksida", ["antacid"]],
    ["Tablet besi", ["iron"]],
    ["Paracetamol 500 mg + Kafein 65 mg", ["paracetamol", "caffeine"]],
    ["Allopurinol", []],
    ["Fluoxetine", []],
  ])("%s", (text, ids) => expect(substancesIn(text).sort()).toEqual([...ids].sort()));
  it("takes the longest brand that fits, and every ingredient in it", () => {
    expect(substancesIn("Panadol")).toEqual(["paracetamol"]);
    expect(substancesIn("PANADOL extra")).toEqual(["paracetamol", "caffeine"]);
    expect(substancesIn("Procold Flu")).toEqual(expect.arrayContaining(["paracetamol", "pseudoephedrine", "chlorpheniramine"]));
  });
  it("finds every substance by its own name", () => {
    for (const id of SUBSTANCE_IDS) expect(substancesIn(SUBSTANCES[id].name), id).toContain(id);
  });
});

describe("the same ingredient twice", () => {
  it("is found behind two brands", () => {
    expect(found([drug("Sanmol"), drug("Panadol")])).toEqual([["DUPLICATE", "SEVERE", "Paracetamol dobel"]]);
    expect(found([drug("Sanmol", "Paracetamol"), drug("Procold")])).toEqual([["DUPLICATE", "SEVERE", "Paracetamol dobel"]]);
  });
  it("is milder for minerals and vitamins", () => expect(found([drug("Caltrate"), drug("Kalk", "Kalsium laktat")])).toEqual([["DUPLICATE", "MODERATE", "Kalsium dobel"]]));
});

describe("two medicines together", () => {
  it.each([
    ["Ibuprofen", "Asam Mefenamat", "SEVERE"],
    ["Ibuprofen", "Aspilets", "SEVERE"],
    ["Warfarin", "Diklofenak", "SEVERE"],
    ["Clopidogrel", "Omeprazole", "SEVERE"],
    ["Simvastatin", "Clarithromycin", "SEVERE"],
    ["Domperidone", "Erythromycin", "SEVERE"],
    ["Sildenafil", "ISDN", "SEVERE"],
    ["Captopril", "Losartan", "SEVERE"],
    ["Glimepiride", "Kotrimoksazol", "SEVERE"],
    ["Amlodipine", "Ibuprofen", "MODERATE"],
    ["Amlodipine", "Pseudoephedrine", "MODERATE"],
    ["Simvastatin", "Amlodipine", "MODERATE"],
    ["Cetirizine", "CTM", "MODERATE"],
    ["Ciprofloxacin", "Antasida", "MODERATE"],
    ["Warfarin", "Amoxicillin", "MODERATE"],
  ])("%s and %s: %s, in either order", (one, other, level) => {
    for (const pair of [[one, other], [other, one]]) expect(found(pair.map((name) => drug(name))).map((entry) => entry[1])).toEqual([level]);
  });
  it.each([["Paracetamol", "Ibuprofen"], ["Amlodipine", "Metformin"], ["Omeprazole", "Vitamin D3"], ["Amoxicillin", "Asam mefenamat"], ["Clopidogrel", "Lansoprazole"], ["Cefixime", "Antasida"]])("%s and %s raise no alarm", (one, other) => expect(found([drug(one), drug(other)])).toEqual([]));
  it("names the medicines in the sentence, whichever came first", () => {
    const [finding] = review([drug("Promag"), drug("Baquinor")]).findings;
    expect(finding!.effect).toBe("Promag (antasida) mengikat Baquinor (ciprofloxacin) di lambung. Antibiotiknya tidak terserap, dan infeksinya bisa tidak sembuh.");
    expect(finding!.advice).toContain("Minum Baquinor paling lambat 2 jam sebelum Promag, atau paling cepat 6 jam sesudahnya. Sekarang keduanya dijadwalkan pagi.");
  });
});

describe("time between doses", () => {
  const cipro = (...slots: Slot[]) => drug("Ciprofloxacin", "", slots);
  const antacid = (...slots: Slot[]) => drug("Antasida", "", slots);
  it("is enough or not, at every dose and round the clock", () => {
    const gap = { before: 2, after: 6 };
    expect(keepsGap(cipro("MORNING"), antacid("NOON"), gap)).toBe(true);
    expect(keepsGap(cipro("MORNING", "EVENING"), antacid("NOON"), gap)).toBe(true);
    // The antacid at 19:00 comes only three hours before the antibiotic at 22:00.
    expect(keepsGap(cipro("BEDTIME"), antacid("EVENING"), gap)).toBe(false);
    expect(keepsGap(cipro("MORNING", "EVENING"), antacid("MORNING"), gap)).toBe(false);
    // Bedtime to the next morning is nine hours.
    expect(keepsGap(cipro("MORNING"), antacid("BEDTIME"), gap)).toBe(true);
    expect(keepsGap(cipro("MORNING"), antacid(), gap)).toBe(false);
  });
  it("turns a warning into a pat on the back", () => {
    expect(found([cipro("MORNING", "EVENING"), antacid("NOON")])).toEqual([["PAIR", "SPACED", "Ciprofloxacin dan Antasida"]]);
    expect(found([cipro("MORNING"), antacid("MORNING")])[0]![1]).toBe("MODERATE");
  });
});

describe("the person", () => {
  it("with a penicillin allergy gets no amoxicillin, and a question about cefixime", () => {
    const allergic = person({ allergies: ["Penisilin"] });
    expect(found([drug("Amoxsan")], allergic)).toEqual([["ALLERGY", "SEVERE", "Alergi Penisilin"]]);
    expect(found([drug("Cefspan")], allergic)).toEqual([["ALLERGY", "MODERATE", "Alergi Penisilin"]]);
    expect(found([drug("Azithromycin")], allergic)).toEqual([]);
  });
  it("with an allergy that no rule is about is still protected by the name", () => {
    expect(found([drug("Zyloric", "Allopurinol")], person({ allergies: ["allopurinol"] }))).toEqual([["ALLERGY", "SEVERE", "Alergi allopurinol"]]);
    expect(found([drug("Sanmol")], person({ allergies: ["Parasetamol"] }))).toEqual([["ALLERGY", "SEVERE", "Alergi Parasetamol"]]);
  });
  it("who may be too young is warned, also when only the year is known", () => {
    expect(found([drug("Aspilets")], person({ birth_year: 2011 }))).toEqual([["AGE", "SEVERE", "Aspilets untuk umur ini"]]);
    expect(found([drug("Aspilets")], person({ birth_year: 2010 }))).toEqual([["AGE", "SEVERE", "Aspilets untuk umur ini"]]);
    expect(found([drug("Aspilets")], person({ birth_year: 2009 }))).toEqual([]);
    expect(found([drug("Actifed")], person({ birth_year: 2022 })).map((entry) => entry[1])).toEqual(["SEVERE", "MODERATE"]);
  });
  it("with high blood pressure or a sensitive stomach is warned about painkillers", () => {
    expect(found([drug("Proris")], person({ conditions: ["Hipertensi"] })).map((entry) => entry[2])).toEqual(["Proris dan hipertensi"]);
    expect(found([drug("Proris")], person({ conditions: ["Asam lambung"] })).map((entry) => entry[2])).toEqual(["Proris dan asam lambung"]);
  });
});

it("says which medicines it knows nothing about", () => expect(review([drug("Sanmol"), drug("Zyloric", "Allopurinol")]).unknown).toEqual(["Zyloric"]));

it("shows only what a new medicine adds", () => {
  const there = [drug("Ibuprofen"), drug("Asam Mefenamat")];
  expect(reviewNew(drug("Sanmol"), there, person(), NOW)).toEqual([]);
  expect(reviewNew(drug("Proris"), there, person(), NOW).map((finding) => finding.title).sort()).toEqual(["Asam Mefenamat dan Proris", "Ibuprofen dobel"].sort());
});

it("finds food and drink to look out for", () => {
  const names = (...medicines: Checked[]) => review(medicines).food.map(({ rule }) => rule.name);
  expect(names(drug("Ciprofloxacin"))).toEqual(["Susu, yogurt, dan jus berkalsium", "Kopi dan minuman berkafein"]);
  expect(names(drug("Sangobion"))).toEqual(["Teh dan kopi", "Susu, keju, dan yogurt"]);
  expect(names(drug("Amoxicillin"))).toEqual([]);
});

it("leaves the sample family in peace", () => {
  const { members, medications } = demoFamily(NOW);
  for (const member of members) {
    const result = review(medications.filter((row) => row.member_id === member.id), member, NOW);
    expect(result.findings, member.name).toEqual([]);
    expect(result.unknown, member.name).toEqual([]);
  }
});

describe("the rules themselves", () => {
  const everyone: readonly (readonly Who[])[] = [...PAIR_RULES.flatMap((rule) => [rule.a, rule.b]), ...[...FOOD_RULES, ...AGE_RULES, ...CONDITION_RULES, ...ALLERGY_RULES].map((rule) => rule.who)];
  it("speak only about substances and groups that exist", () => {
    const groups = new Set(SUBSTANCE_IDS.flatMap((id) => groupsOf(id)).map((group) => `#${group}`));
    for (const who of everyone.flat()) expect(who.startsWith("#") ? groups.has(who as `#${"nsaid"}`) : (SUBSTANCE_IDS as string[]).includes(who), who).toBe(true);
    for (const brand of BRANDS) for (const id of brand.contains) expect(SUBSTANCE_IDS).toContain(id);
  });
  it("each have their own id and a source", () => {
    expect(new Set(PAIR_RULES.map((rule) => rule.id)).size).toBe(PAIR_RULES.length);
    for (const rule of [...PAIR_RULES, ...FOOD_RULES, ...AGE_RULES, ...CONDITION_RULES]) expect(SOURCES[rule.source].url).toMatch(/^https:\/\//);
  });
});

describe("searching for a medicine", () => {
  it("puts the name before the ingredient, and finds brands by what is in them", () => {
    expect(searchMedicines("pana")[0]).toMatchObject({ name: "Panadol", ingredient: "Paracetamol" });
    expect(searchMedicines("paracetamol", 40).map((choice) => choice.name)).toEqual(expect.arrayContaining(["Paracetamol", "Sanmol", "Panadol"]));
    expect(searchMedicines("paracetamol")[0]?.name).toBe("Paracetamol");
    expect(searchMedicines("p")).toEqual([]);
    expect(searchMedicines("zzzz")).toEqual([]);
  });
  it("offers nothing that the rules don't know", () => {
    for (const choice of CHOICES) expect(review([asked(choice.name, choice.ingredient)]).unknown, choice.name).toEqual([]);
    expect(new Set(CHOICES.map((choice) => choice.name.toLowerCase())).size).toBe(CHOICES.length);
  });
  it("warns about hours when a medicine has none yet", () => {
    const { findings } = review([asked("Ciprofloxacin"), asked("Antasida")]);
    expect(findings[0]?.level).not.toBe("SPACED");
    expect(findings).toHaveLength(1);
  });
});

it("knows the ingredients of an antacid in both spellings", () => {
  for (const ingredient of ["Aluminum Hydroxide + Magnesium Hydroxide", "Aluminium hidroksida + Magnesium hidroksida"]) expect(review([asked("Ciprofloxacin"), asked("Obat maag", ingredient)]).findings.length, ingredient).toBeGreaterThan(0);
});
