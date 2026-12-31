"use client";

import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction, type StoreNames } from "idb";
import type { DoseLog, Family, Medication, Member } from "./care/types";

/** The sample family and your own live in two databases, so trying things out can never touch real notes. */
export type Space = "demo" | "family";

export type Table = "members" | "medications" | "dose_logs";
export type Change = { key: string; table: Table; id: string; /** When it happened, on the clock of this phone. */ at: string; gone: boolean };

interface CareDB extends DBSchema {
  members: { key: string; value: Member };
  medications: { key: string; value: Medication; indexes: { member_id: string } };
  dose_logs: { key: string; value: DoseLog; indexes: { member_id: string; medication_id: string } };
  /** What this phone changed and hasn't sent yet. Only the real family has any, and it is kept without an account too. */
  changes: { key: string; value: Change };
  /** `seeded_on` is the day for which the sample family was written. */
  settings: { key: string; value: string };
}
export type Care = IDBPDatabase<CareDB>;

const open = new Map<Space, Promise<Care>>();

export function database(space: Space): Promise<Care> {
  let db = open.get(space);
  if (!db) {
    db = openDB<CareDB>(`deceng-obat-${space}`, 2, {
      upgrade(fresh, before) {
        if (before < 2) fresh.createObjectStore("changes", { keyPath: "key" });
        if (before >= 1) return;
        fresh.createObjectStore("members", { keyPath: "id" });
        fresh.createObjectStore("medications", { keyPath: "id" }).createIndex("member_id", "member_id");
        const logs = fresh.createObjectStore("dose_logs", { keyPath: "id" });
        logs.createIndex("member_id", "member_id");
        logs.createIndex("medication_id", "medication_id");
        fresh.createObjectStore("settings");
      },
      // A newer version of the app in another tab wants to change the database. Letting go here keeps it from waiting forever.
      blocking: (_current, _blocked, event) => {
        (event.target as IDBDatabase | null)?.close();
        open.delete(space);
      },
      terminated: () => open.delete(space),
    });
    db.catch(() => open.delete(space));
    open.set(space, db);
  }
  return db;
}

export async function readFamily(space: Space): Promise<Family> {
  const tx = (await database(space)).transaction(["members", "medications", "dose_logs"]);
  const [members, medications, logs] = await Promise.all([tx.objectStore("members").getAll(), tx.objectStore("medications").getAll(), tx.objectStore("dose_logs").getAll()]);
  await tx.done;
  return { members: members.sort((a, b) => a.created_at.localeCompare(b.created_at)), medications: medications.sort((a, b) => a.created_at.localeCompare(b.created_at)), logs };
}

/** Replaces everything in one transaction: either the whole family is there afterwards, or nothing has changed. */
export async function writeFamily(space: Space, family: Family, seededOn: string | null): Promise<void> {
  const tx = (await database(space)).transaction(["members", "medications", "dose_logs", "settings"], "readwrite");
  await Promise.all([
    tx.objectStore("members").clear(),
    tx.objectStore("medications").clear(),
    tx.objectStore("dose_logs").clear(),
    ...family.members.map((row) => tx.objectStore("members").put(row)),
    ...family.medications.map((row) => tx.objectStore("medications").put(row)),
    ...family.logs.map((row) => tx.objectStore("dose_logs").put(row)),
    seededOn === null ? tx.objectStore("settings").delete("seeded_on") : tx.objectStore("settings").put(seededOn, "seeded_on"),
  ]);
  await tx.done;
}

export async function seededOn(space: Space): Promise<string | null> {
  return (await (await database(space)).get("settings", "seeded_on")) ?? null;
}

const changed = (table: Table, id: string, gone = false, at = new Date().toISOString()): Change => ({ key: `${table}:${id}`, table, id, at, gone });

/** Writes a row and notes that it has to be sent, both or neither. */
async function put<T extends Table>(space: Space, table: T, row: CareDB[T]["value"]): Promise<void> {
  const tx = (await database(space)).transaction([table, "changes"], "readwrite");
  await Promise.all([(tx.objectStore(table) as unknown as { put(value: unknown): Promise<unknown> }).put(row), space === "family" ? tx.objectStore("changes").put(changed(table, row.id)) : undefined, tx.done]);
}
export const putMember = (space: Space, member: Member): Promise<void> => put(space, "members", member);
export const putMedication = (space: Space, medication: Medication): Promise<void> => put(space, "medications", medication);
export const putLog = (space: Space, log: DoseLog): Promise<void> => put(space, "dose_logs", log);

type Writing = IDBPTransaction<CareDB, ArrayLike<StoreNames<CareDB>>, "readwrite">;
const ALL = ["members", "medications", "dose_logs", "changes"] as const;

/** A medicine leaves with its history. Nothing about the history is sent any more: the server forgets it together with the medicine. */
async function dropMedication(tx: Writing, id: string): Promise<void> {
  await tx.objectStore("medications").delete(id);
  await tx.objectStore("changes").delete(`medications:${id}`);
  const logs = tx.objectStore("dose_logs");
  for (const key of await logs.index("medication_id").getAllKeys(id)) {
    await logs.delete(key);
    await tx.objectStore("changes").delete(`dose_logs:${key}`);
  }
}
async function dropMember(tx: Writing, id: string): Promise<void> {
  await tx.objectStore("members").delete(id);
  await tx.objectStore("changes").delete(`members:${id}`);
  for (const key of await tx.objectStore("medications").index("member_id").getAllKeys(id)) await dropMedication(tx, key);
}

