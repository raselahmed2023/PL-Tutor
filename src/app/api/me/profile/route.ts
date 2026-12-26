import { eq } from "drizzle-orm";
import { db, user } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { visibleStreak } from "@/server/drip-engine";

export async function GET() {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to view your profile.");

  try {
    const [row] = await db.select({
      student_code: user.studentCode,
      gems_balance: user.gemsBalance,
      current_streak: user.currentStreak,
      longest_streak: user.longestStreak,
      role: user.role,
      name: user.name,
      email: user.email,
      last: user.lastStreakDate,
      timezone: user.timezone,
    }).from(user).where(eq(user.id, session.user.id)).limit(1);
    if (!row) return apiError(404, "PROFILE_NOT_FOUND", "Your learner profile could not be found.");
    const { last, timezone, ...profile } = row;
    return Response.json({ ...profile, current_streak: visibleStreak(row.current_streak, last, timezone) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "PROFILE_UNAVAILABLE", "Your profile is temporarily unavailable.");
  }
}
