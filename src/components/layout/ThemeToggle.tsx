"use client";

import { useSyncExternalStore } from "react";

type Theme = "dark" | "light";

const STORAGE_KEY = "pl-theme";
const THEME_EVENT = "pl-theme-change";

function readThemeSnapshot(): Theme {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribeTheme(callback: () => void) {
  const onChange = () => callback();
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  document.documentElement.style.colorScheme = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures in private browsing.
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Tactile Black & White desk-lamp switch toggling Light On (paper) and Light Off (obsidian). */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readThemeSnapshot, () => "dark");
  const isLight = theme === "light";

  return (
    <button
      type="button"
      className="theme-switch"
      data-theme-state={theme}
      aria-pressed={isLight}
      aria-label={isLight ? "Light On — Switch to Dark Mode (Light Off)" : "Light Off — Switch to Light Mode (Light On)"}
      title={isLight ? "Light On · Click to turn lamp off" : "Light Off · Click to turn lamp on"}
      onClick={() => applyTheme(isLight ? "dark" : "light")}
      suppressHydrationWarning
    >
      <span className="theme-switch-track" aria-hidden="true">
        <span className="theme-switch-knob">
          {isLight ? (
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5.5 10.5c-.9-.9-1.5-2-1.5-3.3A4 4 0 0 1 12 7.2c0 1.3-.6 2.4-1.5 3.3-.4.4-.5.8-.5 1.5H6c0-.7-.1-1.1-.5-1.5Z" />
              <path d="M6.5 14h3M8 1v1.4M2.8 3.2l1 1M13.2 3.2l-1 1M1.5 7.5H3M13 7.5h1.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor">
              <path d="M12.9 10.7A5.6 5.6 0 0 1 5.3 3.1a5.6 5.6 0 1 0 7.6 7.6Z" />
            </svg>
          )}
        </span>
      </span>
      <span className="theme-switch-label" suppressHydrationWarning>
        {isLight ? "Light On" : "Light Off"}
      </span>
    </button>
  );
}
