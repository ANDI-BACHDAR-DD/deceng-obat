"use client";

import { Check } from "lucide-react";
import { asNeededOf, type Dose } from "@/lib/care/schedule";
import type { Medication } from "@/lib/care/types";
import { formatClock, slotClock, SLOT_NAMES } from "@/lib/care/words";
import type { Today } from "@/hooks/use-today";
import { Button } from "@/components/ui/button";
import { greeting } from "@/lib/remind/message";
import { cn } from "@/lib/utils";
import { daySpeech, doseSpeech, neededSpeech } from "@/lib/voice/text";
import { SpeakButton } from "@/components/voice/speak-button";
import { useCare } from "@/stores/care";
import { Allergies, Course, CourseBadge, DoseAmount, DoseWarning, MealNote, StockNote } from "./facts";
import { neededText } from "./dose-list";
import { PillArt } from "./pill-art";

function Head({ medication, onOpen }: { medication: Medication; onOpen: (id: string) => void }) {
  return (
    <div className="flex items-start gap-3">
      <PillArt look={medication} className="size-16 shrink-0 max-[359px]:size-12" />
      <div className="min-w-0 space-y-1">
        <h3 className="text-xl leading-tight font-bold"><button type="button" onClick={() => onOpen(medication.id)} className="text-left underline decoration-line-strong decoration-2 underline-offset-4">{medication.brand_name}</button></h3>
        <DoseAmount medication={medication} className="block text-lg leading-snug" />
      </div>
    </div>
  );
}

function BigCard({ dose, today, onOpen }: { dose: Dose; today: Today; onOpen: (id: string) => void }) {
  const take = useCare((store) => store.take);
  const { medication } = dose;
  const now = dose.state !== "AHEAD" && dose.tooSoonAfter === null;
  return (
    <li className={cn("glass min-w-0 space-y-4 rounded-3xl p-4 sm:p-5", now && "border-mint-ink")}>
      <Head medication={medication} onOpen={onOpen} />
      <div className="space-y-2.5 text-body font-semibold">
        <MealNote medication={medication} />
        {medication.is_antibiotic ? <Course medication={medication} logs={today.logs} now={today.now} /> : <p className="font-medium"><StockNote medication={medication} logs={today.logs} /></p>}
        <DoseWarning dose={dose} />
      </div>
      <Button size="giant" variant={now ? "primary" : "secondary"} onClick={() => void take(medication, dose.slot)}><Check strokeWidth={3} />SUDAH DIMINUM</Button>
      <SpeakButton id={dose.key} lines={() => doseSpeech(dose)} what={medication.brand_name} giant />
    </li>
  );
}

/** One question at a time: what do I take now? Everything else comes below it. */
export function LansiaView({ today, needed, onOpen }: { today: Today; needed: Medication[]; onOpen: (id: string) => void }) {
  const { doses, count, slot, now, member, logs } = today;
  const { take, undoDose } = useCare();
  const open = doses.filter((dose) => !dose.log);
  const taken = doses.filter((dose) => dose.log);
  const first = open.filter((dose) => dose.slot === slot);
  const late = first.length > 0 && first.every((dose) => dose.state === "LATE");
  const waiting = first.length > 0 && first.every((dose) => dose.state === "AHEAD");
  const later = open.filter((dose) => dose.slot !== slot);
  const heading = "mb-3 text-2xl leading-tight font-bold tracking-[-0.02em]";
  const cards = "grid gap-4 lg:grid-cols-2";
  return (
    <div className="space-y-9">
      <div>
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em]">{greeting(now.getHours())}, {member.name}</h1>
        <p className="mt-2 text-lg">{count.total === 0 ? "Hari ini tidak ada obat terjadwal." : count.taken === count.total ? "Semua obat hari ini sudah diminum." : `${count.taken} dari ${count.total} obat sudah diminum.`}</p>
        <Allergies names={member.allergies} className="mt-4" />
        <SpeakButton id="day" lines={() => daySpeech(member.name, doses)} what="jadwal hari ini" label="BACAKAN JADWAL" giant className="mt-5 sm:max-w-[24rem]" />
      </div>
      {first.length > 0 && slot ? (
        <section aria-label="Berikutnya">
          <h2 className={heading}>{waiting ? `Berikutnya pukul ${slotClock(slot)}` : late ? `Terlewat sejak pukul ${slotClock(slot)}` : "Minum sekarang"}</h2>
          <ul className={cards}>{first.map((dose) => <BigCard key={dose.key} dose={dose} today={today} onOpen={onOpen} />)}</ul>
        </section>
      ) : null}
      {later.length > 0 ? (
        <section aria-label="Obat lain hari ini">
          <h2 className={heading}>Obat lain hari ini</h2>
          <ul className={cards}>
            {later.map((dose) => (
              <li key={dose.key} className="glass min-w-0 space-y-4 rounded-3xl p-4 sm:p-5">
                <p className="text-lg font-bold">{SLOT_NAMES[dose.slot]}, pukul {slotClock(dose.slot)}</p>
                <Head medication={dose.medication} onOpen={onOpen} />
                <div className="space-y-2.5 text-body font-semibold"><MealNote medication={dose.medication} />{dose.medication.is_antibiotic ? <p className="text-note"><CourseBadge /></p> : null}<DoseWarning dose={dose} /></div>
                <Button size="giant" onClick={() => void take(dose.medication, dose.slot)}><Check strokeWidth={3} />SUDAH DIMINUM</Button>
                <SpeakButton id={dose.key} lines={() => doseSpeech(dose)} what={dose.medication.brand_name} giant />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {needed.length > 0 ? (
        <section aria-label="Hanya bila perlu">
          <h2 className={heading}>Hanya bila perlu</h2>
          <ul className={cards}>
            {needed.map((medication) => {
              const state = asNeededOf(medication, logs, now);
              return (
                <li key={medication.id} className="glass min-w-0 space-y-4 rounded-3xl p-4 sm:p-5">
                  <Head medication={medication} onOpen={onOpen} />
                  <p className={cn("text-body font-semibold", state.next && "text-amber-ink")}>{neededText(state)}</p>
                  <Button size="giant" disabled={state.next !== null} onClick={() => void take(medication, null)}><Check strokeWidth={3} />CATAT DOSIS</Button>
                  <SpeakButton id={medication.id} lines={() => neededSpeech(medication, state)} what={medication.brand_name} giant />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {taken.length > 0 ? (
        <section aria-label="Sudah diminum">
          <h2 className={heading}>Sudah diminum</h2>
          <ul className="glass divide-y-2 rounded-3xl">
            {taken.map((dose) => (
              <li key={dose.key} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint text-[#02190f]"><Check className="size-6" strokeWidth={3.5} aria-hidden="true" /></span>
                <p className="min-w-[8rem] flex-1 text-body"><b className="block text-lg leading-tight">{dose.medication.brand_name}</b>{SLOT_NAMES[dose.slot]}, pukul {formatClock(new Date(dose.log!.taken_at))}</p>
                <Button onClick={() => void undoDose(dose.log!)} className="text-body" aria-label={`Batalkan catatan ${dose.medication.brand_name}`}>Batalkan</Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
