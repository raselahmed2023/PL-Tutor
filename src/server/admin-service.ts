import { and, asc, count, desc, eq, inArray, isNull, max, min, or, sql } from "drizzle-orm";
import {
  assignmentSubmissions,
  assignments,
  badges,
  classVideos,
  courseRequests,
  courses,
  db,
  enrollments,
  itemProgress,
  missions,
  moduleItems,
  modules,
  notifications,
  quizAttempts,
  user,
  videoReports,
} from "@/db";
import { visibleStreak } from "./drip-engine";
import { selectNoticeRecipients, type NoticeTargetScope } from "@/lib/notice-targets";
import { courseQuality } from "./course-quality";
import { courseVideoHours } from "@/lib/course-hours";
import { REVIEW_QUEUE_LIMIT } from "@/lib/admin";
import { youtubeId } from "@/lib/studio";
import { verifyVideo } from "./youtube-sourcer";
import { assertCatalogVideoUsage, StudioError } from "./course-studio";
import { hasRegionLimits, matchesTeachingAudio } from "./video-verification";
import { validPlaylist, validTeachingLanguage } from "./course-quality";
import { inngest } from "@/inngest/client";
import { issueCertificateIfEligible } from "./certificate-service";
import { DriveReaderError } from "./drive-link-parser";
import { generateCourseFromRequest, GenerationError } from "./curriculum-engine";
import { findActiveEnrollment } from "./enrollment-service";

const REQUESTS_SHOWN = 200;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export async function listCourseRequests() {
  const rows = await db.select({
    id: courseRequests.id,
    userId: courseRequests.userId,
    title: courseRequests.title,
    category: courseRequests.category,
    inputMode: courseRequests.inputMode,
    sourceDriveUrl: courseRequests.sourceDriveUrl,
    viewPermissionConfirmed: courseRequests.viewPermissionConfirmed,
    rawOutline: courseRequests.rawOutline,
    preferredLanguage: courseRequests.preferredLanguage,
    enableDualTrack: courseRequests.enableDualTrack,
    goals: courseRequests.goals,
    status: courseRequests.status,
    createdAt: courseRequests.createdAt,
    learnerName: user.name,
    learnerEmail: user.email,
    studentCode: user.studentCode,
  }).from(courseRequests)
    .innerJoin(user, eq(user.id, courseRequests.userId))
    .orderBy(sql`${courseRequests.status} in ('pending', 'generating') desc`, desc(courseRequests.createdAt))
    .limit(REQUESTS_SHOWN);
  return rows.map((row) => ({
    id: row.id,
    user_id: row.userId,
    title: row.title,
    category: row.category,
    input_mode: row.inputMode,
    source_drive_url: row.sourceDriveUrl,
    view_permission_confirmed: row.viewPermissionConfirmed,
    raw_outline: row.rawOutline,
    preferred_language: row.preferredLanguage,
    enable_dual_track: row.enableDualTrack,
    goals: row.goals,
    status: row.status,
    created_at: row.createdAt.toISOString(),
    learner_name: row.learnerName,
    learner_email: row.learnerEmail,
    student_code: row.studentCode,
  }));
}

async function isInngestDevServerRunning() {
  const baseUrl = (process.env.INNGEST_BASE_URL
    || process.env.INNGEST_DEV_URL
    || "http://127.0.0.1:8288").replace(/\/$/, "");
  for (const path of ["/health", "/"]) {
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        method: "GET",
        signal: AbortSignal.timeout(600),
      });
      if (response.status < 500) return true;
    } catch {
      // Dev server is not listening on this path.
    }
  }
  return false;
}

/** `restart` starts a request again whose job stopped without a result. */
export async function startCourseGeneration(requestId: string, adminId?: string, restart = false) {
  const [request] = await db.select({
    id: courseRequests.id,
    status: courseRequests.status,
    title: courseRequests.title,
  }).from(courseRequests).where(eq(courseRequests.id, requestId)).limit(1);
  if (!request) return { status: "not_found" } as const;
  if (request.status === "approved") return { status: "already_approved", request } as const;

  if (request.status === "generating" && !restart) return { status:"in_progress" } as const;
  if (process.env.NODE_ENV === "production" && !process.env.INNGEST_EVENT_KEY?.trim()) {
    return { status:"failed", message:"Configure the course generation queue before starting a job." } as const;
  }
  const [claim] = await db.update(courseRequests).set({ status: "generating" }).where(and(
    eq(courseRequests.id, requestId), eq(courseRequests.status, request.status)
  )).returning({ id:courseRequests.id });
  if (!claim) return { status:"in_progress" } as const;

  const devServerRunning = process.env.NODE_ENV !== "production" && await isInngestDevServerRunning();
  const shouldQueue = devServerRunning
    || process.env.INNGEST_ENABLE_JOBS === "true"
    || (process.env.NODE_ENV === "production" && Boolean(process.env.INNGEST_EVENT_KEY));

  if (shouldQueue) {
    try {
      await inngest.send({ name: "academy/course.generate", data: { requestId, adminId } });
      return { status: "queued", request: { ...request, status: "generating" } } as const;
    } catch {
      if (process.env.NODE_ENV === "production") {
        await db.update(courseRequests).set({status:"pending"}).where(and(eq(courseRequests.id,requestId),eq(courseRequests.status,"generating")));
        return { status:"failed", message:"Course generation could not be queued. Retry the request." } as const;
      }
      console.warn("Inngest dispatch failed. Running development fallback.");
    }
  }

  try {
    const result = await generateCourseFromRequest(requestId, adminId);
    if (result.status === "not_found") return { status: "not_found" } as const;
    const [fresh] = await db.select({
      id: courseRequests.id,
      status: courseRequests.status,
      title: courseRequests.title,
    }).from(courseRequests).where(eq(courseRequests.id, requestId)).limit(1);
    return {
      status: "generated",
      request: fresh ?? { ...request, status: "approved" },
      course: result.course,
    } as const;
  } catch (error) {
    console.error("Synchronous curriculum generation failed.");
    const reason = error instanceof GenerationError || error instanceof DriveReaderError ? error.message : "The course draft could not be created.";
    return { status: "failed", message: reason + " The request is open again." } as const;
  }
}

