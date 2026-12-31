"use client";

import { create } from "zustand";

/** Numbers and the switch for notifications stay on this device, also when a family is shared later. Somebody's phone number is theirs. */
const numberKey = (memberId: string) => `deceng-obat-wa-${memberId}`;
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
