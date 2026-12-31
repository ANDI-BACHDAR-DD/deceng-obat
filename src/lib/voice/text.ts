import type { AsNeeded, Dose } from "@/lib/care/schedule";
import type { Medication, Slot, Unit } from "@/lib/care/types";
import { formatClock, SLOT_HOURS, SLOT_NAMES } from "@/lib/care/words";

/** Sentences for the ear. Numbers, units and shapes of the screen become words that an Indonesian voice reads without stumbling. */

const DIGITS = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan"];
function whole(value: number): string {
  if (value < 10) return DIGITS[value]!;
  if (value === 10) return "sepuluh";
  if (value === 11) return "sebelas";
  if (value < 20) return `${DIGITS[value - 10]!} belas`;
  const part = (size: number, name: string, one: string) => {
    const many = Math.floor(value / size);
    const rest = value % size;
    return `${many === 1 && one ? one : `${whole(many)} ${name}`}${rest ? ` ${whole(rest)}` : ""}`;
  };
  if (value < 100) return part(10, "puluh", "");
  if (value < 1000) return part(100, "ratus", "seratus");
  if (value < 1_000_000) return part(1000, "ribu", "seribu");
  return String(value);
}
/** 7.5 is "tujuh setengah", 2.25 is "dua koma dua lima". */
export function inWords(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const full = Math.floor(rounded);
  const rest = Math.round((rounded - full) * 100);
  if (rest === 0) return whole(full);
  if (rest === 50) return full === 0 ? "setengah" : `${whole(full)} setengah`;
  return `${whole(full)} koma ${String(rest).padStart(2, "0").replace(/0$/, "").split("").map((digit) => DIGITS[Number(digit)]).join(" ")}`;
}

const UNITS: Record<Unit, string> = { tablet: "tablet", kapsul: "kapsul", ml: "mililiter", tetes: "tetes", semprot: "semprotan" };
const clock = (hour: number, minute = 0) => `pukul ${whole(hour)}${minute ? ` lewat ${whole(minute)} menit` : ""}`;
const clockOf = (at: Date) => {
  const [hour = 0, minute = 0] = formatClock(at).split(":").map(Number);
  return clock(hour, minute);
};

/** Rewrites free text, such as the instructions of a label. */
export function spoken(text: string): string {
  return text
    .replace(/(\d)\s*½/g, "$1,5").replace(/½/g, "0,5")
    .replace(/(\d{1,2})[:.](\d{2})(?=\s|$|[,.])/g, (all, hour: string, minute: string) => (Number(hour) < 24 && Number(minute) < 60 ? clock(Number(hour), Number(minute)).replace("pukul ", "") : all))
    .replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1")
    .replace(/(\d+)\s*mg\s*\/\s*(\d+)?\s*ml/gi, (_, mg: string, ml?: string) => `${mg} miligram per ${ml ? `${ml} ` : ""}mililiter`)
    .replace(/\bmg\b/gi, "miligram").replace(/\bmcg\b/gi, "mikrogram").replace(/\bml\b/gi, "mililiter").replace(/\bkg\b/gi, "kilogram").replace(/\bIU\b/g, "unit")
    .replace(/(\d+)\s*[x×]\s*(?=sehari|\d)/gi, "$1 kali ")
    .replace(/\d+(?:,\d+)?/g, (number) => inWords(Number(number.replace(",", "."))))
    .replace(/[*_~•]/g, "").replace(/\s+/g, " ").trim();
}

export function amountInWords(value: number, unit: Unit): string {
  const spoons = unit === "ml" ? value / 5 : null;
  const handy = spoons !== null && Number.isInteger(spoons * 2) ? `, atau ${inWords(spoons)} sendok takar` : "";
  return `${inWords(value)} ${UNITS[unit]}${handy}`;
}

const MEALS: Record<Medication["meal_timing"], string> = { BEFORE_MEAL: "tiga puluh menit sebelum makan", WITH_MEAL: "bersama makanan", AFTER_MEAL: "sesudah makan", ANYTIME: "", PRN_AS_NEEDED: "hanya bila perlu" };
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What one medicine is, and how to take it. */
export function medicineSpeech(medication: Medication): string[] {
  const meal = MEALS[medication.meal_timing];
  const said = [`${medication.brand_name}.`, `Minum ${amountInWords(medication.dose_amount, medication.unit)}${meal ? `, ${meal}` : ""}.`];
  if (medication.dosage_form === "SYRUP") said.push("Kocok dulu botolnya.");
  if (medication.is_antibiotic) said.push("Ini antibiotik. Habiskan sampai selesai, walaupun sudah merasa sehat.");
  for (const warning of medication.food_warnings) said.push(`${sentence(spoken(warning).replace(/[.!]+$/, ""))}.`);
  return said;
}

export function doseSpeech(dose: Dose): string[] {
  const [name, ...rest] = medicineSpeech(dose.medication);
  const when = `${SLOT_NAMES[dose.slot]}, ${clock(SLOT_HOURS[dose.slot])}.`;
  if (dose.log) return [name!, `Sudah diminum ${clockOf(new Date(dose.log.taken_at))}.`];
  const careful = dose.tooSoonAfter !== null ? ["Dosis sebelumnya baru saja diminum. Tunggu dulu."] : dose.state === "LATE" ? ["Obat ini terlewat. Jangan minum dua dosis sekaligus."] : [];
  return [when, name!, ...careful, ...rest];
}

export function neededSpeech(medication: Medication, state: AsNeeded): string[] {
  const gap = medication.min_gap_hours === null ? "" : `, dengan jeda ${inWords(medication.min_gap_hours)} jam`;
  return [...medicineSpeech(medication), `Paling banyak ${inWords(state.most)} kali dalam dua puluh empat jam${gap}.`, ...(state.next ? [`Sekarang belum boleh. Boleh lagi ${clockOf(state.next)}.`] : [])];
}

/** The whole rest of the day, in the order of the day. */
export function daySpeech(name: string, doses: readonly Dose[]): string[] {
  const open = doses.filter((dose) => !dose.log);
  if (doses.length === 0) return [`Hari ini tidak ada obat terjadwal untuk ${name}.`];
  if (open.length === 0) return [`Semua obat ${name} hari ini sudah diminum.`];
  const said = [`Obat ${name} hari ini. Masih ada ${inWords(open.length)} yang belum diminum.`];
  let slot: Slot | null = null;
  for (const dose of open) {
    if (dose.slot !== slot) said.push(`${SLOT_NAMES[dose.slot]}, ${clock(SLOT_HOURS[dose.slot])}.`);
    slot = dose.slot;
    const meal = MEALS[dose.medication.meal_timing];
    said.push(`${dose.medication.brand_name}, ${amountInWords(dose.medication.dose_amount, dose.medication.unit)}${meal ? `, ${meal}` : ""}.${dose.state === "LATE" ? " Ini terlewat, jangan minum dua dosis sekaligus." : ""}`);
  }
  return said;
}

/** For the syrup page. */
export const rangeSpeech = (drug: string, kg: number, ml: number, times: number, gap: number): string[] => [`${drug}, untuk anak ${inWords(kg)} kilogram.`, `Sekali minum ${amountInWords(ml, "ml")}.`, `Paling banyak ${inWords(times)} kali dalam dua puluh empat jam. Beri jeda paling sedikit ${inWords(gap)} jam.`];