export async function listAdminCourses() {
  const [courseRows, missionRows, moduleRows] = await Promise.all([
    db.select({
      id: courses.id,
      code: courses.code,
      slug: courses.slug,
      category: courses.category,
      title: courses.title,
      summary: courses.summary,
      language: courses.language,
      totalHours: courses.totalHours,
      hasDualTrack: courses.hasDualTrack,
      maxPlaybackSpeed: courses.maxPlaybackSpeed,
      dripHourLocal: courses.dripHourLocal,
      enabledPlugins: courses.enabledPlugins,
      roadmapMetadata: courses.roadmapMetadata,
      isPublished: courses.isPublished,
      createdAt: courses.createdAt,
    }).from(courses).orderBy(desc(courses.createdAt), asc(courses.title)),
    db.select({
      id: missions.id,
      courseId: missions.courseId,
      orderIndex: missions.orderIndex,
      title: missions.title,
      trackKey: missions.trackKey,
      isBonusReward: missions.isBonusReward,
    }).from(missions).orderBy(asc(missions.orderIndex), asc(missions.id)),
    db.select({ courseId: modules.courseId }).from(modules),
  ]);

  const missionsByCourse = new Map<string, typeof missionRows>();
  for (const mission of missionRows) {
    const list = missionsByCourse.get(mission.courseId);
    if (list) list.push(mission);
    else missionsByCourse.set(mission.courseId, [mission]);
  }
  const moduleCount = new Map<string, number>();
  for (const row of moduleRows) {
    moduleCount.set(row.courseId, (moduleCount.get(row.courseId) ?? 0) + 1);
  }

  return courseRows.map((course) => ({
    id: course.id,
    code: course.code,
    slug: course.slug,
    category: course.category,
    title: course.title,
    summary: course.summary,
    language: course.language,
    total_hours: course.totalHours,
    has_dual_track: course.hasDualTrack,
    max_playback_speed: course.maxPlaybackSpeed,
    drip_hour_local: course.dripHourLocal,
    enabled_plugins: course.enabledPlugins,
    roadmap_metadata: course.roadmapMetadata,
    is_published: course.isPublished,
    created_at: course.createdAt.toISOString(),
    modules_count: moduleCount.get(course.id) ?? 0,
    missions: (missionsByCourse.get(course.id) ?? []).map((mission) => ({
      id: mission.id,
      title: mission.title,
      order_index: mission.orderIndex,
      track_key: mission.trackKey,
      is_bonus_reward: mission.isBonusReward,
    })),
  }));
}

export type PublishCourseResult =
  | { status: "ok"; course: Awaited<ReturnType<typeof getAdminCourse>> }
  | { status: "not_found" }
  | { status: "invalid"; code: string; message: string }
  | { status: "conflict"; message: string };

async function getAdminCourse(courseId: string) {
  const [course] = await db.select({
    id: courses.id,
    code: courses.code,
    slug: courses.slug,
    category: courses.category,
    title: courses.title,
    summary: courses.summary,
    language: courses.language,
    totalHours: courses.totalHours,
    hasDualTrack: courses.hasDualTrack,
    maxPlaybackSpeed: courses.maxPlaybackSpeed,
    dripHourLocal: courses.dripHourLocal,
    enabledPlugins: courses.enabledPlugins,
    roadmapMetadata: courses.roadmapMetadata,
    isPublished: courses.isPublished,
    createdAt: courses.createdAt,
  }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!course) return null;
  const missionRows = await db.select({
    id: missions.id,
    title: missions.title,
    orderIndex: missions.orderIndex,
    trackKey: missions.trackKey,
    isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, courseId))
    .orderBy(asc(missions.orderIndex), asc(missions.id));
  return {
    id: course.id,
    code: course.code,
    slug: course.slug,
    category: course.category,
    title: course.title,
    summary: course.summary,
    language: course.language,
    total_hours: course.totalHours,
    has_dual_track: course.hasDualTrack,
    max_playback_speed: course.maxPlaybackSpeed,
    drip_hour_local: course.dripHourLocal,
    enabled_plugins: course.enabledPlugins,
    roadmap_metadata: course.roadmapMetadata,
    is_published: course.isPublished,
    created_at: course.createdAt.toISOString(),
    missions: missionRows.map((mission) => ({
      id: mission.id,
      title: mission.title,
      order_index: mission.orderIndex,
      track_key: mission.trackKey,
      is_bonus_reward: mission.isBonusReward,
    })),
  };
}

export async function publishCourse(courseId: string, body: Record<string, unknown>): Promise<PublishCourseResult> {
  const [existing] = await db.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!existing) return { status: "not_found" };
  if (typeof body.is_published !== "boolean" || typeof body.review_revision !== "string" ||
      Object.keys(body).some(key => !["is_published", "review_revision", "reviewed"].includes(key))) {
    return { status: "invalid", code: "INVALID_PUBLICATION", message: "Save draft edits first. Review the current revision before changing publication." };
  }
  const publish = body.is_published;
  const revision = body.review_revision;
  if (publish) {
    const report = await courseQuality(courseId, db);
    if (report.issues.length || report.revision !== revision || body.reviewed !== true) {
      return { status: "invalid", code: "QUALITY_REVIEW", message: report.issues[0] ?? "Confirm the latest editorial review." };
    }
    const checked = await courseQuality(courseId, db, true);
    if (checked.issues.length || checked.revision !== revision) {
      return { status: "invalid", code: "QUALITY_REVIEW", message: checked.issues[0] ?? "Materials changed. Reload the review." };
    }
  }
  const saved = await db.transaction(async tx => {
    const [course] = await tx.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)).for("update");
    if (!course) return false;
    const final = await courseQuality(courseId, tx);
    if (final.revision !== revision || (publish && final.issues.length)) return false;
    await tx.update(courses).set({
      isPublished: publish,
      ...(publish && { totalHours: courseVideoHours(final.lessons.flatMap(lesson =>
        lesson.videos.map(video => ({ durationSeconds: video.duration, metadata: video.metadata })))) }),
    }).where(eq(courses.id, courseId));
    return true;
  });
  if (!saved) return { status: "conflict", message: "The course changed since your review. Reload Course Studio." };
  return { status: "ok", course: await getAdminCourse(courseId) };
}

