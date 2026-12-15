"use client";
import { useSyncExternalStore } from "react";
import type { AIProvider } from "@/server/ai-router";

export type ByokConfig = { provider: AIProvider; key: string };
const storageKey = "pl:byok";

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(storageKey, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(storageKey, notify);
  };
}

function read() {
  try { return sessionStorage.getItem(storageKey); } catch { return null; }
}

export function parseByok(raw: string | null): ByokConfig | null {
  try {
    const value = JSON.parse(raw ?? "null");
    if (value && ["gemini","openai","anthropic"].includes(value.provider) &&
        typeof value.key === "string" && /^[!-~]{1,512}$/.test(value.key)) {
      return { provider: value.provider, key: value.key };
    }
  } catch { /* Ignore malformed entries. */ }
  return null;
}

export function clearByok() {
  try { localStorage.removeItem(storageKey); } catch { /* Legacy storage unavailable. */ }
  try { sessionStorage.removeItem(storageKey); } catch { /* Storage unavailable. */ }
  window.dispatchEvent(new Event(storageKey));
}

function save(value: ByokConfig | null) {
  if (!value) { clearByok(); return true; }
  try {
    const raw = JSON.stringify(value);
    if (!parseByok(raw)) return false;
    sessionStorage.setItem(storageKey, raw);
    window.dispatchEvent(new Event(storageKey));
    return true;
  } catch { return false; }
}

export function useByokConfig() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return { config: parseByok(raw), save };
}
