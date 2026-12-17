"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export interface EnrollButtonProps {
  slug: string;
  enrolled?: boolean;
  enrolledLabel?: string;
  compact?: boolean;
  className?: string;
}

export function EnrollButton({
  slug,
  enrolled = false,
  enrolledLabel = "Continue",
  compact = false,
  className = "",
}: EnrollButtonProps) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (enrolled) {
    return (
      <Link
        href={`/courses/${encodeURIComponent(slug)}`}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 ${compact ? "px-3 py-1.5 text-xs" : ""} ${className}`}
      >
        {enrolledLabel}
      </Link>
    );
  }

  function signInToEnroll() {
    try { sessionStorage.setItem("pl:enroll", slug); } catch { /* Confirm after sign-in if storage is disabled. */ }
    router.push(`/login?enroll=${encodeURIComponent(slug)}`);
  }

  async function enroll() {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const currentSession = session ?? (isPending ? (await authClient.getSession()).data : null);
      if (!currentSession) {
        signInToEnroll();
        return;
      }
      const response = await fetch(`/api/courses/${encodeURIComponent(slug)}/enroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const payload = await response.json().catch(() => null);
      if (response.status === 401) {
        signInToEnroll();
        return;
      }
      if (!response.ok) {
        setError(payload?.error?.message ?? "Enrollment could not be completed.");
        return;
      }
      router.push(`/courses/${encodeURIComponent(slug)}`);
      router.refresh();
    } catch {
      setError("Enrollment could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void enroll()}
        disabled={busy}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-emerald-300/70 bg-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-200 disabled:opacity-60 ${compact ? "px-3 py-1.5 text-xs" : ""} ${className}`}
      >
        {busy ? "Enrolling…" : "Enroll Now"}
      </button>
      {error && <span role="alert" className="text-[0.7rem] text-amber-300">{error}</span>}
    </span>
  );
}

export default EnrollButton;
