import { and, eq } from "drizzle-orm";
import { db, quizAttempts } from "@/db";
import { QUIZ_COOLDOWN_MS, quizExpiry } from "@/server/quiz-service";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  const { id } = await params;

  const [attempt] = await db.select({ userId: quizAttempts.userId, startedAt: quizAttempts.startedAt, status: quizAttempts.status })
    .from(quizAttempts).where(eq(quizAttempts.id, id)).limit(1);
  if (!attempt) return apiError(404, "ATTEMPT_NOT_FOUND", "This quiz attempt could not be found.");
  if (attempt.userId !== session.user.id) return apiError(403, "FORBIDDEN", "This attempt does not belong to you.");

  if (attempt.status === "in_progress") {
    const now = new Date();
    await db.update(quizAttempts).set({
      status: "terminated_tab_switch",
      submittedAt: now,
      cooldownUntil: new Date(Math.min(now.getTime(), quizExpiry(attempt.startedAt).deadline) + QUIZ_COOLDOWN_MS),
    }).where(and(eq(quizAttempts.id, id), eq(quizAttempts.status, "in_progress")));
  }

  return new Response(null, { status: 204 });
}
