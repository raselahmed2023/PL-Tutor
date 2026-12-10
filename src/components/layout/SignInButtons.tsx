"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const providers = [
  { id: "google", label: "Continue with Google" },
  { id: "github", label: "Continue with GitHub" },
  { id: "facebook", label: "Continue with Facebook" },
] as const;

type Provider = (typeof providers)[number]["id"];

export function SignInButtons({ callbackFailed }: { callbackFailed: boolean }) {
  const [pendingProvider, setPendingProvider] = useState<Provider | null>(null);
  const [failed, setFailed] = useState(callbackFailed);

  async function signIn(provider: Provider) {
    setFailed(false);
    setPendingProvider(provider);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: "/dashboard",
        errorCallbackURL: "/login",
      });
      setFailed(Boolean(result.error));
    } catch {
      setFailed(true);
    } finally {
      setPendingProvider(null);
    }
  }

  return (
    <div className="grid gap-3">
      {providers.map((provider) => (
        <button
          key={provider.id}
          type="button"
          disabled={pendingProvider !== null}
          onClick={() => void signIn(provider.id)}
          className="min-h-12 rounded-lg border border-white/15 bg-[#111113] px-4 py-3 text-sm font-medium text-white/90 transition hover:border-emerald-500/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-wait disabled:opacity-60"
        >
          {pendingProvider === provider.id ? "Connecting…" : provider.label}
        </button>
      ))}
      {failed && (
        <p role="alert" className="text-center text-sm text-amber-400">
          Sign-in could not be completed. Please try again or choose another provider.
        </p>
      )}
    </div>
  );
}
