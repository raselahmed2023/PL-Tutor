import { interleaveCurriculumItems } from "@/lib/curriculum";
import { courseBranchTracks, isBranchTrack, type BranchTrack } from "@/lib/tracks";
import type { PublicRoadmap, RoadmapItem, RoadmapMission, RoadmapStage } from "./types";

const STOP_TAIL_WORDS = new Set([
  "a", "an", "and", "the", "to", "of", "in", "on", "for", "from", "with", "without", "about",
  "or", "via", "using", "into", "describing", "covering", "including", "plus", "then",
  "at", "as", "by", "is", "are", "your", "its", "showing", "/", "+", "&",
]);

function capitalizeFirst(value: string) {
  if (!value) return value;
  return value[0].toUpperCase() + value.slice(1);
}

/** Condense a verbose curriculum title into a crisp 2-5 word gist for the roadmap canvas. */
export function condenseGist(rawTitle: string, maxWords = 4): string {
  const withoutParens = rawTitle.replace(/\([^)]*\)/g, " ").replace(/\bvs\./gi, "vs").replace(/\s+/g, " ").trim();
  const afterColon = withoutParens.includes(":")
    ? withoutParens.slice(withoutParens.indexOf(":") + 1).trim()
    : withoutParens;
  const primaryClause = afterColon.split(/\s*[—–]\s*|[.;](?=\s|$)/)[0]?.trim() || afterColon;
  const stripped = primaryClause
    .replace(
      /^(?:complete\s+(?:today'?s\s+)?|submit\s+(?:a|an|your|the)\s+|record\s+(?:a|an|your|the)?\s*(?:\d+[-–]?(?:second|minute|sec|min)\s+)?|write\s+(?:a|an|your|the)\s+|create\s+(?:a|an|your|the)\s+|build\s+(?:a|an|your|the)\s+|design\s+(?:a|an|your|the)\s+|prepare\s+(?:a|an|your|the)\s+|draft\s+(?:a|an|your|the)\s+|implement\s+(?:a|an|your|the)\s+|deliver\s+(?:a|an|your|the)\s+|practice\s+(?:a|an|your|the)?\s*)/i,
      "",
    )
    .replace(/^(?:your|the|a|an)\s+/i, "")
    .trim();

  const words = (stripped || primaryClause).split(/\s+/).filter(Boolean);
  // "Workflows vs AI" needs its last word.
  const limit = Math.max(2, maxWords);
  const sliced = words.slice(0, words.slice(0, limit).includes("vs") ? limit + 1 : limit);
  while (sliced.length > 1 && STOP_TAIL_WORDS.has(sliced[sliced.length - 1].toLowerCase().replace(/[,:]+$/, ""))) {
    sliced.pop();
  }
  const clean = sliced.join(" ").replace(/[,:&\-–—]+$/g, "").trim();
  return capitalizeFirst(clean || withoutParens.split(/\s+/).slice(0, maxWords).join(" "));
}

export function formatMissionGist(title: string): { prefix?: string; gist: string } {
  const match = title.match(/^(Mission\s+\d+|Milestone\s+\d+|Track\s+[AB]|Finale)\b(?:\s*\([^)]*\))?(?:\s*[:·—–-]\s*(.+))?$/i);
  if (match) {
    const prefix = match[1].replace(/\s+/g, " ");
    const rest = match[2] ? condenseGist(match[2], 4) : prefix;
    return { prefix, gist: rest };
  }
  return { gist: condenseGist(title, 5) };
}

export function formatModuleGist(title: string, orderIndex: number): { badge: string; gist: string } {
  const fallbackBadge = `M${String(orderIndex).padStart(2, "0")}`;
  const match = title.match(/^(?:Module|Milestone)\s+(\d+)\b(?:\s*\([^)]*\))?(?:\s*[:·—–-]\s*(.+))?$/i);
  if (match) {
    const badge = `M${match[1].padStart(2, "0")}`;
    const gist = match[2] ? condenseGist(match[2], 4) : title;
    return { badge, gist };
  }
  return { badge: fallbackBadge, gist: condenseGist(title, 4) };
}

