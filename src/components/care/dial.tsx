"use client";

import { motion } from "framer-motion";
import type { Dose, Tally } from "@/lib/care/schedule";
import { SLOTS } from "@/lib/care/types";
import { SLOT_HOURS, SLOT_NAMES } from "@/lib/care/words";
import { SPRING } from "@/lib/utils";
import { PillArt } from "./pill-art";

const MIDDLE = 160;
const BAND = 124;
const RING = 86;
const PILL = 33;
const CIRCLE = 2 * Math.PI * RING;

/** Noon is at the top and midnight at the bottom, the way the sun goes. */
function point(hour: number, radius: number, shift = 0): { x: number; y: number } {
  const angle = ((hour * 15 + 180 + shift) * Math.PI) / 180;
  // Rounded, so that the numbers are the same in every browser.
  return { x: Math.round((MIDDLE + radius * Math.sin(angle)) * 100) / 100, y: Math.round((MIDDLE - radius * Math.cos(angle)) * 100) / 100 };
}
function arc(from: number, to: number, radius: number): string {
  const a = point(from, radius);
  const b = point(to, radius);
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 0 1 ${b.x} ${b.y}`;
}

/** The day as a clock: every dose lies at its hour, looks like the real tablet, and turns into a green check once it is taken. */
export function Dial({ doses, count, now }: { doses: Dose[]; count: Tally; now: Date }) {
  const hour = now.getHours() + now.getMinutes() / 60;
  const share = count.total === 0 ? 0 : count.taken / count.total;
  const hand = [point(hour, BAND - 21), point(hour, BAND + 21)] as const;
  return (
    <svg viewBox="0 0 320 320" role="img" aria-label={`${count.taken} dari ${count.total} obat hari ini sudah diminum`} className="block w-full overflow-visible select-none">
      <path d={arc(18, 30, BAND)} fill="none" stroke="var(--night)" strokeWidth="42" />
      <path d={arc(6, 18, BAND)} fill="none" stroke="var(--day)" strokeWidth="42" />
      {Array.from({ length: 24 }, (_, index) => {
        const a = point(index, BAND + 21);
        const b = point(index, BAND + (index % 6 === 0 ? 14 : 17.5));
        return <line key={index} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--line-strong)" strokeWidth="1" />;
      })}
      {SLOTS.map((slot) => {
        const at = point(SLOT_HOURS[slot], BAND + 32);
        return <text key={slot} x={at.x} y={at.y} textAnchor="middle" dominantBaseline="central" className="fill-faint font-mono text-[10.5px] tabular-nums">{String(SLOT_HOURS[slot]).padStart(2, "0")}</text>;
      })}

      <line x1={hand[0].x} y1={hand[0].y} x2={hand[1].x} y2={hand[1].y} stroke="var(--cyan-ink)" strokeWidth="2" strokeLinecap="round" />
      <circle cx={hand[0].x} cy={hand[0].y} r="4" fill="var(--cyan-ink)" />

      {SLOTS.map((slot) => {
        const own = doses.filter((dose) => dose.slot === slot);
        const shown = own.length > 3 ? own.slice(0, 2) : own;
        const places = own.length > 3 ? 3 : own.length;
        return (
          <g key={slot}>
            {shown.map((dose, index) => {
              const at = point(SLOT_HOURS[slot], BAND, (index - (places - 1) / 2) * 16);
              return (
                <g key={dose.key}>
                  <circle cx={at.x} cy={at.y} r={PILL / 2 + 2.5} fill="var(--canvas)" stroke="var(--line-strong)" />
                  <PillArt look={dose.medication} x={at.x - PILL / 2} y={at.y - PILL / 2} width={PILL} height={PILL} />
                  {dose.log ? (
                    <motion.g initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
                      <circle cx={at.x} cy={at.y} r={PILL / 2 + 2.5} fill="#10b981" />
                      <path d={`M ${at.x - 7} ${at.y + 0.5} l 4.800 5 l 9.200 -10.500`} fill="none" stroke="#02190f" strokeWidth="3.200" strokeLinecap="round" strokeLinejoin="round" />
                    </motion.g>
                  ) : null}
                </g>
              );
            })}
            {own.length > 3 ? (() => {
              const at = point(SLOT_HOURS[slot], BAND, 16);
              return <text x={at.x} y={at.y} textAnchor="middle" dominantBaseline="central" className="fill-ink font-mono text-[12px] font-semibold">+{own.length - 2}</text>;
            })() : null}
          </g>
        );
      })}

      <circle cx={MIDDLE} cy={MIDDLE} r={RING} fill="none" stroke="var(--raised-2)" strokeWidth="9" />
      <motion.circle
        cx={MIDDLE} cy={MIDDLE} r={RING} fill="none" stroke="#10b981" strokeWidth="9" strokeLinecap="round" strokeDasharray={CIRCLE} transform={`rotate(-90 ${MIDDLE} ${MIDDLE})`}
        initial={{ strokeDashoffset: CIRCLE, opacity: 0 }} animate={{ strokeDashoffset: CIRCLE * (1 - share), opacity: share === 0 ? 0 : 1 }} transition={{ type: "spring", stiffness: 90, damping: 22 }}
      />
      {count.total === 0 ? (
        <text x={MIDDLE} y={MIDDLE} textAnchor="middle" dominantBaseline="central" className="fill-muted text-[14px] font-medium">Belum ada jadwal</text>
      ) : (
        <>
          <text x={MIDDLE} y={MIDDLE - 8} textAnchor="middle" dominantBaseline="central" className="fill-ink text-[52px] font-bold tracking-[-0.05em] tabular-nums">
            {count.taken}<tspan className="fill-faint text-[30px] font-semibold" dx="3">/ {count.total}</tspan>
          </text>
          <text x={MIDDLE} y={MIDDLE + 31} textAnchor="middle" className="fill-muted text-[13px] font-medium">{count.taken === count.total ? "Semua sudah diminum" : "obat sudah diminum"}</text>
        </>
      )}
      <title>{SLOTS.map((slot) => `${SLOT_NAMES[slot]}: ${doses.filter((dose) => dose.slot === slot).length}`).join(", ")}</title>
    </svg>
  );
}
