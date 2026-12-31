"use client";

import { useEffect } from "react";
import { careDate } from "@/lib/care/days";
import { listenToOtherTabs, useCare } from "@/stores/care";
import { useAlarms } from "./use-alarms";
import { useNow } from "./use-now";

/** Reads the family once for all pages, and again when another tab changes it or when the sample family turns a day old. */
export function useFamily(): void {
  const { load, loadedOn, space } = useCare();
  const today = careDate(new Date(useNow()));
  useEffect(() => {
    if (loadedOn === null || (space === "demo" && today > loadedOn)) void load();
  }, [load, loadedOn, space, today]);
  useEffect(listenToOtherTabs, []);
  useAlarms();
}
