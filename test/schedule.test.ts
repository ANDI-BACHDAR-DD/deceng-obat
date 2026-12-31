import { describe, expect, it } from "vitest";
import { careDate, dateAt, shiftDate } from "@/lib/care/days";
import { DEMO_MEMBERS, demoFamily } from "@/lib/care/demo";
import { asNeededOf, courseEnd, currentSlot, doseId, dosesOf, tally, weekOf } from "@/lib/care/schedule";
import { isAntibiotic, remainingOf, stockOf } from "@/lib/care/stock";
import { type DoseLog, type Medication, medicationSchema, memberSchema } from "@/lib/care/types";
import { formatClock, parseNumber } from "@/lib/care/words";

const ID = "10000000-0000-4000-8000-000000000001";
const MEMBER = "20000000-0000-4000-8000-000000000001";
const TODAY = "2026-12-31";
const at = (hour: number, minute = 0, date = TODAY) => dateAt(date, hour, minute);

const medicine = (change: Partial<Medication> = {}): Medication => ({
  id: ID, member_id: MEMBER, brand_name: "Amoxicillin", generic_active_ingredient: "Amoxicillin", strength_mg: 500, strength_label: "500 mg", dosage_form: "CAPSULE", colour: "red", second_colour: "black",
  dose_amount: 1, unit: "kapsul", meal_timing: "AFTER_MEAL", slots: ["MORNING", "NOON", "EVENING"], frequency_per_day: 3, min_gap_hours: null, is_antibiotic: false, total_quantity: 15,
  stock_counted: 15, stock_counted_at: at(5).toISOString(), plain_indonesian_instructions: "", food_warnings: [], stopped_at: null, created_at: at(5).toISOString(), updated_at: at(5).toISOString(), ...change,
});
const taken = (when: Date, slot: DoseLog["slot"], change: Partial<DoseLog> = {}): DoseLog => ({
  id: slot ? doseId(ID, careDate(when), slot) : `${ID}:${when.getTime()}`, member_id: MEMBER, medication_id: ID, care_date: careDate(when), slot, amount: 1, taken_at: when.toISOString(), ...change,
});

describe("a day of care", () => {
  it("runs until 3 in the morning, so a bedtime dose after midnight belongs to the evening before", () => {
    expect(careDate(at(0, 40, "2027-01-01"))).toBe(TODAY);
    expect(careDate(at(3, 0, "2027-01-01"))).toBe("2027-01-01");
    expect(shiftDate("2028-02-28", 1)).toBe("2028-02-29");
    expect(shiftDate("2027-01-01", -1)).toBe(TODAY);
  });
  it("tells doses that are ahead, due and late apart", () => {
    const states = (hour: number, minute = 0) => dosesOf([medicine()], [], TODAY, at(hour, minute)).map((dose) => dose.state);
    expect(states(5, 30)).toEqual(["AHEAD", "AHEAD", "AHEAD"]);
    expect(states(6, 0)).toEqual(["DUE", "AHEAD", "AHEAD"]);
    expect(states(9, 0)).toEqual(["DUE", "AHEAD", "AHEAD"]);
    expect(states(9, 1)).toEqual(["LATE", "AHEAD", "AHEAD"]);
  });
  it("points at what is due before what is late or still to come", () => {
    const doses = (hour: number, logs: DoseLog[] = []) => dosesOf([medicine()], logs, TODAY, at(hour));
    expect(currentSlot(doses(13))).toBe("NOON");
    expect(currentSlot(doses(16))).toBe("MORNING");
    expect(currentSlot(doses(16, [taken(at(7), "MORNING"), taken(at(13), "NOON")]))).toBe("EVENING");
    expect(currentSlot(doses(20, [taken(at(7), "MORNING"), taken(at(13), "NOON"), taken(at(19), "EVENING")]))).toBeNull();
  });
  it("doesn't call a dose missed that was over before the medicine was written down", () => {
    const written = medicine({ created_at: at(14).toISOString() });
    expect(dosesOf([written], [], TODAY, at(14)).map((dose) => dose.slot)).toEqual(["NOON", "EVENING"]);
  });
  it("plans nothing after a medicine was stopped, and keeps what was taken before", () => {
    const stopped = medicine({ stopped_at: at(10).toISOString() });
    const doses = dosesOf([stopped], [taken(at(7), "MORNING")], TODAY, at(20));
    expect(doses.map((dose) => [dose.slot, dose.state])).toEqual([["MORNING", "TAKEN"]]);
  });
  it("warns when the last dose was too short a time ago", () => {
    const noon = (minutesAgo: number) => dosesOf([medicine()], [taken(new Date(at(13).getTime() - minutesAgo * 60_000), "MORNING")], TODAY, at(13)).find((dose) => dose.slot === "NOON")!;
    expect(noon(20).tooSoonAfter).toBe(20);
    expect(noon(180).tooSoonAfter).toBeNull();
  });
  it("counts seven days, and leaves days without a plan empty", () => {
    const week = weekOf([medicine({ created_at: at(5, 0, "2026-12-30").toISOString(), stock_counted_at: at(5, 0, "2026-12-30").toISOString() })], [taken(at(7, 0, "2026-12-30"), "MORNING")], at(8));
    expect(week.map((day) => day.date)).toEqual(["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", TODAY]);
    expect(week.map((day) => [day.taken, day.total])).toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [1, 3], [0, 3]]);
  });
});

