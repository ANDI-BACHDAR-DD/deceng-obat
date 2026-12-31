import { medicationSchema, memberSchema, type DoseLog, type Medication, type Member } from "@/lib/care/types";
import * as db from "@/lib/db";

/**
 * Keeps two phones of one family alike. Each phone works on its own copy and exchanges changes when there is a connection.
 * The newer change of a row wins. Stock needs no rule, because it is counted from the doses and never written down as a difference.
 */
export type Row = Record<string, unknown> & { id: string; updated_at: string; deleted_at: string | null; changed_at: string };

/** The few things the sync asks of the server. Tests answer them with a PostgreSQL of their own. */
export interface Remote {
  hasProfile(): Promise<boolean>;
  makeProfile(): Promise<void>;
  /** In the order of `changed_at`, at most `PAGE` rows, from this moment on. */
  since(table: db.Table, from: string | null, skip: number): Promise<Row[]>;
  save(table: db.Table, rows: readonly Record<string, unknown>[]): Promise<void>;
  forget(table: db.Table, id: string, at: string): Promise<void>;
}
/** A row the server will never take, such as the 31st person. Trying it again doesn't help. */
export class Rejected extends Error {}
/** The family was removed from the account on another phone. */
export class Wiped extends Error {}

export const PAGE = 500;
const TABLES = ["members", "medications", "dose_logs"] as const;
/** Two phones may write at the same moment, and the later one may be done first. Reading a little of the past again catches it. */
const OVERLAP = 15_000;

const iso = (value: unknown): string | null => {
  const time = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isNaN(time) ? null : new Date(time).toISOString();
};
const pick = (row: Record<string, unknown>, keys: readonly string[]) => Object.fromEntries(keys.map((key) => [key, row[key]]));

/** From the server into the app. Everything is checked like something a person typed, and times get one spelling, because they are compared as text. */
export function incoming(table: db.Table, row: Row): db.Incoming | null {
  const at = iso(row.updated_at);
  if (!at) return null;
  if (row.deleted_at !== null) return { table, id: row.id, at, row: null };
  if (table === "members") {
    const member = memberSchema.safeParse({ ...row, created_at: iso(row.created_at), updated_at: at });
    return member.success ? { table, id: row.id, at, row: member.data } : null;
  }
  if (table === "medications") {
    const medication = medicationSchema.safeParse({ ...row, created_at: iso(row.created_at), stock_counted_at: iso(row.stock_counted_at), stopped_at: row.stopped_at === null ? null : iso(row.stopped_at), updated_at: at });
    return medication.success ? { table, id: row.id, at, row: medication.data } : null;
  }
  const taken = iso(row.taken_at);
  const amount = Number(row.amount);
  if (!taken || !(amount > 0) || typeof row.medication_id !== "string" || typeof row.care_date !== "string") return null;
  return { table, id: row.id, at, row: { id: row.id, medication_id: row.medication_id, care_date: row.care_date.slice(0, 10), slot: (row.slot ?? null) as DoseLog["slot"], amount, taken_at: taken } };
}

const MEMBER = ["id", "relation", "name", "birth_year", "weight_kg", "blood_type", "allergies", "conditions", "created_at"] as const;
const DOSE = ["id", "medication_id", "care_date", "slot", "amount", "taken_at"] as const;
/** From the app to the server. */
export function outgoing(table: db.Table, row: Member | Medication | DoseLog, at: string): Record<string, unknown> {
  const plain = table === "members" ? pick(row, MEMBER) : table === "dose_logs" ? pick(row, DOSE) : { ...row };
  return { ...plain, updated_at: at, deleted_at: null };
}

type Cursors = Partial<Record<db.Table, string>>;
const CURSORS = "sync_cursors";
export const readCursors = async (): Promise<Cursors> => JSON.parse((await db.readSetting(CURSORS)) ?? "{}") as Cursors;

export type Outcome = { received: number; sent: number; rejected: number };

/** One round: first everything new from the others, then everything new from here. */
export async function syncOnce(remote: Remote): Promise<Outcome> {
  const cursors = await readCursors();
  const met = Object.keys(cursors).length > 0;
  if (!(await remote.hasProfile())) {
    if (met) throw new Wiped("The family is gone from the account.");
    await remote.makeProfile();
  }

  let received = 0;
  for (const table of TABLES) {
    const last = cursors[table];
    const from = last ? new Date(Date.parse(last) - OVERLAP).toISOString() : null;
    let newest = last ?? new Date(0).toISOString();
    for (let skip = 0; ; skip += PAGE) {
      const rows = await remote.since(table, from, skip);
      received += await db.merge(rows.map((row) => incoming(table, row)).filter((entry) => entry !== null));
      for (const row of rows) if (Date.parse(row.changed_at) > Date.parse(newest)) newest = row.changed_at;
      if (rows.length < PAGE) break;
    }
    cursors[table] = newest;
    await db.writeSetting(CURSORS, JSON.stringify(cursors));
  }

  let sent = 0;
  let rejected = 0;
  const waiting = await db.pendingChanges();
  const family = await db.readFamily("family");
  const local = { members: new Map(family.members.map((row) => [row.id, row])), medications: new Map(family.medications.map((row) => [row.id, row])), dose_logs: new Map(family.logs.map((row) => [row.id, row])) };
  // People before their medicines, and medicines before their doses, because each points at the one before.
  for (const table of TABLES) {
    const own = waiting.filter((change) => change.table === table);
    for (const change of own.filter((entry) => entry.gone)) {
      await remote.forget(table, change.id, change.at);
      await db.settle([change]);
      sent += 1;
    }
    const rows = own.flatMap((change) => {
      const row = change.gone ? undefined : local[table].get(change.id);
      return row ? [{ change, row: outgoing(table, row, change.at) }] : [];
    });
    for (let at = 0; at < rows.length; at += 100) {
      const batch = rows.slice(at, at + 100);
      try {
        await remote.save(table, batch.map((entry) => entry.row));
        await db.settle(batch.map((entry) => entry.change));
        sent += batch.length;
      } catch (problem) {
        if (!(problem instanceof Rejected)) throw problem;
        // One bad row must not hold up the others.
        for (const entry of batch) {
          try {
            await remote.save(table, [entry.row]);
            await db.settle([entry.change]);
            sent += 1;
          } catch (single) {
            if (!(single instanceof Rejected)) throw single;
            rejected += 1;
          }
        }
      }
    }
  }
  return { received, sent, rejected };
}

/** Starts over with an account: the next round sends everything that is on this phone. */
export async function startOver(): Promise<void> {
  await db.writeSetting(CURSORS, null);
  await db.markAll();
}
