"use client";

import { PillArt } from "@/components/care/pill-art";
import type { Medication } from "@/lib/care/types";
import type { Checked, Finding } from "@/lib/drugs/check";
import { cn } from "@/lib/utils";

type Shown = Checked & { look: Pick<Medication, "dosage_form" | "colour" | "second_colour"> | null };
const STROKE = { SEVERE: "var(--color-coral)", MODERATE: "var(--color-amber)", SPACED: "var(--color-mint)" } as const;
const RANK = { SEVERE: 0, MODERATE: 1, SPACED: 2 } as const;

/** The medicines in a ring, with a line between two that touch each other. The list beside it says the same in words, so screen readers skip this. */
export function ComboMap({ medicines, findings, active }: { medicines: readonly Shown[]; findings: readonly Finding[]; active: string | null }) {
  const count = medicines.length;
  // One or two need no ring, only a row.
  const tall = count > 2 ? 100 : 52;
  const middle = count > 2 ? 46 : 22;
  const places = new Map(
    medicines.map((medicine, index) => {
      if (count === 1) return [medicine.id, { x: 50, y: middle }];
      const angle = (index / count) * 2 * Math.PI - Math.PI / 2 - (count === 2 ? Math.PI / 2 : 0);
      return [medicine.id, { x: 50 + 34 * Math.cos(angle), y: middle + 33 * Math.sin(angle) }];
    }),
  );
  const pairs = findings.filter((finding) => finding.medicines.length === 2).toSorted((a, b) => RANK[b.level] - RANK[a.level]);
  const own = (id: string) => findings.filter((finding) => finding.medicines.length === 1 && finding.medicines[0] === id).toSorted((a, b) => RANK[a.level] - RANK[b.level])[0];
  const size = count > 7 ? "size-11" : count > 5 ? "size-13" : "size-16";
  return (
    <div aria-hidden="true" className={cn("relative mx-auto w-full max-w-[22rem]", count > 2 ? "aspect-square" : "aspect-[100/52]")}>
      <svg viewBox={`0 0 100 ${tall}`} className="absolute inset-0 size-full overflow-visible">
        {count > 2 ? <circle cx="50" cy="46" r="33.5" fill="none" stroke="var(--line-strong)" strokeWidth="0.35" strokeDasharray="0.6 1.8" strokeLinecap="round" /> : null}
        {pairs.map((finding) => {
          const a = places.get(finding.medicines[0]!);
          const b = places.get(finding.medicines[1]!);
          if (!a || !b) return null;
          return <line key={finding.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={STROKE[finding.level]} strokeWidth={active === finding.id ? 2.4 : finding.level === "SEVERE" ? 1.5 : 1.1} strokeDasharray={finding.level === "SPACED" ? "2.4 2.2" : undefined} strokeLinecap="round" className="transition-[stroke-width,opacity] duration-200" opacity={active !== null && active !== finding.id ? 0.25 : 1} />;
        })}
      </svg>
      {medicines.map((medicine) => {
        const { x, y } = places.get(medicine.id)!;
        const mark = own(medicine.id);
        return (
          <div key={medicine.id} className="absolute flex w-0 flex-col items-center transition-[left,top] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ left: `${x}%`, top: `${(y / tall) * 100}%` }}>
            <span className={cn("animate-settle -mt-8 grid shrink-0 place-items-center rounded-full border bg-raised", size, count > 5 && "-mt-6", medicine.look === null ? "border-dashed border-cyan-ink" : "border-line-strong", mark && (mark.level === "SEVERE" ? "border-2 border-solid border-coral" : "border-2 border-solid border-amber"))}>
              <PillArt look={medicine.look ?? { dosage_form: "TABLET", colour: "white", second_colour: null }} className="size-[72%]" />
            </span>
            <span className="mt-1 w-28 text-center text-xs leading-tight font-semibold"><span className="box-decoration-clone rounded bg-raised px-1 py-0.5">{medicine.brand_name}</span></span>
          </div>
        );
      })}
    </div>
  );
}
