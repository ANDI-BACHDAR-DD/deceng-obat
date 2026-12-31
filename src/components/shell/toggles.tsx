"use client";

import { ALargeSmall, Moon, Sun } from "lucide-react";
import { setLook, useLansia, useLightTheme } from "@/hooks/use-look";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const light = useLightTheme();
  return (
    <button type="button" onClick={() => setLook("theme", light ? "dark" : "light")} aria-label={light ? "Pakai tampilan gelap" : "Pakai tampilan terang"} className={cn("grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-raised-2 hover:text-ink", className)}>
      {light ? <Moon className="size-[1.125rem]" strokeWidth={1.75} /> : <Sun className="size-[1.125rem]" strokeWidth={1.75} />}
    </button>
  );
}

/** One tap for large letters, strong contrast and one thing at a time. */
export function LansiaToggle() {
  const on = useLansia();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setLook("lansia", on ? "off" : "on")}
      className="group flex min-h-10 shrink-0 items-center gap-2 rounded-full border border-line-strong bg-raised pr-1.5 pl-3 text-note font-semibold transition-colors hover:bg-raised-2 lansia:min-h-12 lansia:border-2 lansia:pl-2.5"
    >
      <ALargeSmall className="size-5 text-cyan-ink max-[429px]:hidden lansia:hidden" strokeWidth={1.9} aria-hidden="true" />
      Mode Lansia
      <span aria-hidden="true" className={cn("relative h-7 w-[2.875rem] rounded-full transition-colors", on ? "bg-mint" : "bg-line-strong")}>
        <span className={cn("absolute top-[0.1875rem] left-[0.1875rem] size-[1.375rem] rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.4)] transition-transform duration-200", on && "translate-x-[1.125rem]")} />
      </span>
    </button>
  );
}