describe("stock", () => {
  it("follows from the last count and the doses since", () => {
    const syrup = medicine({ dose_amount: 7.5, unit: "ml", stock_counted: 60 });
    const logs = [taken(at(7), "MORNING", { amount: 7.5 }), taken(at(13), "NOON", { amount: 2.4 })];
    expect(remainingOf(syrup, logs)).toBe(50.1);
    expect(remainingOf(syrup, logs.slice(1))).toBe(57.6);
    // Somebody counted again at 10. The dose of the morning is part of that count.
    expect(remainingOf({ ...syrup, stock_counted: 40, stock_counted_at: at(10).toISOString() }, logs)).toBe(37.6);
    expect(remainingOf({ ...syrup, stock_counted: 5 }, logs)).toBe(0);
  });
  it("is low when two days or less are left", () => {
    const level = (stock_counted: number) => stockOf(medicine({ stock_counted }), []);
    expect(level(7)).toMatchObject({ level: "ENOUGH", days: 2 });
    expect(level(6)).toMatchObject({ level: "LOW", days: 2 });
    expect(level(2)).toMatchObject({ level: "LOW", days: 0 });
    expect(level(0)).toMatchObject({ level: "EMPTY", doses: 0 });
    expect(stockOf(medicine({ dose_amount: 7.5, stock_counted: 7 }), []).level).toBe("EMPTY");
  });
});

describe("a course of antibiotics", () => {
  const course = (stock_counted: number) => medicine({ is_antibiotic: true, stock_counted });
  it("plans no more doses than there are capsules", () => {
    expect(dosesOf([course(2)], [], TODAY, at(6)).map((dose) => dose.slot)).toEqual(["MORNING", "NOON"]);
  });
  it("is over after the last capsule", () => {
    const logs = [taken(at(7), "MORNING"), taken(at(13), "NOON")];
    expect(tally(dosesOf([course(2)], logs, TODAY, at(20)))).toEqual({ taken: 2, total: 2 });
    const tomorrow = at(8, 0, "2027-01-01");
    expect(dosesOf([course(2)], logs, "2027-01-01", tomorrow)).toEqual([]);
    expect(weekOf([course(2)], logs, tomorrow).at(-2)).toEqual({ date: TODAY, taken: 2, total: 2 });
  });
  it("knows the day of the last capsule, and moves it when a dose was missed", () => {
    expect(courseEnd(course(15), [], at(6))).toBe("2027-01-04");
    expect(courseEnd(course(3), [], at(6))).toBe(TODAY);
    // Yesterday one was forgotten, so one capsule is left for the morning after.
    const begun = { ...course(6), created_at: at(5, 0, "2026-12-30").toISOString(), stock_counted_at: at(5, 0, "2026-12-30").toISOString() };
    const yesterday = [taken(at(7, 0, "2026-12-30"), "MORNING"), taken(at(13, 0, "2026-12-30"), "NOON")];
    expect(courseEnd(begun, yesterday, at(6))).toBe("2027-01-01");
    expect(courseEnd(course(0), [], at(6))).toBeNull();
  });
  it("recognises antibiotics by their Indonesian and English names, and nothing else", () => {
    for (const name of ["Amoxicillin trihydrate", "Amoksisilin", "Cefixime", "Sefiksim", "Ciprofloxacin", "Kotrimoksazol", "Azitromisin", "Metronidazole"]) expect(isAntibiotic(name), name).toBe(true);
    for (const name of ["Paracetamol", "Asam mefenamat", "Amlodipine", "Metformin", "Omeprazole", "Cetirizine", "Ketoconazole"]) expect(isAntibiotic(name), name).toBe(false);
  });
});

