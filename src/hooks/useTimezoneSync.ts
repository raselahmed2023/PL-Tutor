"use client";
import { useEffect } from "react";

export function useTimezoneSync() {
  useEffect(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    void fetch("/api/me/timezone", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone }),
    }).catch(() => undefined);
  }, []);
}
