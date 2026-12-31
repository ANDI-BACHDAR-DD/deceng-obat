import { describe, expect, it } from "vitest";
import { parseLabel, roman } from "@/lib/scan/parse";
import { SAMPLES } from "@/lib/scan/samples";
import { LabelReading, toDraft, type LabelMedicine } from "@/lib/scan/shape";

const one = (text: string) => parseLabel(text).medicines[0]!;
const pick = <K extends keyof LabelMedicine>(text: string, ...keys: K[]) => keys.map((key) => one(text)[key]);

describe("the reader that works offline", () => {
  it.each([
    ["Amoxicillin 500 mg\n3 x 1 kapsul sesudah makan", [3, 1, "kapsul", "AFTER_MEAL"]],
    ["Amoxicillin 500 mg\n3x1 kaps pc", [3, 1, "kapsul", "AFTER_MEAL"]],
    ["Captopril 25 mg\nS 2 dd 1 tab a.c.", [2, 1, "tablet", "BEFORE_MEAL"]],
    ["Metformin 500 mg\nS. b.d.d. 1 tab d.c.", [2, 1, "tablet", "WITH_MEAL"]],
    ["Paracetamol 500 mg\nS 3 dd 1 tab prn demam", [3, 1, "tablet", "PRN_AS_NEEDED"]],
    ["Paracetamol sirup 120 mg/5 ml\n3 x sehari 1 1/2 sendok takar sesudah makan", [3, 7.5, "ml", "AFTER_MEAL"]],
    ["Paracetamol syr 120mg/5ml\nS 3 dd cth ½ pc", [3, 2.5, "ml", "AFTER_MEAL"]],
    ["Sanmol drop 100 mg/ml\n3 x sehari 0,8 ml bila demam", [3, 0.8, "ml", "PRN_AS_NEEDED"]],
    ["Amlodipine 5 mg\n1 x sehari ½ tablet malam", [1, 0.5, "tablet", null]],
    ["CTM 4 mg\nMinum 1 tablet, 3 kali sehari setelah makan", [3, 1, "tablet", "AFTER_MEAL"]],
  ])("%j", (text, expected) => expect(pick(text, "frequency_per_day", "dose_amount", "dose_unit", "meal_timing")).toEqual(expected));
  it("finds name, ingredient, strength and quantity among the other lines", () => {
    expect(one("PUSKESMAS CONTOH\nJl. Mawar No. 12\nNo. 0412  Tgl 30/12/2026\nNama: Tn. Budi\nAmoxicillin 500 mg kapsul No. XV\n3 x sehari 1 kapsul\nHabiskan")).toMatchObject({ brand_name: "Amoxicillin", generic_active_ingredient: "Amoxicillin", strength_label: "500 mg", strength_mg: 500, total_quantity: 15, is_antibiotic: true, dosage_form: "CAPSULE" });
    expect(one("Procold 10 tab\n3 x 1 tablet")).toMatchObject({ brand_name: "Procold", generic_active_ingredient: "Paracetamol + CTM (klorfeniramin) + Pseudoefedrin" });
    expect(one("Sanmol Sirup 120 mg/5 ml\nIsi 60 ml\n3 x sehari 5 ml")).toMatchObject({ strength_label: "120 mg/5 ml", strength_mg: null, total_quantity: 60, dose_amount: 5 });
  });
  it("reads the times of day", () => {
    expect(one("Metformin 500 mg\n2 x 1 tablet, pagi dan malam").slots).toEqual(["MORNING", "EVENING"]);
    expect(one("Simvastatin 20 mg\n1 x 1 tablet sebelum tidur").slots).toEqual(["BEDTIME"]);
    expect(one("Metformin 500 mg 1-0-1").slots).toEqual(["MORNING", "EVENING"]);
  });
  it("counts in Roman numerals", () => expect(["X", "XV", "XX", "IX", "XL", "ABC"].map(roman)).toEqual([10, 15, 20, 9, 40, null]));
  it("leaves empty what isn't there, and finds nothing in other text", () => {
    expect(one("Cefixime 200 mg")).toMatchObject({ frequency_per_day: null, dose_amount: null, meal_timing: null, total_quantity: null });
    expect(parseLabel("Selamat pagi, apa kabar?")).toEqual({ is_medicine_label: false, medicines: [] });
    expect(parseLabel("")).toEqual({ is_medicine_label: false, medicines: [] });
  });
  it("returns the shape that the model returns too", () => {
    for (const sample of SAMPLES) LabelReading.parse(parseLabel(sample.text));
  });
});

