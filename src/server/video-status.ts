import { and, eq } from "drizzle-orm";
import { classVideos, db } from "@/db";
import { auditYouTubeVideos } from "./youtube-sourcer";

type StoredVideo = { id: string; videoId: string; status: "active" | "broken" };

/** Asks YouTube which of these lesson videos still play and saves the answer. A quota or network error changes nothing. */
export async function refreshVideoStatus(rows: StoredVideo[]) {
  const checks = await auditYouTubeVideos(rows.map(row => row.videoId));
  const result = { checked: checks.size, unverifiable: 0, broken: 0, restored: 0 };
  for (const check of checks.values()) if (check.reason === "api_unavailable") result.unverifiable++;
  for (const row of rows) {
    const check = checks.get(row.videoId);
    if (!check || check.reason === "api_unavailable") continue;
    const status = check.available ? "active" : "broken";
    if (status === row.status) continue;
    // The video may have been replaced since it was read.
    await db.update(classVideos).set({ youtubeStatus: status })
      .where(and(eq(classVideos.id, row.id), eq(classVideos.youtubeVideoId, row.videoId)));
    result[status === "broken" ? "broken" : "restored"]++;
  }
  return result;
}
