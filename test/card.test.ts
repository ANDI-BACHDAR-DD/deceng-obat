import { describe, expect, it } from "vitest";
import { dateAt } from "@/lib/care/days";
import { DEMO_MEMBERS, demoFamily } from "@/lib/care/demo";
import { remainingOf, stockOf } from "@/lib/care/stock";
import { cardOf, formatWhen, markOf, NOBODY, refilled, shoppingList, stockRows } from "@/lib/card/card";

const now = dateAt("2026-12-31", 14);
const family = demoFamily(now);
const card = (id: string, change: object = {}) => cardOf({ ...family.members.find((row) => row.id === id)!, ...change }, family.medications, family.logs, NOBODY, now);
const pill = (generic_active_ingredient: string, brand_name = "") => ({ generic_active_ingredient, brand_name });

describe("the card for the emergency room", () => {
  it("shows allergies, conditions, and when each medicine was last taken", () => {
    expect(card(DEMO_MEMBERS.hendra)).toMatchObject({
      name: "Pak Hendra", allergies: ["Penisilin"], conditions: ["Hipertensi", "Diabetes tipe 2"],
      facts: [{ label: "Umur", value: "65 tahun" }, { label: "Berat", value: "72 kg" }, { label: "Golongan darah", value: "B" }],
      medicines: [
        { name: "Amlodipine 5 mg", ingredient: "", dose: "1 tablet", when: "Pagi", mark: "Obat tekanan darah", last: expect.stringMatching(/^kemarin 07:/) },
        { name: "Metformin 500 mg", when: "Pagi dan malam, bersama makanan", mark: "Obat diabetes", last: expect.stringMatching(/^kemarin 19:/) },
      ],
    });
  });
  it("puts regular medicines before those as needed, and only this person's", () => {
    expect(card(DEMO_MEMBERS.andi).medicines.map((entry) => entry.name)).toEqual(["Amoxicillin 500 mg", "Asam Mefenamat 500 mg"]);
    expect(card(DEMO_MEMBERS.andi).medicines[1]!.when).toBe("Bila perlu, paling banyak 3 kali sehari");
  });
  it("names the ingredient behind a brand", () => {
    const [medicine] = family.medications;
    const made = cardOf(family.members[0]!, [{ ...medicine!, brand_name: "Plavix", generic_active_ingredient: "Clopidogrel", is_antibiotic: false }], [], NOBODY, now);
    expect(made.medicines[0]).toMatchObject({ name: "Plavix 500 mg", ingredient: "Clopidogrel", mark: "Pengencer darah", last: "belum tercatat" });
  });
  it("leaves out what is stopped, and an antibiotic that is finished", () => {
    const [amoxicillin] = family.medications;
    const person = family.members[0]!;
    expect(cardOf(person, [{ ...amoxicillin!, stopped_at: now.toISOString() }], [], NOBODY, now).medicines).toEqual([]);
    expect(cardOf(person, [{ ...amoxicillin!, stock_counted: 0 }], [], NOBODY, now).medicines).toEqual([]);
  });
  it("has no empty facts", () => expect(card(DEMO_MEMBERS.sari, { birth_year: null, weight_kg: null, blood_type: null }).facts).toEqual([]));
  it.each([
    ["Warfarin", "Pengencer darah"], ["Aspirin 80 mg", "Pengencer darah"], ["Rivaroxaban", "Pengencer darah"], ["Insulin glargine", "Obat diabetes"], ["Glimepiride", "Obat diabetes"],
    ["Isosorbid dinitrat", "Obat jantung"], ["Digoxin", "Obat jantung"], ["Captopril", "Obat tekanan darah"], ["Deksametason", "Steroid"], ["Paracetamol", null], ["Vitamin D3", null],
  ])("marks %s as %s", (name, mark) => expect(markOf(pill(name))).toBe(mark));
  it("writes days the way people say them", () => {
    expect(formatWhen(dateAt("2026-12-31", 7, 5), now)).toBe("hari ini 07:05");
    expect(formatWhen(dateAt("2026-12-30", 23, 59), dateAt("2026-12-31", 0, 5))).toBe("kemarin 23:59");
    expect(formatWhen(dateAt("2026-12-28", 9), now)).toBe("28 Des 2026 09:00");
  });
});

describe("the stock of the family", () => {
  const rows = stockRows(family.members, family.medications, family.logs, now);
  it("starts with what runs out first, and leaves antibiotics to their own countdown", () => {
    // 30 ml of syrup last one day, and 4 tablets two.
    expect(rows.slice(0, 3).map((row) => [row.medication.brand_name, row.stock.level, row.stock.days])).toEqual([["Paracetamol Sirup", "LOW", 1], ["Metformin", "LOW", 2], ["Omeprazole", "ENOUGH", 13]]);
    expect(rows.some((row) => row.medication.is_antibiotic)).toBe(false);
    expect(rows).toHaveLength(family.medications.length - 1);
  });
  it("adds a new package to what is left, without counting old doses twice", () => {
    const { medication } = rows[1]!;
    const left = remainingOf(medication, family.logs);
    const more = refilled(medication, family.logs, 30, now);
    expect(remainingOf(more, family.logs)).toBe(left + 30);
    expect(stockOf(more, family.logs).level).toBe("ENOUGH");
    const dose = { id: "x", member_id: medication.member_id, medication_id: medication.id, care_date: "2026-12-31", slot: null, amount: 1, taken_at: dateAt("2026-12-31", 19).toISOString() };
    expect(remainingOf(more, [...family.logs, dose])).toBe(left + 29);
  });
  it("makes a list for the pharmacy of what is low, and none when all is well", () => {
    expect(shoppingList(rows)).toBe("Obat yang perlu dibeli:\n- Paracetamol Sirup 120 mg/5 ml untuk Raka, sisa 30 ml\n- Metformin 500 mg untuk Pak Hendra, sisa 4 tablet");
    expect(shoppingList(rows.filter((row) => row.stock.level === "ENOUGH"))).toBeNull();
  });
});
