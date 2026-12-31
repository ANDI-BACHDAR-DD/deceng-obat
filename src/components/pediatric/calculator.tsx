"use client";

import { ArrowDown, CircleAlert, Clock, Minus, OctagonAlert, Plus, Repeat, TestTubeDiagonal } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Allergies } from "@/components/care/facts";
import { MedicationForm } from "@/components/care/medication-form";
import { FindingLines, Source } from "@/components/check/finding";
import { NoticeBar } from "@/components/shell/notice";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { SpeakButton } from "@/components/voice/speak-button";
import { useFamily } from "@/hooks/use-family";
import { useNow } from "@/hooks/use-now";
import { isActive } from "@/lib/care/schedule";
import type { Medication, Member } from "@/lib/care/types";
import { formatClock, formatNumber, parseNumber } from "@/lib/care/words";
import { reviewNew } from "@/lib/drugs/check";
import { asked } from "@/lib/drugs/search";
import { isChild } from "@/lib/pediatric/check";
import { AGE_NAMES, AGES, ageFrom, CONCERNS, doseRange, DRUGS, isOddWeight, isPlausible, judge, MOST_KG, RULES, strengthOf, type Age, type Concern, type Drug, type Range, type Strength } from "@/lib/pediatric/dose";
import { contains, givenOf } from "@/lib/pediatric/given";
import { tubeFor } from "@/lib/pediatric/tube";
import { cn } from "@/lib/utils";
import { rangeSpeech } from "@/lib/voice/text";
import { useCare } from "@/stores/care";
import { Tube } from "./tube";

const same = (a: Strength, b: Strength) => Math.abs(a.mg / a.ml - b.mg / b.ml) < 1e-6;
const plain = (value: number) => formatNumber(value).replace(/\./g, "");
const BOX = "w-full rounded-xl border border-line-strong bg-well px-3.5 text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-cyan focus:outline-2 focus:outline-offset-0 focus:outline-cyan/40 lansia:border-2";

function Step({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 border-t pt-6 first:border-t-0 first:pt-0"><h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>{children}</section>;
}

/** A row of choices that wraps, for words too long to stand side by side. */
function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T | null; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2 lansia:max-sm:grid-cols-1">
      {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)} className={cn("min-h-12 rounded-2xl border px-3.5 py-2 text-left text-body leading-tight font-semibold transition-colors lansia:border-2", option.value === value ? "border-mint bg-mint/12" : "border-line-strong hover:bg-raised-2")}>{option.label}</button>)}
    </div>
  );
}

function Weight({ value, onChange, odd }: { value: string; onChange: (value: string) => void; odd: boolean }) {
  const kg = parseNumber(value);
  const move = (by: number) => onChange(plain(Math.min(MOST_KG, Math.max(2, Math.round(((kg && Number.isFinite(kg) ? kg : 10) + by) * 2) / 2))));
  const round = "grid size-14 shrink-0 place-items-center rounded-2xl border border-line-strong bg-raised transition-colors hover:bg-raised-2 lansia:border-2 lansia:max-[479px]:w-auto lansia:max-[479px]:flex-1";
  return (
    <div>
      <div className="flex items-center gap-2.5 lansia:max-[479px]:flex-wrap">
        <button type="button" aria-label="Kurangi setengah kilo" onClick={() => move(-0.5)} className={round}><Minus className="size-5" /></button>
        <label className="relative min-w-0 flex-1 lansia:max-[479px]:-order-1 lansia:max-[479px]:basis-full"><span className="sr-only">Berat badan dalam kilogram</span><input inputMode="decimal" value={value} maxLength={5} onChange={(event) => onChange(event.target.value)} placeholder="0" className={cn(BOX, "h-14 pr-10 text-center font-mono text-2xl font-semibold tabular-nums")} /><span aria-hidden="true" className="absolute top-1/2 right-3.5 -translate-y-1/2 text-body text-muted">kg</span></label>
        <button type="button" aria-label="Tambah setengah kilo" onClick={() => move(0.5)} className={round}><Plus className="size-5" /></button>
      </div>
      <p className={cn("mt-2 text-note", odd || Number.isNaN(kg) ? "font-medium text-amber-ink" : "text-faint")}>{Number.isNaN(kg) ? "Isi dengan angka, misalnya 12,5." : odd ? "Berat ini jauh dari biasanya untuk umurnya. Periksa lagi angkanya." : "Timbang hari ini kalau bisa. Berat bulan lalu sering sudah berubah."}</p>
    </div>
  );
}

