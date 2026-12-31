"use client";

import { useEffect, useState } from "react";

/** The time, moving on every half minute. Only for parts that the server doesn't draw. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
