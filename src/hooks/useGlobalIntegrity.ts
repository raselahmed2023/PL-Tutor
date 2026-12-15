"use client";

import { useEffect } from "react";

const PROTECTED_SELECTOR = '[data-protected-content="true"]';

function allowsClipboard(node: Node): boolean {
  const element = node instanceof Element ? node : node.parentElement;
  return !element?.closest(PROTECTED_SELECTOR) || !!element.closest('[data-allow-copy="true"]');
}

export function useGlobalIntegrity() {
  useEffect(() => {
    function guardClipboard(event: Event) {
      const target = event.composedPath()[0];
      if (!(target instanceof Node)) return;

      // Browsers can target the body when copying a selection in a news article.
      if ((event.type === "copy" || event.type === "cut") &&
          !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
          for (let index = 0; index < selection.rangeCount; index++) {
            const range = selection.getRangeAt(index);
            const protectedRegion = document.querySelector(PROTECTED_SELECTOR);
            if (!allowsClipboard(range.commonAncestorContainer) ||
                (protectedRegion && range.intersectsNode(protectedRegion) &&
                 !protectedRegion.contains(range.commonAncestorContainer))) {
              event.preventDefault();
              break;
            }
          }
          return;
        }
      }
      if (!allowsClipboard(target)) event.preventDefault();
    }

    const root = document.documentElement;
    let captureTimer: number | undefined;
    let focusCheck: number | undefined;
    function syncFocus() {
      root.toggleAttribute("data-integrity-blurred", document.hidden || !document.hasFocus());
    }
    function onBlur() {
      root.setAttribute("data-integrity-blurred", "");
      // A focused embedded player still belongs to this document.
      focusCheck = window.requestAnimationFrame(() => {
        if (document.activeElement instanceof HTMLIFrameElement) syncFocus();
      });
    }
    function deterPrintScreen(event: KeyboardEvent) {
      if (!document.querySelector(PROTECTED_SELECTOR)) return;
      if (event.key !== "PrintScreen" && event.code !== "PrintScreen") return;
      event.preventDefault();
      root.setAttribute("data-integrity-capture", "");
      window.clearTimeout(captureTimer);
      captureTimer = window.setTimeout(() => root.removeAttribute("data-integrity-capture"), 1200);
    }

    const clipboardEvents = ["copy", "cut", "paste", "contextmenu"];
    for (const type of clipboardEvents) document.addEventListener(type, guardClipboard, true);
    document.addEventListener("keydown", deterPrintScreen, true);
    document.addEventListener("keyup", deterPrintScreen, true);
    document.addEventListener("visibilitychange", syncFocus);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", syncFocus);
    syncFocus();

    return () => {
      for (const type of clipboardEvents) document.removeEventListener(type, guardClipboard, true);
      document.removeEventListener("keydown", deterPrintScreen, true);
      document.removeEventListener("keyup", deterPrintScreen, true);
      document.removeEventListener("visibilitychange", syncFocus);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", syncFocus);
      window.clearTimeout(captureTimer);
      if (focusCheck !== undefined) window.cancelAnimationFrame(focusCheck);
      root.removeAttribute("data-integrity-blurred");
      root.removeAttribute("data-integrity-capture");
    };
  }, []);
}
