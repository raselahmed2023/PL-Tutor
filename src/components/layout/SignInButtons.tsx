"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const providers = [
  { id: "google", label: "Continue with Google" },
  { id: "github", label: "Continue with GitHub" },
  { id: "facebook", label: "Continue with Facebook" },
] as const;

type Provider = (typeof providers)[number]["id"];

function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === "google") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="h-5 w-5 shrink-0">
        <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.35Z" />
        <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.42l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.07v2.59A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.41 13.92A6 6 0 0 1 6.1 12c0-.67.11-1.32.31-1.92V7.49H3.07A10 10 0 0 0 2 12c0 1.61.39 3.14 1.07 4.51l3.34-2.59Z" />
        <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.96 2.98 14.7 2 12 2a10 10 0 0 0-8.93 5.49l3.34 2.59C7.2 7.72 9.4 5.96 12 5.96Z" />
      </svg>
    );
  }
  if (provider === "github") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="h-5 w-5 shrink-0 fill-current">
        <path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.75.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.34-5.47-5.95 0-1.31.47-2.39 1.24-3.23-.13-.3-.54-1.53.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.65.25 2.88.12 3.18.77.84 1.24 1.92 1.24 3.23 0 4.62-2.81 5.64-5.49 5.94.43.37.82 1.1.82 2.22v3.29c0 .32.21.7.83.58A12 12 0 0 0 12 .5Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="h-5 w-5 shrink-0">
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        fill="#ffffff"
        d="M15.6 15.4l.5-3.2h-3.1V10c0-.88.43-1.74 1.8-1.74h1.42V5.52s-1.29-.22-2.52-.22c-2.57 0-4.25 1.56-4.25 4.38v2.52H6.7v3.2h2.75v7.7c.55.09 1.12.13 1.7.13s1.15-.04 1.7-.13v-7.7h2.75Z"
      />
    </svg>
  );
}

export function SignInButtons({
  callbackFailed,
  callbackUrl = "/dashboard",
  errorCallbackUrl = "/login",
}: {
  callbackFailed: boolean;
  callbackUrl?: string;
  errorCallbackUrl?: string;
}) {
  const [pendingProvider, setPendingProvider] = useState<Provider | null>(null);
  const [failed, setFailed] = useState(callbackFailed);

  async function signIn(provider: Provider) {
    setFailed(false);
    setPendingProvider(provider);
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: callbackUrl,
        errorCallbackURL: errorCallbackUrl,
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
          className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-lg border border-white/15 bg-[#111113] px-4 py-3 text-sm font-medium text-white/90 transition hover:border-emerald-500/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-wait disabled:opacity-60"
        >
          <ProviderIcon provider={provider.id} />
          <span>{pendingProvider === provider.id ? "Connecting…" : provider.label}</span>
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
