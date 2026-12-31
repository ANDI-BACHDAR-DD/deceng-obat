"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { DoseLog, Family, Medication, Member } from "./care/types";

/** The sample family and your own live in two databases, so trying things out can never touch real notes. */
export type Space = "demo" | "family";

interface CareDB extends DBSchema {
  members: { key: string; value: Member };
  medications: { key: string; value: Medication; indexes: { member_id: string } };
  dose_logs: { key: string; value: DoseLog; indexes: { member_id: string; medication_id: string } };
  /** `seeded_on` is the day for which the sample family was written. */
  settings: { key: string; value: string };
}
export type Care = IDBPDatabase<CareDB>;

const open = new Map<Space, Promise<Care>>();

export function database(space: Space): Promise<Care> {
  let db = open.get(space);
  if (!db) {
    db = openDB<CareDB>(`deceng-obat-${space}`, 1, {
      upgrade(fresh) {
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

export async function putMember(space: Space, member: Member): Promise<void> {
  await (await database(space)).put("members", member);
}

/** A person leaves together with their medicines and their history. */
export async function removeMember(space: Space, id: string): Promise<void> {
  const tx = (await database(space)).transaction(["members", "medications", "dose_logs"], "readwrite");
  await tx.objectStore("members").delete(id);
  for (const name of ["medications", "dose_logs"] as const) {
    const store = tx.objectStore(name);
    for (const key of await store.index("member_id").getAllKeys(id)) await store.delete(key);
  }
  await tx.done;
}

export async function putMedication(space: Space, medication: Medication): Promise<void> {
  await (await database(space)).put("medications", medication);
}

export async function removeMedication(space: Space, id: string): Promise<void> {
  const tx = (await database(space)).transaction(["medications", "dose_logs"], "readwrite");
  await tx.objectStore("medications").delete(id);
  const logs = tx.objectStore("dose_logs");
  for (const key of await logs.index("medication_id").getAllKeys(id)) await logs.delete(key);
  await tx.done;
}

export async function putLog(space: Space, log: DoseLog): Promise<void> {
  await (await database(space)).put("dose_logs", log);
}

export async function removeLog(space: Space, id: string): Promise<void> {
  await (await database(space)).delete("dose_logs", id);
}
