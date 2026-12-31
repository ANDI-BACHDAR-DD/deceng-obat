import { Check } from "lucide-react";
import { dateAt } from "@/lib/care/days";
import type { DayTally } from "@/lib/care/schedule";
import { formatDay } from "@/lib/care/words";
import { cn } from "@/lib/utils";

const short = new Intl.DateTimeFormat("id-ID", { weekday: "short" });

/** Seven small columns, filled as far as the day went well. */
export function Week({ days }: { days: DayTally[] }) {
  return (
    <ol aria-label="Tujuh hari terakhir" className="flex justify-between gap-1">
      {days.map((day, index) => {
        const share = day.total === 0 ? 0 : day.taken / day.total;
        const today = index === days.length - 1;
        const full = day.total > 0 && share === 1;
        return (
          <li key={day.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="sr-only">{formatDay(dateAt(day.date))}: {day.total === 0 ? "tidak ada jadwal" : `${day.taken} dari ${day.total}`}</span>
            <span aria-hidden="true" className={cn("relative grid h-9 w-full max-w-7 place-items-center overflow-hidden rounded-lg", day.total === 0 ? "border border-dashed border-line-strong" : "bg-raised-2", today && "outline-2 outline-offset-2 outline-cyan-ink")}>
              <span className={cn("absolute inset-x-0 bottom-0 transition-[height] duration-500", full ? "bg-mint" : today ? "bg-mint/60" : "bg-amber")} style={{ height: `${share * 100}%` }} />
              {full ? <Check className="relative size-4 text-[#02190f]" strokeWidth={3} /> : null}
            </span>
            <span aria-hidden="true" className={cn("text-[0.6875rem] font-medium", today ? "text-ink" : "text-faint")}>{short.format(dateAt(day.date))}</span>
          </li>
        );
      })}
    </ol>
  );
}