export async function listAdminSubmissions() {
  const rows = await db.select({
    id: assignmentSubmissions.id,
    assignmentId: assignmentSubmissions.assignmentId,
    courseId: courses.id,
    courseTitle: courses.title,
    courseSlug: courses.slug,
    itemTitle: moduleItems.title,
    assignmentType: assignments.type,
    prompt: assignments.prompt,
    rubric: assignments.rubric,
    learnerId: user.id,
    learnerName: user.name,
    learnerEmail: user.email,
    studentCode: user.studentCode,
    submissionUrl: assignmentSubmissions.submissionUrl,
    demoUrl: assignmentSubmissions.demoUrl,
    submissionContent: assignmentSubmissions.submissionContent,
    scoreOutOf_100: assignmentSubmissions.scoreOutOf_100,
    aiFeedback: assignmentSubmissions.aiFeedback,
    adminStatus: assignmentSubmissions.adminStatus,
    reviewedByAdminId: assignmentSubmissions.reviewedByAdminId,
    createdAt: assignmentSubmissions.createdAt,
  }).from(assignmentSubmissions)
    .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, assignments.courseId))
    .innerJoin(user, eq(user.id, assignmentSubmissions.userId))
    .innerJoin(enrollments, and(eq(enrollments.id, assignmentSubmissions.enrollmentId), isNull(enrollments.softCancelledAt)))
    // Waiting work comes first, the oldest at the top. The latest reviewed work follows.
    .orderBy(sql`case when ${assignmentSubmissions.adminStatus} = 'pending' then ${assignmentSubmissions.createdAt} end nulls last`,
      desc(assignmentSubmissions.createdAt))
    .limit(REVIEW_QUEUE_LIMIT);

  return rows.map((row) => ({
    id: row.id,
    assignment_id: row.assignmentId,
    course_id: row.courseId,
    course_title: row.courseTitle,
    course_slug: row.courseSlug,
    item_title: row.itemTitle,
    assignment_type: row.assignmentType,
    prompt: row.prompt,
    rubric: row.rubric,
    learner_id: row.learnerId,
    learner_name: row.learnerName,
    learner_email: row.learnerEmail,
    student_code: row.studentCode,
    submission_url: row.submissionUrl,
    demo_url: row.demoUrl,
    submission_content: row.submissionContent,
    score_out_of_100: row.scoreOutOf_100,
    ai_feedback: row.aiFeedback,
    admin_feedback: isPlainObject(row.aiFeedback) && typeof row.aiFeedback.admin_feedback === "string"
      ? row.aiFeedback.admin_feedback
      : null,
    admin_status: row.adminStatus,
    reviewed_by_admin_id: row.reviewedByAdminId,
    created_at: row.createdAt.toISOString(),
  }));
}

async function awardHandsOnBadgeIfEligible(userId: string, courseId: string, adminId: string) {
  const [course] = await db.select({ hasDualTrack: courses.hasDualTrack }).from(courses)
    .where(eq(courses.id, courseId)).limit(1);
  const enrollment = await findActiveEnrollment(userId, courseId);
  if (!enrollment) return false;
  if (course?.hasDualTrack && !enrollment.selectedTrack) return false;
  const track = course?.hasDualTrack ? enrollment.selectedTrack : null;

  const optionalRows = await db.select({
    assignmentId: assignments.id,
    missionTrack: missions.trackKey,
    isBonusMission: missions.isBonusReward,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .leftJoin(missions, eq(missions.id, modules.missionId))
    .where(and(eq(assignments.courseId, courseId), eq(assignments.type, "optional_assignment")));

  const relevant = optionalRows.filter((row) => {
    if (row.isBonusMission || row.missionTrack === "bonus") return false;
    if (!row.missionTrack || row.missionTrack === "shared") return true;
    if (!track) return true;
    return row.missionTrack === track;
  });
  if (!relevant.length) return false;

  const approvedRows = await db.selectDistinctOn([assignmentSubmissions.assignmentId], {
    assignmentId: assignmentSubmissions.assignmentId,
    status: assignmentSubmissions.adminStatus,
  })
    .from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.enrollmentId, enrollment.id),
      inArray(assignmentSubmissions.assignmentId, relevant.map((row) => row.assignmentId)),
    )).orderBy(assignmentSubmissions.assignmentId, desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id));
  const approvedIds = new Set(approvedRows.filter(row => row.status === "approved").map(row => row.assignmentId));
  if (!relevant.every((row) => approvedIds.has(row.assignmentId))) return false;

  const [awarded] = await db.insert(badges).values({
    userId,
    courseId,
    badgeType: "hands_on_experience",
    awardedByAdminId: adminId,
  }).onConflictDoNothing({
    target: [badges.userId, badges.courseId, badges.badgeType],
  }).returning({ id: badges.id });
  return Boolean(awarded);
}

export type ReviewSubmissionResult =
  | { status: "ok"; payload: Record<string, unknown> }
  | { status: "not_found" }
  | { status: "invalid"; code: string; message: string };

