"use client";

import { Cloud, CloudAlert, CloudOff, RefreshCw, Smartphone } from "lucide-react";
import Link from "next/link";
import { formatWhen } from "@/lib/card/card";
import { useSync } from "@/stores/sync";

export function syncText({ state, last, rejected }: Pick<ReturnType<typeof useSync.getState>, "state" | "last" | "rejected">): string {
  const when = last ? `terakhir ${formatWhen(new Date(last), new Date())}` : "belum pernah";
  if (state === "RUNNING") return "Menyamakan jadwal";
  if (state === "WAITING") return `Menunggu internet, ${when}`;
  if (state === "TROUBLE") return rejected > 0 ? `${rejected} catatan tidak diterima server` : `Belum berhasil, dicoba lagi sendiri, ${when}`;
  if (state === "WIPED") return "Sinkronisasi berhenti";
  return `Tersinkron, ${when}`;
}

/** One line below the schedule: whether the other phones know about it. */
export function SyncNote() {
  const sync = useSync();
  const look = "inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-note font-semibold text-muted hover:bg-raised-2 hover:text-ink [&_svg]:size-4";
  if (!sync.on && sync.state !== "WIPED") return <Link href="/account" className={look}><Smartphone aria-hidden="true" />Bagi ke HP lain</Link>;
  const Icon = sync.state === "RUNNING" ? RefreshCw : sync.state === "WAITING" ? CloudOff : sync.state === "IDLE" ? Cloud : CloudAlert;
  return <Link href="/account" className={look}><Icon aria-hidden="true" />{syncText(sync)}</Link>;
}
