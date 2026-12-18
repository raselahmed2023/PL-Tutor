"use client";

import { useMemo, useState } from "react";
import type { CoursePluginProps } from "./types";

interface TraceFrame {
  values: number[];
  left: number;
  right?: number;
  mid?: number;
  note: string;
  complexity: string;
}

const PATTERNS: Record<string, { label: string; frames: TraceFrame[] }> = {
  sliding_window: {
    label: "Sliding Window Max Sum (k = 3)",
    frames: [
      { values: [2, 5, 1, 8, 2, 9], left: 0, right: 2, note: "Initial window [0..2]: sum = 8, best = 8", complexity: "O(n) time · O(1) space" },
      { values: [2, 5, 1, 8, 2, 9], left: 1, right: 3, note: "Slide +8, -2 -> [1..3]: sum = 14, best = 14", complexity: "O(n) time · O(1) space" },
      { values: [2, 5, 1, 8, 2, 9], left: 2, right: 4, note: "Slide +2, -5 -> [2..4]: sum = 11, best = 14", complexity: "O(n) time · O(1) space" },
      { values: [2, 5, 1, 8, 2, 9], left: 3, right: 5, note: "Slide +9, -1 -> [3..5]: sum = 19, best = 19", complexity: "O(n) time · O(1) space" },
    ],
  },
  binary_search: {
    label: "Binary Search (target = 23)",
    frames: [
      { values: [4, 9, 14, 19, 23, 31, 42], left: 0, right: 6, mid: 3, note: "mid = 3 (19 < 23): narrow to right half [4..6]", complexity: "O(log n) time · O(1) space" },
      { values: [4, 9, 14, 19, 23, 31, 42], left: 4, right: 6, mid: 5, note: "mid = 5 (31 > 23): narrow to left half [4..4]", complexity: "O(log n) time · O(1) space" },
      { values: [4, 9, 14, 19, 23, 31, 42], left: 4, right: 4, mid: 4, note: "mid = 4 (23 === target): found at index 4", complexity: "O(log n) time · O(1) space" },
    ],
  },
  two_pointers: {
    label: "Two Pointers Pair Sum (target = 15)",
    frames: [
      { values: [2, 4, 7, 11, 16, 21], left: 0, right: 5, note: "2 + 21 = 23 > 15: decrement right pointer", complexity: "O(n) time · O(1) space" },
      { values: [2, 4, 7, 11, 16, 21], left: 0, right: 4, note: "2 + 16 = 18 > 15: decrement right pointer", complexity: "O(n) time · O(1) space" },
      { values: [2, 4, 7, 11, 16, 21], left: 0, right: 3, note: "2 + 11 = 13 < 15: increment left pointer", complexity: "O(n) time · O(1) space" },
      { values: [2, 4, 7, 11, 16, 21], left: 1, right: 3, note: "4 + 11 = 15 === target: pair found at [1, 3]", complexity: "O(n) time · O(1) space" },
    ],
  },
};

function defaultPatternForLesson(title: string, bullets: string[]): keyof typeof PATTERNS {
  const text = `${title} ${bullets.join(" ")}`.toLowerCase();
  if (/binary search|search space|lower bound/.test(text)) return "binary_search";
  if (/sliding window|window|subarray|substring/.test(text)) return "sliding_window";
  return "two_pointers";
}

export default function DsaVisualizer({ item }: CoursePluginProps) {
  const initialPattern = useMemo(
    () => defaultPatternForLesson(item.title, item.topicBullets),
    [item.title, item.topicBullets],
  );
  const [patternKey, setPatternKey] = useState<keyof typeof PATTERNS>(initialPattern);
  const [step, setStep] = useState(0);

  const activePattern = PATTERNS[patternKey];
  const safeStep = Math.min(step, activePattern.frames.length - 1);
  const frame = activePattern.frames[safeStep];

  return (
    <details className="mt-4 rounded-xl border border-white/15 bg-[#0d100f] p-4" data-allow-copy="true">
      <summary className="cursor-pointer font-semibold text-emerald-300">
        DSA Algorithm Visualizer
      </summary>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {Object.entries(PATTERNS).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPatternKey(key as keyof typeof PATTERNS);
                setStep(0);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs ${
                patternKey === key
                  ? "border-emerald-500 bg-emerald-950/70 text-emerald-200"
                  : "border-white/15 text-zinc-300 hover:border-emerald-500/60"
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-amber-300">{frame.complexity}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="region" aria-label="Algorithm state cells">
        {frame.values.map((val, idx) => {
          const isLeft = idx === frame.left;
          const isRight = idx === frame.right;
          const isMid = idx === frame.mid;
          const inWindow = frame.right !== undefined && idx >= frame.left && idx <= frame.right && frame.mid === undefined;
          return (
            <div
              key={idx}
              className={`flex min-w-12 flex-col items-center rounded-lg border px-3 py-2 font-mono text-sm ${
                isMid
                  ? "border-amber-400 bg-amber-950/50 text-amber-200"
                  : isLeft || isRight
                    ? "border-emerald-400 bg-emerald-950/60 text-emerald-200"
                    : inWindow
                      ? "border-emerald-800/70 bg-emerald-950/25 text-zinc-100"
                      : "border-white/15 bg-zinc-950 text-zinc-300"
              }`}
            >
              <span className="font-bold">{val}</span>
              <span className="mt-0.5 text-[10px] text-zinc-400">
                {isMid ? "M" : isLeft && isRight ? "L/R" : isLeft ? "L" : isRight ? "R" : `[${idx}]`}
              </span>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-sm text-zinc-200">{frame.note}</p>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={safeStep === 0}
          className="rounded border border-white/20 px-3 py-1 text-xs text-zinc-200 disabled:opacity-40"
        >
          Prev step
        </button>
        <button
          type="button"
          onClick={() => setStep((s) => Math.min(activePattern.frames.length - 1, s + 1))}
          disabled={safeStep >= activePattern.frames.length - 1}
          className="rounded border border-emerald-500/70 bg-emerald-950/50 px-3 py-1 text-xs text-emerald-200 disabled:opacity-40"
        >
          Next step
        </button>
        <button
          type="button"
          onClick={() => setStep(0)}
          className="rounded border border-white/15 px-3 py-1 text-xs text-zinc-400 hover:text-zinc-200"
        >
          Reset
        </button>
        <span className="ml-auto font-mono text-xs text-zinc-400">
          Step {safeStep + 1} / {activePattern.frames.length}
        </span>
      </div>
    </details>
  );
}
