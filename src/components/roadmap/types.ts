import type { getPublishedRoadmap } from "@/server/public-courses";

export type PublicRoadmap = NonNullable<Awaited<ReturnType<typeof getPublishedRoadmap>>>;
export type RoadmapStage = PublicRoadmap["stages"][number];
export type RoadmapItem = RoadmapStage["items"][number];
export type RoadmapMission = PublicRoadmap["missions"][number];
