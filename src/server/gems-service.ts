import { eq, sql } from "drizzle-orm";
import { db, gemTransactions, user } from "@/db";
import { advanceStreak } from "./drip-engine";

export const gemAmounts = { daily_video: 10, quiz_pass: 25, early_unlock_redeem: -20 } as const;
export type GemReason = "daily_video" | "quiz_pass" | "streak_bonus" | "early_unlock_redeem";

export type Executor = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Idempotently records a gem transaction and updates the cached balance. */
export async function awardGems(
  tx: Executor,
  userId: string,
  amount: number,
  reason: GemReason,
  referenceId: string,
) {
  const [transaction] = await tx.insert(gemTransactions).values({ userId, amount, reason, referenceId })
    .onConflictDoNothing({ target: [gemTransactions.userId, gemTransactions.reason, gemTransactions.referenceId] })
    .returning({ id: gemTransactions.id });
  if (!transaction) return false;
  await tx.update(user).set({ gemsBalance: sql`${user.gemsBalance} + ${amount}` }).where(eq(user.id, userId));
  return true;
}

/** Spends Gems only when the learner can afford the cost. */
export async function spendGems(
  tx: Executor,
  userId: string,
  amount: number,
  reason: GemReason,
  referenceId: string,
) {
  const [learner] = await tx.select({ gemsBalance: user.gemsBalance }).from(user).where(eq(user.id, userId)).for("update");
  if (!learner || learner.gemsBalance + amount < 0) return false;

  const [transaction] = await tx.insert(gemTransactions).values({ userId, amount, reason, referenceId })
    .onConflictDoNothing({ target: [gemTransactions.userId, gemTransactions.reason, gemTransactions.referenceId] })
    .returning({ id: gemTransactions.id });
  if (!transaction) return false;
  await tx.update(user).set({ gemsBalance: sql`${user.gemsBalance} + ${amount}` }).where(eq(user.id, userId));
  return true;
}

/** Credits +10 Gems and advances the daily streak for an on-time class completion. */
export async function recordDailyCompletion(
  tx: Executor,
  userId: string,
  timeZone: string,
  referenceId: string,
  scheduledAt: Date,
) {
  const [learner] = await tx.select({
    currentStreak: user.currentStreak,
    longestStreak: user.longestStreak,
    lastStreakDate: user.lastStreakDate,
  }).from(user).where(eq(user.id, userId)).for("update");

  const next = learner && advanceStreak(learner.currentStreak, learner.lastStreakDate, scheduledAt, timeZone);
  if (next) {
    await tx.update(user).set({
      currentStreak: next.streak,
      longestStreak: Math.max(next.streak, learner.longestStreak),
      lastStreakDate: next.day,
    }).where(eq(user.id, userId));
  }

  const awarded = await awardGems(tx, userId, gemAmounts.daily_video, "daily_video", referenceId);
  return { awarded, streak: next?.streak ?? learner?.currentStreak ?? 0 };
}
