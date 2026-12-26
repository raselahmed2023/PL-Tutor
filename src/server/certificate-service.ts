import { createHash, randomInt } from "node:crypto";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  assignments,
  assignmentSubmissions,
  certificates,
  classVideos,
  courses,
  db,
  enrollments,
  itemProgress,
  missions,
  moduleItems,
  modules,
  quizAttempts,
  quizzes,
  user,
} from "@/db";
import { courseVideoHours } from "@/lib/course-hours";
import { dateKeyInZone, safeTimeZone } from "./drip-engine";

export interface IssuedCertificate {
  trackingNumber: string;
  created: boolean;
}

function certificateCode(courseCode: string) {
  const cleaned = courseCode.toUpperCase().replace(/^PL-/, "");
  const segment = cleaned.split("-").find((part) => /^[A-Z0-9]+$/.test(part) && !/^\d+$/.test(part));
  return segment ?? "COURSE";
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
    .where(eq(certificates.enrollmentId, enrollment.id))
    .limit(1);
  if (existing) return { trackingNumber: existing.trackingNumber, created: false };

  const [course] = await db.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    summary: courses.summary,
    hasDualTrack: courses.hasDualTrack,
  }).from(courses).where(eq(courses.id, courseId)).limit(1);
  const [learner] = await db.select({
    name: user.name,
    timezone: user.timezone,
  }).from(user).where(eq(user.id, userId)).limit(1);
  if (!course || !learner) return null;

  const courseMissions = await db.select({
    id: missions.id,
    trackKey: missions.trackKey,
    isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, courseId));
  const missionById = new Map(courseMissions.map((mission) => [mission.id, mission]));
  if (course.hasDualTrack && !enrollment.selectedTrack) return null;
  const selectedTrack = course.hasDualTrack ? enrollment.selectedTrack : null;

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

  const quizModules = new Set(quizRows.map(row => row.moduleId));
  if (!quizRows.length || quizRows.length !== itemRows.filter(item => item.itemType === "quiz").length
    || classItems.some(item => !quizModules.has(item.moduleId))) return null;

  const attempts = quizRows.length
    ? await db.select({
        quizId: quizAttempts.quizId,
        scorePercent: quizAttempts.scorePercent,
      }).from(quizAttempts)
        .where(and(
          eq(quizAttempts.userId, userId), eq(quizAttempts.enrollmentId, enrollment.id), eq(quizAttempts.status, "passed"),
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
    return best !== undefined && best >= Math.max(90, quiz.passThreshold);
  });
  if (!quizzesPassed) return null;

  const quizAvgPercent = roundOne(quizRows.reduce((sum, quiz) => sum + bestScoreByQuiz.get(quiz.quizId)!, 0) / quizRows.length);

  const projects = await db.select({
    id: assignments.id, type: assignments.type, itemId: assignments.moduleItemId,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .where(and(
      eq(assignments.courseId, courseId),
      inArray(assignments.type, ["module_project", "final_capstone"]),
      inArray(moduleItems.moduleId, requiredModuleIds),
    ));
  const capstones = projects.filter(project => project.type === "final_capstone");
  if (capstones.length !== 1 || itemRows.some(item =>
    (item.itemType === "project" || item.itemType === "capstone")
    && !projects.some(project => project.itemId === item.id && project.type === (item.itemType === "project" ? "module_project" : "final_capstone"))
  )) return null;

  const reviews = await db.selectDistinctOn([assignmentSubmissions.assignmentId], {
    assignmentId: assignmentSubmissions.assignmentId,
    status: assignmentSubmissions.adminStatus,
    submissionUrl: assignmentSubmissions.submissionUrl,
    demoUrl: assignmentSubmissions.demoUrl,
  }).from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.enrollmentId, enrollment.id),
      inArray(assignmentSubmissions.assignmentId, projects.map(row => row.id)),
    ))
    .orderBy(assignmentSubmissions.assignmentId, desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id));
  if (!projects.every(project => reviews.some(row => row.assignmentId === project.id && row.status === "approved"))) return null;

  const capstoneProofUrls = [...new Set(
    reviews.filter(row => row.assignmentId === capstones[0].id).flatMap(row => [row.submissionUrl, row.demoUrl])
      .filter((url): url is string => typeof url === "string" && url.length > 0),
  )];

  const requiredItemSet = new Set(classItems.map(item => item.id));
  const trackedCompletions = progressRows.filter((progress) =>
    requiredItemSet.has(progress.moduleItemId) && progress.completedOnTime !== null);
  const onTimeRatePercent = trackedCompletions.length
    ? roundOne((trackedCompletions.filter((progress) => progress.completedOnTime).length / trackedCompletions.length) * 100)
    : 0;

  // Only the learner's own path counts, not the other track or the bonus electives.
  const totalHours = courseVideoHours(await db.select({ durationSeconds: classVideos.durationSeconds, metadata: classVideos.metadata })
    .from(classVideos).where(inArray(classVideos.moduleItemId, requiredItemIds)));

  const issuedAt = new Date();
  const timeZone = safeTimeZone(learner.timezone);
  const startDate = dateKeyInZone(enrollment.startedAt, timeZone);
  const finishedDate = dateKeyInZone(issuedAt, timeZone);
  const prefix = certificateCode(course.code);
  const year = finishedDate.slice(0, 4);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    // Anyone with a number can open its record, so the numbers must not be easy to go through one by one.
    const trackingNumber = `PLA-${year}-${prefix}-${String(randomInt(0, 1e10)).padStart(10, "0")}`;
    const sha256Hash = createHash("sha256").update(JSON.stringify({
      tracking_number: trackingNumber,
      user_id: userId,
      course_id: courseId,
      course_code: course.code,
      selected_track: selectedTrack,
      total_hours: totalHours,
      start_date: startDate,
      finished_date: finishedDate,
      quiz_avg_percent: quizAvgPercent,
      on_time_rate_percent: onTimeRatePercent,
      learner_name: learner.name,
      issued_at: issuedAt.toISOString(),
    })).digest("hex");

    try {
      const [created] = await db.transaction(async (tx) => {
        const [locked] = await tx.select({ track: enrollments.selectedTrack }).from(enrollments)
          .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.softCancelledAt))).for("update");
        if (!locked || locked.track !== enrollment.selectedTrack) return [];
        const [certificate] = await tx.insert(certificates).values({
          enrollmentId: enrollment.id,
          trackingNumber,
          userId,
          courseId,
          courseCode: course.code,
          selectedTrack,
          totalHours,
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
        }).onConflictDoNothing().returning({ trackingNumber: certificates.trackingNumber });
        if (!certificate) return [];

        await tx.update(enrollments).set({ completedAt: issuedAt }).where(and(
          eq(enrollments.id, enrollment.id),
          isNull(enrollments.completedAt),
        ));
        return [certificate];
      });
      if (created) return { trackingNumber: created.trackingNumber, created: true };
    } catch (error) {
      if (attempt === 4) throw error;
    }
    {
      const [raced] = await db.select({ trackingNumber: certificates.trackingNumber })
        .from(certificates)
        .where(eq(certificates.enrollmentId, enrollment.id))
        .limit(1);
      if (raced) return { trackingNumber: raced.trackingNumber, created: false };
    }
  }
  return null;
}
