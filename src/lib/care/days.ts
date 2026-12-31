import type { Slot } from "./types";
import { SLOT_HOURS } from "./words";

/** A day of care runs from 3 in the morning, so that the last dose of the evening may be marked after midnight. */
export const DAY_STARTS_AT = 3;

const two = (value: number) => String(value).padStart(2, "0");
const stamp = (at: Date) => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;

function parts(date: string): [number, number, number] {
  const [year = 1970, month = 1, day = 1] = date.split("-").map(Number);
  return [year, month - 1, day];
}

export function careDate(now: Date): string {
  return stamp(new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - DAY_STARTS_AT, now.getMinutes()));
}

export function shiftDate(date: string, days: number): string {
  const [year, month, day] = parts(date);
  return stamp(new Date(year, month, day + days));
}

/** The moment of a slot, on the clock of this device. */
export function slotTime(date: string, slot: Slot): Date {
  const [year, month, day] = parts(date);
  return new Date(year, month, day, SLOT_HOURS[slot]);
}

export function dateAt(date: string, hour = 12, minute = 0): Date {
  const [year, month, day] = parts(date);
  return new Date(year, month, day, hour, minute);
}
