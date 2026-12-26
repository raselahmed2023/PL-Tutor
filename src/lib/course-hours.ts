import { videoClip } from "./playback";

/** A course's hours are the real length of its video parts, rounded to a whole hour. They are never an estimate. */
export function courseVideoHours(videos: { durationSeconds: number; metadata?: Record<string, unknown> | null }[]) {
  const seconds = videos.reduce((sum, video) => sum + videoClip(video.durationSeconds, video.metadata).seconds, 0);
  return Math.max(1, Math.round(seconds / 3600));
}
