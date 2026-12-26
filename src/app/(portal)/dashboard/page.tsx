import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DashboardClient, type DashboardBadge, type DashboardCertificate, type DashboardCourseCard, type DashboardData } from "@/components/dashboard/DashboardClient";
import { badges, certificates, courses, db, enrollments, user } from "@/db";
import { safeTimeZone, visibleStreak } from "@/server/drip-engine";
import { hasFullAccess, listActiveEnrollments, MAX_ACTIVE_COURSES } from "@/server/enrollment-service";
import { getSession } from "@/server/auth-guards";
import { interleaveCurriculumItems } from "@/lib/curriculum";
import { getWorkspace, type WorkspaceModule } from "@/server/workspace";

function isItemDone(item: WorkspaceModule["items"][number], moduleQuizPassed: boolean) {
  if (item.assignment) return item.submission?.adminStatus === "approved";
  return item.quiz ? moduleQuizPassed : !!item.progress?.isCompleted;
}

function summarizeCourse(
  enrollment: { courseId: string; slug: string; code: string; title: string; category: string; totalHours: number; activeItemId: string | null },
  workspaceModules: WorkspaceModule[],
  certificateTrackingNo: string | null,
  fullAccess: boolean,
): DashboardCourseCard {
  const coreModules = workspaceModules.filter((mod) => !mod.isBonusReward);
  let totalItems = 0;
  let completedItems = 0;
  let modulesCompleted = 0;
  for (const mod of coreModules) {
    const done = mod.items.filter((item) => isItemDone(item, mod.quizPassed)).length;
    totalItems += mod.items.length;
    completedItems += done;
    if (mod.items.length > 0 && done === mod.items.length) modulesCompleted += 1;
  }
  const allItems = coreModules.flatMap((mod) => interleaveCurriculumItems(mod.items).map((item) => ({ item, mod })));
  const remaining = allItems.filter(({ item, mod }) =>
    !isItemDone(item, mod.quizPassed) && item.unlocked && item.submission?.adminStatus !== "pending");
  const currentStep = remaining.find(entry => entry.item.id === enrollment.activeItemId)?.item ?? remaining[0]?.item;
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
    modulesCompleted,
    modulesTotal: coreModules.length,
    currentStepTitle: currentStep?.title ?? null,
    currentStepId: currentStep?.id ?? null,
    nextUnlockAt,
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

  const activeEnrollments = await listActiveEnrollments(session.user.id);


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

  const courseCards = await Promise.all(activeEnrollments.map(async enrollment => {
    const workspace = await getWorkspace(session.user.id, enrollment.slug);
    return summarizeCourse(enrollment, workspace.status === "ok" ? workspace.data.modules : [],
      certificateByCourse.get(enrollment.courseId) ?? null, hasFullAccess(session.user.role, enrollment.fullAccessAt));
  }));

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