function Result({ range, drug, kg, amount, onAmount, given, now }: { range: Range; drug: Drug; kg: number; amount: number; onAmount: (ml: number) => void; given: ReturnType<typeof givenOf>; now: Date }) {
  const rule = RULES[drug];
  const state = judge(amount, range);
  const { size } = tubeFor(range.highMl);
  const mg = amount * range.mgPerMl;
  const spoons = amount / 5;
  const spoonText = Number.isInteger(spoons * 2) && spoons > 0 ? `${spoons === 0.5 ? "½" : `${Math.floor(spoons)}${spoons % 1 ? "½" : ""}`} sendok takar 5 ml` : null;
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 sm:gap-8 lansia:max-sm:flex-col lansia:max-sm:items-start">
        <Tube low={range.lowMl} high={range.highMl} amount={amount} state={state} />
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <p className="text-note text-muted">Sekali minum</p>
            <p className="font-mono text-[2.75rem] leading-none font-semibold tracking-[-0.05em] tabular-nums sm:text-6xl">{formatNumber(amount)}<span className="ml-1.5 text-2xl tracking-normal text-muted">ml</span></p>
            {spoonText && state !== "HIGH" ? <p className="mt-2 text-body font-medium">{spoonText}</p> : state === "OK" ? <p className="mt-2 text-note text-muted">Takar dengan pipet atau spuit obat, bukan sendok.</p> : null}
          </div>
          <div role="status" className={cn("rounded-2xl px-4 py-3", state === "OK" ? "bg-mint/12" : state === "LOW" ? "bg-amber/12" : "bg-coral/14", "lansia:border-2 lansia:border-line-strong")}>
            <p className={cn("text-body font-bold", state === "OK" ? "text-mint-ink" : state === "LOW" ? "text-amber-ink" : "text-coral-ink")}>{state === "OK" ? "Dalam rentang" : state === "LOW" ? "Kurang dari rentang" : "Terlalu banyak"}</p>
            <p className="mt-0.5 text-note">{state === "HIGH" ? `Jangan lebih dari ${formatNumber(range.highMl)} ml sekali minum.` : state === "LOW" ? `Mungkin tidak menurunkan demam. Rentangnya mulai ${formatNumber(range.lowMl)} ml.` : `${formatNumber(Math.round(mg))} mg, atau ${formatNumber(Math.round((mg / kg) * 10) / 10)} mg tiap kg berat badan.`}</p>
          </div>
        </div>
      </div>
      <label className="block">
        <span className="flex items-baseline justify-between gap-3 text-note text-muted"><span>Geser untuk mencocokkan dengan etiket</span><span className="shrink-0 font-mono tabular-nums">{formatNumber(range.lowMl)}–{formatNumber(range.highMl)} ml</span></span>
        <input type="range" min={range.step} max={size} step={range.step} value={amount} onChange={(event) => onAmount(Number(event.target.value))} aria-valuetext={`${formatNumber(amount)} mililiter, ${state === "OK" ? "dalam rentang" : state === "LOW" ? "kurang" : "terlalu banyak"}`} className="mt-3 h-8 w-full cursor-pointer accent-[#10b981]" />
      </label>
      <dl className="grid gap-x-6 gap-y-4 border-t pt-5 sm:grid-cols-3 [&_dd]:text-body [&_dd]:font-semibold [&_dt]:flex [&_dt]:items-center [&_dt]:gap-1.5 [&_dt]:text-note [&_dt]:text-muted [&_svg]:size-4">
        <div><dt><Repeat aria-hidden="true" />Paling banyak</dt><dd>{range.times} kali dalam 24 jam</dd></div>
        <div><dt><Clock aria-hidden="true" />Jeda</dt><dd>{rule.usualGap}, paling sedikit {range.gap} jam</dd></div>
        <div><dt><TestTubeDiagonal aria-hidden="true" />Batas sehari</dt><dd>{formatNumber(range.dayMl)} ml dari botol ini</dd></div>
      </dl>
      {given.last ? (
        <p className={cn("rounded-2xl px-4 py-3 text-body font-medium lansia:border-2 lansia:border-line-strong", given.next ? "bg-amber/12 text-amber-ink" : "bg-raised-2")}>
          Tercatat {given.times} dosis {rule.name.toLowerCase()} dalam 24 jam, terakhir {given.last.getDate() === now.getDate() ? "" : "kemarin "}pukul {formatClock(given.last)}. {given.next ? `Tunggu sampai pukul ${formatClock(given.next)}${given.next.getDate() === now.getDate() ? "" : " besok"}.` : "Jedanya sudah cukup."}
        </p>
      ) : null}
      {range.highMl > 15 ? <p className="text-note text-muted">Volumenya banyak untuk sekali minum. Tanyakan apoteker apakah ada sirup yang lebih pekat atau tablet yang cocok.</p> : null}
    </div>
  );
}