/** A person leaves together with their medicines and their history. */
export async function removeMember(space: Space, id: string): Promise<void> {
  const tx = (await database(space)).transaction(ALL, "readwrite") as unknown as Writing;
  await dropMember(tx, id);
  if (space === "family") await tx.objectStore("changes").put(changed("members", id, true));
  await tx.done;
}

export async function removeMedication(space: Space, id: string): Promise<void> {
  const tx = (await database(space)).transaction(ALL, "readwrite") as unknown as Writing;
  await dropMedication(tx, id);
  if (space === "family") await tx.objectStore("changes").put(changed("medications", id, true));
  await tx.done;
}

export async function removeLog(space: Space, id: string): Promise<void> {
  const tx = (await database(space)).transaction(["dose_logs", "changes"], "readwrite");
  await tx.objectStore("dose_logs").delete(id);
  if (space === "family") await tx.objectStore("changes").put(changed("dose_logs", id, true));
  await tx.done;
}

/* Below: what the optional sync needs. It only ever touches the real family. */

export const pendingChanges = async (): Promise<Change[]> => (await database("family")).getAll("changes");

/** Notes everything as not sent yet, for the first meeting with an account. Each row keeps the time of its last change. */
export async function markAll(): Promise<void> {
  const tx = (await database("family")).transaction(ALL, "readwrite");
  const changes = tx.objectStore("changes");
  const waiting = new Set(await changes.getAllKeys());
  const note = async (table: Table, id: string, at: string) => {
    if (!waiting.has(`${table}:${id}`)) await changes.put(changed(table, id, false, at));
  };
  for (const row of await tx.objectStore("members").getAll()) await note("members", row.id, row.updated_at);
  for (const row of await tx.objectStore("medications").getAll()) await note("medications", row.id, row.updated_at);
  for (const row of await tx.objectStore("dose_logs").getAll()) await note("dose_logs", row.id, row.taken_at);
  await tx.done;
}

/** Takes changes off the list once they arrived, unless the same row changed again in the meantime. */
export async function settle(sent: readonly Change[]): Promise<void> {
  const tx = (await database("family")).transaction("changes", "readwrite");
  for (const { key, at } of sent) if ((await tx.store.get(key))?.at === at) await tx.store.delete(key);
  await tx.done;
}

export type Incoming = { table: "members"; id: string; at: string; row: Member | null } | { table: "medications"; id: string; at: string; row: Medication | null } | { table: "dose_logs"; id: string; at: string; row: Omit<DoseLog, "member_id"> | null };

const alike = (a: object, b: object): boolean => {
  const text = (value: object) => JSON.stringify(Object.entries(value).sort(([one], [other]) => one.localeCompare(other)));
  return text(a) === text(b);
};

/** Brings in what other phones changed, and counts what is really new here. A null row was removed there. Whatever this phone changed later, and hasn't sent, stays. */
export async function merge(incoming: readonly Incoming[]): Promise<number> {
  const tx = (await database("family")).transaction(ALL, "readwrite") as unknown as Writing;
  const changes = tx.objectStore("changes");
  let applied = 0;
  for (const entry of incoming) {
    const own = await changes.get(`${entry.table}:${entry.id}`);
    if (own && Date.parse(own.at) >= Date.parse(entry.at)) continue;
    if (own) await changes.delete(own.key);
    const store = tx.objectStore(entry.table);
    const before = await store.get(entry.id);
    if (entry.table === "members") {
      if (entry.row) await tx.objectStore("members").put(entry.row);
      else await dropMember(tx, entry.id);
    } else if (entry.table === "medications") {
      // Without its person, a medicine has nowhere to go.
      if (entry.row && (await tx.objectStore("members").getKey(entry.row.member_id))) await tx.objectStore("medications").put(entry.row);
      else await dropMedication(tx, entry.id);
    } else {
      const medication = entry.row ? await tx.objectStore("medications").get(entry.row.medication_id) : undefined;
      if (entry.row && medication) await tx.objectStore("dose_logs").put({ ...entry.row, member_id: medication.member_id });
      else await tx.objectStore("dose_logs").delete(entry.id);
    }
    const after = await store.get(entry.id);
    if (before && after ? !alike(before, after) : before !== after) applied += 1;
  }
  await tx.done;
  return applied;
}

/** Empties the family of this phone, for a phone that now belongs to another account. */
export async function clearFamily(): Promise<void> {
  const tx = (await database("family")).transaction([...ALL, "settings"], "readwrite");
  await Promise.all([...ALL.map((name) => tx.objectStore(name).clear()), tx.objectStore("settings").clear(), tx.done]);
}

export async function readSetting(key: string): Promise<string | null> {
  return (await (await database("family")).get("settings", key)) ?? null;
}
export async function writeSetting(key: string, value: string | null): Promise<void> {
  const db = await database("family");
  if (value === null) await db.delete("settings", key);
  else await db.put("settings", value, key);
}
