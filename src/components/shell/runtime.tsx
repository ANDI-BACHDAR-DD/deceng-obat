"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useSync } from "@/stores/sync";
import { useVoice } from "@/stores/voice";
import { useInstall, type InstallPromptEvent } from "@/stores/install";

/** Things that run once for the whole app: installing, and the service worker that opens it without a connection. */
export function Runtime() {
  useEffect(() => {
    const { setPrompt } = useInstall.getState();
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const installed = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  // The other phone may have changed something: look when the app comes back into view, and every minute while it stays there.
  useEffect(() => {
    void useSync.getState().boot();
    const look = () => {
      if (document.visibilityState === "visible" && useSync.getState().on) void useSync.getState().run();
    };
    const timer = setInterval(look, 60_000);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("online", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("online", look);
    };
  }, []);
  // A voice that goes on talking about a page nobody sees any more is only confusing.
  const page = usePathname();
  useEffect(() => () => useVoice.getState().stop(), [page]);
  return null;
}
