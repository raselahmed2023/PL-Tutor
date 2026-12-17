import { interleaveCurriculumItems } from "@/lib/curriculum";
import { courseBranchTracks, isBranchTrack, trackLabel, type BranchTrack } from "@/lib/tracks";
import type { PublicRoadmap, RoadmapMission, RoadmapStage } from "./types";

export type RoadmapItem = RoadmapStage["items"][number];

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
