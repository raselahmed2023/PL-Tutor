import type { VideoSource } from "@/lib/playback";
import type { classVideos } from "@/db";
import { coveredPoints } from "@/lib/class-parts";
import { hasVerifiedVideo } from "./video-verification";

function verifiedSources(value: unknown, primaryId: string): VideoSource[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set([primaryId]);
  return value.flatMap((v): VideoSource[] => {
    if (!v || typeof v !== "object" || typeof v.youtubeVideoId !== "string" || seen.has(v.youtubeVideoId)
      || typeof v.title !== "string" || v.languageConfirmed !== true || v.regionRestriction
      || !hasVerifiedVideo(v, v.youtubeVideoId, v.title, v.durationSeconds)) return [];
    seen.add(v.youtubeVideoId);
    return [{ youtubeVideoId: v.youtubeVideoId, title: v.title, durationSeconds: v.durationSeconds }];
  }).slice(0, 3);
}

export function workspaceVideo(row: typeof classVideos.$inferSelect) {
  const metadata = row.metadata;
  const start = typeof metadata?.startSeconds === "number" && metadata.startSeconds > 0 ? metadata.startSeconds : 0;
  const end = typeof metadata?.endSeconds === "number" && metadata.endSeconds > start ? metadata.endSeconds : undefined;
  return {
    id: row.id, orderIndex: row.orderIndex, title: row.title, youtubeVideoId: row.youtubeVideoId,
    durationSeconds: end ? end - start : row.durationSeconds, startSeconds: start, endSeconds: end,
    broken: row.youtubeStatus !== "active", covers: coveredPoints(metadata),
    replacedAt: typeof metadata?.replacedAt === "string" ? metadata.replacedAt : undefined,
    backups: verifiedSources(row.fallbackSuggestions, row.youtubeVideoId),
  };
}
