"use client";

import { Check, CircleAlert, X } from "lucide-react";
import { useEffect } from "react";
import { useCare } from "@/stores/care";

/** What just happened, with the way back. It stays longer when there is something to undo. */
export function NoticeBar() {
  const notice = useCare((state) => state.notice);
  const dismiss = useCare((state) => state.dismiss);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(dismiss, notice.undo || notice.tone === "bad" ? 9000 : 4500);
    return () => clearTimeout(timer);
  }, [notice, dismiss]);
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-3.5 lansia:max-xl:bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] flex justify-center" role="status" aria-live="polite">
        {notice ? (
          <div key={notice.id} className="animate-rise glass glass-thick pointer-events-auto flex max-w-[34rem] items-center gap-3 rounded-2xl py-2.5 pr-2 pl-4">
            {notice.tone === "good" ? <Check className="size-5 shrink-0 text-mint-ink" strokeWidth={2.25} aria-hidden="true" /> : <CircleAlert className="size-5 shrink-0 text-coral-ink" aria-hidden="true" />}
            <p className="text-body font-medium">{notice.text}</p>
            {notice.undo ? <button type="button" onClick={notice.undo} className="min-h-9 shrink-0 rounded-lg px-2.5 text-body font-semibold text-cyan-ink hover:bg-raised-2">Batalkan</button> : null}
            <button type="button" onClick={dismiss} aria-label="Tutup pesan" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised-2 hover:text-ink"><X className="size-4" /></button>
          </div>
        ) : null}
    </div>
  );
}
