import { describe, expect, it } from "vitest";
import { careDate, dateAt } from "@/lib/care/days";
import { DEMO_MEMBERS, demoFamily } from "@/lib/care/demo";
import { formatNumber } from "@/lib/care/words";
import { SOURCES } from "@/lib/drugs/sources";
import { weightCheck } from "@/lib/pediatric/check";
import { ageFrom, AGES, doseRange, DRUGS, isOddWeight, isPlausible, judge, MOST_KG, RULES, strengthOf, type Question, type Range } from "@/lib/pediatric/dose";
import { givenOf } from "@/lib/pediatric/given";
import { tubeFor } from "@/lib/pediatric/tube";

const syrup = { mg: 120, ml: 5 };
const ask = (change: Partial<Question> = {}) => doseRange({ drug: "PARACETAMOL", kg: 18, age: "FROM_1_YEAR", strength: syrup, concerns: [], ...change });
const range = (change: Partial<Question> = {}): Range => {
  const answer = ask(change);
  if (!answer.ok) throw new Error(answer.title);
  return answer;
};
const now = dateAt("2026-12-31", 14);

describe("millilitres from the weight", () => {
  it("fits the label of Raka's syrup: 18 kg, 120 mg/5 ml, one and a half spoons", () => {
    // 180 to 270 mg are 7.5 to 11.25 ml.
    expect(range()).toEqual({ ok: true, lowMl: 7.5, highMl: 11, step: 0.5, spoonMl: 7.5, mgPerMl: 24, times: 4, gap: 4, dayMl: 44 });
  });
  it.each([
    ["PARACETAMOL", 10, { mg: 100, ml: 1 }, 1, 1.5],
    ["PARACETAMOL", 10, { mg: 120, ml: 5 }, 4.5, 6],
    ["PARACETAMOL", 16, { mg: 160, ml: 5 }, 5, 7.5],
    ["PARACETAMOL", 25, { mg: 250, ml: 5 }, 5, 7.5],
    ["IBUPROFEN", 10, { mg: 100, ml: 5 }, 2.5, 5],
    ["IBUPROFEN", 20, { mg: 200, ml: 5 }, 2.5, 5],
  ] as const)("%s for %s kg from %j", (drug, kg, strength, low, high) => expect(range({ drug, kg, strength: { ...strength } })).toMatchObject({ lowMl: low, highMl: high }));

  it("stays inside every limit for every weight, every bottle and every age it answers", () => {
    let answers = 0;
    for (const drug of DRUGS) {
      const rule = RULES[drug];
      for (const { value: strength } of rule.strengths) {
        for (let tenths = 10; tenths <= 500; tenths += 1) {
          const kg = tenths / 10;
          for (const age of AGES) {
            const answer = doseRange({ drug, kg, age, strength, concerns: [] });
            if (!answer.ok) continue;
            answers += 1;
            const [low, high] = [answer.lowMl * answer.mgPerMl, answer.highMl * answer.mgPerMl];
            const where = `${drug} ${kg} kg ${strength.mg}/${strength.ml}`;
            expect(answer.lowMl, where).toBeLessThanOrEqual(answer.highMl);
            expect(low, where).toBeGreaterThanOrEqual(rule.low * kg - 1e-3);
            expect(high, where).toBeLessThanOrEqual(Math.min(rule.high * kg, rule.topDose) + 1e-3);
            // 60 mg/kg a day for paracetamol, 30 for ibuprofen.
            expect(answer.dayMl * answer.mgPerMl, where).toBeLessThanOrEqual((drug === "PARACETAMOL" ? 60 : 30) * kg + 1e-2);
            expect(Math.abs(answer.lowMl / answer.step - Math.round(answer.lowMl / answer.step)), where).toBeLessThan(1e-6);
            if (answer.spoonMl !== null) expect(judge(answer.spoonMl, answer), where).toBe("OK");
            expect(tubeFor(answer.highMl).size, where).toBeGreaterThan(answer.highMl);
            expect(kg <= MOST_KG && kg >= rule.leastKg && age !== "UNDER_3_MONTHS", where).toBe(true);
          }
        }
      }
    }
    expect(answers).toBeGreaterThan(4000);
  });
  it("doesn't round up to a spoon near the upper end", () => expect(range({ kg: 12.5 })).toMatchObject({ lowMl: 5.5, highMl: 7.5, spoonMl: null }));
  it("never grows when a child gets lighter", () => {
    for (let kg = 5; kg <= MOST_KG; kg += 0.5) expect(range({ kg }).highMl).toBeGreaterThanOrEqual(kg > 5 ? range({ kg: kg - 0.5 }).highMl : 0);
  });
});