export async function reviewSubmission(
  submissionId: string,
  adminId: string,
  body: Record<string, unknown>,
): Promise<ReviewSubmissionResult> {
  const adminStatus = body.admin_status;
  if (adminStatus !== "approved" && adminStatus !== "revision_requested") {
    return { status: "invalid", code: "INVALID_STATUS", message: "admin_status must be approved or revision_requested." };
  }

  let score: number | null | undefined;
  if (body.score_out_of_100 !== undefined) {
    if (body.score_out_of_100 === null) {
      score = null;
    } else if (
      typeof body.score_out_of_100 !== "number"
      || !Number.isInteger(body.score_out_of_100)
      || body.score_out_of_100 < 0
      || body.score_out_of_100 > 100
    ) {
      return { status: "invalid", code: "INVALID_SCORE", message: "score_out_of_100 must be an integer from 0 to 100." };
    } else {
      score = body.score_out_of_100;
    }
  }

  let feedback: string | undefined;
  if (body.feedback !== undefined) {
    if (typeof body.feedback !== "string" || body.feedback.trim().length > 4000) {
      return { status: "invalid", code: "INVALID_FEEDBACK", message: "Feedback must be under 4000 characters." };
    }
    feedback = body.feedback.trim();
  }

  const [submission] = await db.select({
    enrollmentId: assignmentSubmissions.enrollmentId,
    id: assignmentSubmissions.id,
    userId: assignmentSubmissions.userId,
    assignmentId: assignmentSubmissions.assignmentId,
    aiFeedback: assignmentSubmissions.aiFeedback,
    adminStatus: assignmentSubmissions.adminStatus,
    scoreOutOf_100: assignmentSubmissions.scoreOutOf_100,
    courseId: assignments.courseId,
    createdAt: assignmentSubmissions.createdAt,
    submissionUrl: assignmentSubmissions.submissionUrl,
    demoUrl: assignmentSubmissions.demoUrl,
    submissionContent: assignmentSubmissions.submissionContent,
  }).from(assignmentSubmissions)
    .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
    .where(eq(assignmentSubmissions.id, submissionId)).limit(1);
  if (!submission) return { status: "not_found" };

  const enrollment = await findActiveEnrollment(submission.userId,submission.courseId);
  if (!enrollment || submission.enrollmentId !== enrollment.id || submission.adminStatus !== "pending") {
    return {status:"invalid",code:"STALE_REVIEW",message:"This submission is no longer pending in the current enrollment."};
  }
  if (adminStatus === "revision_requested" && !feedback) {
    return {status:"invalid",code:"FEEDBACK_REQUIRED",message:"Describe the changes the learner should make."};
  }
  const nextFeedback = feedback === undefined
    ? submission.aiFeedback
    : {
        ...(isPlainObject(submission.aiFeedback) ? submission.aiFeedback : {}),
        admin_feedback: feedback || null,
      };

  const [updated] = await db.transaction(async tx => {
    const [current] = await tx.select({ id: enrollments.id }).from(enrollments)
      .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.softCancelledAt))).for("update");
    if (!current) return [];
    const [latest] = await tx.select({ id: assignmentSubmissions.id }).from(assignmentSubmissions)
      .where(and(eq(assignmentSubmissions.enrollmentId, enrollment.id), eq(assignmentSubmissions.assignmentId, submission.assignmentId)))
      .orderBy(desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id)).limit(1);
    if (latest?.id !== submission.id) return [];
    return tx.update(assignmentSubmissions).set({
    adminStatus,
    scoreOutOf_100: score === undefined ? submission.scoreOutOf_100 : score,
    aiFeedback: nextFeedback,
    reviewedByAdminId: adminId,
  }).where(and(eq(assignmentSubmissions.id, submissionId),eq(assignmentSubmissions.adminStatus,"pending"))).returning({
    id: assignmentSubmissions.id,
    adminStatus: assignmentSubmissions.adminStatus,
    scoreOutOf_100: assignmentSubmissions.scoreOutOf_100,
    reviewedByAdminId: assignmentSubmissions.reviewedByAdminId,
    aiFeedback: assignmentSubmissions.aiFeedback,
  });

  });
  if (!updated) return {status:"invalid",code:"STALE_REVIEW",message:"Already reviewed."};
  let badgeAwarded = false;
  let certificateTrackingNo: string | null = null;
  let certificateCreated = false;
  if (adminStatus === "approved") {
    // The review is saved. A problem here must not look like a failed review.
    badgeAwarded = await awardHandsOnBadgeIfEligible(submission.userId, submission.courseId, adminId).catch(() => false);
    const certificate = await issueCertificateIfEligible(submission.userId, submission.courseId).catch(() => null);
    certificateTrackingNo = certificate?.trackingNumber ?? null;
    certificateCreated = certificate?.created ?? false;
  }

  return {
    status: "ok",
    payload: {
      submission: {
        id: updated.id,
        admin_status: updated.adminStatus,
        score_out_of_100: updated.scoreOutOf_100,
        reviewed_by_admin_id: updated.reviewedByAdminId,
        admin_feedback: isPlainObject(updated.aiFeedback) && typeof updated.aiFeedback.admin_feedback === "string"
          ? updated.aiFeedback.admin_feedback
          : null,
      },
      badge_awarded: badgeAwarded,
      badge_type: badgeAwarded ? "hands_on_experience" : null,
      certificate_tracking_no: certificateTrackingNo,
      certificate_created: certificateCreated,
    },
  };
}

