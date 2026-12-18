import type { getPublishedRoadmap } from "@/server/public-courses";

type RawRoadmap = NonNullable<Awaited<ReturnType<typeof getPublishedRoadmap>>>;
type RawStage = RawRoadmap["stages"][number];
type RawItem = RawStage["items"][number];

export type RoadmapItem = Omit<RawItem, "assignment_prompt" | "assignment_type"> & {
  assignment_prompt?: string | null;
  assignment_type?: string | null;
};

export type RoadmapStage = Omit<RawStage, "items"> & {
  items: RoadmapItem[];
};

export type RoadmapMission = RawRoadmap["missions"][number];

export type PublicRoadmap = Omit<RawRoadmap, "stages"> & {
  stages: RoadmapStage[];
};
