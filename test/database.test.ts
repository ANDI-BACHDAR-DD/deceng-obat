import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { dateAt } from "@/lib/care/days";
import { demoFamily } from "@/lib/care/demo";
import type { DoseLog } from "@/lib/care/types";

const andi = { id: "00000000-0000-4000-8000-000000000001", email: "andi@example.com" };
const siti = { id: "00000000-0000-4000-8000-000000000002", email: "siti@example.com" };
const family = demoFamily(dateAt("2026-12-31", 14));
let db: PGlite;

/** Runs a statement the way the Data API does: with the role and the token of whoever asks. */
async function as<T = Record<string, unknown>>(who: typeof andi | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who ? { sub: who.id, email: who.email } : {})]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
function insert(who: typeof andi | null, view: string, row: Record<string, unknown>, more = "") {
  const names = Object.keys(row);
  return as(who, `insert into ${view} (${names.join(", ")}) values (${names.map((_, at) => `$${at + 1}`).join(", ")}) ${more}`, Object.values(row));
}
const dose = (log: DoseLog) => ({ id: log.id, medication_id: log.medication_id, care_date: log.care_date, slot: log.slot, amount: log.amount, taken_at: log.taken_at, updated_at: log.taken_at });

beforeAll(async () => {
  db = new PGlite();
  // The parts of a Supabase project that the migrations rely on, open default grants on public included.
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    insert into auth.users values ('${andi.id}', '${andi.email}'), ('${siti.id}', '${siti.email}');
  `);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) await db.exec(readFileSync(new URL(file, folder), "utf8"));
  for (const who of [andi, siti]) await insert(who, "deceng_obat_profiles", { id: who.id, email: who.email });
  for (const row of family.members) await insert(andi, "deceng_obat_members", row);
  for (const row of family.medications) await insert(andi, "deceng_obat_medications", row);
  for (const row of family.logs) await insert(andi, "deceng_obat_doses", dose(row));
});

describe("the optional copy in Supabase", () => {
  it("takes what the app has, field by field", async () => {
    const [counts] = await as(andi, "select (select count(*)::int from deceng_obat_members) as members, (select count(*)::int from deceng_obat_medications) as medications, (select count(*)::int from deceng_obat_doses) as doses");
    expect(counts).toEqual({ members: family.members.length, medications: family.medications.length, doses: family.logs.length });
  });
  it("is empty for everybody else, and shut for guests", async () => {
    for (const view of ["members", "medications", "doses"]) {
      expect(await as(siti, `select id from deceng_obat_${view}`)).toEqual([]);
      expect(await as(siti, `delete from deceng_obat_${view} returning id`)).toEqual([]);
      await expect(as(null, `select id from deceng_obat_${view}`)).rejects.toThrow(/permission denied/);
    }
    expect(await as(siti, "select email from deceng_obat_profiles")).toEqual([{ email: siti.email }]);
  });
  it("doesn't let anybody write into another family", async () => {
    const medicine = { ...family.medications[0]!, id: "10000000-0000-4000-8000-000000000009" };
    await expect(insert(siti, "deceng_obat_medications", medicine)).rejects.toThrow(/foreign key/);
    await expect(insert(siti, "deceng_obat_medications", { ...medicine, owner_id: andi.id })).rejects.toThrow(/row-level security/);
    await expect(insert(siti, "deceng_obat_doses", { ...dose(family.logs[0]!), id: `${family.logs[0]!.medication_id}:2027-01-05:NOON`, slot: "NOON" })).rejects.toThrow(/foreign key/);
  });
  it("counts a dose once when two phones mark it", async () => {
    const row = dose(family.logs.find((log) => log.slot)!);
    await expect(insert(andi, "deceng_obat_doses", row)).rejects.toThrow(/duplicate key/);
    await insert(andi, "deceng_obat_doses", row, "on conflict (id) do nothing");
    await expect(insert(andi, "deceng_obat_doses", { ...row, id: `${row.medication_id}:${row.care_date}:WRONG` })).rejects.toThrow(/check constraint/);
  });
  it("keeps the newer of two changes, whichever arrives last", async () => {
    const { id } = family.members[1]!;
    await as(andi, "update deceng_obat_members set name = 'Bapak', updated_at = '2027-01-02T10:00:00Z' where id = $1", [id]);
    await as(andi, "update deceng_obat_members set name = 'Lama', updated_at = '2027-01-01T10:00:00Z' where id = $1", [id]);
    expect(await as(andi, "select name from deceng_obat_members where id = $1", [id])).toEqual([{ name: "Bapak" }]);
  });
  it("refuses a schedule that makes no sense", async () => {
    const medicine = { ...family.medications[0]!, id: "10000000-0000-4000-8000-000000000008" };
    await expect(insert(andi, "deceng_obat_medications", { ...medicine, slots: [] })).rejects.toThrow(/check constraint/);
    await expect(insert(andi, "deceng_obat_medications", { ...medicine, slots: ["MIDNIGHT"] })).rejects.toThrow(/check constraint/);
    await expect(insert(andi, "deceng_obat_medications", { ...medicine, dose_amount: 0 })).rejects.toThrow(/check constraint/);
  });
});
