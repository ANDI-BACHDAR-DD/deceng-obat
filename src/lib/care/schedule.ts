import { careDate, shiftDate, slotTime } from "./days";
import { remainingOf } from "./stock";
import { SLOTS, type DoseLog, type Medication, type Slot } from "./types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A dose is due from an hour before its time until two hours after it. */
export const EARLY = HOUR;
export const LATE = 2 * HOUR;

export type DoseState = "TAKEN" | "DUE" | "LATE" | "AHEAD";
export type Dose = {
  key: string;
  medication: Medication;
  slot: Slot;
  at: Date;
  log: DoseLog | null;
  state: DoseState;
  /** Minutes since the last dose of the same medicine, when that is less than half of the usual gap. */
  tooSoonAfter: number | null;
};

export const isScheduled = (medication: Medication): boolean => medication.meal_timing !== "PRN_AS_NEEDED" && medication.slots.length > 0;
export const isActive = (medication: Medication): boolean => medication.stopped_at === null;

/** The same dose always has the same id, so pressing twice, or on two phones, records it once. */
export const doseId = (medicationId: string, date: string, slot: Slot): string => `${medicationId}:${date}:${slot}`;

function lastTaken(medication: Medication, logs: readonly DoseLog[]): DoseLog | null {
  let last: DoseLog | null = null;
  for (const log of logs) if (log.medication_id === medication.id && (!last || log.taken_at > last.taken_at)) last = log;
  return last;
}

/** Shortest gap between two slots of a medicine, round the clock. */
function usualGap(medication: Medication): number {
  const times = SLOTS.filter((slot) => medication.slots.includes(slot)).map((slot) => slotTime("2026-01-01", slot).getTime());
  if (times.length < 2) return 24 * HOUR;
  return Math.min(...times.map((time, index) => (index === 0 ? time + 24 * HOUR - times[times.length - 1]! : time - times[index - 1]!)));
}

function stateAt(at: Date, now: Date): DoseState {
  if (now.getTime() < at.getTime() - EARLY) return "AHEAD";
  return now.getTime() <= at.getTime() + LATE ? "DUE" : "LATE";
}

/** Every scheduled dose of one day, in the order of the day. */
export function dosesOf(medications: readonly Medication[], logs: readonly DoseLog[], date: string, now: Date): Dose[] {
  const byId = new Map(logs.map((log) => [log.id, log]));
  const today = date === careDate(now);
  const doses: Dose[] = [];
  for (const medication of medications) {
    if (!isScheduled(medication)) continue;
    const started = Date.parse(medication.created_at);
    const stopped = medication.stopped_at === null ? Infinity : Date.parse(medication.stopped_at);
    const last = lastTaken(medication, logs);
    // A course of antibiotics ends with its last capsule. Nothing is due after that.
    let units = medication.is_antibiotic ? Math.floor(remainingOf(medication, logs) / medication.dose_amount + 1e-9) : Infinity;
    const courseOver = units === 0 && last ? Date.parse(last.taken_at) : Infinity;
    for (const slot of SLOTS) {
      const key = doseId(medication.id, date, slot);
      const log = byId.get(key) ?? null;
      if (!log && !medication.slots.includes(slot)) continue;
      const at = slotTime(date, slot);
      if (!log) {
        // The dose that was due when the medicine was written down still counts.
        if (at.getTime() + LATE < started || at.getTime() > stopped || at.getTime() > courseOver) continue;
        if (today) {
          if (units <= 0) continue;
          units -= 1;
        }
      }
      const since = last ? now.getTime() - Date.parse(last.taken_at) : Infinity;
      doses.push({
        key,
        medication,
        slot,
        at,
        log,
        state: log ? "TAKEN" : stateAt(at, now),
        tooSoonAfter: !log && since >= 0 && since < usualGap(medication) / 2 ? Math.floor(since / MINUTE) : null,
      });
    }
  }
  return doses.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.medication.created_at.localeCompare(b.medication.created_at) || a.medication.brand_name.localeCompare(b.medication.brand_name));
}

export type Tally = { taken: number; total: number };
export const tally = (doses: readonly Dose[]): Tally => ({ taken: doses.filter((dose) => dose.log).length, total: doses.length });

/** The slot to look at now: the first with something due, else the first late one, else the next one. */
export function currentSlot(doses: readonly Dose[]): Slot | null {
  for (const state of ["DUE", "LATE", "AHEAD"] as const) {
    const found = doses.find((dose) => dose.state === state);
    if (found) return found.slot;
  }
  return null;
}

export type DayTally = Tally & { date: string };
/** The seven days up to today. A day without a single planned dose has a total of 0. */
export function weekOf(medications: readonly Medication[], logs: readonly DoseLog[], now: Date): DayTally[] {
  const today = careDate(now);
  return Array.from({ length: 7 }, (_, index) => {
    const date = shiftDate(today, index - 6);
    return { date, ...tally(dosesOf(medications, logs, date, now)) };
  });
}

/** The day on which the last capsule of a course is taken, if no dose is missed from now on. */
export function courseEnd(medication: Medication, logs: readonly DoseLog[], now: Date): string | null {
  let units = Math.floor(remainingOf(medication, logs) / medication.dose_amount + 1e-9);
  if (units === 0 || !isScheduled(medication)) return null;
  let date = careDate(now);
  units -= dosesOf([medication], logs, date, now).filter((dose) => !dose.log).length;
  while (units > 0) {
    date = shiftDate(date, 1);
    units -= medication.slots.length;
  }
  return date;
}

export type AsNeeded = { last: Date | null; taken: number; most: number; /** Null when a dose is allowed now. */ next: Date | null; reason: "GAP" | "MOST" | null };

/** A medicine as needed: at least the gap between two doses, and no more than the most in any 24 hours. */
export function asNeededOf(medication: Medication, logs: readonly DoseLog[], now: Date): AsNeeded {
  const times = logs.filter((log) => log.medication_id === medication.id).map((log) => Date.parse(log.taken_at)).sort((a, b) => a - b);
  const recent = times.filter((time) => time > now.getTime() - 24 * HOUR);
  const last = times.at(-1) ?? null;
  const gap = last === null ? 0 : last + (medication.min_gap_hours ?? 0) * HOUR;
  const most = medication.frequency_per_day;
  const window = recent.length >= most ? recent[recent.length - most]! + 24 * HOUR : 0;
  const next = Math.max(gap, window);
  const wait = next > now.getTime();
  return { last: last === null ? null : new Date(last), taken: recent.length, most, next: wait ? new Date(next) : null, reason: wait ? (window >= gap ? "MOST" : "GAP") : null };
}
