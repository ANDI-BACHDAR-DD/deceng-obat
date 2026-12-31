"use client";

import { create } from "zustand";
import { NOBODY, type Contact } from "@/lib/card/card";

/** Numbers and the switch for notifications stay on this device, also when a family is shared later. Somebody's phone number is theirs. */
const numberKey = (memberId: string) => `deceng-obat-wa-${memberId}`;
const contactKey = (memberId: string) => `deceng-obat-contact-${memberId}`;
const ALARM = "deceng-obat-alarm";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse. The setting then lasts until the page closes.
  }
}

type RemindState = {
  numbers: Record<string, string | null>;
  numberOf: (memberId: string) => string | null;
  keepNumber: (memberId: string, number: string | null) => void;
  contacts: Record<string, Contact>;
  contactOf: (memberId: string) => Contact;
  keepContact: (memberId: string, contact: Contact) => void;
  /** Everything this device keeps about a person beside the family itself. */
  forget: (memberId: string) => void;
  alarm: boolean;
  readAlarm: () => void;
  setAlarm: (on: boolean) => Promise<"ON" | "OFF" | "DENIED" | "UNKNOWN">;
};

export const useRemind = create<RemindState>((set, get) => ({
  numbers: {},
  numberOf: (memberId) => (memberId in get().numbers ? get().numbers[memberId]! : read(numberKey(memberId))),
  keepNumber(memberId, number) {
    write(numberKey(memberId), number);
    set({ numbers: { ...get().numbers, [memberId]: number } });
  },
  contacts: {},
  contactOf(memberId) {
    const kept = get().contacts[memberId];
    if (kept) return kept;
    try {
      const value = JSON.parse(read(contactKey(memberId)) ?? "null") as Partial<Record<keyof Contact, unknown>> | null;
      const text = (entry: unknown) => (typeof entry === "string" ? entry : "");
      return value ? { name: text(value.name), phone: text(value.phone), note: text(value.note) } : NOBODY;
    } catch {
      return NOBODY;
    }
  },
  keepContact(memberId, contact) {
    write(contactKey(memberId), contact.name || contact.phone || contact.note ? JSON.stringify(contact) : null);
    set({ contacts: { ...get().contacts, [memberId]: contact } });
  },
  forget(memberId) {
    write(numberKey(memberId), null);
    write(contactKey(memberId), null);
    const without = <T,>(rows: Record<string, T>) => Object.fromEntries(Object.entries(rows).filter(([id]) => id !== memberId));
    set({ numbers: without(get().numbers), contacts: without(get().contacts) });
  },
  alarm: false,
  readAlarm() {
    set({ alarm: read(ALARM) === "on" && "Notification" in window && Notification.permission === "granted" });
  },
  async setAlarm(on) {
    if (!on) {
      write(ALARM, null);
      set({ alarm: false });
      return "OFF";
    }
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return "UNKNOWN";
    const answer = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (answer !== "granted") return "DENIED";
    write(ALARM, "on");
    set({ alarm: true });
    return "ON";
  },
}));
