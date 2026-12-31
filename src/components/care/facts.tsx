"use client";

import { AlarmClock, CircleAlert, PackageOpen, ShieldAlert, Utensils } from "lucide-react";
import type { ReactNode } from "react";
import { dateAt } from "@/lib/care/days";
import { courseEnd, type Dose } from "@/lib/care/schedule";
import { stockOf } from "@/lib/care/stock";
import type { DoseLog, Medication } from "@/lib/care/types";
import { formatAmount, formatClock, formatDay, formatNumber, MEAL_NAMES } from "@/lib/care/words";
import { cn } from "@/lib/utils";

/** "1 kapsul", and for a syrup also the spoons that 5 ml ones make of it. */
export function DoseAmount({ medication, className }: { medication: Medication; className?: string }) {
  const spoons = medication.dosage_form === "SYRUP" && medication.unit === "ml" ? medication.dose_amount / 5 : null;
  const handy = spoons !== null && Number.isInteger(spoons * 2) ? spoons : null;
  return (
    <span className={className}>
      <span className="font-mono font-semibold tabular-nums">{formatAmount(medication.dose_amount, medication.unit)}</span>
      {handy === null ? null : <span className="text-muted"> atau {handy === 0.5 ? "½" : `${Math.floor(handy)}${handy % 1 ? "½" : ""}`} sendok takar 5 ml</span>}
    </span>
  );
}

export function MealNote({ medication, className }: { medication: Medication; className?: string }) {
  if (medication.meal_timing === "PRN_AS_NEEDED") return null;
  return <span className={cn("inline-flex items-center gap-1.5 text-cyan-ink", className)}><Utensils className="size-[1.05em] shrink-0" strokeWidth={2} aria-hidden="true" />{MEAL_NAMES[medication.meal_timing]}</span>;
}

export const CourseBadge = () => <span className="rounded-md bg-coral-deep px-2 py-0.5 font-bold text-white">Wajib dihabiskan</span>;

/** An antibiotic counts down to its last capsule, because stopping early lets the strongest germs survive. */
export function Course({ medication, logs, now }: { medication: Medication; logs: DoseLog[]; now: Date }) {
  const { left } = stockOf(medication, logs);
  const total = Math.max(medication.total_quantity ?? medication.stock_counted, left);
  const end = courseEnd(medication, logs, now);
  return (
    <div className="max-w-[26rem]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-note">
        <CourseBadge />
        <span className="text-muted">{left === 0 ? "Sudah tuntas" : <>Sisa <b className="font-mono font-semibold text-ink tabular-nums">{formatNumber(left)}</b> dari {formatAmount(total, medication.unit)}{end ? <>, habis {formatDay(dateAt(end))}</> : null}</>}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised-2 lansia:h-3" aria-hidden="true"><div className="h-full rounded-full bg-mint transition-[width] duration-500" style={{ width: `${total === 0 ? 0 : (1 - left / total) * 100}%` }} /></div>
    </div>
  );
}

export function StockNote({ medication, logs }: { medication: Medication; logs: DoseLog[] }) {
  const stock = stockOf(medication, logs);
  if (medication.is_antibiotic) return null;
  const rest = formatAmount(stock.left, medication.unit);
  if (stock.level === "ENOUGH") return <span className="text-muted">Sisa <span className="ml-px font-mono tabular-nums">{formatNumber(stock.left)}</span> {medication.unit}</span>;
  const text = stock.level === "EMPTY" ? (stock.left === 0 ? "Stok habis" : `Sisa ${rest}, kurang dari satu dosis`) : stock.days === null ? `Sisa ${rest}, cukup ${stock.doses} kali lagi` : stock.days === 0 ? `Sisa ${rest}, habis hari ini` : `Sisa ${rest}, cukup ${stock.days} hari lagi`;
  return <span className={cn("inline-flex items-center gap-1.5 font-semibold", stock.level === "EMPTY" ? "text-coral-ink" : "text-amber-ink")}><PackageOpen className="size-[1.1em] shrink-0" aria-hidden="true" />{text}</span>;
}

function Line({ tone, icon, children }: { tone: string; icon: ReactNode; children: ReactNode }) {
  return <p className={cn("flex items-start gap-2 text-note font-medium [&>svg]:mt-[0.15em] [&>svg]:size-[1.15em] [&>svg]:shrink-0", tone)}>{icon}<span>{children}</span></p>;
}

export function DoseWarning({ dose }: { dose: Dose }) {
  if (dose.tooSoonAfter !== null) return <Line tone="text-amber-ink" icon={<AlarmClock aria-hidden="true" />}>Dosis terakhir baru {dose.tooSoonAfter < 1 ? "saja diminum" : dose.tooSoonAfter < 60 ? `${dose.tooSoonAfter} menit lalu` : `${Math.floor(dose.tooSoonAfter / 60)} jam lalu`}. Beri jeda dulu.</Line>;
  if (dose.state === "LATE") return <Line tone="text-amber-ink" icon={<CircleAlert aria-hidden="true" />}>Terlewat sejak {formatClock(dose.at)}. Jangan minum dua dosis sekaligus untuk menggantinya.</Line>;
  return null;
}

export function Allergies({ names, className }: { names: string[]; className?: string }) {
  if (names.length === 0) return null;
  return <p className={cn("inline-flex items-center gap-2 rounded-xl bg-coral/12 px-3 py-1.5 text-body font-semibold text-coral-ink lansia:border-2 lansia:border-current", className)}><ShieldAlert className="size-[1.2em] shrink-0" aria-hidden="true" />Alergi {names.join(", ")}</p>;
}
