"use client";

import { useId } from "react";
import { formatNumber } from "@/lib/care/words";
import { tubeFor } from "@/lib/pediatric/tube";

const TOP = 26;
const BOTTOM = 366;
const LEFT = 34;
const RIGHT = 128;

/** A measuring tube with the safe part marked on the glass, and the chosen amount as liquid in it. The same is written beside it, so screen readers skip it. */
export function Tube({ low, high, amount, state }: { low: number; high: number; amount: number; state: "LOW" | "OK" | "HIGH" }) {
  const id = useId();
  const { size, mark, label } = tubeFor(high);
  const y = (ml: number) => BOTTOM - (Math.min(ml, size) / size) * (BOTTOM - TOP);
  const marks = Array.from({ length: Math.round(size / mark) }, (_, index) => Math.round((index + 1) * mark * 100) / 100);
  const isLabel = (ml: number) => Math.abs(ml / label - Math.round(ml / label)) < 1e-6;
  const level = y(amount);
  const liquid = state === "HIGH" ? "var(--color-coral)" : "#f59e42";
  return (
    <svg viewBox="-14 0 222 392" aria-hidden="true" className="h-[21rem] w-auto max-w-full shrink-0 lansia:h-[17rem]">
      <defs>
        <clipPath id={`${id}-c`}><path d={`M${LEFT} ${TOP - 12}H${RIGHT}V${BOTTOM - 18}a18 18 0 0 1-18 18H${LEFT + 18}a18 18 0 0 1-18-18Z`} /></clipPath>
        <linearGradient id={`${id}-g`} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.3" /><stop offset="0.16" stopColor="#fff" stopOpacity="0.06" /><stop offset="0.8" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.22" /></linearGradient>
      </defs>
      <g clipPath={`url(#${id}-c)`}>
        <rect x={LEFT} y="0" width={RIGHT - LEFT} height="392" fill="var(--well)" />
        <g className="transition-transform duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)]" style={{ transform: `translateY(${level}px)` }}>
          <rect x={LEFT} y="0" width={RIGHT - LEFT} height="400" fill={liquid} opacity="0.82" />
          <ellipse cx={(LEFT + RIGHT) / 2} cy="0" rx={(RIGHT - LEFT) / 2} ry="5" fill={liquid} />
          <ellipse cx={(LEFT + RIGHT) / 2} cy="0" rx={(RIGHT - LEFT) / 2} ry="5" fill="#fff" opacity="0.32" />
        </g>
        <rect x={LEFT} y="0" width={RIGHT - LEFT} height="392" fill={`url(#${id}-g)`} />
      </g>
      <path d={`M${LEFT - 8} ${TOP - 14}H${LEFT}V${BOTTOM - 18}a18 18 0 0 0 18 18H${RIGHT - 18}a18 18 0 0 0 18-18V${TOP - 14}H${RIGHT + 8}`} fill="none" stroke="var(--muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {marks.map((ml) => <line key={ml} x1={RIGHT - (isLabel(ml) ? 30 : 15)} x2={RIGHT - 2} y1={y(ml)} y2={y(ml)} stroke="var(--ink)" strokeOpacity={isLabel(ml) ? 0.85 : 0.4} strokeWidth={isLabel(ml) ? 1.75 : 1} />)}
      {marks.filter(isLabel).map((ml) => <text key={ml} x={LEFT - 13} y={y(ml) + 4} textAnchor="end" fontSize="11.5" fill="var(--muted)" className="font-mono">{formatNumber(ml)}</text>)}
      <g className="transition-transform duration-300">
        <path d={`M${RIGHT + 13} ${y(high)}h9V${y(low)}h-9`} fill="none" stroke="var(--color-mint)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <text x={RIGHT + 31} y={(y(high) + y(low)) / 2 + 4.5} fontSize="13" fontWeight="700" fill="var(--mint-ink)">aman</text>
      </g>
    </svg>
  );
}
