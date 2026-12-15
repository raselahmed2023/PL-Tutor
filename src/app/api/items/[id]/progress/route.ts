import { and, eq } from "drizzle-orm";
import { db, itemProgress, user } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { issueCertificateIfEligible } from "@/server/certificate-service";
import { safeTimeZone } from "@/server/drip-engine";
import { recordDailyCompletion } from "@/server/gems-service";
import { getItemSchedule } from "@/server/workspace";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to save your progress.");
  const { id } = await params;
  const body = await request.json().catch(() => null) as {
    watched_seconds?: unknown;
    is_completed?: unknown;
    plugin_state?: unknown;
  } | null;

  const watched = body?.watched_seconds;
  if (watched !== undefined && (typeof watched !== "number" || !Number.isFinite(watched) || watched < 0)) {
    return apiError(400, "INVALID_PROGRESS", "watched_seconds must be a non-negative number.");
  }
  if (body?.is_completed !== undefined && typeof body.is_completed !== "boolean") {
    return apiError(400, "INVALID_PROGRESS", "is_completed must be a boolean.");
  }

  const schedule = await getItemSchedule(session.user.id, id).catch(() => null);
  if (!schedule) return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");
  if (!schedule || schedule.unlockAt.getTime() > Date.now()) return apiError(403, "LOCKED", "This lesson is still locked.");
  if (schedule.homeworkLock) {
    return apiError(403, "HOMEWORK_REQUIRED", schedule.homeworkLock.message);
  }

  if (["quiz","assignment","project","capstone"].includes(schedule.itemType)) return apiError(400, "GRADED", "Use the assessment form.");
  const [learner] = await db.select({ timezone: user.timezone }).from(user).where(eq(user.id, session.user.id));
  const now = new Date();

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(itemProgress).where(and(
        eq(itemProgress.enrollmentId, schedule.enrollmentId),
        eq(itemProgress.moduleItemId, id),
      )).limit(1);

      const willComplete = body?.is_completed === true && !existing?.isCompleted;
      const onTime = willComplete
        ? now.getTime() >= schedule.unlockAt.getTime()
          && now.getTime() - schedule.unlockAt.getTime() <= 24 * 60 * 60 * 1000
        : existing?.completedOnTime ?? null;

      const values = {
        enrollmentId: schedule.enrollmentId,
        moduleItemId: id,
        watchedSeconds: typeof watched === "number" ? Math.round(watched) : existing?.watchedSeconds ?? 0,
        isCompleted: willComplete || existing?.isCompleted || false,
        completedOnTime: onTime,
        earlyUnlockHours: existing?.earlyUnlockHours ?? 0,
        pluginState: body?.plugin_state ?? existing?.pluginState ?? null,
        updatedAt: now,
      };

      await tx.insert(itemProgress).values(values).onConflictDoUpdate({
        target: [itemProgress.enrollmentId, itemProgress.moduleItemId],
        set: {
          watchedSeconds: values.watchedSeconds,
          isCompleted: values.isCompleted,
          completedOnTime: values.completedOnTime,
          pluginState: values.pluginState,
          updatedAt: now,
        },
      });

      let awardedGems = 0;
      let streak: number | null = null;
      if (willComplete && onTime) {
        const daily = await recordDailyCompletion(tx, session.user.id, safeTimeZone(learner?.timezone), id);
        awardedGems = daily.awarded ? 10 : 0;
        streak = daily.streak;
      }

      const [fresh] = await tx.select({ gemsBalance: user.gemsBalance }).from(user).where(eq(user.id, session.user.id));
      return {
        isCompleted: values.isCompleted,
        completedOnTime: values.completedOnTime,
        watchedSeconds: values.watchedSeconds,
        awardedGems,
        streak,
        gemsBalance: fresh?.gemsBalance ?? 0,
      };
    });

    const certificate = result.isCompleted
      ? await issueCertificateIfEligible(session.user.id, schedule.courseId).catch(() => null)
      : null;

    return Response.json({
      is_completed: result.isCompleted,
      completed_on_time: result.completedOnTime,
      watched_seconds: result.watchedSeconds,
      awarded_gems: result.awardedGems,
      streak: result.streak,
      gems_balance: result.gemsBalance,
      certificate_tracking_no: certificate?.trackingNumber ?? null,
    });
  } catch {
    return apiError(503, "PROGRESS_UNAVAILABLE", "Progress could not be saved. Please try again.");
  }
}
