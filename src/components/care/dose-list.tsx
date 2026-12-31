"use client";

import { Check, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { asNeededOf, type Dose } from "@/lib/care/schedule";
import { SLOTS, type DoseLog, type Medication, type Slot } from "@/lib/care/types";
import { formatClock, slotClock, SLOT_NAMES } from "@/lib/care/words";
import { cn } from "@/lib/utils";
import { doseSpeech, neededSpeech } from "@/lib/voice/text";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/voice/speak-button";
import { useCare } from "@/stores/care";
import { Course, CourseBadge, DoseAmount, DoseWarning, MealNote, StockNote } from "./facts";
import { PillArt } from "./pill-art";

type Shared = { logs: DoseLog[]; now: Date; onOpen: (id: string) => void };

function Name({ medication, onOpen, speak }: { medication: Medication; onOpen: (id: string) => void; speak: ReactNode }) {
  const strength = medication.strength_label;
  return (
    <div className="flex items-start gap-1.5">
    <h3 className="text-[1.0625rem] leading-snug font-semibold tracking-[-0.015em]">
      <button type="button" onClick={() => onOpen(medication.id)} className="rounded text-left underline decoration-transparent decoration-2 underline-offset-4 transition-colors hover:decoration-line-strong">{medication.brand_name}</button>
      {strength ? <span className="ml-2 font-mono text-note font-normal tracking-normal text-faint tabular-nums">{strength}</span> : null}
    </h3>
    {speak}
    </div>
  );
}

function Row({ dose, here, logs, now, onOpen }: Shared & { dose: Dose; here: boolean }) {
  const { medication, log, state } = dose;
  const take = useCare((store) => store.take);
  const undo = useCare((store) => store.undoDose);
  const ready = (state === "DUE" || state === "LATE") && dose.tooSoonAfter === null;
  return (
    <li className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 gap-y-3.5 px-4 py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:px-5">
      <span className={cn("grid size-14 place-items-center rounded-2xl bg-well transition-opacity", log && "opacity-45")}><PillArt look={medication} className="size-11" /></span>
      <div className="min-w-0 space-y-2">
        <Name medication={medication} onOpen={onOpen} speak={<SpeakButton id={dose.key} lines={() => doseSpeech(dose)} what={medication.brand_name} />} />
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-note"><DoseAmount medication={medication} /><MealNote medication={medication} />{log ? null : <StockNote medication={medication} logs={logs} />}{medication.is_antibiotic && !here ? <CourseBadge /> : null}</p>
        {medication.is_antibiotic && here ? <Course medication={medication} logs={logs} now={now} /> : null}
        <DoseWarning dose={dose} />
      </div>
      <div className="col-span-2 sm:col-span-1 sm:w-[11.5rem] sm:self-center">
          {log ? (
            <div key="taken" className="animate-settle flex min-h-11 items-center justify-between gap-2 sm:justify-end">
              <p className="flex items-center gap-2 text-note font-semibold text-mint-ink"><span className="grid size-6 place-items-center rounded-full bg-mint text-[#02190f]"><Check className="size-4" strokeWidth={3} aria-hidden="true" /></span>Diminum {formatClock(new Date(log.taken_at))}</p>
              <button type="button" onClick={() => void undo(log)} aria-label={`Batalkan catatan ${medication.brand_name}`} title="Batalkan" className="grid size-10 place-items-center rounded-xl text-faint hover:bg-raised-2 hover:text-ink"><Undo2 className="size-[1.125rem]" /></button>
            </div>
          ) : (
            <div key="open" className="animate-settle">
              <Button variant={ready ? "primary" : "secondary"} className="w-full" onClick={() => void take(medication, dose.slot)} aria-label={`${medication.brand_name}, ${SLOT_NAMES[dose.slot].toLowerCase()}: sudah diminum`}><Check strokeWidth={2.5} />Sudah diminum</Button>
            </div>
          )}
      </div>
    </li>
  );
}

/** The day from top to bottom. The slot of this moment has a bright edge, the ones behind it step back. */
export function Timeline({ doses, slot: current, ...shared }: Shared & { doses: Dose[]; slot: Slot | null }) {
  const take = useCare((store) => store.take);
  // Where the countdown of an antibiotic is written out. Once everything is taken, that is the last slot of the day.
  const focus = current ?? doses.at(-1)?.slot ?? null;
  return (
    <ol className="space-y-7">
      {SLOTS.map((slot) => {
        const own = doses.filter((dose) => dose.slot === slot);
        if (own.length === 0) return null;
        const open = own.filter((dose) => !dose.log);
        const here = slot === current;
        return (
          <li key={slot} aria-current={here ? "time" : undefined}>
            <div className="mb-2.5 flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 px-1">
              <h2 className="text-xl font-semibold tracking-[-0.025em]">{SLOT_NAMES[slot]}</h2>
              <span className="font-mono text-body text-faint tabular-nums">{slotClock(slot)}</span>
              {open.length === 0 ? <span className="flex items-center gap-1.5 text-note font-semibold text-mint-ink"><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />Selesai</span> : null}
              {open.length > 1 && open.every((dose) => dose.state !== "AHEAD") ? <Button size="sm" variant="ghost" className="ml-auto text-cyan-ink" onClick={() => void open.reduce((before, dose) => before.then(() => take(dose.medication, dose.slot)), Promise.resolve())}>Tandai semua</Button> : null}
            </div>
            <ul className={cn("glass divide-y rounded-3xl", here && "border-cyan/55 shadow-[var(--glass-shadow),0_0_3rem_-0.75rem_rgb(6_182_212/0.4)]")}>
              {own.map((dose) => <Row key={dose.key} dose={dose} here={slot === focus} {...shared} />)}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** What the state of a medicine as needed means, in one sentence. */
export function neededText({ next, reason, taken, most, last }: ReturnType<typeof asNeededOf>): string {
  if (next) return reason === "MOST" ? `Sudah ${taken} dari ${most} kali dalam 24 jam. Boleh lagi pukul ${formatClock(next)}.` : `Terakhir pukul ${formatClock(last!)}. Boleh lagi pukul ${formatClock(next)}.`;
  return taken === 0 ? `Belum diminum dalam 24 jam terakhir. Paling banyak ${most} kali.` : `${taken} dari ${most} kali dalam 24 jam terakhir.`;
}

export function AsNeededList({ medications, logs, now, onOpen }: Shared & { medications: Medication[] }) {
  const take = useCare((store) => store.take);
  if (medications.length === 0) return null;
  return (
    <section aria-labelledby="as-needed" className="mt-9">
      <h2 id="as-needed" className="mb-2.5 px-1 text-xl font-semibold tracking-[-0.025em]">Hanya bila perlu</h2>
      <ul className="glass divide-y rounded-3xl">
        {medications.map((medication) => {
          const state = asNeededOf(medication, logs, now);
          return (
            <li key={medication.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 gap-y-3.5 px-4 py-4 sm:grid-cols-[3.5rem_minmax(0,1fr)_auto] sm:px-5">
              <span className="grid size-14 place-items-center rounded-2xl bg-well"><PillArt look={medication} className="size-11" /></span>
              <div className="min-w-0 space-y-2">
                <Name medication={medication} onOpen={onOpen} speak={<SpeakButton id={medication.id} lines={() => neededSpeech(medication, state)} what={medication.brand_name} />} />
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-note"><DoseAmount medication={medication} /><StockNote medication={medication} logs={logs} /></p>
                <p className={cn("text-note", state.next ? "font-medium text-amber-ink" : "text-muted")}>{neededText(state)}</p>
              </div>
              <div className="col-span-2 sm:col-span-1 sm:w-[11.5rem] sm:self-center"><Button className="w-full" disabled={state.next !== null} onClick={() => void take(medication, null)}><Check strokeWidth={2.5} />Catat satu dosis</Button></div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
