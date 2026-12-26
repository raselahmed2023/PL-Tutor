"use client";

import { useSyncExternalStore } from "react";

const drafts = new Map<string, string>();
const listeners = new Set<() => void>();

function read(key: string) {
  let text = drafts.get(key);
  if (text === undefined) {
    try { text = sessionStorage.getItem(key) ?? ""; } catch { text = ""; }
    drafts.set(key, text);
  }
  return text;
}

function write(key: string, text: string) {
  drafts.set(key, text);
  try {
    if (text) sessionStorage.setItem(key, text);
    else sessionStorage.removeItem(key);
  } catch { /* Without browser storage the text lasts until the page is reloaded. */ }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Text that hasn't been sent yet. It survives a change of lesson and a reload, and ends with the browser tab. */
export function useDraft(enrollmentId: string, itemId: string, field: string) {
  const key = ["draft", enrollmentId, itemId, field].join(":");
  const text = useSyncExternalStore(subscribe, () => read(key), () => "");
  return [text, (next: string) => write(key, next)] as const;
}
