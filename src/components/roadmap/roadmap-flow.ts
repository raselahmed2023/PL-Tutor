import { interleaveCurriculumItems } from "@/lib/curriculum";
import { courseBranchTracks, isBranchTrack, trackLabel, type BranchTrack } from "@/lib/tracks";
import type { PublicRoadmap, RoadmapMission, RoadmapStage } from "./types";

export type RoadmapItem = Omit<RoadmapStage["items"][number], "assignment_prompt" | "assignment_type"> & {
  assignment_prompt?: string | null;
  assignment_type?: string | null;
};

const STOP_TAIL_WORDS = new Set([
  "a", "an", "and", "the", "to", "of", "in", "on", "for", "from", "with", "without", "about",
  "or", "via", "using", "into", "describing", "covering", "including", "plus", "then",
]);

function capitalizeFirst(value: string) {
  if (!value) return value;
  return value[0].toUpperCase() + value.slice(1);
}

/** Condense a verbose curriculum title into a crisp 2-5 word gist for the roadmap canvas. */
export function condenseGist(rawTitle: string, maxWords = 4): string {
  const withoutParens = rawTitle.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  const afterColon = withoutParens.includes(":")
    ? withoutParens.slice(withoutParens.indexOf(":") + 1).trim()
    : withoutParens;
  const primaryClause = afterColon.split(/\s*[—–]\s*|[.;]/)[0]?.trim() || afterColon;
  const stripped = primaryClause
    .replace(
      /^(?:complete\s+(?:today'?s\s+)?|submit\s+(?:a|an|your|the)\s+|record\s+(?:a|an|your|the)?\s*(?:\d+[-–]?(?:second|minute|sec|min)\s+)?|write\s+(?:a|an|your|the)\s+|create\s+(?:a|an|your|the)\s+|build\s+(?:a|an|your|the)\s+|design\s+(?:a|an|your|the)\s+|prepare\s+(?:a|an|your|the)\s+|draft\s+(?:a|an|your|the)\s+|implement\s+(?:a|an|your|the)\s+|deliver\s+(?:a|an|your|the)\s+|practice\s+(?:a|an|your|the)?\s*)/i,
      "",
    )
    .replace(/^(?:your|the|a|an)\s+/i, "")
    .trim();

  const words = (stripped || primaryClause).split(/\s+/).filter(Boolean);
  const sliced = words.slice(0, Math.max(2, maxWords));
  while (sliced.length > 2 && STOP_TAIL_WORDS.has(sliced[sliced.length - 1].toLowerCase().replace(/[,:]+$/, ""))) {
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
  const dayMatch = raw.match(/^Day\s+(\d+)\s*:\s*(.+)$/i);
  if (dayMatch) return `D${dayMatch[1].padStart(2, "0")} · ${condenseGist(dayMatch[2], 3)}`;

  const classMatch = raw.match(/^Class\s+(\d+)\s*:\s*(.+)$/i);
  if (classMatch) return `C${classMatch[1].padStart(2, "0")} · ${condenseGist(classMatch[2], 3)}`;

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

export interface ActivityMeta {
  shortLabel: string;
  label: string;
  chipNote?: string;
}

const ACTIVITY_META: Record<string, ActivityMeta> = {
  class: { shortLabel: "Class", label: "Class" },
  conceptual_session: { shortLabel: "Conceptual", label: "Conceptual session", chipNote: "Deep dive" },
  assignment: { shortLabel: "Homework", label: "Assignment", chipNote: "Interleaved gate" },
  quiz: { shortLabel: "Quiz Gate", label: "Quiz", chipNote: "90% · 20m" },
  project: { shortLabel: "Milestone", label: "Project", chipNote: "Project" },
  capstone: { shortLabel: "Capstone", label: "Capstone", chipNote: "Final Capstone" },
  mock_interview: { shortLabel: "Mock", label: "Mock interview", chipNote: "Prof. Tou" },
  instruction: { shortLabel: "Guide", label: "Instructions" },
};

export function activityMeta(itemType: string): ActivityMeta {
  return ACTIVITY_META[itemType] ?? { shortLabel: "Lesson", label: "Lesson" };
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

export interface NodeGateInfo {
  prerequisites: string[];
  gateRules: string[];
}

export function deriveNodeGateInfo(
  stage: RoadmapStage,
  item: RoadmapItem | null,
  allStages: RoadmapStage[],
  missions: RoadmapMission[],
): NodeGateInfo {
  const missionById = new Map((Array.isArray(missions) ? missions : []).map((mission) => [mission.id, mission]));
  const mission = stage.mission_id ? missionById.get(stage.mission_id) : undefined;
  const trackKey = mission?.is_bonus_reward ? "bonus" : (mission?.track_key ?? "shared");
  const items = orderedStageItems(stage);

  const orderedStages = [...(Array.isArray(allStages) ? allStages : [])]
    .sort((a, b) => a.order_index - b.order_index);
  const sameLaneStages = orderedStages.filter((candidate) => {
    const candidateMission = candidate.mission_id ? missionById.get(candidate.mission_id) : undefined;
    const candidateTrack = candidateMission?.is_bonus_reward
      ? "bonus"
      : (candidateMission?.track_key ?? "shared");
    return candidateTrack === trackKey || candidateTrack === "shared";
  });
  const stagePosition = sameLaneStages.findIndex((candidate) => candidate.id === stage.id);
  const previousStage = stagePosition > 0 ? sameLaneStages[stagePosition - 1] : undefined;
  const previousStageQuiz = previousStage
    ? orderedStageItems(previousStage).find((entry) => entry.item_type === "quiz")
    : undefined;

  const prerequisites: string[] = [];
  const gateRules: string[] = [];

  if (isBranchTrack(trackKey)) {
    prerequisites.push(`Select ${trackLabel(trackKey)} track after Shared Foundation`);
  }

  if (trackKey === "bonus") {
    prerequisites.push("Bonus elective unlocked inside your enrolled course (does not count toward the 3-course cap)");
  } else if (previousStage) {
    prerequisites.push(
      previousStageQuiz
        ? `Pass "${previousStage.title}" quiz gate (>= 90%)`
        : `Complete Module ${previousStage.order_index}: ${previousStage.title}`,
    );
  } else {
    prerequisites.push("Open from Day 1 upon enrollment (no prior module prerequisites)");
  }

  if (item) {
    const itemIndex = items.findIndex((entry) => entry.id === item.id);
    const prevItem = itemIndex > 0 ? items[itemIndex - 1] : undefined;
    const nextItem = itemIndex >= 0 && itemIndex + 1 < items.length ? items[itemIndex + 1] : undefined;

    if (prevItem) {
      prerequisites.push(`Preceding step: ${prevItem.title}`);
    }

    switch (item.item_type) {
      case "class":
      case "conceptual_session": {
        gateRules.push("Unlocks at 9:00 PM local cohort time (or early via Gems)");
        if (nextItem?.item_type === "assignment") {
          gateRules.push(`Interleaved homework gate: complete "${nextItem.title}" directly after this session before advancing`);
        }
        const moduleQuiz = items.find((entry) => entry.item_type === "quiz");
        if (moduleQuiz) {
          gateRules.push(`Module checkpoint: pass "${moduleQuiz.title}" (>= 90%, 20 min) after finishing lessons`);
        }
        break;
      }
      case "assignment":
        gateRules.push("Mandatory interleaved homework: submit right after the preceding class to unlock the next step");
        gateRules.push("Verified against rubric criteria inside the inline workspace");
        break;
      case "quiz":
        gateRules.push("Anti-cheat module checkpoint: >= 20 MCQs, 20-minute countdown, 90% pass threshold");
        gateRules.push("10-minute cooldown applies after an unsuccessful attempt; passing unlocks the next module");
        break;
      case "project":
        gateRules.push("Milestone project deliverable with 100-point rubric verification");
        gateRules.push("Evaluated toward the Admin-verified Hands-On Experience Badge");
        break;
      case "capstone":
        gateRules.push("Required Final Capstone submission with live artifact/proof verification");
        gateRules.push("Must be approved alongside module quizzes for Certificate & OpenBadge issuance");
        break;
      case "mock_interview":
        gateRules.push("Interactive 1-on-1 mock defense / interview assessment with Professor Tou");
        break;
      default:
        gateRules.push("Review module guidance before starting the first lesson");
        break;
    }
  } else {
    const hwCount = items.filter((entry) => entry.item_type === "assignment").length;
    const quizItem = items.find((entry) => entry.item_type === "quiz");
    if (hwCount > 0) {
      gateRules.push(`${hwCount} interleaved ${hwCount === 1 ? "homework" : "homeworks"} gated directly after lessons`);
    }
    if (quizItem) {
      gateRules.push(`Module exit gate: ${quizItem.title} (>= 90% score in 20 minutes)`);
    } else {
      gateRules.push("Unlocks sequentially via the 9:00 PM daily cohort schedule");
    }
  }

  return { prerequisites, gateRules };
}
