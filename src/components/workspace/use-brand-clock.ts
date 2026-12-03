"use client";
import { useEffect, useState } from "react";
import { zonedParts } from "@/lib/local/clock";

export function useBrandClock(timezone?: string) {
  const [instant, setInstant] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setInstant(new Date());
    update();
    const timer = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return instant
    ? zonedParts(
        instant,
        timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
      )
    : null;
}
