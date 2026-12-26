import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { classVideos, db, videoReports } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { refreshVideoStatus } from "@/server/video-status";
import { getItemSchedule } from "@/server/workspace";
import { workspaceVideo } from "@/server/workspace-video";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to report a video.");
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (typeof body?.videoId !== "string" || typeof body.youtubeVideoId !== "string") {
    return apiError(400, "INVALID_VIDEO", "Choose a video to report.");
  }
  const access = await getItemSchedule(session.user.id, id);
  if (!access || access.homeworkLock || access.unlockAt.getTime() > Date.now()) {
    return apiError(403, "LOCKED", "This lesson is not available.");
  }
  const [row] = await db.select().from(classVideos).where(and(eq(classVideos.id, body.videoId), eq(classVideos.moduleItemId, id)));
  if (!row || ![row, ...workspaceVideo(row).backups].some(source => source.youtubeVideoId === body.youtubeVideoId)) {
    return apiError(404, "UNKNOWN_VIDEO", "This video is no longer part of this lesson.");
  }
  const [added] = await db.insert(videoReports).values({
    classVideoId: row.id, enrollmentId: access.enrollmentId, youtubeVideoId: body.youtubeVideoId,
  }).onConflictDoNothing().returning({ id: videoReports.id });
  // The first report of a lesson's own video checks it at once, so the next learner gets the backup.
  if (added && row.youtubeStatus === "active" && body.youtubeVideoId === row.youtubeVideoId) {
    after(() => refreshVideoStatus([{ id: row.id, videoId: row.youtubeVideoId, status: row.youtubeStatus }]).then(() => undefined));
  }
  return Response.json({ reported: true });
}
