import { and, eq, isNull } from "drizzle-orm";
import { db, enrollments, modules, moduleItems, moduleProgress, quizAttempts, quizzes } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { issueCertificateIfEligible } from "@/server/certificate-service";
import { findActiveEnrollment } from "@/server/enrollment-service";
import { awardGems } from "@/server/gems-service";
import { getItemSchedule } from "@/server/workspace";
import { gradeSnapshot, readSnapshot, quizExpiry, QUIZ_COOLDOWN_MS, validCheckpoint } from "@/server/quiz-service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to submit this quiz.");
  const { id } = await params;

  const body = await request.json().catch(() => null);
  // A response received on time must not expire while the server checks the enrollment and schedule.
  const now = new Date();
  const rawAnswers = body?.answers;
  if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) {
    return apiError(400, "INVALID_ANSWERS", "Submit answers keyed by question id.");
  }
  const [attempt] = await db.select({
    id: quizAttempts.id,
    enrollmentId: quizAttempts.enrollmentId,
    moduleItemId: quizzes.moduleItemId,
    userId: quizAttempts.userId,
    quizId: quizAttempts.quizId,
    questionsSnapshot: quizAttempts.questionsSnapshot,
    status: quizAttempts.status,
    startedAt: quizAttempts.startedAt,
    passThreshold: quizzes.passThreshold,
    courseId: modules.courseId,
    moduleId: modules.id,
  }).from(quizAttempts)
    .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
    .innerJoin(moduleItems, eq(moduleItems.id, quizzes.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(quizAttempts.id, id)).limit(1);

  if (!attempt) return apiError(404, "ATTEMPT_NOT_FOUND", "This quiz attempt could not be found.");
  if (attempt.userId !== session.user.id) return apiError(403, "FORBIDDEN", "This attempt does not belong to you.");
  if (attempt.status !== "in_progress") return apiError(409, "ATTEMPT_CLOSED", "This attempt is already closed.");

  const snapshot = readSnapshot(attempt.questionsSnapshot);
  if (attempt.passThreshold !== 90 || !validCheckpoint(snapshot)) return apiError(503, "QUIZ_UNAVAILABLE", "This checkpoint needs editorial review.");
  const answers: Record<string, number> = {};
  for (const { id: question } of snapshot) {
    const value: unknown = Object.hasOwn(rawAnswers, question) ? rawAnswers[question] : null;
    if (typeof value === "number" && Number.isInteger(value)) answers[question] = value;
  }

  const enrollment = await findActiveEnrollment(session.user.id, attempt.courseId);
  if (!enrollment || attempt.enrollmentId !== enrollment.id) return apiError(403, "NOT_ENROLLED", "Enroll in this course to submit its quiz.");

  const schedule = await getItemSchedule(session.user.id, attempt.moduleItemId);
  if (!schedule || schedule.enrollmentId !== enrollment.id || schedule.homeworkLock || schedule.unlockAt > now) {
    return apiError(403, "LOCKED", "This checkpoint is no longer available.");
  }
  const { deadline, expired, cooldownUntil: expiredCooldown } = quizExpiry(attempt.startedAt, now.getTime());
  if (expired) {
    await db.update(quizAttempts).set({
      answers,
      scorePercent: 0,
      status: "failed",
      submittedAt: new Date(deadline),
      cooldownUntil: expiredCooldown,
    }).where(and(eq(quizAttempts.id, attempt.id), eq(quizAttempts.status, "in_progress")));
    return apiError(409, "QUIZ_TIME_EXPIRED", "The 20-minute quiz time limit has expired.");
  }

  const { correct, total, score } = gradeSnapshot(snapshot, answers);
  const passed = score >= attempt.passThreshold;
  const cooldownUntil = passed ? null : new Date(now.getTime() + QUIZ_COOLDOWN_MS);

  try {
    const awardedGems = await db.transaction(async (tx) => {
      const [active] = await tx.select({ id: enrollments.id }).from(enrollments)
        .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.softCancelledAt))).for("update");
      if (!active) return null;
      const [saved] = await tx.update(quizAttempts).set({
        answers,
        scorePercent: score,
        status: passed ? "passed" : "failed",
        submittedAt: now,
        cooldownUntil,
      }).where(and(eq(quizAttempts.id, attempt.id),eq(quizAttempts.status,"in_progress"))).returning({id:quizAttempts.id});
      if (!saved) return null;

      if (!passed) return 0;

      await tx.insert(moduleProgress).values({
        enrollmentId: enrollment.id,
        moduleId: attempt.moduleId,
        unlockedAt: now,
        quizPassedAt: now,
      }).onConflictDoUpdate({
        target: [moduleProgress.enrollmentId, moduleProgress.moduleId],
        set: { quizPassedAt: now },
      });

      const credited = await awardGems(tx, session.user.id, 25, "quiz_pass", attempt.quizId);
      return credited ? 25 : 0;
    });

    if (awardedGems === null) return apiError(409,"ATTEMPT_CLOSED","This attempt was already graded.");
    const certificate = passed
      ? await issueCertificateIfEligible(session.user.id, attempt.courseId).catch(() => null)
      : null;

    return Response.json({
      review: passed ? snapshot.map(question => ({
        prompt: question.prompt,
        explanation: typeof question.explanation === "string" ? question.explanation : null,
        correct_answer: question.options[question.correctIndex],
        correct: answers[question.id] === question.correctIndex,
      })) : [],
      score_percent: score,
      correct,
      total,
      passed,
      pass_threshold: attempt.passThreshold,
      cooldown_until: cooldownUntil ? cooldownUntil.toISOString() : null,
      awarded_gems: awardedGems,
      certificate_tracking_no: certificate?.trackingNumber ?? null,
    });
  } catch {
    return apiError(503, "SUBMIT_UNAVAILABLE", "Your quiz could not be submitted. Please try again.");
  }
}
