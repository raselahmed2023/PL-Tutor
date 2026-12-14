import { and, eq } from "drizzle-orm";
import { db, itemProgress } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { spendGems } from "@/server/gems-service";
import { getItemSchedule } from "@/server/workspace";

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

  const [existing] = await db.select({ earlyUnlockHours: itemProgress.earlyUnlockHours }).from(itemProgress)
    .where(and(eq(itemProgress.enrollmentId, schedule.enrollmentId), eq(itemProgress.moduleItemId, itemId)))
    .limit(1);
  if (existing && existing.earlyUnlockHours > 0) {
    return apiError(409, "ALREADY_REDEEMED", "You have already pulled this class forward.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const ok = await spendGems(tx, session.user.id, -20, "early_unlock_redeem", itemId);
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
    if (!result) return apiError(409, "INSUFFICIENT_GEMS", "You need 20 Gems to pull a class forward (one redemption per class).");

    const unlockAt = new Date(schedule.unlockAt.getTime() - hours * 60 * 60 * 1000);
    return Response.json({
      early_unlock_hours: hours,
      unlock_at: unlockAt.toISOString(),
    });
  } catch {
    return apiError(503, "REDEEM_UNAVAILABLE", "Early access could not be redeemed. Please try again.");
  }
}
