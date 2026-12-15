import type { VideoSource } from "@/lib/playback";
import type { classVideos } from "@/db";

function verifiedSources(value: unknown): VideoSource[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v): VideoSource[] => {
    if (!v || typeof v !== "object" || typeof v.youtubeVideoId !== "string" || !/^[\w-]{11}$/.test(v.youtubeVideoId)
      || typeof v.title !== "string" || typeof v.verifiedAt !== "string" || !Number.isFinite(Date.parse(v.verifiedAt))
      || v.available === false || v.embeddable === false || !Number.isSafeInteger(v.durationSeconds) || v.durationSeconds <= 0) return [];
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
    broken: row.youtubeStatus !== "active",
    replacedAt: typeof metadata?.replacedAt === "string" ? metadata.replacedAt : undefined,
    backups: verifiedSources(row.fallbackSuggestions).filter(source => source.youtubeVideoId !== row.youtubeVideoId),
  };
}
