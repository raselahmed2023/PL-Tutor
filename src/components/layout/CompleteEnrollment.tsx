"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

export function CompleteEnrollment({ slug }: { slug: string }) {
  const router = useRouter();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enroll = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/courses/${encodeURIComponent(slug)}/enroll`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error?.message ?? "Check your course and try again.");
      }
      router.replace(`/courses/${encodeURIComponent(slug)}`);
      router.refresh();
    } catch (cause) {
      pending.current = false;
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "Enrollment failed. Please try again.");
    }
  }, [router, slug]);

  useEffect(() => {
    // Only continue an enrollment explicitly started in this tab before OAuth.
    try {
      if (sessionStorage.getItem("pl:enroll") !== slug) return;
      sessionStorage.removeItem("pl:enroll");
      void Promise.resolve().then(enroll);
    } catch { /* Manual confirmation remains available without storage. */ }
  }, [enroll, slug]);

  return <main className="mx-auto max-w-lg p-8">
    <h1 className="text-2xl">Enroll in {slug}</h1>
    {error && <p role="alert" className="my-3 text-amber-300">{error}</p>}
    <button className="my-5 mr-4 rounded-lg bg-emerald-800 px-4 py-3 text-white" disabled={busy} onClick={enroll}>
      {busy ? "Enrolling…" : "Confirm enrollment"}
    </button>
    <Link href="/dashboard" className="text-emerald-300">My courses</Link>
  </main>;
}
