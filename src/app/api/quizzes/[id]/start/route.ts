import { and, desc, eq, isNull } from "drizzle-orm";
import { db, enrollments, modules, moduleItems, quizAttempts, quizzes } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { findActiveEnrollment } from "@/server/enrollment-service";
import { buildSnapshot, parseQuestionBank, publicQuestions, quizExpiry, QUIZ_DURATION_MS, validCheckpoint } from "@/server/quiz-service";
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
  if (!schedule || schedule.enrollmentId !== enrollment.id || schedule.unlockAt.getTime() > Date.now()) return apiError(403, "LOCKED", "This lesson is still locked.");
  if (schedule.homeworkLock) {
    return apiError(403, "HOMEWORK_REQUIRED", schedule.homeworkLock.message);
  }

  const bank = parseQuestionBank(quiz.questionBank);
  if (quiz.passThreshold !== 90 || !validCheckpoint(bank)) return apiError(503, "QUIZ_UNAVAILABLE", "This checkpoint needs editorial review.");

  return db.transaction(async tx => {
    // Serialize starts per learner enrollment, including retries from a second tab.
    const [active] = await tx.select({ id: enrollments.id }).from(enrollments)
      .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.softCancelledAt))).for("update");
    if (!active) return apiError(409, "ENROLLMENT_CHANGED", "Reopen the course to continue.");
    const [recent] = await tx.select().from(quizAttempts)
      .where(and(eq(quizAttempts.enrollmentId, enrollment.id), eq(quizAttempts.quizId, quiz.id)))
      .orderBy(desc(quizAttempts.startedAt)).limit(1).for("update");
    const now = new Date();
    let cooldown = recent?.cooldownUntil;
    if (recent?.status === "passed") return apiError(409, "QUIZ_PASSED", "This quiz has already been passed.");
    const response = (attemptId: string, startedAt: Date, questions: typeof bank) => Response.json({
      attempt_id: attemptId, started_at: startedAt.toISOString(), server_time: new Date().toISOString(), duration_seconds: QUIZ_DURATION_MS / 1000,
      pass_threshold: quiz.passThreshold, question_count: questions.length, questions: publicQuestions(questions),
    }, { headers: { "Cache-Control": "no-store" } });
    if (recent?.status === "in_progress") {
      const { deadline, expired, cooldownUntil } = quizExpiry(recent.startedAt, now.getTime());
      if (!expired) {
        const snapshot = parseQuestionBank(recent.questionsSnapshot);
        if (!validCheckpoint(snapshot)) return apiError(503, "QUIZ_UNAVAILABLE", "This checkpoint needs editorial review.");
        return response(recent.id, recent.startedAt, snapshot);
      }
      cooldown = cooldownUntil;
      await tx.update(quizAttempts).set({
        status: "failed", submittedAt: new Date(deadline), scorePercent: 0, cooldownUntil,
      }).where(eq(quizAttempts.id, recent.id));
    }
    if (cooldown && cooldown > now) {
      return Response.json({
        error: { code: "QUIZ_COOLDOWN", message: "This quiz is cooling down. Please wait before retrying." },
        cooldown_until: cooldown.toISOString(),
      }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(Math.ceil((cooldown.getTime() - now.getTime()) / 1000)) } });
    }
    const snapshot = buildSnapshot(bank);
    const [attempt] = await tx.insert(quizAttempts).values({
      enrollmentId: enrollment.id, userId: session.user.id, quizId: quiz.id, questionsSnapshot: snapshot,
      startedAt: now, status: "in_progress",
    }).returning({ id: quizAttempts.id, startedAt: quizAttempts.startedAt });
    return response(attempt.id, attempt.startedAt, snapshot);
  });
}
