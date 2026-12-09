"use client";
import { useTimezoneSync } from "@/hooks/useTimezoneSync";

export function TimezoneSync() {
  useTimezoneSync();
  return null;
}