describe("the three samples", () => {
  const drafts = (id: string) => parseLabel(SAMPLES.find((sample) => sample.id === id)!.text).medicines.map(toDraft);
  it("give complete forms", () => {
    expect(drafts("puskesmas")).toEqual([{ doubts: [], draft: expect.objectContaining({ brand_name: "Amoxicillin", dose_amount: 1, unit: "kapsul", slots: ["MORNING", "NOON", "EVENING"], meal_timing: "AFTER_MEAL", is_antibiotic: true, stock_counted: 15 }) }]);
    expect(drafts("demam-anak")).toEqual([{ doubts: [], draft: expect.objectContaining({ brand_name: "Sanmol", generic_active_ingredient: "Paracetamol", dose_amount: 7.5, unit: "ml", slots: [], meal_timing: "PRN_AS_NEEDED", frequency_per_day: 4, min_gap_hours: 4, stock_counted: 60, is_antibiotic: false }) }]);
    expect(drafts("maag-nyeri").map(({ draft, doubts }) => [draft.brand_name, draft.dose_amount, draft.meal_timing, draft.min_gap_hours, draft.stock_counted, doubts])).toEqual([
      ["Ibuprofen", 1, "PRN_AS_NEEDED", 8, 10, []],
      ["Antasida DOEN", 1, "BEFORE_MEAL", null, 20, []],
    ]);
  });
});

describe("a draft", () => {
  const label: LabelMedicine = { ...one("Amoxicillin 500 mg\n3 x 1 kapsul sesudah makan") };
  it("names every gap instead of filling it", () => {
    const { draft, doubts } = toDraft({ ...label, generic_active_ingredient: null, dose_amount: null, frequency_per_day: null, meal_timing: null, total_quantity: null });
    expect(doubts.sort()).toEqual(["dose_amount", "generic_active_ingredient", "meal_timing", "slots", "stock_counted"]);
    expect(draft).toMatchObject({ dose_amount: undefined, meal_timing: undefined, stock_counted: undefined, slots: [] });
  });
  it("doubts a frequency that doesn't fit into four slots, and a unit that doesn't fit the form", () => {
    expect(toDraft({ ...label, frequency_per_day: 5 }).doubts).toContain("slots");
    expect(toDraft({ ...label, dosage_form: "TABLET", dose_unit: "ml", dose_amount: 5 })).toMatchObject({ draft: { unit: "tablet", dose_amount: undefined } });
  });
  it("never plans a medicine that is only taken as needed, whatever else the reading says", () => {
    // Gemini once read "S 3 dd 1 tab pc prn nyeri" as three times a day after meals.
    const wrong = { ...label, only_as_needed: false, meal_timing: "AFTER_MEAL" as const, frequency_per_day: 3 };
    for (const said of ["S 3 dd 1 tab pc prn nyeri, tiap 8 jam", "Minum 1 tablet bila nyeri.", "Jika perlu, 1 tablet."]) expect(toDraft({ ...wrong, plain_indonesian_instructions: said }).draft, said).toMatchObject({ meal_timing: "PRN_AS_NEEDED", slots: [] });
    expect(toDraft({ ...wrong, only_as_needed: true }).draft).toMatchObject({ meal_timing: "PRN_AS_NEEDED", slots: [] });
    expect(toDraft({ ...wrong, plain_indonesian_instructions: "Minum 1 kapsul, 3 kali sehari sesudah makan." }).draft).toMatchObject({ meal_timing: "AFTER_MEAL", slots: ["MORNING", "NOON", "EVENING"] });
  });
  it("calms down capitals", () => {
    expect(toDraft({ ...label, brand_name: "SANMOL SIRUP" }).draft.brand_name).toBe("Sanmol Sirup");
    expect(toDraft({ ...label, brand_name: "CTM" }).draft.brand_name).toBe("CTM");
  });
  it("marks an antibiotic by its name, also when the reading missed it", () => expect(toDraft({ ...label, is_antibiotic: false }).draft.is_antibiotic).toBe(true));
});
