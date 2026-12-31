import { careDate } from "@/lib/care/days";
import { dosesOf, isActive } from "@/lib/care/schedule";
import type { Family, Slot } from "@/lib/care/types";
import { formatAmount, SLOT_NAMES } from "@/lib/care/words";

export type Alarm = { key: string; title: string; body: string };
/** A notification that comes much later than its hour confuses more than it helps. */
const FRESH = 90 * 60_000;

/** One notification for each person and part of the day whose hour has just come. `sent` holds the keys of those that are already out. */
export function alarmsAt({ members, medications, logs }: Family, now: Date, sent: ReadonlySet<string>): Alarm[] {
  const date = careDate(now);
  return members.flatMap((member) => {
    const doses = dosesOf(medications.filter((row) => row.member_id === member.id && isActive(row)), logs.filter((row) => row.member_id === member.id), date, now);
    const due = doses.filter((dose) => !dose.log && dose.at <= now && now.getTime() - dose.at.getTime() < FRESH);
    const slots = [...new Set(due.map((dose) => dose.slot))] as Slot[];
    return slots.map((slot) => ({
      key: `${date}:${slot}:${member.id}`,
      title: `Obat ${SLOT_NAMES[slot].toLowerCase()} ${member.name}`,
      body: due.filter((dose) => dose.slot === slot).map((dose) => `${dose.medication.brand_name}, ${formatAmount(dose.medication.dose_amount, dose.medication.unit)}`).join("\n"),
    }));
  }).filter((alarm) => !sent.has(alarm.key));
}
