import { and, eq, inArray, lt } from "drizzle-orm";
import { classVideos, db, youtubeCache } from "@/db";
import { auditYouTubeVideos } from "./youtube-sourcer";

type StoredVideo = { id: string; videoId: string; status: "active" | "broken" };

/** Asks YouTube which of these lesson videos still play and saves the answer. A quota or network error changes nothing. */
export async function refreshVideoStatus(rows: StoredVideo[]) {
  const checks = await auditYouTubeVideos(rows.map(row => row.videoId));
  const result = { checked: checks.size, unverifiable: 0, broken: 0, restored: 0 };
  for (const check of checks.values()) if (check.reason === "api_unavailable") result.unverifiable++;
  for (const status of ["broken", "active"] as const) {
    const changed = rows.filter(row => {
      const check = checks.get(row.videoId);
      return check && check.reason !== "api_unavailable" && row.status !== status && check.available === (status === "active");
    });
    if (!changed.length) continue;
    // A video may have been replaced since it was read.
    await db.update(classVideos).set({ youtubeStatus: status }).where(and(
      inArray(classVideos.id, changed.map(row => row.id)), inArray(classVideos.youtubeVideoId, changed.map(row => row.videoId))));
    result[status === "broken" ? "broken" : "restored"] = changed.length;
  }
  return result;
}

const NIGHTLY_CHECK = "nightly-video-check";
const HOUR_MS = 60 * 60 * 1000;

/** Vercel Cron and Inngest can both start the check, and its address is open without CRON_SECRET. Only the first start in 20 hours counts. */
async function claimNightlyCheck(now: Date) {
  const run = { payload: { startedAt: now.toISOString() }, expiresAt: new Date(now.getTime() + 20 * HOUR_MS) };
  const claimed = await db.insert(youtubeCache).values({ id: NIGHTLY_CHECK, ...run })
    .onConflictDoUpdate({ target: youtubeCache.id, set: run, setWhere: lt(youtubeCache.expiresAt, now) })
    .returning({ id: youtubeCache.id });
  return claimed.length > 0;
}

/** YouTube answers for 50 videos at once. */
const GROUP = 50, GROUPS_AT_ONCE = 5;

/**
 * Checks every lesson video once a night. Broken videos are checked too, because some become public again.
 * Each group is saved on its own, so a slow or failed request costs only that group.
 */
export async function checkAllVideos(now = new Date()) {
  if (!process.env.YOUTUBE_API_KEY?.trim() || !(await claimNightlyCheck(now))) return { skipped: true as const };
  const total = { checked: 0, unverifiable: 0, broken: 0, restored: 0 };
  try {
    await db.delete(youtubeCache).where(lt(youtubeCache.expiresAt, now));
    const rows: StoredVideo[] = await db.select({
      id: classVideos.id, videoId: classVideos.youtubeVideoId, status: classVideos.youtubeStatus,
    }).from(classVideos).orderBy(classVideos.youtubeVideoId);
    const groups = Array.from({ length: Math.ceil(rows.length / GROUP) }, (_, i) => rows.slice(i * GROUP, (i + 1) * GROUP));
    await Promise.all(Array.from({ length: GROUPS_AT_ONCE }, async () => {
      for (let group = groups.shift(); group; group = groups.shift()) {
        const result = await refreshVideoStatus(group);
        for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += result[key];
      }
    }));
  } finally {
    // Nothing could be checked, so the next start tonight may try again.
    if (total.checked === total.unverifiable) await db.delete(youtubeCache).where(eq(youtubeCache.id, NIGHTLY_CHECK));
  }
  return total;
}