describe("when it gives no number", () => {
  it("sends a baby under 3 months with fever to a doctor, before anything else", () => {
    for (const drug of DRUGS) expect(ask({ drug, age: "UNDER_3_MONTHS", kg: 100 })).toMatchObject({ ok: false, urgent: true, title: "Bawa ke dokter sekarang" });
  });
  it("keeps ibuprofen away from possible dengue, chickenpox, dehydration, asthma and small babies", () => {
    for (const concern of RULES.IBUPROFEN.concerns) expect(ask({ drug: "IBUPROFEN", concerns: [concern] })).toMatchObject({ ok: false });
    expect(ask({ drug: "IBUPROFEN", age: "3_TO_5_MONTHS" })).toMatchObject({ ok: false });
    expect(ask({ drug: "IBUPROFEN", kg: 6.9, age: "6_TO_11_MONTHS" })).toMatchObject({ ok: false });
    // The same ticks don't stand in the way of paracetamol.
    expect(ask({ concerns: ["DENGUE", "ASTHMA"] }).ok).toBe(true);
  });
  it("stops at both ends of the scale", () => {
    expect(ask({ kg: 3.9, age: "3_TO_5_MONTHS" }).ok).toBe(false);
    expect(ask({ kg: 4, age: "3_TO_5_MONTHS" }).ok).toBe(true);
    expect(ask({ kg: 44 })).toMatchObject({ ok: true, highMl: 20.5 });
    expect(ask({ kg: 44.5 }).ok).toBe(false);
  });
  it("has a page behind every source", () => {
    for (const drug of DRUGS) for (const source of RULES[drug].sources) expect(SOURCES[source].url).toMatch(/^https:\/\//);
  });
});

describe("slips of the finger", () => {
  it("doubts bottles that nobody sells", () => {
    expect(isPlausible("PARACETAMOL", syrup)).toBe(true);
    expect(isPlausible("PARACETAMOL", { mg: 120, ml: 50 })).toBe(false);
    expect(isPlausible("PARACETAMOL", { mg: 1200, ml: 5 })).toBe(false);
    expect(isPlausible("IBUPROFEN", { mg: 100, ml: 1 })).toBe(false);
    expect(isPlausible("PARACETAMOL", { mg: 0, ml: 0 })).toBe(false);
  });
  it("doubts weights that don't fit the age", () => {
    expect(isOddWeight(18, 2021, now)).toBe(false);
    expect(isOddWeight(81, 2021, now)).toBe(true);
    expect(isOddWeight(1.8, 2021, now)).toBe(true);
    expect(isOddWeight(81, null, now)).toBe(false);
  });
  it("asks for the age of anybody who could still be a baby", () => {
    expect([2024, 2025, 2026, null].map((year) => ageFrom(year, now))).toEqual(["FROM_1_YEAR", null, null, null]);
  });
  it("reads the strength on a label", () => {
    expect(["120 mg/5 ml", "120mg / 5mL", "100 mg/ml", "500 mg", ""].map(strengthOf)).toEqual([syrup, syrup, { mg: 100, ml: 1 }, null, null]);
  });
});

describe("what the child already had", () => {
  const { medications, logs } = demoFamily(now);
  const own = medications.filter((row) => row.member_id === DEMO_MEMBERS.raka);
  const syrupRow = own[0]!;
  const log = (hour: number, minute = 0) => ({ id: `${hour}:${minute}`, member_id: syrupRow.member_id, medication_id: syrupRow.id, care_date: careDate(now), slot: null, amount: 7.5, taken_at: dateAt("2026-12-31", hour, minute).toISOString() });
  it("counts every bottle with the same substance, and waits four hours", () => {
    const other = { ...syrupRow, id: "10000000-0000-4000-8000-0000000000ff", brand_name: "Sanmol", generic_active_ingredient: "" };
    expect(givenOf("PARACETAMOL", [syrupRow, other], [log(6), { ...log(12), medication_id: other.id }], now)).toEqual({ times: 2, last: dateAt("2026-12-31", 12), next: dateAt("2026-12-31", 16) });
    expect(givenOf("IBUPROFEN", own, logs, now)).toEqual({ times: 0, last: null, next: null });
  });
  it("waits for the oldest of four doses to be a day old", () => {
    expect(givenOf("PARACETAMOL", own, [log(1), log(5), log(9), log(9, 30)], now)).toMatchObject({ times: 4, next: dateAt("2027-01-01", 1) });
  });
});

describe("the form", () => {
  const raka = demoFamily(now).members.find((member) => member.id === DEMO_MEMBERS.raka)!;
  const check = (amount: number, change: object = {}) => weightCheck({ member: raka, ingredient: "Paracetamol", strengthLabel: "120 mg/5 ml", unit: "ml", amount, ...change }, now);
  it("speaks up when a syrup doesn't fit the weight", () => {
    expect(check(7.5)).toBeNull();
    expect(check(15)).toMatchObject({ level: "SEVERE", title: `15 ml terlalu banyak untuk ${raka.name}` });
    expect(check(2.5)).toMatchObject({ level: "MODERATE" });
    expect(check(7.5, { strengthLabel: "100 mg/ml" })?.level).toBe("SEVERE");
  });
  it("is silent about adults, tablets and what it doesn't know", () => {
    expect(check(50, { member: { ...raka, relation: "FATHER", birth_year: 1961 } })).toBeNull();
    expect(check(50, { unit: "tablet" })).toBeNull();
    expect(check(50, { ingredient: "Amoxicillin" })).toBeNull();
    expect(check(50, { strengthLabel: "" })).toBeNull();
    expect(check(50, { member: { ...raka, weight_kg: null } })).toBeNull();
  });
});
it("writes amounts the Indonesian way", () => expect(formatNumber(7.5)).toBe("7,5"));
