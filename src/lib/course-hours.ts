/** A course's hours are the real length of its videos, rounded to a whole hour. They are never an estimate. */
export function courseVideoHours(videoSeconds: number[]) {
  return Math.max(1, Math.round(videoSeconds.reduce((sum, seconds) => sum + seconds, 0) / 3600));
}
