"use client";

import { Camera, ChevronDown, ImagePlus, Sparkles, Type, CircleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Allergies } from "@/components/care/facts";
import { MedicationForm } from "@/components/care/medication-form";
import { MemberPills } from "@/components/care/member-pills";
import { NoticeBar } from "@/components/shell/notice";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { useFamily } from "@/hooks/use-family";
import { useToday, type Today } from "@/hooks/use-today";
import { isActive } from "@/lib/care/schedule";
import { review, reviewNew, type Checked } from "@/lib/drugs/check";
import { parseLabel } from "@/lib/scan/parse";
import { shrink } from "@/lib/scan/photo";
import { SAMPLES } from "@/lib/scan/samples";
import { LabelReading, toDraft } from "@/lib/scan/shape";
import { cn } from "@/lib/utils";
import { useCare } from "@/stores/care";
import { ResultCard, type Scanned } from "./result";
import { Viewfinder } from "./viewfinder";

type State =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "failed"; text: string }
  | { kind: "done"; medicines: Scanned[]; by: "AI" | "LOCAL"; note: string | null };

const NOTHING = "Tidak ada etiket obat yang terbaca di foto ini. Coba lagi lebih dekat, tegak, dan dengan cahaya cukup.";
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const toScanned = (reading: LabelReading): Scanned[] => reading.medicines.map((label) => ({ id: crypto.randomUUID(), ...toDraft(label) }));
const toChecked = ({ id, draft }: Scanned): Checked => ({ id, brand_name: draft.brand_name || draft.generic_active_ingredient || "Obat ini", generic_active_ingredient: draft.generic_active_ingredient ?? "", slots: draft.slots ?? [], meal_timing: draft.meal_timing ?? "ANYTIME" });

class Refused extends Error {}

async function askGemini(photo: Blob, signal: AbortSignal): Promise<LabelReading> {
  const response = await fetch("/api/ai/scan-label", { method: "POST", headers: { "content-type": "image/jpeg" }, body: photo, signal });
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Refused((answer as { message?: string } | null)?.message ?? "Pemindai AI tidak menjawab.");
  return LabelReading.parse(answer);
}

