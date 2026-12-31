"use client";

import { useMemo } from "react";
import { careDate } from "@/lib/care/days";
import { currentSlot, dosesOf, tally, type Dose, type Tally } from "@/lib/care/schedule";
import type { DoseLog, Medication, Member, Slot } from "@/lib/care/types";
import { useCare } from "@/stores/care";
import { useNow } from "./use-now";

export type Today = { now: Date; member: Member; medications: Medication[]; logs: DoseLog[]; doses: Dose[]; count: Tally; slot: Slot | null };

/** The person in view, with what they take, have taken and still have to take today. */
export function useToday(): Today | null {
  const time = useNow();
  const { members, medications, logs, memberId } = useCare();
  return useMemo(() => {
    const member = members.find((row) => row.id === memberId);
    if (!member) return null;
    // A dose may be marked between two ticks of the clock. It must not look like one from the future.
    const now = new Date(logs.reduce((latest, log) => Math.max(latest, Date.parse(log.taken_at)), time));
    const own = medications.filter((row) => row.member_id === member.id);
    const taken = logs.filter((row) => row.member_id === member.id);
    const doses = dosesOf(own, taken, careDate(now), now);
    return { now, member, medications: own, logs: taken, doses, count: tally(doses), slot: currentSlot(doses) };
  }, [time, members, medications, logs, memberId]);
}
