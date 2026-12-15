import { and, desc, eq, gte } from "drizzle-orm";
import { db, modules, moduleItems, quizAttempts, quizzes } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { findActiveEnrollment } from "@/server/enrollment-service";
import { buildSnapshot, parseQuestionBank, publicQuestions } from "@/server/quiz-service";
import { getItemSchedule } from "@/server/workspace";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to start this quiz.");
  const { id } = await params;

  const [quiz] = await db.select({
    id: quizzes.id,
    moduleItemId: quizzes.moduleItemId,
    passThreshold: quizzes.passThreshold,
    questionBank: quizzes.questionBank,
    courseId: modules.courseId,
    moduleId: modules.id,
  }).from(quizzes)
    .innerJoin(moduleItems, eq(moduleItems.id, quizzes.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(quizzes.id, id)).limit(1);
  if (!quiz) return apiError(404, "QUIZ_NOT_FOUND", "This quiz could not be found.");

  const enrollment = await findActiveEnrollment(session.user.id, quiz.courseId);
  if (!enrollment) return apiError(403, "NOT_ENROLLED", "Enroll in this course to take its quiz.");
  const schedule = await getItemSchedule(session.user.id, quiz.moduleItemId).catch(() => null);
  if (!schedule || schedule.unlockAt.getTime() > Date.now()) return apiError(403, "LOCKED", "This lesson is still locked.");
  if (schedule.homeworkLock) {
    return apiError(403, "HOMEWORK_REQUIRED", schedule.homeworkLock.message);
  }

  const [recent] = await db.select({ cooldownUntil: quizAttempts.cooldownUntil })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, session.user.id), eq(quizAttempts.quizId, quiz.id), gte(quizAttempts.startedAt, enrollment.startedAt)))
    .orderBy(desc(quizAttempts.startedAt)).limit(1);
  if (recent?.cooldownUntil && recent.cooldownUntil.getTime() > Date.now()) {
    return Response.json({
      error: { code: "QUIZ_COOLDOWN", message: "This quiz is cooling down. Try again in a few minutes." },
      cooldown_until: recent.cooldownUntil.toISOString(),
    }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }

  const bank = parseQuestionBank(quiz.questionBank);
  if (!bank.length) return apiError(503, "QUIZ_UNAVAILABLE", "This quiz has no questions yet.");

  const snapshot = buildSnapshot(bank);
  const [attempt] = await db.insert(quizAttempts).values({
    userId: session.user.id,
    quizId: quiz.id,
    questionsSnapshot: snapshot,
    status: "in_progress",
  }).returning({ id: quizAttempts.id, startedAt: quizAttempts.startedAt });

  return Response.json({
    attempt_id: attempt.id,
    started_at: attempt.startedAt.toISOString(),
    duration_seconds: 20 * 60,
    pass_threshold: quiz.passThreshold,
    question_count: snapshot.length,
    questions: publicQuestions(snapshot),
  }, { headers: { "Cache-Control": "no-store" } });
}