export async function listDeadLinks() {
  const rows = await db.select({
    id: classVideos.id,
    moduleItemId: classVideos.moduleItemId,
    orderIndex: classVideos.orderIndex,
    title: classVideos.title,
    youtubeVideoId: classVideos.youtubeVideoId,
    durationSeconds: classVideos.durationSeconds,
    youtubeStatus: classVideos.youtubeStatus,
    fallbackSuggestions: classVideos.fallbackSuggestions,
    itemTitle: moduleItems.title,
    moduleTitle: modules.title,
    courseId: courses.id,
    courseTitle: courses.title,
    courseSlug: courses.slug,
  }).from(classVideos)
    .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .where(or(eq(classVideos.youtubeStatus, "broken"), sql`exists (
      select 1 from ${videoReports} where ${videoReports.classVideoId} = ${classVideos.id}
      and ${videoReports.youtubeVideoId} = ${classVideos.youtubeVideoId}
    )`))
    .orderBy(asc(courses.title), asc(modules.orderIndex), asc(moduleItems.orderIndex), asc(classVideos.orderIndex));

  return rows.map((row) => ({
    id: row.id,
    module_item_id: row.moduleItemId,
    order_index: row.orderIndex,
    title: row.title,
    youtube_video_id: row.youtubeVideoId,
    duration_seconds: row.durationSeconds,
    youtube_status: row.youtubeStatus,
    fallback_suggestions: row.fallbackSuggestions,
    item_title: row.itemTitle,
    module_title: row.moduleTitle,
    course_id: row.courseId,
    course_title: row.courseTitle,
    course_slug: row.courseSlug,
  }));
}

export type SwapDeadLinkResult =
  | { status: "ok"; video: Record<string, unknown> }
  | { status: "not_found" }
  | { status: "invalid"; message: string };

export async function swapDeadLink(body: Record<string, unknown>, adminId: string): Promise<SwapDeadLinkResult> {
  const replacement = typeof body.youtube_video_id === "string" ? youtubeId(body.youtube_video_id) : null;
  const key = typeof body.id === "string" ? body.id : null;
  if (!replacement || !key || !body.expected_id || body.reviewed !== true || replacement === body.expected_id) {
    return { status: "invalid", message: "Review the replacement and confirm a different YouTube ID." };
  }
  const [target] = await db.select({ courseId: modules.courseId }).from(classVideos)
    .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId)).where(eq(classVideos.id, key));
  if (!target) return { status: "not_found" };
  const detail = await verifyVideo(replacement);
  if (!detail) return { status: "invalid", message: "Could not verify the replacement on YouTube. The existing video is unchanged." };
  return db.transaction(async tx => {
    const [course] = await tx.select().from(courses).where(eq(courses.id, target.courseId)).for("update");
    if (!course) return { status: "not_found" };
    const review = await courseQuality(course.id, tx);
    const lesson = review.lessons.find(l => l.videos.some(v => v.key === key));
    const video = lesson?.videos.find(v => v.key === key);
    const [reported] = video && video.status !== "broken"
      ? await tx.select({ id: videoReports.id }).from(videoReports)
        .where(and(eq(videoReports.classVideoId, video.key), eq(videoReports.youtubeVideoId, video.id))).limit(1)
      : [];
    if (!lesson || !video || video.id !== body.expected_id ||
        (video.status !== "broken" && !reported)) {
      return { status: "invalid", message: "This link changed or is no longer marked for review. Refresh the queue." };
    }
    const duration = lesson.videos.reduce((sum, v) => sum + (v.key === key ? detail.durationSeconds :
      Number(v.metadata?.endSeconds ?? v.duration) - Number(v.metadata?.startSeconds ?? 0)), 0);
    if (!validPlaylist(lesson.minutes, duration, lesson.videos.length, lesson.type === "conceptual_session") ||
        !validTeachingLanguage(course.code, detail.language) || !detail.languageConfirmed ||
        !matchesTeachingAudio(detail.defaultAudioLanguage, detail.language) || hasRegionLimits(detail.regionRestriction)) {
      return { status: "invalid", message: "Duration, availability or teaching language needs review. Check the replacement in Course Studio." };
    }
    try {
      await assertCatalogVideoUsage(tx, { videoId: replacement, itemId: lesson.id, key: video.key,
        start: 0, end: detail.durationSeconds });
    } catch (error) {
      if (error instanceof StudioError) return { status:"invalid", message:error.message };
      throw error;
    }
    const replacedAt = new Date().toISOString();
    const [updated] = await tx.update(classVideos).set({
      youtubeVideoId: replacement, youtubeStatus: "active", title: detail.title, durationSeconds: detail.durationSeconds,
      metadata: { ...detail, replacedAt, approvedAt: replacedAt, approvedBy: adminId }, fallbackSuggestions: [],
    }).where(and(eq(classVideos.id, video.key), eq(classVideos.youtubeVideoId, video.id))).returning({ id: classVideos.id });
    if (!updated) return { status: "invalid", message: "The video changed during verification. Refresh the queue." };
    const videos = await tx.select({ durationSeconds: classVideos.durationSeconds, metadata: classVideos.metadata }).from(classVideos)
      .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId)).where(eq(modules.courseId, course.id));
    await tx.update(courses).set({ totalHours: courseVideoHours(videos) }).where(eq(courses.id, course.id));
    return { status: "ok", video: { id: video.key, module_item_id: lesson.id, title: detail.title,
      youtube_video_id: replacement, youtube_status: "active" } };
  });
}

const RETENTION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type AdminStudentStatus = "active" | "running" | "fall" | "backToCourse" | "completed";

export interface AdminStudentCourseRow {
  student_code: string;
  name: string;
  email: string;
  status: AdminStudentStatus;
  lastActiveAt: string | null;
  progressPercent: number;
  currentStreak: number;
  selectedTrack: string | null;
  user_id: string;
  course_id: string;
  isActive: boolean;
  isRunning: boolean;
  isFall: boolean;
  isBackToCourse: boolean;
  isCompleted: boolean;
  fullAccess: boolean;
}

