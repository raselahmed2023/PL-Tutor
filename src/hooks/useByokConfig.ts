"use client";
import { useSyncExternalStore } from "react";

type Config = { provider: "gemini" | "openai" | "anthropic"; key: string };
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
  try { return localStorage.getItem(storageKey); } catch { return null; }
}
function parse(raw: string | null): Config | null {
  try {
    const value = JSON.parse(raw ?? "null");
    if (value && ["gemini","openai","anthropic"].includes(value.provider) && typeof value.key === "string") return value;
  } catch { /* Ignore malformed entries. */ }
  return null;
}
export function useByokConfig() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  function save(value: Config | null) {
    try {
      if (value) localStorage.setItem(storageKey, JSON.stringify(value));
      else localStorage.removeItem(storageKey);
      window.dispatchEvent(new Event(storageKey));
    } catch { /* Browser storage is disabled. */ }
  }
  return {config: parse(raw), save};
}
