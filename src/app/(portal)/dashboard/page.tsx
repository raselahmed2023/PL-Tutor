import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DashboardClient, type DashboardBadge, type DashboardCertificate, type DashboardCourseCard, type DashboardData } from "@/components/dashboard/DashboardClient";
import { badges, certificates, courses, db, enrollments, user } from "@/db";
import { safeTimeZone, visibleStreak } from "@/server/drip-engine";
import { issueCertificateIfEligible } from "@/server/certificate-service";
import { hasFullAccess, listEnrollments, MAX_ACTIVE_COURSES } from "@/server/enrollment-service";
import { getSession } from "@/server/auth-guards";
import { countsForProgress, interleaveCurriculumItems, nextStep } from "@/lib/curriculum";
import { privatePageMetadata } from "@/lib/site";
import { getWorkspace, type WorkspaceData, type WorkspaceModule } from "@/server/workspace";

export const metadata = privatePageMetadata("Dashboard");

function isItemDone(item: WorkspaceModule["items"][number], moduleQuizPassed: boolean) {
  if (item.assignment) return item.submission?.adminStatus === "approved";
  return item.quiz ? moduleQuizPassed : !!item.progress?.isCompleted;
}

function summarizeCourse(
  enrollment: { courseId: string; slug: string; code: string; title: string; category: string; totalHours: number; activeItemId: string | null },
  workspace: WorkspaceData | null,
  certificateTrackingNo: string | null,
  fullAccess: boolean,
): DashboardCourseCard {
  const coreModules = (workspace?.modules ?? []).filter((mod) => !mod.isBonusReward);
  let totalItems = workspace?.later.items ?? 0;
  let completedItems = 0;
  let modulesCompleted = 0;
  for (const mod of coreModules) {
    const required = mod.items.filter(countsForProgress);
    const done = required.filter((item) => isItemDone(item, mod.quizPassed)).length;
    totalItems += required.length;
    completedItems += done;
    if (required.length > 0 && done === required.length) modulesCompleted += 1;
  }
  const homework = coreModules.flatMap((mod) => mod.items).filter((item) => !countsForProgress(item));
  const allItems = coreModules.flatMap((mod) => interleaveCurriculumItems(mod.items).map((item) => ({ item, mod })));
  const finished = new Set(allItems.filter(({ item, mod }) => isItemDone(item, mod.quizPassed) || item.submission?.adminStatus === "pending").map(({ item }) => item.id));
  const currentStep = nextStep(allItems.map(({ item }) => item).filter((item) => item.unlocked), enrollment.activeItemId, (item) => finished.has(item.id));
  const nextLockedClass = allItems.find(({ item, mod }) =>
    (item.itemType === "class" || item.itemType === "conceptual_session")
    && !item.unlocked
    && !isItemDone(item, mod.quizPassed));
  const nextUnlockAt = nextLockedClass && !nextLockedClass.item.lockReason
    ? nextLockedClass.item.unlockAt
    : null;

  return {
    courseId: enrollment.courseId,
    slug: enrollment.slug,
    code: enrollment.code,
    title: enrollment.title,
    category: enrollment.category,
    totalHours: enrollment.totalHours,
    percent: totalItems ? Math.round((completedItems / totalItems) * 100) : 0,
    completedItems,
    totalItems,
    homeworkHandedIn: homework.filter((item) => item.submission).length,
    homeworkTotal: homework.length + (workspace?.later.homework ?? 0),
    modulesCompleted,
    modulesTotal: coreModules.length + (workspace?.later.modules ?? 0),
    available: !!workspace,
    needsTrack: !!workspace?.needsTrackSelection,
    currentStepTitle: currentStep?.title ?? null,
    currentStepId: currentStep?.id ?? null,
    nextUnlockAt,
    nextAfterRest: !!nextLockedClass?.item.afterRest,
    nextUnlockTitle: nextLockedClass?.item.title ?? null,
    nextLockReason: nextLockedClass?.item.lockReason ?? null,
    certificateTrackingNo,
    fullAccess,
  };
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const session = await getSession();
  if (!session) redirect("/login");
  const params = await searchParams;
  const initialTab = typeof params.tab === "string" ? params.tab : undefined;

  const [profile] = await db.select({
    name: user.name,
    email: user.email,
    studentCode: user.studentCode,
    gemsBalance: user.gemsBalance,
    currentStreak: user.currentStreak,
    lastStreakDate: user.lastStreakDate,
    longestStreak: user.longestStreak,
    timezone: user.timezone,
  }).from(user).where(eq(user.id, session.user.id)).limit(1);
  if (!profile) redirect("/login");

  const activeEnrollments = await listEnrollments(session.user.id);
  const workspaces = new Map(await Promise.all(activeEnrollments.map(async (enrollment) => {
    const workspace = await getWorkspace(session.user.id, enrollment.slug);
    return [enrollment.courseId, workspace.status === "ok" ? workspace.data : null] as const;
  })));
  // The last step normally issues the certificate. This catches up when that failed, for example during a short outage.
  await Promise.all(activeEnrollments.map(async (enrollment) => {
    const card = summarizeCourse(enrollment, workspaces.get(enrollment.courseId) ?? null, null, false);
    if (card.percent === 100) await issueCertificateIfEligible(session.user.id, enrollment.courseId).catch(() => null);
  }));

  const [certificateRows, badgeRows, completedCourses] = await Promise.all([
    db.select({
          trackingNumber: certificates.trackingNumber,
          courseId: certificates.courseId,
          courseCode: certificates.courseCode,
          issuedAt: certificates.issuedAt,
          courseTitle: courses.title,
        }).from(certificates)
          .innerJoin(courses, eq(courses.id, certificates.courseId))
          .where(eq(certificates.userId, session.user.id))
          .orderBy(desc(certificates.issuedAt)),
    db.select({
      id: badges.id,
      courseTitle: courses.title,
      badgeType: badges.badgeType,
      awardedAt: badges.awardedAt,
    }).from(badges)
      .innerJoin(courses, eq(courses.id, badges.courseId))
      .where(eq(badges.userId, session.user.id))
      .orderBy(desc(badges.awardedAt)),
    db.select({ title: courses.title, slug: courses.slug, published: courses.isPublished, id: enrollments.id })
      .from(enrollments).innerJoin(courses, eq(courses.id, enrollments.courseId))
      .where(and(eq(enrollments.userId, session.user.id), isNull(enrollments.softCancelledAt), isNotNull(enrollments.completedAt)))
      .orderBy(desc(enrollments.completedAt)),
  ]);

  const certificateByCourse = new Map(certificateRows.map((row) => [row.courseId, row.trackingNumber]));

  const courseCards = activeEnrollments.map((enrollment) => summarizeCourse(enrollment, workspaces.get(enrollment.courseId) ?? null,
    certificateByCourse.get(enrollment.courseId) ?? null, hasFullAccess(session.user.role, enrollment.fullAccessAt)));

  const data: DashboardData = {
    user: {
      name: profile.name,
      email: profile.email,
      studentCode: profile.studentCode,
      gemsBalance: profile.gemsBalance,
      currentStreak: visibleStreak(profile.currentStreak, profile.lastStreakDate, profile.timezone),
      longestStreak: profile.longestStreak,
      timezone: safeTimeZone(profile.timezone),
      isAdmin: session.user.role === "admin",
    },
    maxActive: MAX_ACTIVE_COURSES,
    courses: courseCards,
    completedCourses,
    badges: badgeRows.map((row): DashboardBadge => ({
      id: row.id,
      courseTitle: row.courseTitle,
      badgeType: row.badgeType,
      awardedAt: row.awardedAt.toISOString(),
    })),
    certificates: certificateRows.map((row): DashboardCertificate => ({
      trackingNumber: row.trackingNumber,
      courseTitle: row.courseTitle,
      courseCode: row.courseCode,
      issuedAt: row.issuedAt.toISOString(),
    })),
  };

  return <DashboardClient data={data} initialTab={initialTab} />;
}
