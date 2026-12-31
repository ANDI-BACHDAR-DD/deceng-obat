"use client";

import { Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Opinion } from "@/lib/ai/opinion";
import type { Checked, Finding } from "@/lib/drugs/check";
import { cn } from "@/lib/utils";

type State = { kind: "idle" | "waiting" } | { kind: "failed"; text: string } | { kind: "done"; opinion: Opinion; asked: string };

/** A second look by Gemini, on request only and apart from the rules, so that nobody mistakes one for the other. */
export function AskAi({ medicines, findings }: { medicines: readonly Checked[]; findings: readonly Finding[] }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });
  const running = useRef<AbortController | null>(null);
  useEffect(() => {
    const stop = new AbortController();
    fetch("/api/ai/check-interactions", { signal: stop.signal }).then((response) => response.json()).then((answer: { ready?: boolean }) => setReady(answer.ready === true)).catch(() => undefined);
    return () => {
      stop.abort();
      running.current?.abort();
    };
  }, []);

  // An answer belongs to the medicines it was asked about, and leaves with them.
  const key = medicines.map((medicine) => medicine.brand_name).sort().join("|");
  const fits = medicines.length >= 2 && medicines.length <= 12;
  if (!ready || !fits) return null;

  async function ask() {
    running.current?.abort();
    const stop = new AbortController();
    running.current = stop;
    setState({ kind: "waiting" });
    try {
      const response = await fetch("/api/ai/check-interactions", { method: "POST", headers: { "content-type": "application/json" }, signal: stop.signal, body: JSON.stringify({ medicines: medicines.map((medicine) => ({ name: medicine.brand_name, ingredient: medicine.generic_active_ingredient || medicine.brand_name })) }) });
      const answer: unknown = await response.json();
      if (!response.ok) return setState({ kind: "failed", text: (answer as { message?: string }).message ?? "AI tidak menjawab." });
      setState({ kind: "done", opinion: Opinion.parse(answer), asked: key });
    } catch {
      if (!stop.signal.aborted) setState({ kind: "failed", text: "AI tidak bisa dihubungi. Aturan di atas tetap berlaku tanpa internet." });
    }
  }

  const named = (name: string) => medicines.find((medicine) => medicine.brand_name === name)?.id;
  const done = state.kind === "done" && state.asked === key ? state.opinion : null;
  // What the rules say about a pair stands. The model may only add to it.
  const extra = done?.notes.filter((note) => !findings.some((finding) => finding.medicines.length === 2 && finding.medicines.includes(named(note.a) ?? "") && finding.medicines.includes(named(note.b) ?? "")));
  return (
    <section aria-label="Pendapat AI" className="rounded-2xl border border-dashed border-line-strong p-4 sm:p-5 lansia:border-2">
      <h3 className="flex items-center gap-2 text-body font-bold"><Sparkles className="size-5 text-cyan-ink" aria-hidden="true" />Pendapat kedua dari AI</h3>
      <div aria-live="polite" className="mt-2 space-y-4 text-body text-muted">
        {extra ? (
          <>
            {extra.length === 0 ? <p>Gemini tidak menemukan hal lain. Itu bukan jaminan aman.</p> : <ul className="space-y-3">{extra.map((note) => <li key={`${note.a}-${note.b}-${note.effect}`} className="space-y-1"><b className={cn("block font-bold", note.level === "SEVERE" ? "text-coral-ink" : "text-amber-ink")}>{note.a} dan {note.b}</b><p className="text-ink">{note.effect} <b className="font-semibold">{note.advice}</b></p></li>)}</ul>}
            <p className="text-note text-faint">Ditulis Gemini dan belum diperiksa manusia. AI bisa keliru, jadi pastikan ke apoteker.</p>
          </>
        ) : (
          <>
            <p>{state.kind === "failed" ? state.text : "Gemini bisa melihat obat yang belum ada di daftar aturan kami. Hanya nama obat dan zat aktifnya yang dikirim, tanpa nama orangnya."}</p>
            <Button onClick={() => void ask()} disabled={state.kind === "waiting"}>{state.kind === "waiting" ? "Gemini sedang membaca" : state.kind === "failed" ? "Coba lagi" : "Tanya AI"}</Button>
          </>
        )}
      </div>
    </section>
  );
}
