import { createHash, randomInt } from "node:crypto";
import { and, desc, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import {
  assignments,
  assignmentSubmissions,
  certificates,
  courses,
  db,
  enrollments,
  itemProgress,
  missions,
  moduleItems,
  moduleProgress,
  modules,
  quizAttempts,
  quizzes,
  user,
} from "@/db";

export interface IssuedCertificate {
  trackingNumber: string;
  created: boolean;
}

function certificateCode(courseCode: string) {
  const cleaned = courseCode.toUpperCase().replace(/^PL-/, "");
  const segment = cleaned.split("-").find((part) => /^[A-Z0-9]+$/.test(part) && !/^\d+$/.test(part));
  return segment ?? "COURSE";
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function roundOne(value: number) {
  return Math.round(value * 10) / 10;
}

function appBaseUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

function openBadgeCredential(input: {
  trackingNumber: string;
  learnerName: string;
  courseTitle: string;
  courseSummary: string;
  sha256Hash: string;
  issuedAt: Date;
}) {
  const base = appBaseUrl();
  const verifyUrl = `${base}/verify/${encodeURIComponent(input.trackingNumber)}`;
  return {
    "@context": [
      "https://www.w3.org/ns/credentials/v2",
      "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
    ],
    id: `${base}/api/verify/${encodeURIComponent(input.trackingNumber)}/badge.json`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    name: input.courseTitle,
    description: input.courseSummary,
    validFrom: input.issuedAt.toISOString(),
    issuer: {
      id: `${base}/`,
      type: ["Profile"],
      name: "PL Academy",
      url: base,
    },
    credentialSubject: {
      id: verifyUrl,
      type: ["AchievementSubject"],
      name: input.learnerName,
      identifier: [{
        type: "IdentityObject",
        identityHash: input.sha256Hash,
        identityType: "sha256Hash",
        hashed: true,
      }],
      achievement: {
        id: `${verifyUrl}#achievement`,
        type: ["Achievement"],
        name: input.courseTitle,
        description: input.courseSummary,
        criteria: {
          narrative: "Completed all required modules, passed every module quiz at 90% or above, and completed the final capstone project.",
        },
        creator: {
          id: `${base}/`,
          type: ["Profile"],
          name: "PL Academy",
        },
      },
    },
  };
}

/**
 * Issues a certificate once the learner has completed every required module's
 * classes, passed the 90% module quizzes, and had the final capstone approved.
 * Idempotent: returns the existing certificate if one is already on record.
 */
export async function issueCertificateIfEligible(userId: string, courseId: string): Promise<IssuedCertificate | null> {
  const [enrollment] = await db.select({
    id: enrollments.id,
    selectedTrack: enrollments.selectedTrack,
    startedAt: enrollments.startedAt,
  }).from(enrollments).where(and(
    eq(enrollments.userId, userId),
    eq(enrollments.courseId, courseId),
    isNull(enrollments.softCancelledAt),
  )).limit(1);
  if (!enrollment) return null;

  const [existing] = await db.select({ trackingNumber: certificates.trackingNumber })
    .from(certificates)
    .where(and(eq(certificates.userId, userId), eq(certificates.courseId, courseId)))
    .limit(1);
  if (existing) return { trackingNumber: existing.trackingNumber, created: false };

  const [course] = await db.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    summary: courses.summary,
    totalHours: courses.totalHours,
    hasDualTrack: courses.hasDualTrack,
  }).from(courses).where(eq(courses.id, courseId)).limit(1);
  const [learner] = await db.select({
    name: user.name,
    studentCode: user.studentCode,
  }).from(user).where(eq(user.id, userId)).limit(1);
  if (!course || !learner) return null;

  const courseMissions = await db.select({
    id: missions.id,
    trackKey: missions.trackKey,
    isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, courseId));
  const missionById = new Map(courseMissions.map((mission) => [mission.id, mission]));
  const selectedTrack = course.hasDualTrack ? enrollment.selectedTrack ?? "industry" : null;

  const isRequiredMission = (missionId: string | null) => {
    if (!missionId) return true;
    const mission = missionById.get(missionId);
    if (!mission) return true;
    if (mission.isBonusReward || mission.trackKey === "bonus") return false;
    if (!selectedTrack) return true;
    return mission.trackKey === "shared" || mission.trackKey === selectedTrack;
  };

  const courseModules = await db.select({
    id: modules.id,
    missionId: modules.missionId,
  }).from(modules).where(eq(modules.courseId, courseId));
  const requiredModuleIds = courseModules
    .filter((module) => isRequiredMission(module.missionId))
    .map((module) => module.id);
  if (!requiredModuleIds.length) return null;

  const itemRows = await db.select({
    id: moduleItems.id,
    moduleId: moduleItems.moduleId,
    itemType: moduleItems.itemType,
  }).from(moduleItems).where(inArray(moduleItems.moduleId, requiredModuleIds));
  const requiredItemIds = itemRows.map((item) => item.id);
  if (!requiredItemIds.length) return null;

  const progressRows = await db.select({
    moduleItemId: itemProgress.moduleItemId,
    isCompleted: itemProgress.isCompleted,
    completedOnTime: itemProgress.completedOnTime,
  }).from(itemProgress).where(eq(itemProgress.enrollmentId, enrollment.id));
  const progressByItem = new Map(progressRows.map((progress) => [progress.moduleItemId, progress]));

  const classItems = itemRows.filter((item) => item.itemType === "class" || item.itemType === "conceptual_session");
  if (!classItems.length) return null;
  const allClassesCompleted = classItems.every((item) => progressByItem.get(item.id)?.isCompleted === true);
  if (!allClassesCompleted) return null;

  const quizRows = await db.select({
    quizId: quizzes.id,
    moduleId: moduleItems.moduleId,
    passThreshold: quizzes.passThreshold,
  }).from(quizzes)
    .innerJoin(moduleItems, eq(moduleItems.id, quizzes.moduleItemId))
    .where(inArray(moduleItems.moduleId, requiredModuleIds));

  const passedRows = await db.select({ moduleId: moduleProgress.moduleId })
    .from(moduleProgress)
    .where(and(eq(moduleProgress.enrollmentId, enrollment.id), isNotNull(moduleProgress.quizPassedAt)));
  const passedModules = new Set(passedRows.map((row) => row.moduleId));

  const attempts = quizRows.length
    ? await db.select({
        quizId: quizAttempts.quizId,
        scorePercent: quizAttempts.scorePercent,
      }).from(quizAttempts)
        .where(and(
          eq(quizAttempts.userId, userId), gte(quizAttempts.startedAt, enrollment.startedAt),
          inArray(quizAttempts.quizId, quizRows.map((quiz) => quiz.quizId)),
        ))
    : [];

  const bestScoreByQuiz = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.scorePercent === null) continue;
    const best = bestScoreByQuiz.get(attempt.quizId) ?? -1;
    if (attempt.scorePercent > best) bestScoreByQuiz.set(attempt.quizId, attempt.scorePercent);
  }

  const quizzesPassed = quizRows.every((quiz) => {
    const best = bestScoreByQuiz.get(quiz.quizId);
    if (best !== undefined) return best >= quiz.passThreshold;
    return passedModules.has(quiz.moduleId);
  });
  if (!quizzesPassed) return null;

  const quizAvgPercent = quizRows.length
    ? roundOne(quizRows.reduce((sum, quiz) => sum + (bestScoreByQuiz.get(quiz.quizId) ?? 100), 0) / quizRows.length)
    : 100;

  const capstoneRows = await db.select({
    id: assignments.id,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .where(and(
      eq(assignments.courseId, courseId),
      eq(assignments.type, "final_capstone"),
      inArray(moduleItems.moduleId, requiredModuleIds),
    ));
  if (!capstoneRows.length) return null;

  const approvedCapstones = await db.select({
    assignmentId: assignmentSubmissions.assignmentId,
    submissionUrl: assignmentSubmissions.submissionUrl,
    demoUrl: assignmentSubmissions.demoUrl,
  }).from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.userId, userId), gte(assignmentSubmissions.createdAt, enrollment.startedAt),
      inArray(assignmentSubmissions.assignmentId, capstoneRows.map((row) => row.id)),
      eq(assignmentSubmissions.adminStatus, "approved"),
    ))
    .orderBy(desc(assignmentSubmissions.createdAt));

  const approvedCapstoneIds = new Set(approvedCapstones.map((row) => row.assignmentId));
  if (!capstoneRows.every((row) => approvedCapstoneIds.has(row.id))) return null;

  const capstoneProofUrls = [...new Set(
    approvedCapstones.flatMap((row) => [row.submissionUrl, row.demoUrl])
      .filter((url): url is string => typeof url === "string" && url.length > 0),
  )];

  const requiredItemSet = new Set(requiredItemIds);
  const trackedCompletions = progressRows.filter((progress) =>
    requiredItemSet.has(progress.moduleItemId) && progress.completedOnTime !== null);
  const onTimeRatePercent = trackedCompletions.length
    ? roundOne((trackedCompletions.filter((progress) => progress.completedOnTime).length / trackedCompletions.length) * 100)
    : 100;

  const now = new Date();
  const issuedAt = now;
  const startDate = isoDate(enrollment.startedAt);
  const finishedDate = isoDate(now);
  const prefix = certificateCode(course.code);
  const year = now.getUTCFullYear();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const trackingNumber = `PLA-${year}-${prefix}-${String(randomInt(0, 100000)).padStart(5, "0")}`;
    const sha256Hash = createHash("sha256").update(JSON.stringify({
      tracking_number: trackingNumber,
      user_id: userId,
      course_id: courseId,
      course_code: course.code,
      selected_track: selectedTrack,
      total_hours: course.totalHours,
      start_date: startDate,
      finished_date: finishedDate,
      quiz_avg_percent: quizAvgPercent,
      on_time_rate_percent: onTimeRatePercent,
      learner_name: learner.name,
      issued_at: issuedAt.toISOString(),
    })).digest("hex");

    try {
      const [created] = await db.transaction(async (tx) => {
        const [certificate] = await tx.insert(certificates).values({
          trackingNumber,
          userId,
          courseId,
          courseCode: course.code,
          selectedTrack,
          totalHours: course.totalHours,
          startDate,
          finishedDate,
          quizAvgPercent,
          onTimeRatePercent,
          sha256Hash,
          openBadgeJson: openBadgeCredential({
            trackingNumber,
            learnerName: learner.name,
            courseTitle: course.title,
            courseSummary: course.summary,
            sha256Hash,
            issuedAt,
          }),
          capstoneProofUrls,
          issuedAt,
        }).returning({ trackingNumber: certificates.trackingNumber });

        await tx.update(enrollments).set({ completedAt: issuedAt }).where(and(
          eq(enrollments.id, enrollment.id),
          isNull(enrollments.completedAt),
        ));
        return [certificate];
      });
      if (created) return { trackingNumber: created.trackingNumber, created: true };
    } catch {
      const [raced] = await db.select({ trackingNumber: certificates.trackingNumber })
        .from(certificates)
        .where(and(eq(certificates.userId, userId), eq(certificates.courseId, courseId)))
        .limit(1);
      if (raced) return { trackingNumber: raced.trackingNumber, created: false };
    }
  }
  return null;
}
