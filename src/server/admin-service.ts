import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  assignmentSubmissions,
  assignments,
  badges,
  classVideos,
  courseRequests,
  courses,
  db,
  missions,
  moduleItems,
  modules,
  user,
} from "@/db";
import { missionTracks } from "@/db/schema/domains";
import { inngest } from "@/inngest/client";
import { ALLOWED_PLUGINS, type AllowedPlugin } from "@/lib/admin";
import { issueCertificateIfEligible } from "./certificate-service";
import { generateCourseFromRequest } from "./curriculum-engine";
import { findActiveEnrollment } from "./enrollment-service";

type MissionTrack = (typeof missionTracks.enum)[number];

interface MissionUpdate {
  id?: string;
  title?: string;
  trackKey?: MissionTrack;
  isBonusReward?: boolean;
  orderIndex?: number;
}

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
    .orderBy(desc(courseRequests.createdAt));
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

export async function startCourseGeneration(requestId: string, adminId?: string) {
  const [request] = await db.select({
    id: courseRequests.id,
    status: courseRequests.status,
    title: courseRequests.title,
  }).from(courseRequests).where(eq(courseRequests.id, requestId)).limit(1);
  if (!request) return { status: "not_found" } as const;
  if (request.status === "approved") return { status: "already_approved", request } as const;

  if (request.status !== "generating") {
    await db.update(courseRequests).set({ status: "generating" }).where(eq(courseRequests.id, requestId));
  }

  const devServerRunning = await isInngestDevServerRunning();
  const shouldQueue = devServerRunning
    || process.env.INNGEST_ENABLE_JOBS === "true"
    || (process.env.NODE_ENV === "production" && Boolean(process.env.INNGEST_EVENT_KEY));

  if (shouldQueue) {
    try {
      await inngest.send({ name: "academy/course.generate", data: { requestId, adminId } });
      return { status: "queued", request: { ...request, status: "generating" } } as const;
    } catch (error) {
      console.error("Inngest event dispatch failed; running synchronous fallback.", requestId, error);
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
    console.error("Synchronous curriculum generation failed.", requestId, error);
    return {
      status: "failed",
      message: error instanceof Error ? error.message : "Course generation failed.",
    } as const;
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

function parseMissionUpdates(value: unknown):
  | { ok: true; missions: MissionUpdate[] }
  | { ok: false; message: string } {
  if (!Array.isArray(value)) return { ok: false, message: "missions must be an array." };
  const updates: MissionUpdate[] = [];
  for (const raw of value) {
    if (!isPlainObject(raw)) return { ok: false, message: "Each mission must be an object." };
    const update: MissionUpdate = {};
    if (raw.id !== undefined) {
      if (typeof raw.id !== "string" || !raw.id.trim()) return { ok: false, message: "Mission id is invalid." };
      update.id = raw.id;
    }
    if (raw.title !== undefined) {
      if (typeof raw.title !== "string" || !raw.title.trim() || raw.title.trim().length > 200) {
        return { ok: false, message: "Mission title is invalid." };
      }
      update.title = raw.title.trim();
    }
    if (raw.track_key !== undefined) {
      const track = missionTracks.enum.find((value) => value === raw.track_key);
      if (!track) return { ok: false, message: "Mission track_key must be shared, industry, thesis or bonus." };
      update.trackKey = track;
    }
    if (raw.is_bonus_reward !== undefined) {
      if (typeof raw.is_bonus_reward !== "boolean") return { ok: false, message: "is_bonus_reward must be a boolean." };
      update.isBonusReward = raw.is_bonus_reward;
    }
    if (raw.order_index !== undefined) {
      if (typeof raw.order_index !== "number" || !Number.isInteger(raw.order_index) || raw.order_index < 0) {
        return { ok: false, message: "order_index must be a non-negative integer." };
      }
      update.orderIndex = raw.order_index;
    }
    if (!update.id && !update.title) return { ok: false, message: "New missions require a title." };
    if (update.id && Object.keys(update).length === 1) {
      return { ok: false, message: "Mission updates must change at least one field." };
    }
    updates.push(update);
  }
  return { ok: true, missions: updates };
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

  const updates: Partial<typeof courses.$inferInsert> = {};
  updates.isPublished = typeof body.is_published === "boolean" ? body.is_published : true;

  if (body.enabled_plugins !== undefined) {
    if (!Array.isArray(body.enabled_plugins)) {
      return { status: "invalid", code: "INVALID_PLUGINS", message: "enabled_plugins must be an array." };
    }
    const plugins: string[] = [];
    for (const plugin of body.enabled_plugins) {
      if (typeof plugin !== "string" || !ALLOWED_PLUGINS.includes(plugin as AllowedPlugin)) {
        return { status: "invalid", code: "INVALID_PLUGINS", message: "Choose from the supported opt-in plugins." };
      }
      if (!plugins.includes(plugin)) plugins.push(plugin);
    }
    updates.enabledPlugins = plugins;
  }

  if (body.max_playback_speed !== undefined) {
    const speed = typeof body.max_playback_speed === "number" ? body.max_playback_speed : Number(body.max_playback_speed);
    if (speed !== 2 && speed !== 2.5) {
      return { status: "invalid", code: "INVALID_SPEED", message: "max_playback_speed must be 2.0 or 2.5." };
    }
    updates.maxPlaybackSpeed = speed;
  }

  if (body.has_dual_track !== undefined) {
    if (typeof body.has_dual_track !== "boolean") {
      return { status: "invalid", code: "INVALID_DUAL_TRACK", message: "has_dual_track must be a boolean." };
    }
    updates.hasDualTrack = body.has_dual_track;
  }

  let missionUpdates: MissionUpdate[] | null = null;
  if (body.missions !== undefined) {
    const parsed = parseMissionUpdates(body.missions);
    if (!parsed.ok) return { status: "invalid", code: "INVALID_MISSIONS", message: parsed.message };
    missionUpdates = parsed.missions;
  }

  if (missionUpdates && missionUpdates.length) {
    const existingMissions = await db.select({ id: missions.id }).from(missions)
      .where(eq(missions.courseId, courseId));
    const missionIds = new Set(existingMissions.map((mission) => mission.id));
    for (const update of missionUpdates) {
      if (update.id && !missionIds.has(update.id)) {
        return { status: "invalid", code: "MISSION_NOT_FOUND", message: "A mission does not belong to this course." };
      }
    }
  }

  try {
    await db.transaction(async (tx) => {
      await tx.update(courses).set(updates).where(eq(courses.id, courseId));

      if (missionUpdates?.length) {
        const [maxRow] = await tx.select({
          max: sql<number>`coalesce(max(${missions.orderIndex}), 0)::int`,
        }).from(missions).where(eq(missions.courseId, courseId));
        let nextIndex = (maxRow?.max ?? 0) + 1;

        for (const update of missionUpdates) {
          if (update.id) {
            const set: Partial<typeof missions.$inferInsert> = {};
            if (update.title !== undefined) set.title = update.title;
            if (update.trackKey !== undefined) set.trackKey = update.trackKey;
            if (update.isBonusReward !== undefined) set.isBonusReward = update.isBonusReward;
            if (update.orderIndex !== undefined) set.orderIndex = update.orderIndex;
            if (Object.keys(set).length) {
              await tx.update(missions).set(set)
                .where(and(eq(missions.id, update.id), eq(missions.courseId, courseId)));
            }
          } else if (update.title) {
            const orderIndex = update.orderIndex ?? nextIndex;
            await tx.insert(missions).values({
              courseId,
              title: update.title,
              trackKey: update.trackKey ?? "shared",
              isBonusReward: update.isBonusReward ?? false,
              orderIndex,
            });
            nextIndex = Math.max(nextIndex, orderIndex + 1);
          }
        }
      }
    });
  } catch {
    return {
      status: "conflict",
      message: "That mission ordering conflicts with another mission in this course.",
    };
  }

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
    .orderBy(sql`case when ${assignmentSubmissions.adminStatus} = 'pending' then 0 else 1 end`, desc(assignmentSubmissions.createdAt));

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
  const track = course?.hasDualTrack ? enrollment?.selectedTrack ?? "industry" : null;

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

  const approvedRows = await db.selectDistinct({ assignmentId: assignmentSubmissions.assignmentId })
    .from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.userId, userId),
      inArray(assignmentSubmissions.assignmentId, relevant.map((row) => row.assignmentId)),
      eq(assignmentSubmissions.adminStatus, "approved"),
    ));
  const approvedIds = new Set(approvedRows.map((row) => row.assignmentId));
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

  const nextFeedback = feedback === undefined
    ? submission.aiFeedback
    : {
        ...(isPlainObject(submission.aiFeedback) ? submission.aiFeedback : {}),
        admin_feedback: feedback || null,
      };

  const [updated] = await db.update(assignmentSubmissions).set({
    adminStatus,
    scoreOutOf_100: score === undefined ? submission.scoreOutOf_100 : score,
    aiFeedback: nextFeedback,
    reviewedByAdminId: adminId,
  }).where(eq(assignmentSubmissions.id, submissionId)).returning({
    id: assignmentSubmissions.id,
    adminStatus: assignmentSubmissions.adminStatus,
    scoreOutOf_100: assignmentSubmissions.scoreOutOf_100,
    reviewedByAdminId: assignmentSubmissions.reviewedByAdminId,
    aiFeedback: assignmentSubmissions.aiFeedback,
  });

  let badgeAwarded = false;
  let certificateTrackingNo: string | null = null;
  let certificateCreated = false;
  if (adminStatus === "approved") {
    badgeAwarded = await awardHandsOnBadgeIfEligible(submission.userId, submission.courseId, adminId);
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
    .where(eq(classVideos.youtubeStatus, "broken"))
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

export async function swapDeadLink(body: Record<string, unknown>): Promise<SwapDeadLinkResult> {
  const rawVideoId = [body.id, body.video_id, body.videoId]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? null;
  const videoId = rawVideoId?.trim() ?? null;
  const replacement = [body.youtube_video_id, body.replacement_video_id, body.new_video_id, body.replacement]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const youtubeVideoId = replacement?.trim() ?? "";
  if (!videoId) return { status: "invalid", message: "Choose a video to replace." };
  if (!/^[A-Za-z0-9_-]{5,32}$/.test(youtubeVideoId)) {
    return { status: "invalid", message: "Enter a valid YouTube video id." };
  }

  const [updated] = await db.update(classVideos).set({
    youtubeVideoId,
    youtubeStatus: "active",
  }).where(eq(classVideos.id, videoId)).returning({
    id: classVideos.id,
    moduleItemId: classVideos.moduleItemId,
    youtubeVideoId: classVideos.youtubeVideoId,
    youtubeStatus: classVideos.youtubeStatus,
    title: classVideos.title,
  });
  if (!updated) return { status: "not_found" };

  return {
    status: "ok",
    video: {
      id: updated.id,
      module_item_id: updated.moduleItemId,
      title: updated.title,
      youtube_video_id: updated.youtubeVideoId,
      youtube_status: updated.youtubeStatus,
    },
  };
}
