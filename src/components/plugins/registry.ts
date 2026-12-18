"use client";

import dynamic from "next/dynamic";
import type { AllowedPlugin } from "@/lib/admin";
import type { WorkspaceItem } from "@/components/workspace/types";
import type { CoursePluginDefinition, CoursePluginProps } from "./types";

export type { CoursePluginDefinition, CoursePluginProps } from "./types";

const LazyLeetCodePractice = dynamic<CoursePluginProps>(
  () => import("./LeetCodePractice"),
  { ssr: false },
);

const LazyDsaVisualizer = dynamic<CoursePluginProps>(
  () => import("./DsaVisualizer"),
  { ssr: false },
);

const LazyMonacoScratchpad = dynamic<CoursePluginProps>(
  () => import("./WorkspaceCompanion").then((mod) => ({ default: mod.MonacoScratchpad })),
  { ssr: false },
);

const LazyExcalidrawBoard = dynamic<CoursePluginProps>(
  () => import("./WorkspaceCompanion").then((mod) => ({ default: mod.ExcalidrawBoard })),
  { ssr: false },
);

const LazyRoleplayPartner = dynamic<CoursePluginProps>(
  () => import("./WorkspaceCompanion").then((mod) => ({ default: mod.RoleplayPartner })),
  { ssr: false },
);

/**
 * Central opt-in course plugin registry.
 * Community contributors register new workspace plugins here without touching LearningWorkspace plumbing.
 */
export const COURSE_PLUGIN_REGISTRY: Record<AllowedPlugin, CoursePluginDefinition> = {
  leetcode: {
    id: "leetcode",
    label: "LeetCode Practice",
    description: "Interactive problem checklist and public LeetCode submission verification.",
    supportedItemTypes: ["class"],
    component: LazyLeetCodePractice,
  },
  dsa_visualizer: {
    id: "dsa_visualizer",
    label: "DSA Visualizer",
    description: "Step-by-step visual trace for sliding window, binary search, and two-pointer patterns.",
    supportedItemTypes: ["class", "conceptual_session"],
    component: LazyDsaVisualizer,
  },
  monaco: {
    id: "monaco",
    label: "Monaco Code Editor",
    description: "Distraction-free scratchpad for drafting code snippets and edge-case notes.",
    supportedItemTypes: ["class", "conceptual_session"],
    component: LazyMonacoScratchpad,
  },
  excalidraw: {
    id: "excalidraw",
    label: "Excalidraw Board",
    description: "Architecture sketchpad and whiteboard launcher for system and visual diagrams.",
    supportedItemTypes: ["class", "conceptual_session", "project"],
    component: LazyExcalidrawBoard,
  },
  fde_roleplay: {
    id: "fde_roleplay",
    label: "FDE Roleplay",
    description: "Guided speaking and discovery practice prompts aligned to lesson bullets.",
    supportedItemTypes: ["class", "conceptual_session"],
    component: LazyRoleplayPartner,
  },
};

/** Resolve active lazy-loaded plugins enabled on a course for the current workspace item. */
export function resolveWorkspacePlugins(
  enabledPlugins: readonly string[],
  item: WorkspaceItem,
): CoursePluginDefinition[] {
  const seen = new Set<string>();
  const resolved: CoursePluginDefinition[] = [];
  for (const id of enabledPlugins) {
    if (seen.has(id) || !Object.hasOwn(COURSE_PLUGIN_REGISTRY, id)) continue;
    seen.add(id);
    const plugin = COURSE_PLUGIN_REGISTRY[id as AllowedPlugin];
    if (!plugin.supportedItemTypes.includes(item.itemType)) continue;
    if (plugin.shouldRender && !plugin.shouldRender(item)) continue;
    resolved.push(plugin);
  }
  return resolved;
}
