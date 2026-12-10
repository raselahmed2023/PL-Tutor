"use client";

import { useGlobalIntegrity } from "@/hooks/useGlobalIntegrity";
import { authClient } from "@/lib/auth-client";

export function GlobalIntegrityGuard() {
  useGlobalIntegrity();
  const { data: session } = authClient.useSession();

  return session?.user.email ? (
    <span aria-hidden="true" className="integrity-watermark">{session.user.email}</span>
  ) : null;
}
