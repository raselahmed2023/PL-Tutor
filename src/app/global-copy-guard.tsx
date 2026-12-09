"use client";

import { useEffect } from "react";

const ALLOW_COPY_SELECTOR = '[data-allow-copy="true"]';

function isCopyAllowed(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(ALLOW_COPY_SELECTOR) !== null;
}

export function GlobalCopyGuard() {
  useEffect(() => {
    const blockClipboardEvent = (event: ClipboardEvent) => {
      if (!isCopyAllowed(event.target)) event.preventDefault();
    };

    const blockContextMenu = (event: MouseEvent) => {
      if (!isCopyAllowed(event.target)) event.preventDefault();
    };

    const blockClipboardShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || isCopyAllowed(event.target)) return;
      if (["c", "x", "v"].includes(event.key.toLowerCase())) event.preventDefault();
    };

    document.addEventListener("copy", blockClipboardEvent, true);
    document.addEventListener("cut", blockClipboardEvent, true);
    document.addEventListener("paste", blockClipboardEvent, true);
    document.addEventListener("contextmenu", blockContextMenu, true);
    document.addEventListener("keydown", blockClipboardShortcut, true);

    return () => {
      document.removeEventListener("copy", blockClipboardEvent, true);
      document.removeEventListener("cut", blockClipboardEvent, true);
      document.removeEventListener("paste", blockClipboardEvent, true);
      document.removeEventListener("contextmenu", blockContextMenu, true);
      document.removeEventListener("keydown", blockClipboardShortcut, true);
    };
  }, []);

  return null;
}
