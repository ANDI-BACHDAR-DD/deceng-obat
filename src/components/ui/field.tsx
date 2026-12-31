"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const BOX = "w-full rounded-xl border border-line-strong bg-well px-3.5 text-base text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-cyan focus:outline-2 focus:outline-offset-0 focus:outline-cyan/40 data-flag:border-amber aria-invalid:border-coral lansia:border-2";

type Extra = { label: string; hint?: ReactNode; problem?: string; /** Needs a second look, but isn't wrong. */ flag?: string };

function Frame({ id, label, hint, problem, flag, children }: Extra & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-note font-medium text-muted">{label}</label>
      {children}
      {problem ? <p id={`${id}-problem`} role="alert" className="mt-1.5 text-note font-medium text-coral-ink">{problem}</p> : null}
      {flag && !problem ? <p id={`${id}-flag`} className="mt-1.5 text-note font-medium text-amber-ink">{flag}</p> : null}
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-note text-faint">{hint}</p> : null}
    </div>
  );
}
const about = (id: string, { hint, problem, flag }: Pick<Extra, "hint" | "problem" | "flag">) => ({
  "data-flag": flag && !problem ? true : undefined,
  "aria-invalid": problem ? true : undefined,
  "aria-describedby": [problem && `${id}-problem`, flag && !problem && `${id}-flag`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
});

export function Field({ label, hint, problem, flag, className, ...props }: ComponentProps<"input"> & Extra) {
  const id = useId();
  return <Frame id={id} label={label} hint={hint} problem={problem} flag={flag}><input id={id} {...about(id, { hint, problem, flag })} className={cn(BOX, "h-12", className)} {...props} /></Frame>;
}

export function TextArea({ label, hint, problem, flag, className, ...props }: ComponentProps<"textarea"> & Extra) {
  const id = useId();
  return <Frame id={id} label={label} hint={hint} problem={problem} flag={flag}><textarea id={id} rows={3} {...about(id, { hint, problem, flag })} className={cn(BOX, "block resize-y py-3 leading-relaxed", className)} {...props} /></Frame>;
}

export function Select({ label, hint, problem, flag, options, className, ...props }: ComponentProps<"select"> & Extra & { options: readonly { value: string; label: string }[] }) {
  const id = useId();
  return (
    <Frame id={id} label={label} hint={hint} problem={problem} flag={flag}>
      <select
        id={id}
        {...about(id, { hint, problem, flag })}
        className={cn(BOX, "h-12 appearance-none bg-raised pr-10", className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' stroke='%2384969d' stroke-width='2' stroke-linecap='round' viewBox='0 0 24 24'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E\")", backgroundPosition: "right 0.625rem center", backgroundSize: "1.25rem", backgroundRepeat: "no-repeat" }}
        {...props}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </Frame>
  );
}
