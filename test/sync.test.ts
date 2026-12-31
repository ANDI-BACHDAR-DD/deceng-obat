import "fake-indexeddb/auto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { IDBFactory } from "fake-indexeddb";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { demoFamily } from "@/lib/care/demo";
import { remainingOf } from "@/lib/care/stock";
import type { DoseLog, Medication, Member } from "@/lib/care/types";
import type { Table } from "@/lib/db";
import type { Remote, Row } from "@/lib/sync/engine";

/** Two phones with a database each, and the real migrations on a PostgreSQL between them. */
const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const VIEWS: Record<Table, string> = { members: "deceng_obat_members", medications: "deceng_obat_medications", dose_logs: "deceng_obat_doses" };
let pg: PGlite;

async function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []): Promise<T[]> {
  return pg.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user, email: `${user}@example.com` })]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}
/** Answers in the shapes of the Data API: numbers as numbers, times with an offset. */
const asApi = (row: Record<string, unknown>): Row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value instanceof Date ? (key === "care_date" ? value.toISOString().slice(0, 10) : value.toISOString().replace("Z", "+00:00")) : ["weight_kg", "strength_mg", "dose_amount", "min_gap_hours", "total_quantity", "stock_counted", "amount"].includes(key) && value !== null ? Number(value) : value])) as Row;

type Phone = { db: typeof import("@/lib/db"); sync: () => Promise<import("@/lib/sync/engine").Outcome>; engine: typeof import("@/lib/sync/engine"); offline: boolean; calls: string[] };
async function phone(user = USER): Promise<Phone> {
  vi.resetModules();
  globalThis.indexedDB = new IDBFactory();
  const db = await import("@/lib/db");
  const engine = await import("@/lib/sync/engine");
  await db.database("family");
  const made: Phone = { db, engine, offline: false, calls: [], sync: () => engine.syncOnce(remote) };
  const run = async <T>(work: () => Promise<T>): Promise<T> => {
    if (made.offline) throw new TypeError("Failed to fetch");
    try {
      return await work();
    } catch (problem) {
      const code = (problem as { code?: string }).code ?? "";
      throw /^2[23]/.test(code) ? new engine.Rejected((problem as Error).message) : problem;
    }
  };
  const remote: Remote = {
    hasProfile: () => run(async () => (await as(user, "select id from deceng_obat_profiles")).length === 1),
    makeProfile: () => run(async () => void (await as(user, "insert into deceng_obat_profiles (id, email) values ($1, $2)", [user, `${user}@example.com`]))),
    since: (table, from, skip) => run(async () => (await as(user, `select * from ${VIEWS[table]} where changed_at >= $1 order by changed_at, id limit ${engine.PAGE} offset ${skip}`, [from ?? "-infinity"])).map(asApi)),
    save: (table, rows) => run(async () => {
      made.calls.push(`save ${table} ${rows.length}`);
      await pg.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user })]);
        await tx.exec("set local role authenticated");
        for (const row of rows) {
          const names = Object.keys(row);
          await tx.query(`insert into ${VIEWS[table]} (${names.join(", ")}) values (${names.map((_, at) => `$${at + 1}`).join(", ")}) on conflict (id) do update set ${names.filter((name) => name !== "id").map((name) => `${name} = excluded.${name}`).join(", ")}`, Object.values(row));
        }
      });
    }),
    forget: (table, id, at) => run(async () => void (await as(user, `update ${VIEWS[table]} set deleted_at = $1, updated_at = $1 where id = $2`, [at, id]))),
  };
  return made;
}