export interface AdminCourseStudentBreakdown {
  courseId: string;
  id: string;
  code: string;
  slug: string;
  title: string;
  category: string;
  isPublished: boolean;
  totalEnrolled: number;
  running: number;
  active: number;
  fall: number;
  backToCourse: number;
  completed: number;
  averageCompletionPercent: number;
  students: AdminStudentCourseRow[];
}

export interface AdminStudentMetrics {
  active: number;
  running: number;
  fall: number;
  backToCourse: number;
  totalLearners: number;
  totalEnrollments: number;
}

export interface AdminStudentAnalytics {
  metrics: AdminStudentMetrics;
  active: number;
  running: number;
  fall: number;
  backToCourse: number;
  totalLearners: number;
  totalEnrollments: number;
  courses: AdminCourseStudentBreakdown[];
}

interface EnrollmentAnalysis {
  row: {
    id: string;
    userId: string;
    courseId: string;
    selectedTrack: string | null;
    startedAt: Date;
    completedAt: Date | null;
    softCancelledAt: Date | null;
    fullAccessAt: Date | null;
    name: string;
    email: string;
    studentCode: string;
    currentStreak: number;
    lastStreakDate: string | null;
    timezone: string;
  };
  timestamps: number[];
  lastTs: number | null;
  running: boolean;
  active: boolean;
  fall: boolean;
  backToCourse: boolean;
  completed: boolean;
}

function matchesStudentFilter(student: AdminStudentCourseRow, status: string) {
  const normalized = status.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (!normalized || normalized === "all") return true;
  if (normalized === "active") return student.isActive;
  if (normalized === "running") return student.isRunning;
  if (normalized === "fall") return student.isFall;
  if (normalized === "backtocourse") return student.isBackToCourse;
  if (normalized === "completed") return student.isCompleted;
  return true;
}

/** Finished and required lessons per enrollment, split by track. Work counts once it is approved, a quiz once it is passed. */
async function progressByEnrollment() {
  const { rows } = await db.execute<{ enrollment_id: string; track: string; total: number; done: number }>(sql`
    select e.id as enrollment_id, coalesce(s.track_key, 'shared') as track, count(*)::int as total,
      count(*) filter (where case
        when a.id is not null then latest.admin_status = 'approved'
        when i.item_type = 'quiz' then mp.quiz_passed_at is not null
        else p.is_completed end)::int as done
    from enrollments e
    join "user" u on u.id = e.user_id and u.role = 'learner'
    join modules m on m.course_id = e.course_id
    join module_items i on i.module_id = m.id
    left join missions s on s.id = m.mission_id
    left join assignments a on a.module_item_id = i.id
    left join item_progress p on p.enrollment_id = e.id and p.module_item_id = i.id
    left join module_progress mp on mp.enrollment_id = e.id and mp.module_id = m.id
    left join (select distinct on (enrollment_id, assignment_id) enrollment_id, assignment_id, admin_status
      from assignment_submissions order by enrollment_id, assignment_id, created_at desc, id desc) latest
      on latest.enrollment_id = e.id and latest.assignment_id = a.id
    where not coalesce(s.is_bonus_reward, false) and coalesce(s.track_key, 'shared') <> 'bonus'
    group by e.id, coalesce(s.track_key, 'shared')`);
  const byEnrollment = new Map<string, typeof rows>();
  for (const row of rows) byEnrollment.set(row.enrollment_id, [...(byEnrollment.get(row.enrollment_id) ?? []), row]);
  return byEnrollment;
}

