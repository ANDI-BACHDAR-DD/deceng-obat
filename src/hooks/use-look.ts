"use client";

import { useSyncExternalStore } from "react";

/** Theme and Mode Lansia live as attributes on <html>, where a script sets them before the first paint. */
type Look = "theme" | "lansia";

function subscribe(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-lansia"] });
  return () => observer.disconnect();
}

function useLook(look: Look, fallback: string): string {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset[look] ?? fallback, () => fallback);
}
export const useLightTheme = (): boolean => useLook("theme", "dark") === "light";
export const useLansia = (): boolean => useLook("lansia", "off") === "on";

export function setLook(look: Look, value: string): void {
  const change = () => {
    document.documentElement.dataset[look] = value;
    if (look === "theme") document.querySelector('meta[name="theme-color"]')?.setAttribute("content", value === "light" ? "#eef5f5" : "#06090e");
  };
  if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(change);
  else change();
  try {
    localStorage.setItem(`deceng-obat-${look}`, value);
  } catch {
    // Private windows may refuse storage. The choice then lasts until the page closes.
  }
}