function Desk({ today }: { today: Today }) {
  const { member, medications, logs, now } = today;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [picture, setPicture] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [words, setWords] = useState("");
  const [open, setOpen] = useState(false);
  // The panel keeps its content while it slides away.
  const [chosen, setChosen] = useState<Scanned | null>(null);
  const running = useRef<AbortController | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const scanning = state.kind === "scanning";

  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => () => { if (picture?.startsWith("blob:")) URL.revokeObjectURL(picture); }, [picture]);

  /** Every reading ends one that is still under way. */
  const begin = useCallback((shown: string | null) => {
    running.current?.abort();
    const stop = new AbortController();
    running.current = stop;
    setPicture(shown);
    setState({ kind: "scanning" });
    return stop;
  }, []);
  const finish = useCallback((stop: AbortController, next: State) => {
    if (stop.signal.aborted) return;
    setState(next);
    // On a phone the answer lies below the photo.
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => results.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }, []);

  const readPhoto = useCallback(async (file: File) => {
    const stop = begin(URL.createObjectURL(file));
    let photo: Blob;
    try {
      photo = await shrink(file);
    } catch {
      setPicture(null);
      return finish(stop, { kind: "failed", text: "Berkas ini tidak bisa dibuka sebagai foto. Pakai JPEG, PNG, atau WebP." });
    }
    try {
      const reading = await askGemini(photo, stop.signal);
      const medicines = toScanned(reading);
      finish(stop, medicines.length === 0 ? { kind: "failed", text: NOTHING } : { kind: "done", medicines, by: "AI", note: null });
    } catch (problem) {
      if (stop.signal.aborted) return;
      setTyping(true);
      finish(stop, { kind: "failed", text: `${problem instanceof Refused ? problem.message : navigator.onLine ? "Pemindai AI tidak bisa dihubungi." : "Membaca foto perlu internet."} Tulisan yang Anda ketik di bawah foto tetap bisa dibaca.` });
    }
  }, [begin, finish]);

  async function readSample(sample: (typeof SAMPLES)[number]) {
    const stop = begin(sample.image);
    try {
      const photo = await shrink(await (await fetch(sample.image, { signal: stop.signal })).blob());
      const medicines = toScanned(await askGemini(photo, AbortSignal.any([stop.signal, AbortSignal.timeout(25_000)])));
      if (medicines.length === 0) throw new Refused(NOTHING);
      finish(stop, { kind: "done", medicines, by: "AI", note: null });
    } catch {
      // The words of a sample are known, so the reader without a network can take over. It is quick, and the beam shows that something is read.
      await wait(900);
      finish(stop, { kind: "done", medicines: toScanned(parseLabel(sample.text)), by: "LOCAL", note: "Gemini sedang tidak bisa dihubungi, jadi contoh ini dibaca oleh pembaca bawaan aplikasi." });
    }
  }

  function readWords() {
    const stop = begin(null);
    const medicines = toScanned(parseLabel(words));
    finish(stop, medicines.length === 0 ? { kind: "failed", text: "Belum ada nama obat yang dikenali. Tulis namanya di baris pertama, lalu aturan minumnya." } : { kind: "done", medicines, by: "LOCAL", note: null });
  }

  // A photo in the clipboard, for example from a chat with the pharmacy.
  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const file = [...(event.clipboardData?.files ?? [])].find((entry) => entry.type.startsWith("image/"));
      if (file) void readPhoto(file);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [readPhoto]);
  const take = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same photo again is a new choice too.
    event.target.value = "";
    if (file) void readPhoto(file);
  };

  const own = useMemo(() => medications.filter(isActive), [medications]);
  const medicines = state.kind === "done" ? state.medicines : [];
  const isSaved = (id: string) => medications.some((row) => row.id === id);
  const others = [...own, ...medicines.filter((scanned) => !isSaved(scanned.id)).map(toChecked)];

  return (
    <>
      <div className="mt-8 mb-6 sm:mt-10">
        <h1 className="text-[2.125rem] leading-[1.05] font-bold tracking-[-0.045em] sm:text-[2.75rem]">Pindai etiket obat</h1>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2"><p className="text-body text-muted">Hasilnya dicek dengan obat {member.name} sebelum disimpan.</p><Allergies names={member.allergies} /></div>
      </div>
      <div className="grid items-start gap-7 lg:grid-cols-[25rem_minmax(0,1fr)] lg:gap-10">
        <div className="space-y-4">
          <Viewfinder picture={picture} scanning={scanning} done={state.kind === "done"} onFile={(file) => void readPhoto(file)} />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={take} aria-label="Kamera" />
          <input ref={files} type="file" accept="image/*" hidden onChange={take} aria-label="Berkas foto" />
          {scanning ? <Button size="lg" className="w-full" onClick={() => { running.current?.abort(); setState({ kind: "idle" }); setPicture(null); }}>Batalkan</Button> : (
            <div className="flex gap-2 lansia:flex-col">
              <Button variant="primary" size="lg" className="flex-1 pointer-fine:hidden" onClick={() => camera.current?.click()}><Camera />Ambil foto</Button>
              <Button size="lg" className="flex-1 pointer-fine:bg-mint pointer-fine:text-[#02190f] pointer-fine:hover:bg-[#2bcb95]" onClick={() => files.current?.click()}><ImagePlus />Pilih foto</Button>
            </div>
          )}
          <p className="text-note text-faint">Foto dikecilkan, lalu dibaca Google Gemini. Kami tidak menyimpannya, sedangkan Google memprosesnya menurut kebijakannya sendiri. Tutup nama pasien dengan jari kalau tidak ingin ikut terkirim.</p>
          <div className="border-t pt-4">
            <button type="button" aria-expanded={typing} onClick={() => setTyping((old) => !old)} className="flex min-h-11 w-full items-center gap-2.5 text-left text-body font-semibold"><Type className="size-5 text-cyan-ink" aria-hidden="true" />Ketik tulisannya, tanpa internet<ChevronDown className={cn("ml-auto size-5 text-muted transition-transform", typing && "rotate-180")} aria-hidden="true" /></button>
            {typing ? (
              <form className="mt-2 space-y-3" onSubmit={(event) => { event.preventDefault(); readWords(); }}>
                <TextArea label="Tulisan di etiket" rows={4} maxLength={1500} value={words} onChange={(event) => setWords(event.target.value)} placeholder={"Cefixime 200 mg kapsul No. X\n2 x sehari 1 kapsul sesudah makan"} hint="Istilah resep seperti 3 dd 1 tab pc juga dikenali. Pisahkan dua obat dengan baris kosong." />
                <Button type="submit" className="w-full" disabled={words.trim().length < 4 || scanning}>Baca tulisan</Button>
              </form>
            ) : null}
          </div>
        </div>

        <div ref={results} className="min-w-0 scroll-mt-20 space-y-6">
          <div aria-live="polite" className="space-y-4">
            {scanning ? <p className="text-lg font-semibold">Membaca etiket</p> : null}
            {state.kind === "failed" ? <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber/12 px-4 py-3.5 text-body font-medium text-amber-ink lansia:border-2 lansia:border-current"><CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />{state.text}</div> : null}
            {state.kind === "done" ? (
              <>
                <div>
                  <h2 className="text-2xl font-semibold tracking-[-0.03em]">{medicines.length === 1 ? "Satu obat terbaca" : `${medicines.length} obat terbaca`}</h2>
                  <p className="mt-1.5 flex items-start gap-2 text-note text-muted">{state.by === "AI" ? <Sparkles className="mt-0.5 size-4 shrink-0 text-cyan-ink" aria-hidden="true" /> : null}<span>{state.note ?? (state.by === "AI" ? "Dibaca Gemini. AI bisa salah baca, jadi cocokkan dengan etiketnya." : "Dibaca di perangkat ini, tanpa AI. Cocokkan lagi dengan etiketnya.")}</span></p>
                </div>
                {medicines.map((scanned) => {
                  const checked = toChecked(scanned);
                  return <ResultCard key={scanned.id} scanned={scanned} person={member.name} saved={isSaved(scanned.id)} findings={reviewNew(checked, others, member, now).filter((finding) => finding.level !== "SPACED")} food={review([checked]).food} onCheck={() => { setChosen(scanned); setOpen(true); }} />;
                })}
                <p className="max-w-[62ch] text-note text-faint">Hasil bacaan ini bukan nasihat medis. Etiket dari apotek yang berlaku. Bila ada yang berbeda atau meragukan, tanyakan apoteker atau dokter sebelum obatnya diminum.</p>
              </>
            ) : null}
          </div>
          <section className={cn(state.kind === "done" && "border-t pt-6")}>
            <h2 className="text-lg font-semibold tracking-[-0.02em]">{state.kind === "done" ? "Coba contoh lain" : "Coba dengan contoh"}</h2>
            <p className="mt-1 text-note text-muted">Etiket karangan, sekali ketuk.</p>
            <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4 lansia:max-xl:grid-cols-2">
              {SAMPLES.map((sample) => (
                <li key={sample.id}>
                  <button type="button" disabled={scanning} onClick={() => void readSample(sample)} className="group block w-full space-y-2 text-left disabled:opacity-50">
                    <span className={cn("block overflow-hidden rounded-2xl border border-line-strong outline-offset-2 lansia:border-2", picture === sample.image && "outline-2 outline-cyan-ink")}><Image src={sample.image} alt="" width={900} height={1200} unoptimized className="aspect-[3/4] w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" /></span>
                    <span className="block text-note leading-snug font-semibold">{sample.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      <Panel open={open} onOpenChange={setOpen} title={`Obat untuk ${member.name}`}>
        {chosen ? <MedicationForm key={`${chosen.id}:${member.id}`} member={member} reading={{ ...chosen, from: "SCAN" }} logs={logs} onDone={() => setOpen(false)} /> : null}
      </Panel>
    </>
  );
}

export function Scanner() {
  useFamily();
  const today = useToday();
  const { phase, members, chooseMember } = useCare();
  if (phase === "loading") return null;
  if (!today) return <div className="space-y-4 pt-14"><h1 className="text-3xl font-bold tracking-[-0.04em]">Belum ada anggota keluarga</h1><p className="text-body text-muted">Tambahkan satu orang dulu, supaya obatnya masuk ke jadwal yang benar.</p><Button asChild variant="primary" size="lg"><Link href="/">Buka jadwal</Link></Button></div>;
  return (
    <>
      <div aria-hidden="true" data-slot="MORNING" className="daylight pointer-events-none fixed inset-0 -z-10" />
      <div className="pt-2 sm:pt-3"><MemberPills members={members} current={today.member.id} onChoose={chooseMember} onAdd={null} /></div>
      <Desk today={today} />
      <NoticeBar />
    </>
  );
}