const now = new Date();
const demo = demoFamily(now);
const [andi, hendra] = demo.members as [Member, Member];
const pills = demo.medications.filter((row) => row.member_id === hendra.id) as [Medication, Medication];
const dose = (medication: Medication, day: string, at = new Date()): DoseLog => ({ id: `${medication.id}:${day}:MORNING`, member_id: medication.member_id, medication_id: medication.id, care_date: day, slot: "MORNING", amount: medication.dose_amount, taken_at: at.toISOString() });
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
async function fill({ db }: Phone) {
  for (const member of [andi, hendra]) await db.putMember("family", member);
  for (const medication of pills) await db.putMedication("family", medication);
  await db.putLog("family", dose(pills[0], "2026-12-30"));
}

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    insert into auth.users values ('${USER}', '${USER}@example.com'), ('${OTHER}', '${OTHER}@example.com');
  `);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) await pg.exec(readFileSync(new URL(file, folder), "utf8"));
});
beforeEach(async () => {
  await pg.exec("delete from deceng_obat.profiles");
});

describe("two phones of one family", () => {
  it("end up with the same family, field by field, and then stay quiet", async () => {
    const [a, b] = [await phone(), await phone()];
    await fill(a);
    expect(await a.sync()).toMatchObject({ sent: 5, rejected: 0 });
    expect(await b.sync()).toMatchObject({ received: 5, sent: 0 });
    const { members, medications, logs } = await b.db.readFamily("family");
    // The time of the last change is the time of sending. Everything else arrives as it was.
    const bare = (rows: readonly (Member | Medication)[]) => rows.map((row) => ({ ...row, updated_at: "" }));
    expect(bare(members)).toEqual(bare([andi, hendra]));
    expect(bare(medications)).toEqual(expect.arrayContaining(bare(pills)));
    expect(logs).toHaveLength(1);
    await a.sync();
    a.calls.length = b.calls.length = 0;
    expect([await a.sync(), await b.sync()]).toEqual([{ received: 0, sent: 0, rejected: 0 }, { received: 0, sent: 0, rejected: 0 }]);
    expect([...a.calls, ...b.calls]).toEqual([]);
  });
  it("count a dose once when both mark it, and give the tablet back when one takes the mark away", async () => {
    const [a, b] = [await phone(), await phone()];
    await fill(a);
    await a.sync();
    await b.sync();
    for (const one of [a, b]) await one.db.putLog("family", dose(pills[0], "2026-12-31"));
    for (const one of [a, b, a]) await one.sync();
    const left = async ({ db }: Phone) => remainingOf(pills[0], (await db.readFamily("family")).logs);
    const before = await left(a);
    expect(await left(b)).toBe(before);
    await tick();
    await b.db.removeLog("family", dose(pills[0], "2026-12-31").id);
    for (const one of [b, a]) await one.sync();
    expect([await left(a), await left(b)]).toEqual([before + 1, before + 1]);
    await tick();
    await a.db.putLog("family", dose(pills[0], "2026-12-31"));
    for (const one of [a, b]) await one.sync();
    expect(await left(b)).toBe(before);
  });
  it("keep the newer of two changes, also when the older one arrives later", async () => {
    const [a, b] = [await phone(), await phone()];
    await fill(a);
    await a.sync();
    await b.sync();
    b.offline = true;
    await b.db.putMember("family", { ...hendra, weight_kg: 70 });
    await expect(b.sync()).rejects.toThrow("Failed to fetch");
    await tick();
    await a.db.putMember("family", { ...hendra, weight_kg: 74 });
    await a.sync();
    b.offline = false;
    for (const one of [b, a, b]) await one.sync();
    for (const { db } of [a, b]) expect((await db.readFamily("family")).members.find((row) => row.id === hendra.id)?.weight_kg).toBe(74);
  });
  it("forget a removed person everywhere, and the server forgets what was written about them", async () => {
    const [a, b] = [await phone(), await phone()];
    await fill(a);
    await a.sync();
    await b.sync();
    await tick();
    await a.db.removeMember("family", hendra.id);
    for (const one of [a, b]) await one.sync();
    expect(await b.db.readFamily("family")).toMatchObject({ members: [{ id: andi.id }], medications: [], logs: [] });
    const rest = JSON.stringify([await as(USER, "select * from deceng_obat_members where deleted_at is not null"), await as(USER, "select * from deceng_obat_medications"), await as(USER, "select * from deceng_obat_doses")]);
    for (const word of ["Hendra", "Penisilin", "Hipertensi", "Amlodipine", "Metformin", "2026-12-30"]) expect(rest).not.toContain(word);
    // A phone that is new to the family doesn't stumble over the markers.
    const c = await phone();
    await c.sync();
    expect((await c.db.readFamily("family")).members).toHaveLength(1);
  });
  it("lose nothing when a change happens while another is on its way", async () => {
    const a = await phone();
    await fill(a);
    const [first] = (await a.db.pendingChanges()).filter((change) => change.id === hendra.id);
    await tick();
    await a.db.putMember("family", { ...hendra, weight_kg: 80 });
    await a.db.settle([first!]);
    expect((await a.db.pendingChanges()).some((change) => change.id === hendra.id)).toBe(true);
  });
  it("move more rows than fit into one answer", async () => {
    const [a, b] = [await phone(), await phone()];
    await fill(a);
    const days = Array.from({ length: a.engine.PAGE + 40 }, (_, at) => new Date(Date.UTC(2024, 0, 1 + at)).toISOString().slice(0, 10));
    for (const day of days) await a.db.putLog("family", dose(pills[0], day));
    await a.sync();
    await b.sync();
    expect((await b.db.readFamily("family")).logs).toHaveLength(days.length + 1);
  }, 60_000);
});

describe("accounts", () => {
  it("don't see each other", async () => {
    const [a, stranger] = [await phone(), await phone(OTHER)];
    await fill(a);
    await a.sync();
    await stranger.sync();
    expect((await stranger.db.readFamily("family")).members).toEqual([]);
  });
  it("say so when the family was taken out of the account, keep this phone's copy, and can start over", async () => {
    const a = await phone();
    await fill(a);
    await a.sync();
    await as(USER, "delete from deceng_obat_profiles");
    expect(await as(USER, "select id from deceng_obat_members")).toEqual([]);
    await expect(a.sync()).rejects.toBeInstanceOf(a.engine.Wiped);
    expect((await a.db.readFamily("family")).members).toHaveLength(2);
    await a.engine.startOver();
    expect(await a.sync()).toMatchObject({ sent: 5 });
  });
  it("put the families of two phones together when both had one", async () => {
    const [a, b] = [await phone(), await phone()];
    await a.db.putMember("family", andi);
    await b.db.putMember("family", hendra);
    for (const one of [a, b, a]) await one.sync();
    for (const { db } of [a, b]) expect((await db.readFamily("family")).members.map((row) => row.name)).toEqual(["Andi", "Pak Hendra"]);
  });
});

it("doesn't let one row that the server refuses hold up the others", async () => {
  const a = await phone();
  await fill(a);
  await a.db.putMedication("family", { ...pills[1], id: crypto.randomUUID(), brand_name: "x".repeat(200) });
  expect(await a.sync()).toMatchObject({ sent: 5, rejected: 1 });
  expect(await a.db.pendingChanges()).toHaveLength(1);
});
it("can change one of 30 people, but not add a 31st", async () => {
  const a = await phone();
  const people = Array.from({ length: 30 }, (_, at) => ({ ...andi, id: crypto.randomUUID(), name: `Orang ${at}` }));
  for (const person of people) await a.db.putMember("family", person);
  expect(await a.sync()).toMatchObject({ sent: 30 });
  await a.db.putMember("family", { ...people[3]!, name: "Lain" });
  expect(await a.sync()).toMatchObject({ sent: 1, rejected: 0 });
  await a.db.putMember("family", { ...andi, id: crypto.randomUUID() });
  expect(await a.sync()).toMatchObject({ rejected: 1 });
});
it("drops what it can't understand", async () => {
  const { incoming } = await import("@/lib/sync/engine");
  const row = { ...asApi({ ...andi }), deleted_at: null, changed_at: now.toISOString() } as Row;
  expect(incoming("members", row)).toMatchObject({ row: { name: "Andi" } });
  expect(incoming("members", { ...row, name: "" })).toBeNull();
  expect(incoming("members", { ...row, updated_at: "soon" })).toBeNull();
});
it("leaves the sample family out of it", async () => {
  const a = await phone();
  await a.db.putMember("demo", andi);
  await a.db.removeMember("demo", andi.id);
  expect(await a.db.pendingChanges()).toEqual([]);
});