export async function getAdminStudentAnalytics(options: {
  course?: string | null;
  status?: string | null;
} = {}): Promise<AdminStudentAnalytics> {
  const now = Date.now();

  const publishedCourses = await db.select({
    id: courses.id,
    code: courses.code,
    slug: courses.slug,
    title: courses.title,
    category: courses.category,
    hasDualTrack: courses.hasDualTrack,
  }).from(courses)
    .where(eq(courses.isPublished, true))
    .orderBy(asc(courses.title), asc(courses.code));
  const publishedCourseIds = new Set(publishedCourses.map((course) => course.id));

  const enrollmentRows = await db.select({
    id: enrollments.id,
    userId: enrollments.userId,
    courseId: enrollments.courseId,
    selectedTrack: enrollments.selectedTrack,
    startedAt: enrollments.startedAt,
    completedAt: enrollments.completedAt,
    softCancelledAt: enrollments.softCancelledAt,
    fullAccessAt: enrollments.fullAccessAt,
    name: user.name,
    email: user.email,
    studentCode: user.studentCode,
    currentStreak: user.currentStreak,
    lastStreakDate: user.lastStreakDate,
    timezone: user.timezone,
  }).from(enrollments)
    .innerJoin(user, eq(user.id, enrollments.userId))
    .where(eq(user.role, "learner"));

  // The first and last activity of each day is enough to see gaps of a week, and keeps these lists short.
  const [progressDays, quizDays, submissionDays, progress] = await Promise.all([
    db.select({ enrollmentId: itemProgress.enrollmentId, first: min(itemProgress.updatedAt), last: max(itemProgress.updatedAt) })
      .from(itemProgress).groupBy(itemProgress.enrollmentId, sql`date_trunc('day', ${itemProgress.updatedAt})`),
    db.select({ enrollmentId: quizAttempts.enrollmentId, first: min(quizAttempts.startedAt), last: max(quizAttempts.startedAt) })
      .from(quizAttempts).groupBy(quizAttempts.enrollmentId, sql`date_trunc('day', ${quizAttempts.startedAt})`),
    db.select({ enrollmentId: assignmentSubmissions.enrollmentId, first: min(assignmentSubmissions.createdAt), last: max(assignmentSubmissions.createdAt) })
      .from(assignmentSubmissions).groupBy(assignmentSubmissions.enrollmentId, sql`date_trunc('day', ${assignmentSubmissions.createdAt})`),
    progressByEnrollment(),
  ]);

  const eventsByEnrollment = new Map<string, number[]>();
  for (const { enrollmentId, first, last } of [...progressDays, ...quizDays, ...submissionDays]) {
    if (!enrollmentId || !first || !last) continue;
    const events = eventsByEnrollment.get(enrollmentId) ?? [];
    events.push(first.getTime(), last.getTime());
    eventsByEnrollment.set(enrollmentId, events);
  }

  const enrollmentsByUserCourse = new Map<string, typeof enrollmentRows>();
  for (const row of enrollmentRows) {
    const key = `${row.userId}:${row.courseId}`;
    const existing = enrollmentsByUserCourse.get(key);
    if (existing) existing.push(row);
    else enrollmentsByUserCourse.set(key, [row]);
  }
  for (const list of enrollmentsByUserCourse.values()) {
    list.sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime() || a.id.localeCompare(b.id));
  }

  const reEnrolledIds = new Set<string>();
  for (const list of enrollmentsByUserCourse.values()) {
    let seenCancelled = false;
    for (const row of list) {
      if (!row.softCancelledAt && seenCancelled) reEnrolledIds.add(row.id);
      if (row.softCancelledAt) seenCancelled = true;
    }
  }

  const analyses: EnrollmentAnalysis[] = [];
  for (const row of enrollmentRows) {
    const timestamps = [...new Set(eventsByEnrollment.get(row.id) ?? [])].sort((a, b) => a - b);
    const lastTs = timestamps.length ? timestamps[timestamps.length - 1] : null;
    const startedTs = row.startedAt.getTime();
    const cancelled = row.softCancelledAt !== null;
    const completed = row.completedAt !== null;
    const running = !cancelled && !completed;
    const active = running && lastTs !== null && now - lastTs <= RETENTION_WINDOW_MS;
    const inactivityReference = lastTs ?? startedTs;
    const stale = running && now - inactivityReference > RETENTION_WINDOW_MS;
    const fall = cancelled || stale;

    let resumedAfterGap = false;
    if (lastTs !== null && now - lastTs <= RETENTION_WINDOW_MS) {
      const recentTimes = timestamps.filter((timestamp) => now - timestamp <= RETENTION_WINDOW_MS);
      if (recentTimes.length) {
        const firstRecent = recentTimes[0];
        let previous: number | null = null;
        for (const timestamp of timestamps) {
          if (timestamp < firstRecent) previous = timestamp;
          else break;
        }
        if (previous !== null && firstRecent - previous > RETENTION_WINDOW_MS) resumedAfterGap = true;
      }
    }

    analyses.push({
      row,
      timestamps,
      lastTs,
      running,
      active,
      fall,
      backToCourse: reEnrolledIds.has(row.id) || resumedAfterGap,
      completed,
    });
  }

  const activeUsers = new Set<string>();
  const fallUsers = new Set<string>();
  const backUsers = new Set<string>();
  const allUsers = new Set<string>();
  let runningEnrollments = 0;
  for (const analysis of analyses) {
    allUsers.add(analysis.row.userId);
    if (analysis.active) activeUsers.add(analysis.row.userId);
    if (analysis.running) runningEnrollments += 1;
    if (analysis.fall) fallUsers.add(analysis.row.userId);
    if (analysis.backToCourse) backUsers.add(analysis.row.userId);
  }

  const analysesByCourseUser = new Map<string, Map<string, EnrollmentAnalysis[]>>();
  for (const analysis of analyses) {
    if (!publishedCourseIds.has(analysis.row.courseId)) continue;
    let userMap = analysesByCourseUser.get(analysis.row.courseId);
    if (!userMap) {
      userMap = new Map();
      analysesByCourseUser.set(analysis.row.courseId, userMap);
    }
    const list = userMap.get(analysis.row.userId);
    if (list) list.push(analysis);
    else userMap.set(analysis.row.userId, [analysis]);
  }

  const courseBreakdowns: AdminCourseStudentBreakdown[] = publishedCourses.map((course) => {
    const userMap = analysesByCourseUser.get(course.id) ?? new Map<string, EnrollmentAnalysis[]>();
    const students: AdminStudentCourseRow[] = [];

    for (const [userId, userAnalyses] of userMap) {
      const sorted = userAnalyses.slice().sort((a, b) =>
        a.row.startedAt.getTime() - b.row.startedAt.getTime() || a.row.id.localeCompare(b.row.id));
      const primary = sorted.find((analysis) => analysis.running)
        ?? sorted.find((analysis) => analysis.completed)
        ?? sorted[sorted.length - 1];
      if (!primary) continue;

      const isActive = userAnalyses.some((analysis) => analysis.active);
      const isRunning = userAnalyses.some((analysis) => analysis.running);
      const isFall = userAnalyses.some((analysis) => analysis.fall);
      const isBackToCourse = userAnalyses.some((analysis) => analysis.backToCourse);
      const isCompleted = userAnalyses.some((analysis) => analysis.completed);
      // The learner's own path: the shared lessons and the chosen track. Before the choice, the longer track counts.
      const parts = progress.get(primary.row.id) ?? [];
      const track = course.hasDualTrack ? parts.filter((part) => part.track !== "shared")
        .sort((a, b) => Number(b.track === primary.row.selectedTrack) - Number(a.track === primary.row.selectedTrack) || b.total - a.total)[0] : null;
      const path = [...parts.filter((part) => part.track === "shared"), ...(track ? [track] : [])];
      const requiredItems = path.reduce((sum, part) => sum + part.total, 0);
      const progressPercent = primary.completed ? 100
        : requiredItems ? Math.round((path.reduce((sum, part) => sum + part.done, 0) / requiredItems) * 100) : 0;
      const latestActivity = userAnalyses.reduce<number | null>((latest, analysis) => {
        if (analysis.lastTs === null) return latest;
        return latest === null || analysis.lastTs > latest ? analysis.lastTs : latest;
      }, null);
      const status: AdminStudentStatus = primary.completed
        ? "completed"
        : primary.backToCourse
          ? "backToCourse"
          : primary.active
            ? "active"
            : primary.fall
              ? "fall"
              : primary.running
                ? "running"
                : "fall";

      students.push({
        student_code: primary.row.studentCode,
        name: primary.row.name,
        email: primary.row.email,
        status,
        lastActiveAt: latestActivity !== null ? new Date(latestActivity).toISOString() : null,
        progressPercent,
        currentStreak: visibleStreak(primary.row.currentStreak, primary.row.lastStreakDate, primary.row.timezone),
        selectedTrack: primary.row.selectedTrack,
        user_id: userId,
        course_id: course.id,
        isActive,
        isRunning,
        isFall,
        isBackToCourse,
        isCompleted,
        fullAccess: userAnalyses.some((analysis) => !analysis.row.softCancelledAt && analysis.row.fullAccessAt !== null),
      });
    }

    students.sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
    const totalEnrolled = students.length;

    return {
      courseId: course.id,
      id: course.id,
      code: course.code,
      slug: course.slug,
      title: course.title,
      category: course.category,
      isPublished: true,
      totalEnrolled,
      running: students.filter((student) => student.isRunning).length,
      active: students.filter((student) => student.isActive).length,
      fall: students.filter((student) => student.isFall).length,
      backToCourse: students.filter((student) => student.isBackToCourse).length,
      completed: students.filter((student) => student.isCompleted).length,
      averageCompletionPercent: totalEnrolled
        ? Math.round((students.reduce((sum, student) => sum + student.progressPercent, 0) / totalEnrolled) * 10) / 10
        : 0,
      students,
    };
  });

  let filteredCourses = courseBreakdowns;
  if (options.course) {
    const target = options.course.trim().toLowerCase();
    filteredCourses = filteredCourses.filter((course) =>
      course.courseId.toLowerCase() === target
      || course.code.toLowerCase() === target
      || course.slug.toLowerCase() === target);
  }
  if (options.status) {
    const statusFilter = options.status;
    filteredCourses = filteredCourses.map((course) => ({
      ...course,
      students: course.students.filter((student) => matchesStudentFilter(student, statusFilter)),
    }));
  }

  const metrics: AdminStudentMetrics = {
    active: activeUsers.size,
    running: runningEnrollments,
    fall: fallUsers.size,
    backToCourse: backUsers.size,
    totalLearners: allUsers.size,
    totalEnrollments: enrollmentRows.length,
  };

  return {
    metrics,
    active: metrics.active,
    running: metrics.running,
    fall: metrics.fall,
    backToCourse: metrics.backToCourse,
    totalLearners: metrics.totalLearners,
    totalEnrollments: metrics.totalEnrollments,
    courses: filteredCourses,
  };
}

