"use client";
import { useGlobalIntegrity } from "@/hooks/useGlobalIntegrity";

export function GlobalIntegrityGuard() {
  useGlobalIntegrity();
  return null;
}
