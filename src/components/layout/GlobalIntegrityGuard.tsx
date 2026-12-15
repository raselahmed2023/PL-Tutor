"use client";

import { useEffect } from "react";
import { useGlobalIntegrity } from "@/hooks/useGlobalIntegrity";
import { clearByok } from "@/hooks/useByokConfig";
import { authClient } from "@/lib/auth-client";
import { TimezoneSync } from "./TimezoneSync";

export function GlobalIntegrityGuard() {
  useGlobalIntegrity();
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id;

  useEffect(() => {
    try { localStorage.removeItem("pl:byok"); } catch { /* Legacy storage unavailable. */ }
    if (!isPending && !userId) clearByok();
    function onLogout(event: StorageEvent) {
      if (event.key === "pl:logout") clearByok();
    }
    window.addEventListener("storage", onLogout);
    return () => window.removeEventListener("storage", onLogout);
  }, [isPending, userId]);

  return session ? <>
    <TimezoneSync key={session.user.id} />
    <span aria-hidden="true" className="integrity-watermark">{session.user.email}</span>
  </> : null;
}
