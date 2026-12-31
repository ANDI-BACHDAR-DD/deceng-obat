"use client";

import { Beer, CircleHelp, Citrus, Coffee, CupSoda, Grape, Leaf, Milk, RotateCcw, Utensils, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Allergies } from "@/components/care/facts";
import { MemberPills } from "@/components/care/member-pills";
import { NoticeBar } from "@/components/shell/notice";
import { Button } from "@/components/ui/button";
import { useFamily } from "@/hooks/use-family";
import { useLansia } from "@/hooks/use-look";
import { useToday, type Today } from "@/hooks/use-today";
import { isActive } from "@/lib/care/schedule";
import { review, type Checked, type Finding, type FoodAdvice } from "@/lib/drugs/check";
import type { FoodKind } from "@/lib/drugs/rules";
import { asked } from "@/lib/drugs/search";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";
import { AskAi } from "./ask-ai";
import { ComboMap } from "./combo-map";
import { FindingCard, Source } from "./finding";
import { MedicineSearch } from "./medicine-search";

const FOOD_ICONS: Record<FoodKind, LucideIcon> = { COFFEE: Coffee, TEA: CupSoda, MILK: Milk, ALCOHOL: Beer, GRAPEFRUIT: Citrus, CRANBERRY: Grape, HERBAL: Leaf, FOOD: Utensils };
const GROUPS = [
  { level: "SEVERE", title: "Jangan digabung tanpa bertanya dulu" },
  { level: "MODERATE", title: "Perlu perhatian" },
  { level: "SPACED", title: "Sudah berjarak di jadwal ini" },
] as const;
const list = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} dan ${names.at(-1)!}`);

function verdict(findings: readonly Finding[], count: number, unknown: number): string {
  if (count === 0) return "Belum ada obat untuk diperiksa.";
  const severe = findings.filter((finding) => finding.level === "SEVERE").length;
  const moderate = findings.filter((finding) => finding.level === "MODERATE").length;
  if (severe > 0) return `Ada ${severe} hal yang harus ditanyakan dulu${moderate > 0 ? `, dan ${moderate} yang perlu perhatian` : ""}.`;
  if (moderate > 0) return `Ada ${moderate} hal yang perlu perhatian.`;
  // Silence about a medicine that nobody looked up must not read like good news.
  if (unknown > 0) return unknown === count ? "Obat ini belum bisa kami periksa." : `${unknown} obat belum bisa kami periksa.`;
  return "Tidak ada bentrokan yang kami kenali.";
}

function Food({ advice, names }: { advice: readonly FoodAdvice[]; names: ReadonlyMap<string, string> }) {
  // Two medicines with the same advice share one line.
  const rows = [...new Map(advice.map((entry) => [entry.rule, advice.filter((other) => other.rule === entry.rule).map((other) => names.get(other.medicine) ?? "")])).entries()];
  if (rows.length === 0) return null;
  return (
    <section>
      <h3 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Makanan dan minuman</h3>
      <ul className="glass divide-y rounded-3xl px-4 sm:px-5 lansia:divide-y-2">
        {rows.map(([rule, medicines]) => (
          <li key={rule.name + rule.advice} className="flex gap-4 py-4 lansia:max-sm:flex-col lansia:max-sm:gap-2">
            <span className="flex shrink-0 flex-col gap-1.5 pt-0.5 text-amber-ink lansia:max-sm:flex-row">{rule.food.map((kind) => { const Icon = FOOD_ICONS[kind]; return <Icon key={kind} className="size-6" strokeWidth={1.75} aria-hidden="true" />; })}</span>
            <div className="min-w-0 space-y-1"><h4 className="text-body font-bold">{rule.name} <span className="font-medium text-muted">dengan {list(medicines)}</span></h4><p className="text-body">{rule.advice}</p><Source id={rule.source} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Board({ today }: { today: Today }) {
  const { member, medications, now } = today;
  const lansia = useLansia();
  const own = useMemo(() => medications.filter(isActive), [medications]);
  const [off, setOff] = useState<readonly string[]>([]);
  const [extra, setExtra] = useState<readonly Checked[]>([]);
  const [active, setActive] = useState<string | null>(null);

  const medicines = useMemo<Checked[]>(() => [...own.filter((row) => !off.includes(row.id)), ...extra], [own, off, extra]);
  const year = now.getFullYear();
  const { findings, food, unknown } = useMemo(() => review(medicines, member, new Date(year, 6)), [medicines, member, year]);
  const names = new Map(medicines.map((medicine) => [medicine.id, medicine.brand_name]));
  const changed = off.length > 0 || extra.length > 0;
  const chip = "flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-note font-semibold transition-colors lansia:min-h-12 lansia:border-2";
  const calm = unknown.length === 0 && findings.every((finding) => finding.level === "SPACED");
  const known = medicines.filter((medicine) => !unknown.includes(medicine.id));

  return (
    <div className="mt-8 grid items-start gap-7 sm:mt-10 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0 lg:order-2">
        <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] text-balance sm:text-[2.75rem]">Obat {member.name}, cocok atau bentrok?</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2.5"><p role="status" className={cn("text-lg font-semibold", findings[0]?.level === "SEVERE" ? "text-coral-ink" : calm ? "text-mint-ink" : "text-amber-ink")}>{verdict(findings, medicines.length, unknown.length)}</p><Allergies names={member.allergies} /></div>
      </div>

      <aside aria-label="Obat yang diperiksa" className="glass relative z-10 min-w-0 space-y-5 rounded-3xl p-5 sm:p-6 lg:sticky lg:top-20 lg:order-1 lg:row-span-2">
        {lansia || medicines.length === 0 ? null : <ComboMap medicines={medicines.map((medicine) => ({ ...medicine, look: own.find((row) => row.id === medicine.id) ?? null }))} findings={findings} active={active} />}
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">Cek kombinasi obat baru</h2>
          <p className="mt-1 text-note text-muted">Mau minum obat lain? Tambahkan dulu di sini. Jadwal {member.name} tidak berubah.</p>
        </div>
        <MedicineSearch taken={medicines.map((medicine) => medicine.brand_name.toLowerCase())} onAdd={(name, ingredient) => setExtra((old) => [...old, asked(name, ingredient)])} />
        <ul className="flex flex-wrap gap-2">
          {own.map((row) => {
            const on = !off.includes(row.id);
            return <li key={row.id}><button type="button" aria-pressed={on} onClick={() => setOff((old) => (on ? [...old, row.id] : old.filter((id) => id !== row.id)))} className={cn(chip, on ? "border-mint bg-mint/12" : "border-line-strong text-muted line-through decoration-1 hover:bg-raised-2")}>{row.brand_name}</button></li>;
          })}
          {extra.map((row) => <li key={row.id}><button type="button" aria-label={`Keluarkan ${row.brand_name}`} onClick={() => setExtra((old) => old.filter((other) => other.id !== row.id))} className={cn(chip, "border-dashed border-cyan-ink bg-cyan/10 pr-2.5")}>{row.brand_name}<X className="size-4" aria-hidden="true" /></button></li>)}
        </ul>
        {changed ? <Button size="sm" variant="ghost" className="-ml-2 rounded-full" onClick={() => { setOff([]); setExtra([]); }}><RotateCcw />Kembali ke jadwal {member.name}</Button> : null}
      </aside>

      <div className="min-w-0 space-y-8 lg:order-3">
        {medicines.length === 0 ? <p className="max-w-[52ch] text-body text-muted">Cari obat di kotak pencarian, atau <Link href="/scan" className="font-semibold text-cyan-ink underline underline-offset-4">pindai etiketnya</Link>. Dua obat sudah cukup untuk melihat apakah keduanya boleh diminum bersama.</p> : null}
        {GROUPS.map(({ level, title }) => {
          const group = findings.filter((finding) => finding.level === level);
          return group.length === 0 ? null : <section key={level}><h3 className="mb-3 text-lg font-semibold tracking-[-0.02em]">{title}</h3><div className="space-y-3">{group.map((finding) => <FindingCard key={finding.id} finding={finding} active={active === finding.id} onActive={setActive} />)}</div></section>;
        })}
        {known.length > 0 && findings.length === 0 ? <p className="max-w-[62ch] text-body text-muted">{known.length === 1 ? `Untuk ${known[0]!.brand_name}` : `Di antara ${list(known.map((medicine) => medicine.brand_name))}`}, daftar aturan kami tidak menemukan yang bertabrakan. Daftar itu tidak lengkap, jadi tetap sebutkan semua obat {member.name} kepada apoteker.</p> : null}
        {unknown.length > 0 ? (
          <section className="flex gap-3.5 rounded-2xl border border-line-strong p-4 sm:p-5 lansia:border-2"><CircleHelp className="mt-0.5 size-6 shrink-0 text-muted" aria-hidden="true" /><div className="space-y-1"><h3 className="text-body font-bold">{list(unknown.map((id) => names.get(id) ?? ""))} belum ada di daftar aturan</h3><p className="text-body text-muted">Kami tidak bisa mengatakan apa pun tentang obat ini, baik cocok maupun bentrok. Tanyakan apoteker sebelum menggabungkannya.</p></div></section>
        ) : null}
        <Food advice={food} names={names} />
        <AskAi medicines={medicines} findings={findings} />
        <p className="max-w-[68ch] text-note text-faint">Pemeriksaan ini memakai daftar aturan di perangkat Anda, jadi tetap jalan tanpa internet. Hasilnya bukan nasihat medis. Jangan berhenti minum obat dari dokter karena halaman ini. Pastikan dulu ke apoteker atau dokter.</p>
      </div>
    </div>
  );
}

export function Checker() {
  useFamily();
  const today = useToday();
  const { phase, members, chooseMember } = useCare();
  if (phase === "loading") return null;
  if (!today) return <div className="space-y-4 pt-14"><h1 className="text-3xl font-bold tracking-[-0.04em]">Belum ada anggota keluarga</h1><p className="text-body text-muted">Tambahkan satu orang dulu, supaya alergi dan umurnya ikut diperiksa.</p><Button asChild variant="primary" size="lg"><Link href="/">Buka jadwal</Link></Button></div>;
  return (
    <>
      <div aria-hidden="true" data-slot="NOON" className="daylight pointer-events-none fixed inset-0 -z-10" />
      <div className="pt-2 sm:pt-3"><MemberPills members={members} current={today.member.id} onChoose={chooseMember} onAdd={null} /></div>
      <Board key={today.member.id} today={today} />
      <NoticeBar />
    </>
  );
}
