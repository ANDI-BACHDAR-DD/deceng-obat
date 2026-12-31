"use client";

import { Baby, Blend, CalendarClock, ScanLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const PAGES = [
  { href: "/", name: "Jadwal", icon: CalendarClock },
  { href: "/scan", name: "Pindai", icon: ScanLine },
  { href: "/interactions", name: "Interaksi", icon: Blend },
  { href: "/pediatric", name: "Sirup anak", icon: Baby },
] as const;

/** On a wide screen the pages stand next to the name. Mode Lansia needs that room for itself until the screen is wider still. */
export function HeaderNav() {
  const here = usePathname();
  return (
    <nav aria-label="Halaman" className="ml-1 hidden items-center gap-0.5 md:flex lg:ml-4 lg:gap-1 lansia:max-lg:hidden">
      {PAGES.map(({ href, name }) => (
        <Link key={href} href={href} aria-current={here === href ? "page" : undefined} className={cn("flex min-h-10 items-center rounded-full px-2.5 text-body whitespace-nowrap font-semibold transition-colors lg:px-3.5", here === href ? "bg-raised-2 text-ink lansia:border-2" : "text-muted hover:text-ink")}>{name}</Link>
      ))}
    </nav>
  );
}

/** On a phone they lie under the thumb. */
export function Dock() {
  const here = usePathname();
  return (
    <nav aria-label="Halaman" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden lansia:md:max-lg:flex">
      <div className="glass glass-thick pointer-events-auto grid w-full max-w-[27rem] grid-cols-4 gap-0.5 rounded-[1.375rem] p-1.5 shadow-float">
        {PAGES.map(({ href, name, icon: Icon }) => (
          <Link key={href} href={href} aria-current={here === href ? "page" : undefined} className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-colors max-[359px]:text-[0.6875rem] lansia:max-[429px]:text-[0.625rem]", here === href ? "bg-raised-2 text-ink [&_svg]:text-mint-ink" : "text-muted")}>
            <Icon className="size-5" strokeWidth={2} aria-hidden="true" />{name}
          </Link>
        ))}
      </div>
    </nav>
  );
}