/** On a phone the answer lies below the questions. As long as it is out of sight, it floats above the dock. */
function Peek({ text, bad }: { text: string; bad: boolean }) {
  const mark = useRef<HTMLSpanElement>(null);
  const [below, setBelow] = useState(false);
  useEffect(() => {
    if (!mark.current) return;
    const watch = new IntersectionObserver(([entry]) => setBelow(entry !== undefined && !entry.isIntersecting && entry.boundingClientRect.top > 0), { rootMargin: "0px 0px -160px 0px" });
    watch.observe(mark.current);
    return () => watch.disconnect();
  }, []);
  return (
    <>
      <span ref={mark} id="takaran" className="block scroll-mt-24" />
      {below ? <a href="#takaran" className={cn("animate-rise fixed inset-x-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex min-h-12 max-w-[25rem] items-center justify-between gap-3 rounded-2xl px-4 py-2 text-body font-bold shadow-float md:bottom-4 lg:hidden", bad ? "bg-coral-deep text-white" : "bg-ink text-canvas")}>{text}<ArrowDown className="size-5 shrink-0" aria-hidden="true" /></a> : null}
    </>
  );
}

function Desk({ child, medications, now }: { child: Member | null; medications: Medication[]; now: Date }) {
  const allLogs = useCare((state) => state.logs);
  const logs = useMemo(() => (child ? allLogs.filter((log) => log.member_id === child.id) : []), [allLogs, child]);
  /** Fever syrups that are in the schedule already, with a strength this page can read. */
  const known = useMemo(() => medications.flatMap((row) => {
    const drug = DRUGS.find((entry) => contains(row, entry));
    const strength = strengthOf(row.strength_label);
    return drug && strength && row.unit === "ml" ? [{ row, drug, strength }] : [];
  }), [medications]);
  const first = known[0];

  const [drug, setDrug] = useState<Drug>(first?.drug ?? "PARACETAMOL");
  const [strength, setStrength] = useState<Strength | null>(first?.strength ?? null);
  const [custom, setCustom] = useState<{ mg: string; ml: string } | null>(null);
  const [weight, setWeight] = useState(child?.weight_kg ? plain(child.weight_kg) : "");
  const [age, setAge] = useState<Age | null>(ageFrom(child?.birth_year ?? null, now));
  const [concerns, setConcerns] = useState<readonly Concern[]>([]);
  const [chosen, setChosen] = useState<number | null>(first?.row.dose_amount ?? null);
  const [adding, setAdding] = useState(false);

  const rule = RULES[drug];
  const kg = parseNumber(weight);
  const typed = custom ? { mg: parseNumber(custom.mg) ?? 0, ml: parseNumber(custom.ml) ?? 0 } : null;
  const bottle = typed ?? strength;
  const believable = bottle !== null && isPlausible(drug, bottle);
  const ready = kg !== null && Number.isFinite(kg) && kg > 0 && age !== null && bottle !== null && believable;
  const answer = ready ? doseRange({ drug, kg, age, strength: bottle, concerns }) : age === "UNDER_3_MONTHS" ? doseRange({ drug, kg: 5, age, strength: { mg: 120, ml: 5 }, concerns: [] }) : null;
  // The smallest dose that works is enough. Whole spoons come first, because they are easier to measure at night.
  const amount = answer?.ok ? (chosen ?? answer.spoonMl ?? answer.lowMl) : 0;
  const given = givenOf(drug, medications, logs, now);
  const doubles = medications.filter((row) => contains(row, drug));
  const findings = useMemo(() => reviewNew(asked(RULES[drug].name), medications.filter((row) => !contains(row, drug)), child).filter((finding) => finding.level !== "SPACED"), [drug, medications, child]);
  const change = (next: () => void) => {
    next();
    setChosen(null);
  };
  const fits = known.find((entry) => entry.drug === drug && bottle !== null && same(entry.strength, bottle));
  const label = bottle ? `${plain(bottle.mg)} mg/${bottle.ml === 1 ? "" : `${plain(bottle.ml)} `}ml` : "";
  const drops = bottle !== null && bottle.mg / bottle.ml >= 80;

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[25rem_minmax(0,1fr)] lg:gap-10">
      <div className="glass min-w-0 space-y-6 rounded-3xl p-5 sm:p-6">
        <Step title="Berat badan"><Weight value={weight} onChange={(value) => change(() => setWeight(value))} odd={kg !== null && Number.isFinite(kg) && isOddWeight(kg, child?.birth_year ?? null, now)} /></Step>
        <Step title="Umur"><Choices label="Umur" value={age} onChange={(value) => change(() => setAge(value))} options={AGES.map((value) => ({ value, label: AGE_NAMES[value] }))} /></Step>
        <Step title="Obat penurun panas">
          <Segmented label="Zat aktif di kemasan" value={drug} onChange={(value) => change(() => { setDrug(value); setStrength(null); setCustom(null); setConcerns([]); })} options={DRUGS.map((value) => ({ value, label: RULES[value].name }))} />
          <p className="pt-1 text-note font-medium text-muted">Tulisan di botol</p>
          <Choices label="Kepekatan" value={custom ? "own" : strength ? String(strength.mg / strength.ml) : null} onChange={(value) => change(() => { if (value === "own") return setCustom({ mg: "", ml: "5" }); setCustom(null); setStrength(rule.strengths.find((entry) => String(entry.value.mg / entry.value.ml) === value)?.value ?? null); })} options={[...rule.strengths.map((entry) => ({ value: String(entry.value.mg / entry.value.ml), label: entry.name })), { value: "own", label: "Angka lain" }]} />
          {custom ? (
            <div>
              <div className="flex items-center gap-2 text-body text-muted">
                <input aria-label="Miligram" inputMode="decimal" value={custom.mg} maxLength={6} placeholder="120" onChange={(event) => change(() => setCustom({ ...custom, mg: event.target.value }))} className={cn(BOX, "h-12 text-base")} />mg<span aria-hidden="true">/</span>
                <input aria-label="Mililiter" inputMode="decimal" value={custom.ml} maxLength={4} placeholder="5" onChange={(event) => change(() => setCustom({ ...custom, ml: event.target.value }))} className={cn(BOX, "h-12 text-base")} />ml
              </div>
              {custom.mg.trim() && !believable ? <p role="alert" className="mt-2 text-note font-medium text-amber-ink">Kepekatan ini tidak lazim untuk sirup atau tetes {rule.name.toLowerCase()}. Cocokkan lagi mg dan ml-nya dengan botol, atau tanyakan apoteker.</p> : null}
            </div>
          ) : null}
          <p className="text-note text-faint">Cocokkan persis dengan botolnya. Tetes 100 mg/ml empat kali lebih pekat daripada sirup 120 mg/5 ml.</p>
        </Step>
        <Step title="Apakah ini berlaku?">
          <ul className="space-y-1">
            {rule.concerns.map((concern) => <li key={concern}><label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-body"><input type="checkbox" checked={concerns.includes(concern)} onChange={(event) => change(() => setConcerns(event.target.checked ? [...concerns, concern] : concerns.filter((entry) => entry !== concern)))} className="size-5 shrink-0 accent-[#10b981]" />{CONCERNS[concern].ask}</label></li>)}
          </ul>
        </Step>
      </div>

      <div className="min-w-0 space-y-6 lg:sticky lg:top-20">
        {answer ? <Peek bad={!answer.ok || judge(amount, answer) === "HIGH"} text={answer.ok ? `${formatNumber(amount)} ml sekali minum` : answer.title} /> : null}
        {child && known.length > 0 ? <p className="text-body text-muted">{fits ? <>Dicocokkan dengan <b className="font-semibold text-ink">{fits.row.brand_name}</b> di jadwal {child.name}, {formatNumber(fits.row.dose_amount)} ml sekali minum.</> : <>Di jadwal {child.name} ada {known.map((entry) => entry.row.brand_name).join(" dan ")}. Hitungan di sini untuk botol lain.</>}</p> : null}
        <div aria-live="polite" className="space-y-6">
          {answer === null ? (
            <div className="glass grid place-items-center rounded-3xl px-6 py-14 text-center"><p className="max-w-[34ch] text-body text-muted">Isi {[kg === null || !Number.isFinite(kg) ? "berat badan" : null, age === null ? "umur" : null, bottle === null || !believable ? "tulisan di botol" : null].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " dan $1")} untuk melihat takarannya.</p></div>
          ) : answer.ok && typeof kg === "number" ? (
            <div className="glass space-y-6 rounded-3xl p-5 sm:p-7">
              <Result range={answer} drug={drug} kg={kg} amount={amount} onAmount={setChosen} given={given} now={now} />
              <div className="flex flex-wrap gap-2">
                <SpeakButton id="syrup" lines={() => rangeSpeech(rule.name, kg, amount, answer.times, answer.gap)} what="takaran ini" label="Bacakan takaran" />
                {child && doubles.length === 0 && judge(amount, answer) === "OK" ? <Button onClick={() => setAdding(true)}><Plus />Tambahkan ke jadwal {child.name}</Button> : null}
              </div>
            </div>
          ) : !answer.ok ? (
            <div className={cn("flex gap-4 rounded-3xl p-5 sm:p-7 lansia:border-2 lansia:border-current", answer.urgent ? "bg-coral/14 text-coral-ink" : "bg-amber/12 text-amber-ink")}>
              {answer.urgent ? <OctagonAlert className="mt-1 size-7 shrink-0" aria-hidden="true" /> : <CircleAlert className="mt-1 size-7 shrink-0" aria-hidden="true" />}
              <div className="space-y-2"><h2 className="text-2xl leading-tight font-bold tracking-[-0.03em]">{answer.title}</h2><p className="text-body text-ink">{answer.advice}</p><Source id={answer.source} />{drug === "IBUPROFEN" && !answer.urgent && age !== null && RULES.PARACETAMOL.ages.includes(age) ? <Button onClick={() => change(() => { setDrug("PARACETAMOL"); setStrength(null); setCustom(null); setConcerns([]); })}>Hitung paracetamol</Button> : null}</div>
            </div>
          ) : null}
        </div>
        <FindingLines findings={findings} />
        {doubles.length > 0 && !fits ? <p className="flex items-start gap-3 rounded-2xl bg-coral/12 px-4 py-3.5 text-body font-medium text-coral-ink lansia:border-2 lansia:border-current"><OctagonAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><span>{doubles.map((row) => row.brand_name).join(" dan ")} di jadwal {child?.name} juga berisi {rule.name.toLowerCase()}. Beri salah satu saja, jangan keduanya.</span></p> : null}
        {drug === "IBUPROFEN" && answer?.ok ? <p className="text-note text-muted">Beri sesudah makan. Label Proris di Indonesia menganjurkan batas lebih rendah, 20 mg tiap kg dalam sehari. Mulailah dari angka terkecil.</p> : null}
        {drops && answer?.ok ? <p className="text-note text-muted">Untuk tetes, pakai hanya pipet dari kemasannya.</p> : null}
        <section className="border-t pt-5">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Kapan harus ke dokter</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-body marker:text-coral">
            <li>Umurnya di bawah 3 bulan dan suhunya 38 derajat atau lebih</li>
            <li>Demam lebih dari 3 hari</li>
            <li>Kejang, sulit dibangunkan, sesak, atau tidak mau minum</li>
            <li>Bintik merah, mimisan, gusi berdarah, atau nyeri perut hebat, juga saat demamnya turun</li>
          </ul>
          <p className="mt-4 max-w-[68ch] text-note text-faint">Kalkulator ini hanya untuk penurun panas yang dijual bebas, dan bukan pengganti etiket. Kalau dokter atau apoteker menulis dosis lain, ikuti yang mereka tulis. Untuk antibiotik dan obat resep, jangan menghitung sendiri.</p>
          <div className="mt-3 flex flex-col gap-1">{[...rule.sources, "childFever" as const, "dengue" as const].map((source) => <Source key={source} id={source} />)}</div>
        </section>
      </div>

      {child && answer?.ok ? (
        <Panel open={adding} onOpenChange={setAdding} title={`Obat untuk ${child.name}`}>
          <MedicationForm
            member={child} logs={logs} onDone={() => setAdding(false)}
            reading={{ from: "SYRUP", doubts: ["brand_name", "stock_counted"], draft: { brand_name: "", generic_active_ingredient: rule.name, strength_label: label, dosage_form: drops ? "DROPS" : "SYRUP", dose_amount: amount, unit: "ml", meal_timing: "PRN_AS_NEEDED", slots: [], frequency_per_day: answer.times, min_gap_hours: answer.gap, is_antibiotic: false, plain_indonesian_instructions: `Bila demam, ${formatNumber(amount)} ml sekali minum. Paling banyak ${answer.times} kali dalam 24 jam, jeda paling sedikit ${answer.gap} jam. Dihitung untuk berat ${formatNumber(kg ?? 0)} kg.`, food_warnings: [] } }}
          />
        </Panel>
      ) : null}
    </div>
  );
}

export function Calculator() {
  useFamily();
  const now = new Date(useNow());
  const { phase, members, medications } = useCare();
  const children = members.filter((member) => isChild(member, now));
  const [picked, setPicked] = useState<string | null>(null);
  if (phase === "loading") return null;
  const child = picked === "other" ? null : (children.find((member) => member.id === picked) ?? children[0] ?? null);
  const pill = "flex min-h-11 items-center rounded-full px-4 text-body font-semibold transition-colors lansia:min-h-14 lansia:border-2 lansia:px-5 lansia:text-lg";
  const mine = child ? medications.filter((row) => row.member_id === child.id && isActive(row)) : [];
  return (
    <>
      <div aria-hidden="true" data-slot="EVENING" className="daylight pointer-events-none fixed inset-0 -z-10" />
      {children.length > 0 ? (
        <nav aria-label="Anak" className="flex flex-wrap gap-1.5 pt-3 sm:pt-4">
          {[...children.map((member) => ({ id: member.id, name: member.name })), { id: "other", name: "Anak lain" }].map(({ id, name }) => {
            const here = id === (child?.id ?? "other");
            return <button key={id} type="button" aria-pressed={here} onClick={() => setPicked(id)} className={cn(pill, here ? "bg-ink text-canvas" : "text-muted hover:bg-raised-2 hover:text-ink")}>{name}</button>;
          })}
        </nav>
      ) : null}
      <div className="mt-8 mb-6 sm:mt-10">
        <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-[2.75rem]">Berapa ml untuk {child?.name ?? "si kecil"}?</h1>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2"><p className="max-w-[60ch] text-body text-muted">Takaran sirup penurun panas menurut berat badan. Dihitung di perangkat ini, juga tanpa internet.{child || children.length > 0 ? null : <> Tambahkan anak Anda di <Link href="/" className="font-semibold text-cyan-ink underline underline-offset-4">jadwal</Link> supaya beratnya terisi sendiri.</>}</p>{child ? <Allergies names={child.allergies} /> : null}</div>
      </div>
      <Desk key={child?.id ?? "other"} child={child} medications={mine} now={now} />
      <NoticeBar />
    </>
  );
}
