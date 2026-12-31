"use client";

import { useEffect, useRef } from "react";
import { careDate } from "@/lib/care/days";
import { alarmsAt } from "@/lib/remind/due";
import { useCare } from "@/stores/care";
import { useRemind } from "@/stores/remind";
import { useNow } from "./use-now";

const SENT = "deceng-obat-alarms-sent";
function readSent(today: string): Set<string> {
  try {
    const keys: unknown = JSON.parse(localStorage.getItem(SENT) ?? "[]");
    return new Set(Array.isArray(keys) ? keys.filter((key): key is string => typeof key === "string" && key.startsWith(today)) : []);
  } catch {
    return new Set();
  }
}

/** Notifications for doses whose hour has come. They need the app to be open somewhere, if only in the background: there is no server that could wake it up. */
export function useAlarms(): void {
  const alarm = useRemind((state) => state.alarm);
  const { members, medications, logs, phase } = useCare();
  const now = useNow();
  const memory = useRef(new Set<string>());
  useEffect(() => useRemind.getState().readAlarm(), []);
  useEffect(() => {
    if (!alarm || phase !== "ready") return;
    const at = new Date(now);
    const today = careDate(at);
    // Two open tabs share the list, so one dose rings once.
    const sent = new Set([...readSent(today), ...memory.current]);
    const due = alarmsAt({ members, medications, logs }, at, sent);
    if (due.length === 0) return;
    for (const { key } of due) memory.current.add(key);
    try {
      localStorage.setItem(SENT, JSON.stringify([...sent, ...due.map(({ key }) => key)]));
    } catch {
      // Then this tab remembers by itself.
    }
    void navigator.serviceWorker.ready.then((worker) => Promise.all(due.map(({ key, title, body }) => worker.showNotification(title, { body, tag: key, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", lang: "id", data: "/" })))).catch(() => undefined);
  }, [alarm, phase, members, medications, logs, now]);
}