export { selectNoticeRecipients, type NoticeTargetScope } from "@/lib/notice-targets";

export interface AdminSentNoticeSummary {
  id: string;
  course_id: string | null;
  course_title: string | null;
  course_code: string | null;
  title: string;
  message: string;
  target_scope: NoticeTargetScope;
  recipient_count: number;
  created_at: string;
}

export type SendAdminNoticeResult =
  | { status: "ok"; sent_count: number; course_id: string; course_title: string; target: NoticeTargetScope }
  | { status: "course_not_found" }
  | { status: "no_recipients"; message: string };

export async function sendAdminNotice(
  adminId: string,
  input: {
    course_id: string;
    target: NoticeTargetScope;
    student_id?: string;
    title: string;
    message: string;
  },
): Promise<SendAdminNoticeResult> {
  const [course] = await db.select({
    id: courses.id,
    title: courses.title,
  }).from(courses).where(eq(courses.id, input.course_id)).limit(1);
  if (!course) return { status: "course_not_found" };

  const analytics = await getAdminStudentAnalytics({ course: course.id });
  const breakdown = analytics.courses.find((entry) => entry.courseId === course.id);
  const recipientIds = [...new Set(selectNoticeRecipients(breakdown?.students ?? [], input.target, input.student_id))];

  if (!recipientIds.length) {
    const emptyMsg = input.target === "specific_student"
      ? "The selected student does not have an active or completed enrollment in this course."
      : input.target === "course_inactive"
        ? "There are currently no inactive students in this course."
        : "There are no enrolled students in this course yet.";
    return { status: "no_recipients", message: emptyMsg };
  }

  const createdAt = new Date();
  await db.insert(notifications).values(
    recipientIds.map((userId) => ({
      userId,
      courseId: course.id,
      sentByAdminId: adminId,
      title: input.title,
      message: input.message,
      targetScope: input.target,
      createdAt,
    })),
  );

  return {
    status: "ok",
    sent_count: recipientIds.length,
    course_id: course.id,
    course_title: course.title,
    target: input.target,
  };
}

export async function listAdminNotices(limit = 40): Promise<AdminSentNoticeSummary[]> {
  // Every copy of one notice carries the same time.
  const rows = await db.select({
    id: min(notifications.id),
    courseId: notifications.courseId,
    courseTitle: courses.title,
    courseCode: courses.code,
    title: notifications.title,
    message: notifications.message,
    targetScope: notifications.targetScope,
    createdAt: notifications.createdAt,
    recipients: count(),
  }).from(notifications)
    .leftJoin(courses, eq(courses.id, notifications.courseId))
    .groupBy(notifications.courseId, courses.title, courses.code, notifications.title, notifications.message,
      notifications.targetScope, notifications.createdAt)
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id ?? "",
    course_id: row.courseId,
    course_title: row.courseTitle,
    course_code: row.courseCode,
    title: row.title,
    message: row.message,
    target_scope: row.targetScope,
    recipient_count: row.recipients,
    created_at: row.createdAt.toISOString(),
  }));
}
