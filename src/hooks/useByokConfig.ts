"use client";
import { useEffect, useState } from "react";

type Config = { provider: "gemini" | "openai" | "anthropic"; key: string };
const storageKey = "pl:byok";

export function useByokConfig() {
  const [config, setConfig] = useState<Config | null>(null);
  useEffect(() => {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (value && ["gemini", "openai", "anthropic"].includes(value.provider) && typeof value.key === "string") setConfig(value);
    } catch { /* Private browsing may disable storage. */ }
  }, []);
  function save(value: Config | null) {
    setConfig(value);
    if (value) localStorage.setItem(storageKey, JSON.stringify(value));
    else localStorage.removeItem(storageKey);
  }
  return { config, save };
}
