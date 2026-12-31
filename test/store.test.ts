import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dateAt } from "@/lib/care/days";
import { DEMO_MEMBERS } from "@/lib/care/demo";
import { remainingOf } from "@/lib/care/stock";
import * as db from "@/lib/db";
import { useCare } from "@/stores/care";

const care = () => useCare.getState();
const amoxicillin = () => care().medications.find((row) => row.is_antibiotic)!;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: dateAt("2026-12-31", 14) });
  await care().load("demo");
  await care().resetDemo();
});

describe("the store", () => {
  it("opens with the sample family, without a login", () => {
    expect(care().members.map((member) => member.name)).toEqual(["Andi", "Pak Hendra", "Bu Sari", "Raka"]);
    expect(care()).toMatchObject({ phase: "ready", space: "demo", memberId: DEMO_MEMBERS.andi, stored: true });
  });
  it("records a dose once, however often it is pressed, and gives the capsule back on undo", async () => {
    const before = remainingOf(amoxicillin(), care().logs);
    await Promise.all([care().take(amoxicillin(), "NOON"), care().take(amoxicillin(), "NOON")]);
    await care().take(amoxicillin(), "NOON");
    expect(remainingOf(amoxicillin(), care().logs)).toBe(before - 1);
    await care().load("demo");
    expect(remainingOf(amoxicillin(), care().logs)).toBe(before - 1);
    await care().undoDose(care().logs.find((log) => log.id === `${amoxicillin().id}:2026-12-31:NOON`)!);
    await care().load("demo");
    expect(remainingOf(amoxicillin(), care().logs)).toBe(before);
  });
  it("goes back when the browser can't store a dose, instead of pretending", async () => {
    const logs = care().logs;
    const broken = vi.spyOn(db, "putLog").mockRejectedValueOnce(new Error("QuotaExceededError"));
    await care().take(amoxicillin(), "NOON");
    expect(care().logs).toEqual(logs);
    expect(care().notice).toMatchObject({ tone: "bad" });
    broken.mockRestore();
  });
  it("removes a person together with medicines and history", async () => {
    await care().removeMember(DEMO_MEMBERS.andi);
    await care().load("demo");
    expect(care().memberId).toBe(DEMO_MEMBERS.hendra);
    for (const rows of [care().medications, care().logs]) expect(rows.some((row) => row.member_id === DEMO_MEMBERS.andi)).toBe(false);
  });
  it("keeps the sample family and a real one apart", async () => {
    await care().load("family");
    expect(care().members).toEqual([]);
    const stamp = new Date().toISOString();
    const budi = { id: crypto.randomUUID(), relation: "SELF" as const, name: "Budi", birth_year: 1990, weight_kg: null, blood_type: null, allergies: [], conditions: [], created_at: stamp, updated_at: stamp };
    expect(await care().saveMember(budi)).toBe(true);
    await care().load("demo");
    await care().resetDemo();
    expect(care().members).toHaveLength(4);
    await care().load("family");
    expect(care().members).toEqual([budi]);
  });
  it("writes the sample family anew on another day", async () => {
    await care().take(amoxicillin(), "NOON");
    vi.setSystemTime(dateAt("2027-01-02", 9));
    await care().load("demo");
    expect(care().logs.some((log) => log.care_date === "2027-01-01")).toBe(true);
    expect(remainingOf(amoxicillin(), care().logs)).toBe(9);
  });
});
