"use client";

import { PackagePlus, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PillArt } from "@/components/care/pill-art";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import type { DoseLog, Medication, Member } from "@/lib/care/types";
import { formatAmount, formatNumber, parseNumber } from "@/lib/care/words";
import { refilled, shoppingList, stockRows, untilText, type StockRow } from "@/lib/card/card";
import { waLink } from "@/lib/remind/message";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";

const FULL_DAYS = 30;

function Refill({ row, logs, onDone }: { row: StockRow; logs: DoseLog[]; onDone: () => void }) {
  const save = useCare((state) => state.saveMedication);
  const { medication, stock } = row;
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | undefined>();
  const added = parseNumber(typed);
  const good = added !== null && Number.isFinite(added) && added > 0 && added <= 10_000;
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!good) return setProblem("Isi berapa yang baru dibeli, misalnya 30.");
    if (await save(refilled(medication, logs, added, new Date()), `Stok ${medication.brand_name} sekarang ${formatAmount(stock.left + added, medication.unit)}.`)) onDone();
  }
  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <div className="flex items-center gap-4"><span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-well"><PillArt look={medication} className="size-13" /></span><p className="text-body">Sisa sekarang <b className="font-semibold">{formatAmount(stock.left, medication.unit)}</b> untuk {row.member.name}.</p></div>
      <Field label={`Tambah berapa ${medication.unit}`} inputMode="decimal" autoFocus value={typed} problem={problem} placeholder="30" onChange={(event) => { setTyped(event.target.value); setProblem(undefined); }} hint={good ? `Menjadi ${formatAmount(stock.left + added, medication.unit)}.` : "Yang baru dibeli saja. Sisanya dijumlahkan sendiri."} />
      <Button type="submit" variant="primary" size="lg" className="w-full">Tambahkan ke stok</Button>
    </form>
  );
}

/** What runs out first stands first, for the whole family at once, because one person goes to the pharmacy for everybody. */
export function StockList({ members, medications, logs, now }: { members: Member[]; medications: Medication[]; logs: DoseLog[]; now: Date }) {
  const rows = stockRows(members, medications, logs, now);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<StockRow | null>(null);
  const list = shoppingList(rows);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="stock">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div><h2 id="stock" className="text-2xl font-semibold tracking-[-0.03em]">Stok obat keluarga</h2><p className="mt-1 text-body text-muted">{list ? "Yang di atas perlu dibeli lebih dulu." : "Semua masih cukup untuk lebih dari dua hari."}</p></div>
        {list ? <Button asChild className="max-w-full"><a href={waLink(list, null)} target="_blank" rel="noreferrer"><Send /><span>Kirim daftar beli lewat WA</span></a></Button> : null}
      </div>
      <ul className="glass divide-y rounded-3xl lansia:divide-y-2">
        {rows.map((row) => {
          const { medication, member, stock } = row;
          const bad = stock.level !== "ENOUGH";
          const share = stock.days === null ? Math.min(1, stock.doses / 10) : Math.min(1, stock.days / FULL_DAYS);
          return (
            <li key={medication.id} className="grid grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-[3rem_minmax(0,1.1fr)_minmax(0,1fr)_auto] sm:px-5">
              <span className="grid size-12 place-items-center rounded-xl bg-well"><PillArt look={medication} className="size-9" /></span>
              <div className="min-w-0"><h3 className="text-body leading-snug font-semibold">{medication.brand_name}</h3><p className="text-note text-muted">{member.name}</p></div>
              <div className="col-span-2 sm:col-span-1">
                <p className={cn("text-note font-semibold", stock.level === "EMPTY" ? "text-coral-ink" : bad ? "text-amber-ink" : "text-ink")}>{stock.left === 0 ? "Habis" : <><span className="font-mono tabular-nums">{formatNumber(stock.left)}</span> {medication.unit}{stock.level === "EMPTY" ? ", kurang dari satu dosis" : untilText(row.until) ? `, ${untilText(row.until)!}` : `, ${stock.doses} dosis lagi`}</>}</p>
                <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised-2 lansia:h-2.5"><div className={cn("h-full rounded-full transition-[width] duration-500", stock.level === "EMPTY" ? "bg-coral" : bad ? "bg-amber" : "bg-mint")} style={{ width: `${Math.max(share * 100, stock.left > 0 ? 4 : 0)}%` }} /></div>
              </div>
              <Button size="sm" className="col-span-2 sm:col-span-1" aria-label={`Isi ulang ${medication.brand_name} untuk ${member.name}`} onClick={() => { setChosen(row); setOpen(true); }}><PackagePlus />Isi ulang</Button>
            </li>
          );
        })}
      </ul>
      <Panel open={open} onOpenChange={setOpen} title={`Isi ulang ${chosen?.medication.brand_name ?? ""}`}>{chosen ? <Refill key={chosen.medication.id} row={chosen} logs={logs} onDone={() => setOpen(false)} /> : null}</Panel>
    </section>
  );
}
