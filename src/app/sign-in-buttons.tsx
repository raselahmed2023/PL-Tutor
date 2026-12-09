"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const providers = [
  { id: "google", label: "Continue with Google" },
  { id: "github", label: "Continue with GitHub" },
  { id: "facebook", label: "Continue with Facebook" },
] as const;

export function SignInButtons() {
  const [pendingProvider, setPendingProvider] = useState<string | null>(null);

  async function signIn(provider: (typeof providers)[number]["id"]) {
    setPendingProvider(provider);
    await authClient.signIn.social({ provider, callbackURL: "/" });
    setPendingProvider(null);
  }

  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {providers.map((provider) => (
        <button
          key={provider.id}
          type="button"
          disabled={pendingProvider !== null}
          onClick={() => void signIn(provider.id)}
          className="rounded-lg border border-white/15 px-4 py-3 text-sm font-medium text-white/85 transition hover:bg-white/5 disabled:cursor-wait disabled:opacity-60"
        >
          {pendingProvider === provider.id ? "Connecting…" : provider.label}
        </button>
      ))}
    </div>
  );
}
