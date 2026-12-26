import { and, eq, isNull } from "drizzle-orm";
import { classVideos, db, enrollments, itemProgress, user } from "@/db";
import { hasPlayedEveryChapter, isPlaybackEvent, recordPlayback } from "@/lib/playback";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { issueCertificateIfEligible } from "@/server/certificate-service";
import { HOUR_MS, safeTimeZone } from "@/server/drip-engine";
import { recordDailyCompletion } from "@/server/gems-service";
import { getItemSchedule } from "@/server/workspace";
import { workspaceVideo } from "@/server/workspace-video";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to save your progress.");
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const event: unknown = body?.playback;
  if (!body || typeof body !== "object" || Array.isArray(body)
      || (event !== undefined && !isPlaybackEvent(event))
      || (body.is_completed !== undefined && typeof body.is_completed !== "boolean")
      || (body.watched_seconds !== undefined && (!Number.isSafeInteger(body.watched_seconds) || body.watched_seconds < 0))
      || (body.plugin_state !== undefined && JSON.stringify(body.plugin_state).length > 16000)) {
    return apiError(400, "INVALID_PROGRESS", "Check the playback and progress details.");
  }
  const learnerId = session.user.id;
  try {
    const schedule = await getItemSchedule(learnerId, id);
    if (!schedule || (body.enrollment_id && schedule.enrollmentId !== body.enrollment_id)) {
      return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");
    }
    if (schedule.unlockAt.getTime() > Date.now()) return apiError(403, "LOCKED", "This lesson is still locked.");
    if (schedule.homeworkLock) return apiError(403, "HOMEWORK_REQUIRED", schedule.homeworkLock.message);
    const enrollmentFilter = and(eq(enrollments.id, schedule.enrollmentId), eq(enrollments.userId, learnerId), isNull(enrollments.softCancelledAt));
    // Selecting a lesson is independent from study activity. Do not create a watch record.
    if (body.selected === true) {
      await db.update(enrollments).set({ activeItemId: id }).where(enrollmentFilter);
      return new Response(null, { status: 204 });
    }
    if (["quiz","assignment","project","capstone"].includes(schedule.itemType)) return apiError(400, "GRADED", "Use the assessment form.");
    const videoLesson = ["class", "conceptual_session"].includes(schedule.itemType);
    if (event && (!videoLesson || event.rate > schedule.maxPlaybackSpeed)) {
      return apiError(400, "INVALID_PROGRESS", "Check the playback speed and lesson.");
    }
    if (videoLesson && !event && !body.is_completed && body.plugin_state === undefined) {
      return apiError(400, "PLAYBACK_REQUIRED", "Use the lesson player to save watch time.");
    }
    const result = await db.transaction(async tx => {
      const [current] = await tx.select({ id: enrollments.id }).from(enrollments).where(enrollmentFilter).for("update");
      if (!current) return apiError(409, "ENROLLMENT_CHANGED", "Reopen the course to continue.");
      const [existing] = await tx.select().from(itemProgress).where(and(
        eq(itemProgress.enrollmentId, schedule.enrollmentId), eq(itemProgress.moduleItemId, id),
      )).limit(1);
      const now = new Date();
      const videos = videoLesson
        ? (await tx.select().from(classVideos).where(eq(classVideos.moduleItemId, id))).map(workspaceVideo)
        : [];
      let playback = existing?.playback ?? null;
      if (event) {
        const chapter = videos.find(v => v.id === event.videoId);
        const source = chapter && [ ...(chapter.broken ? [] : [chapter]), ...chapter.backups ]
          .find(v => v.youtubeVideoId === event.youtubeVideoId);
        if (!source) return apiError(409, "VIDEO_CHANGED", "Refresh the lesson to load the current video.");
        playback = recordPlayback(playback, event, source, now.getTime());
      }
      const willComplete = body.is_completed === true && !existing?.isCompleted;
      if (willComplete && videoLesson && !hasPlayedEveryChapter(playback, videos)) {
        return apiError(409, "WATCH_REQUIRED", "Play each video and pause to save your progress before marking the lesson complete.");
      }
      const onTime = willComplete && videoLesson
        ? now.getTime() - schedule.scheduledAt.getTime() <= 24 * HOUR_MS
        : existing?.completedOnTime ?? null;
      const watched = Object.values(playback?.positions ?? {}).reduce((n, p) => n + p.watched, 0);
      const values = {
        watchedSeconds: Math.max(existing?.watchedSeconds ?? 0, Math.floor(watched)),
        playback,
        isCompleted: willComplete || existing?.isCompleted || false,
        completedAt: willComplete ? now : existing?.completedAt ?? null,
        completedOnTime: onTime,
        pluginState: body.plugin_state ?? existing?.pluginState ?? null,
        updatedAt: now,
      };
      await tx.insert(itemProgress).values({
        enrollmentId: schedule.enrollmentId,
        moduleItemId: id,
        ...values,
      }).onConflictDoUpdate({ target: [itemProgress.enrollmentId, itemProgress.moduleItemId], set: values });

      let awardedGems = 0;
      let streak: number | null = null;
      if (willComplete && videoLesson && onTime) {
        const [learner] = await tx.select({ timezone: user.timezone }).from(user).where(eq(user.id, learnerId));
        const daily = await recordDailyCompletion(tx, learnerId, safeTimeZone(learner?.timezone), id, schedule.scheduledAt);
        awardedGems = daily.awarded ? 10 : 0;
        streak = daily.streak;
      }
      const [fresh] = await tx.select({ gemsBalance: user.gemsBalance }).from(user).where(eq(user.id, learnerId));
      return {
        is_completed: values.isCompleted, completed_on_time: values.completedOnTime,
        watched_seconds: values.watchedSeconds, awarded_gems: awardedGems, streak, gems_balance: fresh?.gemsBalance ?? 0,
      };
    });
    if (result instanceof Response) return result;
    const certificate = body.is_completed && result.is_completed
      // The lesson is saved. The dashboard issues the certificate later if this attempt fails.
      ? await issueCertificateIfEligible(learnerId, schedule.courseId).catch(() => null)
      : null;
    return Response.json({ ...result, certificate_tracking_no: certificate?.trackingNumber ?? null });
  } catch {
    return apiError(503, "PROGRESS_UNAVAILABLE", "Progress could not be saved. Please try again.");
  }
}
