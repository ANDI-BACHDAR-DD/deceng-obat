"use client";

import { Baby, Blend, CalendarClock, HeartPulse, ScanLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const PAGES = [
  { href: "/", name: "Jadwal", icon: CalendarClock },
  { href: "/scan", name: "Pindai", icon: ScanLine },
  { href: "/interactions", name: "Interaksi", icon: Blend },
  { href: "/pediatric", name: "Sirup anak", short: "Sirup", icon: Baby },
  { href: "/emergency-card", name: "Darurat", icon: HeartPulse },
] as const;

/** On a wide screen the pages stand next to the name. Mode Lansia needs that room for itself until the screen is wider still. */
export function HeaderNav() {
  const here = usePathname();
  return (
    <nav aria-label="Halaman" className="ml-1 hidden items-center gap-0.5 lg:ml-4 lg:flex xl:gap-1 lansia:max-xl:hidden">
      {PAGES.map(({ href, name }) => (
        <Link key={href} href={href} aria-current={here === href ? "page" : undefined} className={cn("flex min-h-10 items-center rounded-full px-2.5 text-body whitespace-nowrap font-semibold transition-colors xl:px-3.5", here === href ? "bg-raised-2 text-ink lansia:border-2" : "text-muted hover:text-ink")}>{name}</Link>
      ))}
    </nav>
  );
}

/** On a phone they lie under the thumb. */
export function Dock() {
  const here = usePathname();
  return (
    <nav aria-label="Halaman" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden lansia:lg:max-xl:flex">
      <div className="glass glass-thick pointer-events-auto grid w-full max-w-[30rem] grid-cols-5 gap-0.5 lansia:grid-cols-4 rounded-[1.375rem] p-1.5 shadow-float">
        {PAGES.map(({ href, name, icon: Icon, ...page }) => (
          <Link key={href} href={href} aria-current={here === href ? "page" : undefined} className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold whitespace-nowrap transition-colors max-[359px]:text-[0.6875rem] lansia:max-[429px]:text-[0.625rem]", here === href ? "bg-raised-2 text-ink [&_svg]:text-mint-ink" : "text-muted",
            // The syrup page is for parents. Large letters need its place, and the foot of every page still leads there.
            href === "/pediatric" && "lansia:hidden")}>
            <Icon className="size-5" strokeWidth={2} aria-hidden="true" />{"short" in page ? page.short : name}
          </Link>
        ))}
      </div>
    </nav>
  );
}
