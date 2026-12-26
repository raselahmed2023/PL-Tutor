"use client";

import { useDraft } from "@/components/workspace/draft";
import type { CoursePluginProps } from "./types";

type CompanionKind = "monaco" | "excalidraw" | "fde_roleplay";

const COMPANION_CONFIG: Record<CompanionKind, {
  summary: string;
  description: string;
  placeholder?: string;
  actionUrl?: string;
  actionLabel?: string;
  prompts?: string[];
}> = {
  monaco: {
    summary: "Code Scratchpad & Edge-Case Checklist",
    description: "Draft quick code snippets, complexity notes, or SQL/TypeScript test cases while studying.",
    placeholder: "// Write scratch code or edge-case notes for this lesson...",
  },
  excalidraw: {
    summary: "System & Visual Diagramming Board",
    description: "Sketch architecture flows, state transitions, entity schemas, or layout grids cleanly.",
    actionUrl: "https://excalidraw.com/",
    actionLabel: "Open Excalidraw Whiteboard ↗",
  },
  fde_roleplay: {
    summary: "Roleplay & Discovery Scenario Prompts",
    description: "Practice explaining the core ideas of this lesson out loud in clear, structured steps.",
    prompts: [
      "Summarize the main concept in 30 seconds without jargon.",
      "Explain one common mistake or failure mode and how you prevent it.",
      "Walk through a realistic workplace scenario applying today's key topic.",
    ],
  },
};

function WorkspaceCompanion({ kind, item, enrollmentId }: CoursePluginProps & { kind: CompanionKind }) {
  const config = COMPANION_CONFIG[kind];
  const [scratch, setScratch] = useDraft(enrollmentId, item.id, "scratchpad");
  const topics = item.topicBullets.slice(0, 3);

  return (
    <details className="mt-4 rounded-xl border border-white/15 bg-[#0d100f] p-4" data-allow-copy="true">
      <summary className="cursor-pointer font-semibold text-emerald-300">{config.summary}</summary>
      <p className="mt-2 text-sm text-zinc-400">{config.description}</p>

      {kind === "monaco" && (
        <textarea
          aria-label="Lesson code scratchpad"
          value={scratch}
          onChange={(e) => setScratch(e.target.value)}
          placeholder={config.placeholder}
          rows={5}
          className="mt-3 block w-full rounded-lg border border-white/15 bg-zinc-950 p-3 font-mono text-xs text-zinc-100"
        />
      )}

      {config.actionUrl && config.actionLabel && (
        <div className="mt-3">
          <a
            href={config.actionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-emerald-500/60 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60"
          >
            {config.actionLabel}
          </a>
        </div>
      )}

      {config.prompts && (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-zinc-200">
          {config.prompts.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {topics.length > 0 && (
        <p className="mt-3 text-xs text-zinc-400">
          Focus areas: <span className="text-zinc-200">{topics.join(" · ")}</span>
        </p>
      )}
    </details>
  );
}

export function MonacoScratchpad(props: CoursePluginProps) {
  return <WorkspaceCompanion kind="monaco" {...props} />;
}

export function ExcalidrawBoard(props: CoursePluginProps) {
  return <WorkspaceCompanion kind="excalidraw" {...props} />;
}

export function RoleplayPartner(props: CoursePluginProps) {
  return <WorkspaceCompanion kind="fde_roleplay" {...props} />;
}
