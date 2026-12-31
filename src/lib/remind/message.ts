import type { Dose } from "@/lib/care/schedule";
import type { Member, Slot } from "@/lib/care/types";
import { formatAmount, MEAL_NAMES, SLOT_NAMES, slotClock } from "@/lib/care/words";

export type Reader = "PERSON" | "CARER";
/** Parents read their own reminder. For a child, and for yourself, somebody else helps. */
export const usualReader = (member: Pick<Member, "relation">): Reader => (member.relation === "CHILD" || member.relation === "SELF" ? "CARER" : "PERSON");

export function greeting(hour: number): string {
  return hour < 3 ? "Selamat malam" : hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
}

/** WhatsApp turns *this* into bold and _this_ into italics. A name with such a sign would change the whole line. */
const plain = (text: string) => text.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();

function line({ medication, state, slot }: Dose): string {
  const parts = [plain([medication.brand_name, medication.strength_label].filter(Boolean).join(" ")), formatAmount(medication.dose_amount, medication.unit)];
  if (medication.meal_timing !== "ANYTIME") parts.push(MEAL_NAMES[medication.meal_timing].toLowerCase());
  const notes = [medication.is_antibiotic ? "antibiotik, harus habis" : null, state === "LATE" ? `terlewat sejak ${slotClock(slot)}, jangan minum dobel` : null].filter(Boolean);
  return `- ${parts.join(", ")}${notes.length > 0 ? ` (${notes.join("; ")})` : ""}`;
}

/** What is still open today, or in one part of the day. Null when there is nothing left to remind of. */
export function reminder({ member, doses, now, slot = null, reader = usualReader(member) }: { member: Pick<Member, "name" | "relation">; doses: readonly Dose[]; now: Date; slot?: Slot | null; reader?: Reader }): string | null {
  const open = doses.filter((dose) => !dose.log && (slot === null || dose.slot === slot));
  if (open.length === 0) return null;
  const name = plain(member.name);
  const when = slot === null ? "hari ini" : slot === "BEDTIME" ? "sebelum tidur" : `${SLOT_NAMES[slot].toLowerCase()} ini`;
  const opening = reader === "PERSON" ? `${greeting(now.getHours())}, ${name}. Mengingatkan obat ${when} yang belum diminum:` : `${greeting(now.getHours())}. Minta tolong ingatkan ${name}, obat ${when} yang belum diminum:`;
  const slots = [...new Set(open.map((dose) => dose.slot))];
  const groups = slots.map((part) => [`*${SLOT_NAMES[part]}, pukul ${slotClock(part)}*`, ...open.filter((dose) => dose.slot === part).map(line)].join("\n"));
  return [opening, ...groups, reader === "PERSON" ? "Kalau sudah diminum, tolong balas pesan ini. Terima kasih." : "Kalau sudah diminum, tolong kabari. Terima kasih."].join("\n\n");
}

/** 0812-3456-7890, +62 812 3456 7890 and 812 3456 7890 are the same number. WhatsApp wants 6281234567890. Null if it can't be one. */
export function waNumber(typed: string): string | null {
  const abroad = /^\s*(?:\+|00)/.test(typed);
  if (/[^\d\s()+.-]/.test(typed)) return null;
  const digits = typed.replace(/\D/g, "").replace(/^00/, "");
  const full = abroad || digits.startsWith("62") ? digits.replace(/^620/, "62") : digits.startsWith("0") ? `62${digits.slice(1)}` : digits.startsWith("8") ? `62${digits}` : "";
  if (full.startsWith("62")) return /^628\d{7,11}$/.test(full) ? full : null;
  return /^[1-9]\d{7,14}$/.test(full) ? full : null;
}
/** +62 812-3456-7890, for the eye. */
export const showNumber = (number: string): string => (number.startsWith("62") ? `0${number.slice(2)}`.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3") : `+${number}`);

/** Without a number, WhatsApp asks whom to send it to. */
export const waLink = (text: string, number: string | null): string => `https://wa.me/${number ?? ""}?text=${encodeURIComponent(text)}`;
