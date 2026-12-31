import { dateAt } from "@/lib/care/days";
import { courseEnd, isActive, isScheduled } from "@/lib/care/schedule";
import { stockOf, type Stock } from "@/lib/care/stock";
import { SLOTS, type DoseLog, type Medication, type Member } from "@/lib/care/types";
import { ageOf, formatAmount, formatClock, formatNumber, MEAL_NAMES, SLOT_NAMES } from "@/lib/care/words";
import { groupsOf, substanceName, substancesIn, type Group, type SubstanceId } from "@/lib/drugs/substances";

/** Whom to call, and what else a doctor should know. It stays on this phone. */
export type Contact = { name: string; phone: string; note: string };
export const NOBODY: Contact = { name: "", phone: "", note: "" };

/** What an emergency room wants to know at once, because it changes what they may give. */
const MARKS: readonly { mark: string; groups?: readonly Group[]; substances?: readonly SubstanceId[]; words?: RegExp }[] = [
  { mark: "Pengencer darah", groups: ["anticoagulant", "aspirin"], substances: ["clopidogrel"], words: /heparin|enoxaparin|dabigatran|apixaban|edoxaban|ticagrelor|prasugrel/i },
  { mark: "Obat diabetes", groups: ["sulfonylurea"], substances: ["metformin"], words: /insulin|gliptin|gliflozin|pioglitazon|akarbos|acarbos|glikuidon|gliquidon/i },
  { mark: "Obat jantung", groups: ["nitrate"], words: /digo[xk]|amiodaron/i },
  { mark: "Obat tekanan darah", groups: ["pressure"] },
  { mark: "Steroid", groups: ["steroid"], words: /hidrokortison|hydrocortison|betametason|betamethason/i },
  { mark: "Opioid", groups: ["opioid"], words: /morfin|morphin|fentan[iy]l|oksikodon|oxycodon/i },
];
export function markOf(medication: Pick<Medication, "brand_name" | "generic_active_ingredient">): string | null {
  const text = `${medication.generic_active_ingredient} ${medication.brand_name}`;
  const substances = substancesIn(text);
  return MARKS.find((entry) => entry.words?.test(text) || substances.some((id) => entry.substances?.includes(id) || groupsOf(id).some((group) => entry.groups?.includes(group))))?.mark ?? null;
}

const short = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
export const formatShort = (at: Date): string => short.format(at);
/** "hari ini 07:09", "kemarin 19:02", "28 Des 2026 07:10". */
export function formatWhen(at: Date, now: Date): string {
  const day = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const ago = Math.round((day(now) - day(at)) / 86_400_000);
  return `${ago === 0 ? "hari ini" : ago === 1 ? "kemarin" : formatShort(at)} ${formatClock(at)}`;
}

export type CardMedicine = { id: string; name: string; ingredient: string; dose: string; when: string; last: string; since: string; mark: string | null; medication: Medication };
export type EmergencyCard = {
  name: string;
  facts: { label: string; value: string }[];
  allergies: string[];
  conditions: string[];
  medicines: CardMedicine[];
  contact: Contact;
  made: Date;
};

/** The ingredient behind a brand, and nothing when the name says it already. */
function ingredientOf({ brand_name, generic_active_ingredient }: Medication): string {
  const known = substancesIn(generic_active_ingredient).map(substanceName);
  const same = brand_name.trim().toLowerCase() === generic_active_ingredient.trim().toLowerCase() || known.some((name) => brand_name.toLowerCase().startsWith(name.toLowerCase()));
  return same ? "" : generic_active_ingredient;
}

