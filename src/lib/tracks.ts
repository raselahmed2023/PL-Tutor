export const BRANCH_TRACKS = [
  "industry",
  "thesis",
  "product_management",
  "product_design",
] as const;

export type BranchTrack = (typeof BRANCH_TRACKS)[number];

const TRACK_LABELS: Record<string, string> = {
  shared: "Shared",
  bonus: "Bonus",
  industry: "Industry",
  thesis: "Academic / Thesis",
  product_management: "Product Management (Strategy & GTM)",
  product_design: "Product Design (UI & Design Systems)",
};

export function isBranchTrack(track: unknown): track is BranchTrack {
  return typeof track === "string" && (BRANCH_TRACKS as readonly string[]).includes(track);
}

export function trackLabel(track: string | null | undefined): string {
  if (!track) return "—";
  return TRACK_LABELS[track] ?? track;
}

export function courseBranchTracks(
  missions: ReadonlyArray<{ trackKey?: string | null; track_key?: string | null }>,
): readonly [BranchTrack, BranchTrack] {
  const usesProductTracks = missions.some((m) => {
    const key = m.trackKey ?? m.track_key;
    return key === "product_management" || key === "product_design";
  });
  return usesProductTracks
    ? ["product_management", "product_design"]
    : ["industry", "thesis"];
}
