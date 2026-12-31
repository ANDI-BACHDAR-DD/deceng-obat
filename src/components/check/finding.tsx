import { CircleAlert, Clock, OctagonAlert } from "lucide-react";
import type { Finding } from "@/lib/drugs/check";
import { SOURCES, type SourceId } from "@/lib/drugs/sources";
import { cn } from "@/lib/utils";

const LOOK = {
  SEVERE: { icon: OctagonAlert, box: "bg-coral/12", ink: "text-coral-ink", line: "bg-coral" },
  MODERATE: { icon: CircleAlert, box: "bg-amber/12", ink: "text-amber-ink", line: "bg-amber" },
  SPACED: { icon: Clock, box: "bg-mint/10", ink: "text-mint-ink", line: "bg-mint" },
} as const;

export function Source({ id }: { id: SourceId | null }) {
  if (id === null) return null;
  const { name, url } = SOURCES[id];
  return <p className="text-note text-faint">Sumber: <a href={url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{name}</a></p>;
}

/** What happens, what to do about it, and who says so. */
export function FindingCard({ finding, active, onActive }: { finding: Finding; active?: boolean; onActive?: (id: string | null) => void }) {
  const { icon: Icon, box, ink } = LOOK[finding.level];
  return (
    <article onPointerEnter={() => onActive?.(finding.id)} onPointerLeave={() => onActive?.(null)} className={cn("flex gap-3.5 rounded-2xl p-4 transition-shadow sm:gap-4 sm:p-5 lansia:border-2 lansia:border-current lansia:max-sm:flex-col", box, ink, active && "ring-2 ring-current")}>
      <Icon className="mt-0.5 size-6 shrink-0" strokeWidth={2} aria-hidden="true" />
      <div className="min-w-0 space-y-1.5">
        <h4 className="text-[1.0625rem] leading-snug font-bold tracking-[-0.01em]">{finding.title}</h4>
        <p className="text-body text-ink">{finding.effect}</p>
        <p className="text-body font-semibold text-ink">{finding.advice}</p>
        <Source id={finding.source} />
      </div>
    </article>
  );
}

/** The same in two lines, for the form and for a scanned label. */
export function FindingLines({ findings }: { findings: readonly Finding[] }) {
  if (findings.length === 0) return null;
  return (
    <ul className="space-y-2">
      {findings.map((finding) => {
        const { icon: Icon, box, ink } = LOOK[finding.level];
        return (
          <li key={finding.id} className={cn("flex items-start gap-2.5 rounded-2xl px-3.5 py-3 text-note lansia:border-2 lansia:border-current", box, ink)}>
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0"><b className="block font-bold">{finding.title}</b><span className="text-ink">{finding.effect} <b className="font-semibold">{finding.advice}</b></span></p>
          </li>
        );
      })}
    </ul>
  );
}