/** "Pagi, siang dan malam", in the order of the day. */
function slotList({ slots }: Medication): string {
  const names = SLOTS.filter((slot) => slots.includes(slot)).map((slot, index) => (index === 0 ? SLOT_NAMES[slot] : SLOT_NAMES[slot].toLowerCase()));
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} dan ${names.at(-1)!}`;
}

export function cardOf(member: Member, medications: readonly Medication[], logs: readonly DoseLog[], contact: Contact, now: Date): EmergencyCard {
  const age = ageOf(member.birth_year, now);
  const own = medications.filter((row) => row.member_id === member.id && isActive(row) && !(row.is_antibiotic && stockOf(row, logs).level === "EMPTY"));
  const medicines = own.map((row): CardMedicine => {
    const last = logs.filter((log) => log.medication_id === row.id).reduce<string | null>((latest, log) => (latest === null || log.taken_at > latest ? log.taken_at : latest), null);
    const meal = isScheduled(row) && row.meal_timing !== "ANYTIME" ? `, ${MEAL_NAMES[row.meal_timing].toLowerCase()}` : "";
    return {
      id: row.id, medication: row, mark: markOf(row), ingredient: ingredientOf(row),
      name: [row.brand_name, row.strength_label].filter(Boolean).join(" "),
      dose: formatAmount(row.dose_amount, row.unit),
      when: isScheduled(row) ? `${slotList(row)}${meal}` : `Bila perlu, paling banyak ${row.frequency_per_day} kali sehari`,
      last: last ? formatWhen(new Date(last), now) : "belum tercatat",
      since: formatShort(new Date(row.created_at)),
    };
  });
  // What changes a treatment stands first, then the rest of the regular medicines, then those as needed.
  const rank = (entry: CardMedicine) => (entry.mark ? 0 : 1) + (isScheduled(entry.medication) ? 0 : 2);
  return {
    name: member.name, allergies: member.allergies, conditions: member.conditions, contact, made: now,
    medicines: medicines.sort((a, b) => rank(a) - rank(b)),
    facts: [
      { label: "Umur", value: age === null ? "" : `${age} tahun` },
      { label: "Berat", value: member.weight_kg === null ? "" : `${formatNumber(member.weight_kg)} kg` },
      { label: "Golongan darah", value: member.blood_type ?? "" },
    ].filter((fact) => fact.value !== ""),
  };
}

export type StockRow = { medication: Medication; member: Member; stock: Stock; /** The day of the last dose, as YYYY-MM-DD. */ until: string | null };
/** Every medicine that will run out one day, the most urgent first. A course of antibiotics is meant to end, so it isn't in the list. */
export function stockRows(members: readonly Member[], medications: readonly Medication[], logs: readonly DoseLog[], now: Date): StockRow[] {
  const rows = members.flatMap((member) => medications.filter((row) => row.member_id === member.id && isActive(row) && !row.is_antibiotic).map((medication) => ({ medication, member, stock: stockOf(medication, logs), until: courseEnd(medication, logs, now) })));
  const level = { EMPTY: 0, LOW: 1, ENOUGH: 2 } as const;
  return rows.sort((a, b) => level[a.stock.level] - level[b.stock.level] || (a.stock.days ?? 9999) - (b.stock.days ?? 9999) || a.medication.brand_name.localeCompare(b.medication.brand_name));
}
export const untilText = (until: string | null): string | null => (until ? `cukup sampai ${formatShort(dateAt(until))}` : null);

/** A new package next to what is left. The count starts again from now, so doses of before don't count twice. */
export function refilled(medication: Medication, logs: readonly DoseLog[], added: number, now: Date): Medication {
  const { left } = stockOf(medication, logs);
  const count = Math.round((left + added) * 100) / 100;
  return { ...medication, stock_counted: count, total_quantity: count || null, stock_counted_at: now.toISOString(), updated_at: now.toISOString() };
}

/** What to bring from the pharmacy, as a message. */
export function shoppingList(rows: readonly StockRow[]): string | null {
  const low = rows.filter((row) => row.stock.level !== "ENOUGH");
  if (low.length === 0) return null;
  return ["Obat yang perlu dibeli:", ...low.map(({ medication, member, stock }) => `- ${[medication.brand_name, medication.strength_label].filter(Boolean).join(" ")} untuk ${member.name}, ${stock.left === 0 ? "sudah habis" : `sisa ${formatAmount(stock.left, medication.unit)}`}`)].join("\n");
}
