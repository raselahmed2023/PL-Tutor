/** The most submissions the review list loads at once. */
export const REVIEW_QUEUE_LIMIT = 200;

export const ALLOWED_PLUGINS = [
  "dsa_visualizer",
  "leetcode",
  "monaco",
  "excalidraw",
  "fde_roleplay",
] as const;

export type AllowedPlugin = (typeof ALLOWED_PLUGINS)[number];

export const PLUGIN_LABELS: Record<AllowedPlugin, string> = {
  dsa_visualizer: "DSA Visualizer",
  leetcode: "LeetCode Practice",
  monaco: "Monaco Code Editor",
  excalidraw: "Excalidraw Board",
  fde_roleplay: "FDE Roleplay",
};

export const MISSION_TRACKS = [
  "shared",
  "industry",
  "thesis",
  "product_management",
  "product_design",
  "bonus",
] as const;
export type MissionTrackKey = (typeof MISSION_TRACKS)[number];
