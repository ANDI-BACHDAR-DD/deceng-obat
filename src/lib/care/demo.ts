import { careDate, dateAt, shiftDate, slotTime } from "./days";
import { doseId } from "./schedule";
import { SLOTS, type DoseLog, type Family, type Medication, type Member, type Slot } from "./types";

/** Fixed ids, so that the sample family is the same family every time. */
const id = (tail: string) => `0000d000-0000-4000-8000-${tail.padStart(12, "0")}`;
export const DEMO_MEMBERS = { andi: id("a1"), hendra: id("a2"), sari: id("a3"), raka: id("a4") } as const;

/**
 * "Keluarga Budi": four invented people with ordinary medicines. The history is written around the moment of the visit, so the family
 * always has a past week, a morning that went well, and one dose that waits to be marked.
 */
export function demoFamily(now: Date): Family {
  const today = careDate(now);
  const start = (days: number, hour = 6) => dateAt(shiftDate(today, -days), hour).toISOString();
  const stamp = now.toISOString();

  const member = (value: Omit<Member, "created_at" | "updated_at">, order: number): Member => ({ ...value, created_at: new Date(dateAt(shiftDate(today, -30), 8).getTime() + order).toISOString(), updated_at: stamp });
  const members = [
    member({ id: DEMO_MEMBERS.andi, relation: "SELF", name: "Andi", birth_year: 1996, weight_kg: 68, blood_type: "O", allergies: [], conditions: [] }, 0),
    member({ id: DEMO_MEMBERS.hendra, relation: "FATHER", name: "Pak Hendra", birth_year: 1961, weight_kg: 72, blood_type: "B", allergies: ["Penisilin"], conditions: ["Hipertensi", "Diabetes tipe 2"] }, 1),
    member({ id: DEMO_MEMBERS.sari, relation: "MOTHER", name: "Bu Sari", birth_year: 1965, weight_kg: 58, blood_type: "O", allergies: [], conditions: ["Asam lambung"] }, 2),
    member({ id: DEMO_MEMBERS.raka, relation: "CHILD", name: "Raka", birth_year: now.getFullYear() - 5, weight_kg: 18, blood_type: "O", allergies: [], conditions: [] }, 3),
  ];

  type Draft = Pick<Medication, "id" | "member_id" | "brand_name" | "generic_active_ingredient" | "dosage_form" | "colour" | "dose_amount" | "unit" | "meal_timing" | "slots" | "stock_counted" | "plain_indonesian_instructions"> & Partial<Medication> & { days: number };
  const medication = ({ days, ...value }: Draft): Medication => ({
    strength_mg: null, strength_label: "", second_colour: null, frequency_per_day: value.slots.length, min_gap_hours: null, is_antibiotic: false,
    total_quantity: value.stock_counted, food_warnings: [], stopped_at: null, stock_counted_at: start(days), created_at: start(days), updated_at: stamp, ...value,
  });
  const amoxicillin = medication({
    id: id("b1"), member_id: DEMO_MEMBERS.andi, days: 2, brand_name: "Amoxicillin", generic_active_ingredient: "Amoxicillin", strength_mg: 500, strength_label: "500 mg",
    dosage_form: "CAPSULE", colour: "red", second_colour: "black", dose_amount: 1, unit: "kapsul", meal_timing: "AFTER_MEAL", slots: ["MORNING", "NOON", "EVENING"], stock_counted: 15, is_antibiotic: true,
    plain_indonesian_instructions: "Minum 1 kapsul, 3 kali sehari sesudah makan. Teruskan sampai kapsul terakhir, walaupun gigi sudah tidak sakit.",
  });
  const mefenamic = medication({
    id: id("b2"), member_id: DEMO_MEMBERS.andi, days: 2, brand_name: "Asam Mefenamat", generic_active_ingredient: "Asam mefenamat", strength_mg: 500, strength_label: "500 mg",
    dosage_form: "TABLET", colour: "yellow", dose_amount: 1, unit: "tablet", meal_timing: "PRN_AS_NEEDED", slots: [], frequency_per_day: 3, min_gap_hours: 6, stock_counted: 10,
    plain_indonesian_instructions: "Minum 1 tablet bila gigi nyeri, sesudah makan. Paling banyak 3 kali dalam 24 jam.",
  });
  const amlodipine = medication({
    id: id("b3"), member_id: DEMO_MEMBERS.hendra, days: 7, brand_name: "Amlodipine", generic_active_ingredient: "Amlodipine", strength_mg: 5, strength_label: "5 mg",
    dosage_form: "TABLET", colour: "white", dose_amount: 1, unit: "tablet", meal_timing: "ANYTIME", slots: ["MORNING"], stock_counted: 30,
    plain_indonesian_instructions: "Minum 1 tablet setiap pagi pada jam yang sama. Jangan berhenti sendiri walaupun tekanan darah sudah normal.",
  });
  const metformin = medication({
    id: id("b4"), member_id: DEMO_MEMBERS.hendra, days: 7, brand_name: "Metformin", generic_active_ingredient: "Metformin", strength_mg: 500, strength_label: "500 mg",
    dosage_form: "TABLET", colour: "blue", dose_amount: 1, unit: "tablet", meal_timing: "WITH_MEAL", slots: ["MORNING", "EVENING"], stock_counted: 17, total_quantity: 60,
    plain_indonesian_instructions: "Minum 1 tablet bersama suapan pertama, pagi dan malam, supaya perut tidak mual.",
    food_warnings: ["Hindari alkohol selama minum obat ini."],
  });
  const omeprazole = medication({
    id: id("b5"), member_id: DEMO_MEMBERS.sari, days: 7, brand_name: "Omeprazole", generic_active_ingredient: "Omeprazole", strength_mg: 20, strength_label: "20 mg",
    dosage_form: "CAPSULE", colour: "purple", second_colour: "pink", dose_amount: 1, unit: "kapsul", meal_timing: "BEFORE_MEAL", slots: ["MORNING"], stock_counted: 21,
    plain_indonesian_instructions: "Minum 1 kapsul 30 menit sebelum sarapan. Telan utuh, jangan dibuka atau dikunyah.",
  });
  const vitamin = medication({
    id: id("b6"), member_id: DEMO_MEMBERS.sari, days: 7, brand_name: "Vitamin D3", generic_active_ingredient: "Cholecalciferol", strength_label: "1.000 IU",
    dosage_form: "TABLET", colour: "orange", dose_amount: 1, unit: "tablet", meal_timing: "WITH_MEAL", slots: ["NOON"], stock_counted: 60,
    plain_indonesian_instructions: "Minum 1 tablet bersama makan siang.",
  });
  const paracetamol = medication({
    id: id("b7"), member_id: DEMO_MEMBERS.raka, days: 1, brand_name: "Paracetamol Sirup", generic_active_ingredient: "Paracetamol", strength_label: "120 mg/5 ml",
    dosage_form: "SYRUP", colour: "red", dose_amount: 7.5, unit: "ml", meal_timing: "AFTER_MEAL", slots: ["MORNING", "NOON", "EVENING"], stock_counted: 60,
    plain_indonesian_instructions: "Minum 7,5 ml atau satu setengah sendok takar, 3 kali sehari selama masih demam. Kocok dulu botolnya.",
    food_warnings: ["Jangan ditambah obat flu atau penurun panas lain yang juga berisi paracetamol."],
  });

  const missed = new Set([`${metformin.id}:3:EVENING`, `${vitamin.id}:5:NOON`]);
  const logs: DoseLog[] = [];
  const take = (medicine: Medication, date: string, slot: Slot, minutes: number) =>
    logs.push({ id: doseId(medicine.id, date, slot), member_id: medicine.member_id, medication_id: medicine.id, care_date: date, slot, amount: medicine.dose_amount, taken_at: new Date(slotTime(date, slot).getTime() + minutes * 60_000).toISOString() });

  for (const [order, medicine] of [amoxicillin, amlodipine, metformin, omeprazole, vitamin, paracetamol].entries()) {
    const days = Math.round((dateAt(today).getTime() - dateAt(careDate(new Date(medicine.created_at))).getTime()) / 86_400_000);
    for (let ago = days; ago >= 1; ago -= 1)
      for (const [index, slot] of medicine.slots.entries()) if (!missed.has(`${medicine.id}:${ago}:${slot}`)) take(medicine, shiftDate(today, -ago), slot, ((ago * 7 + index * 5 + order * 3) % 24) + 1);
  }
  // Today: everything up to the latest slot that has come. That one is left open, so there is something to mark.
  for (const person of members) {
    const own = [amoxicillin, amlodipine, metformin, omeprazole, vitamin, paracetamol].filter((medicine) => medicine.member_id === person.id);
    const come = SLOTS.filter((slot) => own.some((medicine) => medicine.slots.includes(slot)) && slotTime(today, slot) <= now);
    for (const slot of come.slice(0, -1)) for (const [index, medicine] of own.entries()) if (medicine.slots.includes(slot)) take(medicine, today, slot, 9 + index * 2);
  }
  const needed = (at: Date) => logs.push({ id: `${mefenamic.id}:${at.getTime()}`, member_id: mefenamic.member_id, medication_id: mefenamic.id, care_date: careDate(at), slot: null, amount: 1, taken_at: at.toISOString() });
  needed(dateAt(shiftDate(today, -2), 13, 25));
  needed(dateAt(shiftDate(today, -1), 7, 40));
  const morning = dateAt(today, 7, 40);
  if (morning < now) needed(morning);

  return { members, medications: [amoxicillin, mefenamic, amlodipine, metformin, omeprazole, vitamin, paracetamol], logs };
}
