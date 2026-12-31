"use client";

import { create } from "zustand";
import { careDate } from "@/lib/care/days";
import { demoFamily } from "@/lib/care/demo";
import { doseId } from "@/lib/care/schedule";
import type { DoseLog, Family, Medication, Member, Slot } from "@/lib/care/types";
import * as db from "@/lib/db";
import { useRemind } from "./remind";

const SPACE_KEY = "deceng-obat-space";
const memberKey = (space: db.Space) => `deceng-obat-member-${space}`;
const EMPTY: Family = { members: [], medications: [], logs: [] };

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse. The choice then lasts until the page closes.
  }
}

/** The sync listens here. It is not imported, because it has to read this store itself. */
let onChange: (() => void) | null = null;
export const whenFamilyChanges = (listener: () => void): void => {
  onChange = listener;
};
/** Writes on their way to the disk. Whoever reads the family anew waits for them, or it would bring back what was just changed. */
const writing = new Set<Promise<void>>();

const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("deceng-obat");

export type Notice = { id: number; text: string; tone: "good" | "bad"; undo?: () => void };

type CareState = Family & {
  phase: "loading" | "ready";
  space: db.Space;
  memberId: string | null;
  /** The day on which the family was read, as YYYY-MM-DD. */
  loadedOn: string | null;
  /** False when the browser refuses to store anything. The sample family then lives in memory only. */
  stored: boolean;
  notice: Notice | null;
  load: (space?: db.Space) => Promise<void>;
  resetDemo: () => Promise<void>;
  chooseMember: (id: string) => void;
  saveMember: (member: Member) => Promise<boolean>;
  removeMember: (id: string) => Promise<void>;
  saveMedication: (medication: Medication, text?: string) => Promise<boolean>;
  removeMedication: (id: string) => Promise<void>;
  take: (medication: Medication, slot: Slot | null) => Promise<void>;
  undoDose: (log: DoseLog) => Promise<void>;
  say: (text: string, tone?: Notice["tone"], undo?: () => void) => void;
  dismiss: () => void;
};

const put = <T extends { id: string }>(rows: readonly T[], row: T): T[] => (rows.some((old) => old.id === row.id) ? rows.map((old) => (old.id === row.id ? row : old)) : [...rows, row]);

export const useCare = create<CareState>((set, get) => {
  /** Shows a change at once, then stores it. If storing fails, the screen goes back, because a dose that only looks recorded is worse than none. */
  async function commit(change: Partial<Family>, store: () => Promise<void>): Promise<boolean> {
    const { members, medications, logs, stored, space } = get();
    set(change);
    if (!stored) return true;
    const work = store();
    writing.add(work);
    try {
      await work;
      channel?.postMessage(space);
      if (space === "family") onChange?.();
      return true;
    } catch {
      set({ members, medications, logs });
      get().say("Perubahan tidak tersimpan. Periksa ruang kosong di perangkat, lalu coba lagi.", "bad");
      return false;
    } finally {
      writing.delete(work);
    }
  }

  return {
    ...EMPTY,
    phase: "loading",
    space: "demo",
    memberId: null,
    loadedOn: null,
    stored: true,
    notice: null,

    async load(wanted) {
      const space = wanted ?? (recall(SPACE_KEY) === "family" ? "family" : "demo");
      const now = new Date();
      let family: Family;
      let stored = true;
      try {
        if (space === "demo" && (await db.seededOn("demo")) !== careDate(now)) await db.writeFamily("demo", demoFamily(now), careDate(now));
        do {
          await Promise.allSettled(writing);
          family = await db.readFamily(space);
        } while (writing.size > 0);
      } catch {
        stored = false;
        family = space === "demo" ? demoFamily(now) : EMPTY;
      }
      const last = recall(memberKey(space));
      const memberId = family.members.some((member) => member.id === last) ? last : (family.members[0]?.id ?? null);
      if (wanted) remember(SPACE_KEY, space);
      set({ ...family, space, memberId, stored, loadedOn: careDate(now), phase: "ready" });
      // Asks the browser not to clear the notes of a real family when the disk fills up.
      if (space === "family" && family.members.length > 0) void navigator.storage?.persist?.().catch(() => false);
    },
    async resetDemo() {
      const now = new Date();
      const family = demoFamily(now);
      if (await commit(family, () => db.writeFamily("demo", family, careDate(now)))) get().say("Data contoh kembali seperti semula.");
    },
    chooseMember(id) {
      set({ memberId: id });
      remember(memberKey(get().space), id);
    },
    async saveMember(member) {
      const { space, members } = get();
      const saved = await commit({ members: put(members, member) }, () => db.putMember(space, member));
      if (saved) get().chooseMember(member.id);
      return saved;
    },
    async removeMember(id) {
      const { space, members, medications, logs, memberId } = get();
      const rest = members.filter((member) => member.id !== id);
      const gone = members.find((member) => member.id === id);
      const saved = await commit({ members: rest, medications: medications.filter((row) => row.member_id !== id), logs: logs.filter((row) => row.member_id !== id) }, () => db.removeMember(space, id));
      if (!saved) return;
      useRemind.getState().forget(id);
      if (memberId === id) set({ memberId: rest[0]?.id ?? null });
      get().say(`${gone?.name ?? "Anggota"} sudah dihapus beserta catatan obatnya.`);
    },
    async saveMedication(medication, text) {
      const { space, medications } = get();
      const saved = await commit({ medications: put(medications, medication) }, () => db.putMedication(space, medication));
      if (saved && text) get().say(text);
      return saved;
    },
    async removeMedication(id) {
      const { space, medications, logs } = get();
      const gone = medications.find((row) => row.id === id);
      if (await commit({ medications: medications.filter((row) => row.id !== id), logs: logs.filter((row) => row.medication_id !== id) }, () => db.removeMedication(space, id))) get().say(`${gone?.brand_name ?? "Obat"} sudah dihapus.`);
    },
    async take(medication, slot) {
      const { space, logs } = get();
      const now = new Date();
      const date = careDate(now);
      const log: DoseLog = {
        id: slot ? doseId(medication.id, date, slot) : `${medication.id}:${now.getTime()}`,
        member_id: medication.member_id, medication_id: medication.id, care_date: date, slot, amount: medication.dose_amount, taken_at: now.toISOString(),
      };
      if (logs.some((old) => old.id === log.id)) return;
      if (await commit({ logs: [...logs, log] }, () => db.putLog(space, log))) get().say(`${medication.brand_name} dicatat sudah diminum.`, "good", () => void get().undoDose(log));
    },
    async undoDose(log) {
      const { space, logs } = get();
      if (await commit({ logs: logs.filter((old) => old.id !== log.id) }, () => db.removeLog(space, log.id))) get().say("Catatan dibatalkan. Stoknya kembali.");
    },
    say(text, tone = "good", undo) {
      set({ notice: { id: Date.now() + Math.random(), text, tone, undo } });
    },
    dismiss() {
      set({ notice: null });
    },
  };
});

/** Another tab changed something. */
export function listenToOtherTabs(): () => void {
  const listen = (event: MessageEvent<db.Space>) => {
    if (event.data === useCare.getState().space) void useCare.getState().load();
  };
  channel?.addEventListener("message", listen);
  return () => channel?.removeEventListener("message", listen);
}
