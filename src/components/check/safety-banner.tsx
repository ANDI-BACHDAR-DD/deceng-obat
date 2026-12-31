"use client";

import { ChevronRight, CircleAlert, OctagonAlert } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { isActive } from "@/lib/care/schedule";
import type { Medication, Member } from "@/lib/care/types";
import { review } from "@/lib/drugs/check";
import { cn } from "@/lib/utils";

/** Stands above the schedule as long as two of its medicines, or one of them and the person, don't go together. */
export function SafetyBanner({ member, medications, now }: { member: Member; medications: Medication[]; now: Date }) {
  const year = now.getFullYear();
  const findings = useMemo(() => review(medications.filter(isActive), member, new Date(year, 6)).findings.filter((finding) => finding.level !== "SPACED"), [medications, member, year]);
  const first = findings[0];
  if (!first) return null;
  const severe = first.level === "SEVERE";
  const Icon = severe ? OctagonAlert : CircleAlert;
  return (
    <Link href="/interactions" className={cn("flex items-center gap-3.5 rounded-2xl px-4 py-3.5 transition-colors lansia:border-2 lansia:border-current", severe ? "bg-coral/14 text-coral-ink hover:bg-coral/20" : "bg-amber/14 text-amber-ink hover:bg-amber/20")}>
      <Icon className="size-6 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0 flex-1"><b className="block text-body font-bold">{first.title}</b><span className="block text-note text-ink">{first.effect}{findings.length > 1 ? ` Ada ${findings.length - 1} hal lain.` : ""}</span></span>
      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}
