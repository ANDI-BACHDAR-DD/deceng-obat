"use client";

import { Square, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVoice } from "@/stores/voice";

/** Reads something out in Indonesian, and stops at the second press. Small next to a name, with words elsewhere, and huge in Mode Lansia. */
export function SpeakButton({ id, lines, what, label, giant = false, className }: { id: string; lines: () => string[]; /** For screen readers: what is read out. */ what: string; label?: ReactNode; giant?: boolean; className?: string }) {
  const here = useVoice((state) => state.speaking === id);
  const press = () => (here ? useVoice.getState().stop() : void useVoice.getState().speak(id, lines()));
  const Icon = here ? Square : Volume2;
  const name = here ? "Hentikan suara" : `Bacakan ${what}`;
  if (giant) return <Button size="giant" className={cn(here && "border-cyan-ink text-cyan-ink", className)} aria-label={name} onClick={press}><Icon strokeWidth={2.5} />{here ? "HENTIKAN" : (label ?? "BACAKAN")}</Button>;
  if (label) return <Button className={cn(here && "border-cyan-ink text-cyan-ink", className)} aria-label={here ? name : undefined} onClick={press}><Icon />{here ? "Hentikan suara" : label}</Button>;
  return <button type="button" onClick={press} aria-label={name} title={here ? "Hentikan" : "Bacakan"} className={cn("-my-1.5 grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-raised-2 hover:text-ink", here ? "bg-cyan/15 text-cyan-ink" : "text-faint", className)}><Icon className={here ? "size-3.5 fill-current" : "size-[1.125rem]"} strokeWidth={1.9} /></button>;
}
