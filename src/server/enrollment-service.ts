import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { courses, db, enrollments, moduleProgress, modules, user } from "@/db";
import type { selectedTracks } from "@/db/schema/domains";
import { courseBranchTracks, isBranchTrack } from "@/lib/tracks";
import type { WorkspaceResult } from "./workspace";

export const MAX_ACTIVE_COURSES = 3;
export type SelectedTrack = (typeof selectedTracks.enum)[number];

export function hasEnrollmentSlot(activeCount: number) {
  return activeCount < MAX_ACTIVE_COURSES;
}

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function countActiveEnrollments(userId: string, executor: Executor = db) {
  const [row] = await executor.select({ count: sql<number>`count(*)::int` }).from(enrollments)
    .where(and(eq(enrollments.userId, userId), isNull(enrollments.softCancelledAt), isNull(enrollments.completedAt)));
  return row?.count ?? 0;
}

export async function findActiveEnrollment(userId: string, courseId: string, executor: Executor = db) {
  const [row] = await executor.select({
    id: enrollments.id,
    activeItemId: enrollments.activeItemId,
    completedAt: enrollments.completedAt,
    selectedTrack: enrollments.selectedTrack,
    startedAt: enrollments.startedAt,
  }).from(enrollments).where(and(
    eq(enrollments.userId, userId),
    eq(enrollments.courseId, courseId),
    isNull(enrollments.softCancelledAt),
  )).limit(1);
  return row ?? null;
}

export type EnrollResult =
  | { status: "ok"; enrollmentId: string }
  | { status: "already_enrolled"; enrollmentId: string }
  | { status: "course_not_found" }
  | { status: "limit_reached" };

export async function enrollInCourse(userId: string, slug: string): Promise<EnrollResult> {
  return db.transaction(async (tx) => {
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    const [course] = await tx.select({ id: courses.id }).from(courses)
      .where(and(eq(courses.slug, slug), eq(courses.isPublished, true))).limit(1);
    if (!course) return { status: "course_not_found" };

    const existing = await findActiveEnrollment(userId, course.id, tx);
    if (existing) return { status: "already_enrolled", enrollmentId: existing.id };

    const activeCount = await countActiveEnrollments(userId, tx);
    if (!hasEnrollmentSlot(activeCount)) return { status: "limit_reached" };

    const [created] = await tx.insert(enrollments).values({ userId, courseId: course.id })
      .returning({ id: enrollments.id });

    // Module 1 unlocks instantly; later modules are computed on read.
    const [firstModule] = await tx.select({ id: modules.id }).from(modules)
      .where(eq(modules.courseId, course.id)).orderBy(asc(modules.orderIndex)).limit(1);
    if (firstModule) {
      await tx.insert(moduleProgress).values({
        enrollmentId: created.id,
        moduleId: firstModule.id,
        unlockedAt: new Date(),
      }).onConflictDoNothing({ target: [moduleProgress.enrollmentId, moduleProgress.moduleId] });
    }

    return { status: "ok", enrollmentId: created.id };
  });
}

export type CancelResult = { status: "ok" } | { status: "not_enrolled" };

export async function cancelEnrollment(userId: string, slug: string): Promise<CancelResult> {
  const [course] = await db.select({ id: courses.id }).from(courses).where(eq(courses.slug, slug)).limit(1);
  if (!course) return { status: "not_enrolled" };
  const [cancelled] = await db.update(enrollments).set({ softCancelledAt: new Date() })
    .where(and(
      eq(enrollments.userId, userId),
      eq(enrollments.courseId, course.id),
      isNull(enrollments.completedAt),
      isNull(enrollments.softCancelledAt),
    )).returning({ id: enrollments.id });
  return cancelled ? { status: "ok" } : { status: "not_enrolled" };
}

export type TrackResult =
  | { status: "ok" }
  | { status: "not_enrolled" }
  | { status: "no_dual_track" }
  | { status: "foundation_incomplete" }
  | { status: "invalid_track" };

export async function setSelectedTrack(userId: string, workspace: WorkspaceResult, track: unknown): Promise<TrackResult> {
  if (!isBranchTrack(track)) return { status: "invalid_track" };
  if (workspace.status !== "ok" || workspace.data.enrollment.completedAt) return { status: "not_enrolled" };
  const { course, enrollment, canSelectTrack, missions: courseMissions } = workspace.data;
  if (!course.hasDualTrack) return { status: "no_dual_track" };
  if (!courseBranchTracks(courseMissions).includes(track)) return { status: "invalid_track" };
  if (!canSelectTrack) return { status: "foundation_incomplete" };

  const [updated] = await db.update(enrollments).set({ selectedTrack: track })
    .where(and(
      eq(enrollments.id, enrollment.id),
      eq(enrollments.userId, userId),
      eq(enrollments.courseId, course.id),
      isNull(enrollments.completedAt),
      isNull(enrollments.softCancelledAt),
    )).returning({ id: enrollments.id });
  return updated ? { status: "ok" } : { status: "not_enrolled" };
}

export async function listActiveEnrollments(userId: string) {
  return db.select({
    id: enrollments.id,
    activeItemId: enrollments.activeItemId,
    completedAt: enrollments.completedAt,
    selectedTrack: enrollments.selectedTrack,
    startedAt: enrollments.startedAt,
    courseId: courses.id,
    code: courses.code,
    slug: courses.slug,
    title: courses.title,
    summary: courses.summary,
    category: courses.category,
    totalHours: courses.totalHours,
    hasDualTrack: courses.hasDualTrack,
  }).from(enrollments).innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(and(eq(enrollments.userId, userId), isNull(enrollments.softCancelledAt), isNull(enrollments.completedAt)))
    .orderBy(asc(enrollments.startedAt), asc(courses.title));
}
