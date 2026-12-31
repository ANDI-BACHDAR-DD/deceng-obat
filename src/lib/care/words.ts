import type { BloodType, Colour, DosageForm, MealTiming, Relation, Slot, Unit } from "./types";

export const SLOT_NAMES: Record<Slot, string> = { MORNING: "Pagi", NOON: "Siang", EVENING: "Malam", BEDTIME: "Sebelum tidur" };
export const SLOT_HOURS: Record<Slot, number> = { MORNING: 7, NOON: 13, EVENING: 19, BEDTIME: 22 };
export const slotClock = (slot: Slot): string => `${String(SLOT_HOURS[slot]).padStart(2, "0")}:00`;

export const MEAL_NAMES: Record<MealTiming, string> = {
  BEFORE_MEAL: "30 menit sebelum makan",
  WITH_MEAL: "Bersama makanan",
  AFTER_MEAL: "Sesudah makan",
  ANYTIME: "Boleh kapan saja",
  PRN_AS_NEEDED: "Hanya bila perlu",
};
export const FORM_NAMES: Record<DosageForm, string> = { TABLET: "Tablet", CAPSULE: "Kapsul", SYRUP: "Sirup", DROPS: "Tetes", INHALER: "Hirup" };
export const FORM_UNITS: Record<DosageForm, readonly Unit[]> = { TABLET: ["tablet"], CAPSULE: ["kapsul"], SYRUP: ["ml"], DROPS: ["ml", "tetes"], INHALER: ["semprot"] };
export const RELATION_NAMES: Record<Relation, string> = { SELF: "Saya", FATHER: "Ayah", MOTHER: "Ibu", SPOUSE: "Pasangan", CHILD: "Anak", OTHER: "Lainnya" };
export const COLOUR_NAMES: Record<Colour, string> = { white: "Putih", yellow: "Kuning", orange: "Jingga", red: "Merah", pink: "Merah muda", purple: "Ungu", blue: "Biru", green: "Hijau", brown: "Cokelat", black: "Hitam" };
export const BLOOD_NAMES: Record<BloodType, string> = { A: "A", B: "B", AB: "AB", O: "O" };

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
export const formatNumber = (value: number): string => number.format(value);
export const formatAmount = (value: number, unit: Unit): string => `${number.format(value)} ${unit}`;

const clock = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** With a colon. Indonesian writes a dot, which looks like a decimal number next to a dose. */
export const formatClock = (at: Date): string => clock.format(at).replace(".", ":");
const day = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" });
export const formatDay = (at: Date): string => day.format(at);

/** Reads what people type: 7,5 as well as 7.5. */
export function parseNumber(value: string): number | null {
  const plain = value.trim().replace(",", ".");
  if (plain === "") return null;
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : Number.NaN;
}

export function ageOf(birthYear: number | null, now: Date): number | null {
  return birthYear === null ? null : Math.max(0, now.getFullYear() - birthYear);
}