describe("a medicine as needed", () => {
  const needed = medicine({ meal_timing: "PRN_AS_NEEDED", slots: [], frequency_per_day: 3, min_gap_hours: 6 });
  it("keeps the gap", () => {
    expect(asNeededOf(needed, [], at(12))).toEqual({ last: null, taken: 0, most: 3, next: null, reason: null });
    const state = asNeededOf(needed, [taken(at(8), null)], at(12));
    expect(state).toMatchObject({ taken: 1, reason: "GAP" });
    expect(formatClock(state.next!)).toBe("14:00");
    expect(asNeededOf(needed, [taken(at(8), null)], at(14)).next).toBeNull();
  });
  it("allows no more than the most in any 24 hours, also across midnight", () => {
    const logs = [taken(at(15, 0, "2026-12-30"), null), taken(at(21, 0, "2026-12-30"), null), taken(at(4), null)];
    const state = asNeededOf(needed, logs, at(11));
    expect(state).toMatchObject({ taken: 3, reason: "MOST" });
    expect(state.next).toEqual(at(15));
    expect(asNeededOf(needed, logs, at(15)).next).toBeNull();
  });
  it("never appears in the plan of the day", () => expect(dosesOf([needed], [], TODAY, at(12))).toEqual([]));
});

describe("the sample family", () => {
  it("is valid, and never has a dose from the future, at any hour", () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const now = at(hour, 20);
      const family = demoFamily(now);
      for (const row of family.members) memberSchema.parse(row);
      for (const row of family.medications) medicationSchema.parse(row);
      expect(new Set(family.logs.map((log) => log.id)).size).toBe(family.logs.length);
      expect(family.logs.filter((log) => new Date(log.taken_at) > now), `${hour}:20`).toEqual([]);
      for (const row of family.medications) expect(remainingOf(row, family.logs), `${row.brand_name} ${hour}`).toBeGreaterThan(0);
      for (const { id } of family.members) {
        const doses = dosesOf(family.medications.filter((row) => row.member_id === id), family.logs, careDate(now), now);
        expect(doses.some((dose) => !dose.log), `${id} ${hour}`).toBe(true);
      }
    }
  });
  it("shows an antibiotic half way, a low stock and a missed evening", () => {
    const now = at(14);
    const { medications, logs } = demoFamily(now);
    const amoxicillin = medications.find((row) => row.is_antibiotic)!;
    expect(amoxicillin.member_id).toBe(DEMO_MEMBERS.andi);
    expect(remainingOf(amoxicillin, logs)).toBe(8);
    expect(courseEnd(amoxicillin, logs, now)).toBe("2027-01-02");
    expect(stockOf(medications.find((row) => row.brand_name === "Metformin")!, logs)).toMatchObject({ level: "LOW" });
    const father = medications.filter((row) => row.member_id === DEMO_MEMBERS.hendra);
    expect(weekOf(father, logs, now).slice(0, -1).map((day) => day.total - day.taken)).toEqual([0, 0, 0, 1, 0, 0]);
  });
  it("gives Raka 10 mg of paracetamol per kg, the low end of the usual 10 to 15", () => {
    const { members, medications } = demoFamily(at(14));
    const syrup = medications.find((row) => row.member_id === DEMO_MEMBERS.raka)!;
    expect((syrup.dose_amount * 120) / 5 / members.find((row) => row.id === DEMO_MEMBERS.raka)!.weight_kg!).toBe(10);
  });
});

it("reads numbers with a comma or a dot", () => {
  expect([parseNumber("7,5"), parseNumber("7.5"), parseNumber(" 10 "), parseNumber("")]).toEqual([7.5, 7.5, 10, null]);
  expect(parseNumber("1/2")).toBeNaN();
  expect(parseNumber("-1")).toBeNaN();
});