export function formatItemGist(item: Pick<RoadmapItem, "title" | "item_type">): string {
  const raw = item.title.trim();
  const classMatch = raw.match(/^Class\s+(\d+)\s*:\s*(.+)$/i);
  if (classMatch) return `C${classMatch[1].padStart(2, "0")} · ${condenseGist(classMatch[2], 3)}`;

  const practiceMatch = raw.match(/^Practice(?:\s+(\d+))?\s*:\s*(.+)$/i);
  // These titles are short sentences. Cut to a few words they mean nothing.
  if (practiceMatch) return `Practice${practiceMatch[1] ? ` ${practiceMatch[1].padStart(2, "0")}` : ""} · ${practiceMatch[2]}`;

  const hwMatch = raw.match(/^Homework\s+(\d+)\s*:\s*(.+)$/i);
  if (hwMatch) return `HW ${hwMatch[1].padStart(2, "0")} · ${condenseGist(hwMatch[2], 3)}`;

  const projectMatch = raw.match(/^(?:Milestone\s+Portfolio|Project)\s+(\d+)\s*:\s*(.+)$/i);
  if (projectMatch) return `Project ${projectMatch[1].padStart(2, "0")} · ${condenseGist(projectMatch[2], 3)}`;

  if (item.item_type === "quiz") {
    const modQuiz = raw.match(/^Module\s+(\d+)\s+(?:Final\s+Mastery\s+)?Quiz/i);
    if (modQuiz) return `M${modQuiz[1].padStart(2, "0")} Quiz · 90%`;
    return `Quiz · ${condenseGist(raw.replace(/\s*checkpoint$/i, ""), 3)}`;
  }

  if (item.item_type === "capstone") {
    return `Capstone · ${condenseGist(raw.replace(/^Final\s+Capstone\s*:\s*/i, ""), 3)}`;
  }

  if (item.item_type === "mock_interview") {
    return `Mock · ${condenseGist(raw.replace(/^Mock\s+(?:Interview|Assessment|Defense)\s*:\s*/i, ""), 3)}`;
  }

  return condenseGist(raw, 4);
}

export interface StageGroup {
  mission: RoadmapMission | null;
  stages: RoadmapStage[];
}

export interface PartitionedRoadmap {
  hasFork: boolean;
  branchTracks: readonly [BranchTrack, BranchTrack];
  foundationGroups: StageGroup[];
  trackGroups: Record<string, StageGroup[]>;
  finaleGroups: StageGroup[];
  bonusGroups: StageGroup[];
}

export function trackOfGroup(group: StageGroup): string {
  return group.mission?.is_bonus_reward ? "bonus" : (group.mission?.track_key ?? "shared");
}

export function orderedStageItems(stage: RoadmapStage): RoadmapItem[] {
  const safeItems = Array.isArray(stage.items) ? stage.items : [];
  return interleaveCurriculumItems(
    [...safeItems].sort((a, b) => a.order_index - b.order_index),
  );
}

export function partitionRoadmapGroups(roadmap: PublicRoadmap): PartitionedRoadmap {
  const orderedMissions = [...(Array.isArray(roadmap.missions) ? roadmap.missions : [])]
    .sort((a, b) => a.order_index - b.order_index);
  const groups = new Map<string, StageGroup>(
    orderedMissions.map((mission) => [mission.id, { mission, stages: [] }]),
  );
  const flat: StageGroup = { mission: null, stages: [] };

  const orderedStages = [...(Array.isArray(roadmap.stages) ? roadmap.stages : [])]
    .sort((a, b) => a.order_index - b.order_index);
  for (const stage of orderedStages) {
    const group = stage.mission_id ? groups.get(stage.mission_id) : undefined;
    (group ?? flat).stages.push(stage);
  }

  const allGroups = [...(flat.stages.length ? [flat] : []), ...groups.values()];
  const core = allGroups.filter((group) => trackOfGroup(group) !== "bonus");
  const bonusGroups = allGroups.filter((group) => trackOfGroup(group) === "bonus");

  const branchTracks = courseBranchTracks(orderedMissions);
  const firstBranchIndex = core.findIndex((group) => isBranchTrack(trackOfGroup(group)));
  const lastBranchIndex = core.findLastIndex((group) => isBranchTrack(trackOfGroup(group)));
  const hasFork = Boolean(roadmap.course.has_dual_track && firstBranchIndex >= 0);

  if (!hasFork) {
    return {
      hasFork: false,
      branchTracks,
      foundationGroups: core,
      trackGroups: {},
      finaleGroups: [],
      bonusGroups,
    };
  }

  const foundationGroups = core
    .slice(0, firstBranchIndex)
    .filter((group) => trackOfGroup(group) === "shared");
  const finaleGroups = core
    .slice(lastBranchIndex + 1)
    .filter((group) => trackOfGroup(group) === "shared");

  const trackGroups: Record<string, StageGroup[]> = {};
  for (const track of branchTracks) {
    trackGroups[track] = core.filter((group) => trackOfGroup(group) === track);
  }

  return {
    hasFork: true,
    branchTracks,
    foundationGroups,
    trackGroups,
    finaleGroups,
    bonusGroups,
  };
}
