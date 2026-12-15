import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, enrollments, gemTransactions, itemProgress, user } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { adjacentDayKey, dateKeyInZone, localUnlockHour, safeTimeZone, type EarlyUnlockHours } from "@/server/drip-engine";
import { spendGems } from "@/server/gems-service";
import { getItemSchedule, getWorkspace } from "@/server/workspace";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to redeem early access.");
  const body = await request.json().catch(() => null);

  const itemId = typeof body?.module_item_id === "string" ? body.module_item_id : null;
  const hours = body?.early_unlock_hours;
  if (!itemId || (hours !== 2 && hours !== 3)) {
    return apiError(400, "INVALID_REDEMPTION", "Choose a lesson and a 2 or 3 hour early unlock.");
  }

  const schedule = await getItemSchedule(session.user.id, itemId).catch(() => null);
  if (!schedule) return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");
  if (schedule.itemType !== "class" && schedule.itemType !== "conceptual_session") {
    return apiError(400, "NOT_A_CLASS", "Only classes can be unlocked early.");
  }
  if (schedule.unlockAt.getTime() <= Date.now()) {
    return apiError(409, "ALREADY_UNLOCKED", "This lesson is already available.");
  }

  const workspace = await getWorkspace(session.user.id, schedule.courseSlug).catch(() => null);
  if (schedule.homeworkLock || !workspace || workspace.status !== "ok"
    || workspace.data.enrollment.id !== schedule.enrollmentId || workspace.data.enrollment.completedAt) {
    return apiError(409, "LOCKED", "Complete the previous requirements to redeem early access.");
  }
  {
    let nextLockedId: string | null = null;
    for (const mod of workspace.data.modules) {
      if (mod.isBonusReward) continue;
      for (const item of mod.items) {
        if (item.itemType !== "class" && item.itemType !== "conceptual_session") continue;
        if (item.unlocked || item.progress?.isCompleted) continue;
        if (new Date(item.unlockAt).getTime() <= Date.now()) continue;
        nextLockedId = item.id;
        break;
      }
      if (nextLockedId) break;
    }
    if (nextLockedId !== itemId) {
      return apiError(409, "NOT_NEXT_DRIP", "Only the next scheduled class can be pulled forward.");
    }
  }

  const [existing] = await db.select({ earlyUnlockHours: itemProgress.earlyUnlockHours }).from(itemProgress)
    .where(and(eq(itemProgress.enrollmentId, schedule.enrollmentId), eq(itemProgress.moduleItemId, itemId)))
    .limit(1);
  if (existing && existing.earlyUnlockHours > 0) {
    return apiError(409, "ALREADY_REDEEMED", "You have already pulled this class forward.");
  }

  const [learner] = await db.select({ timezone: user.timezone, gemsBalance: user.gemsBalance })
    .from(user).where(eq(user.id, session.user.id));
  const timeZone = safeTimeZone(learner?.timezone);
  const cycleDate = dateKeyInZone(schedule.unlockAt, timeZone);
  const cycleReference = `drip:${cycleDate}:${schedule.enrollmentId}`;
  if (cycleDate !== adjacentDayKey(new Date(), timeZone, 1)) {
    return apiError(409, "NOT_TOMORROW", "Early access is available for tomorrow’s class only.");
  }
  if ((learner?.gemsBalance ?? 0) < 20) {
    return apiError(409, "INSUFFICIENT_GEMS", "You need 20 Gems to pull a class forward.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      // Same lock order as progress saves. Other active courses share this learner's daily limit.
      const [current] = await tx.select({ id: enrollments.id }).from(enrollments).where(and(
        eq(enrollments.id, schedule.enrollmentId), isNull(enrollments.completedAt), isNull(enrollments.softCancelledAt),
      )).for("update");
      if (!current) return null;
      await tx.select({ id: user.id }).from(user).where(eq(user.id, session.user.id)).for("update");
      const running = await tx.select({ id: enrollments.id }).from(enrollments)
        .where(and(eq(enrollments.userId, session.user.id), isNull(enrollments.softCancelledAt)));
      const [prior] = await tx.select({ id: gemTransactions.id }).from(gemTransactions).where(and(
        eq(gemTransactions.userId, session.user.id), eq(gemTransactions.reason, "early_unlock_redeem"),
        inArray(gemTransactions.referenceId, running.map(row => `drip:${cycleDate}:${row.id}`)),
      )).limit(1);
      if (prior) return null;
      const ok = await spendGems(tx, session.user.id, -20, "early_unlock_redeem", cycleReference);
      if (!ok) return null;

      await tx.insert(itemProgress).values({
        enrollmentId: schedule.enrollmentId,
        moduleItemId: itemId,
        earlyUnlockHours: hours,
      }).onConflictDoUpdate({
        target: [itemProgress.enrollmentId, itemProgress.moduleItemId],
        set: { earlyUnlockHours: hours, updatedAt: new Date() },
      });

      return { ok: true };
    });
    if (!result) {
      const [fresh] = await db.select({ gemsBalance: user.gemsBalance }).from(user).where(eq(user.id, session.user.id));
      if ((fresh?.gemsBalance ?? 0) < 20) {
        return apiError(409, "INSUFFICIENT_GEMS", "You need 20 Gems to pull a class forward.");
      }
      return apiError(409, "ALREADY_REDEEMED_CYCLE", "You can redeem only one early unlock per drip cycle.");
    }

    const unlockAt = new Date(schedule.unlockAt.getTime() - hours * 60 * 60 * 1000);
    const [fresh] = await db.select({ gemsBalance: user.gemsBalance }).from(user).where(eq(user.id, session.user.id));
    return Response.json({
      early_unlock_hours: hours as EarlyUnlockHours,
      unlock_at: unlockAt.toISOString(),
      unlock_hour_local: localUnlockHour(hours),
      cycle_date: cycleDate,
      gems_balance: fresh?.gemsBalance ?? 0,
    });
  } catch {
    return apiError(503, "REDEEM_UNAVAILABLE", "Early access could not be redeemed. Please try again.");
  }
}
