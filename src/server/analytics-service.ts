import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  assignmentSubmissions,
  assignments,
  certificates,
  courses,
  db,
  enrollments,
  gemTransactions,
  itemProgress,
  moduleItems,
  modules,
  quizAttempts,
  quizzes,
  user,
} from "@/db";
import type {
  AnalyticsDashboardData,
  AssignmentMarkRow,
  CourseProgressRow,
  EarlyAccessItem,
  HeatmapCell,
  HeatmapEvent,
  ModuleDetailRow,
  QuizMarkRow,
  VideoWatchRow,
} from "@/components/analytics/types";
import { countsForProgress } from "@/lib/curriculum";
import { readSnapshot } from "./quiz-service";
import { adjacentDayKey, dateKeyInZone, safeTimeZone, visibleStreak } from "./drip-engine";
import { listEnrollments } from "./enrollment-service";
import { getWorkspace, type WorkspaceItem, type WorkspaceModule } from "./workspace";

const HEATMAP_DAYS = 365;
const EARLY_ACCESS_COST = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

function dateKeyForUtcDay(utcMillis: number) {
  const date = new Date(utcMillis);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isItemDone(item: WorkspaceItem, moduleQuizPassed: boolean) {
  if (item.progress?.isCompleted) return true;
  if (item.itemType === "quiz" && moduleQuizPassed) return true;
  if (item.assignment && item.submission?.adminStatus === "approved") return true;
  return false;
}

function moduleStats(mod: WorkspaceModule) {
  const required = mod.items.filter(countsForProgress);
  const total = required.length;
  const completed = required.filter((item) => isItemDone(item, mod.quizPassed)).length;
  return { total, completed, percent: total ? Math.round((completed / total) * 100) : 0 };
}

function adminFeedbackFrom(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const feedback = (value as Record<string, unknown>).admin_feedback;
  return typeof feedback === "string" && feedback.trim() ? feedback : null;
}

function findNextLockedClass(modules: WorkspaceModule[], now: number) {
  for (const mod of modules) {
    if (mod.isBonusReward) continue;
    for (const item of mod.items) {
      if (item.itemType !== "class" && item.itemType !== "conceptual_session") continue;
      if (item.unlocked || item.progress?.isCompleted) continue;
      if (new Date(item.unlockAt).getTime() <= now) continue;
      return item;
    }
  }
  return null;
}

export async function getAnalyticsDashboard(userId: string): Promise<AnalyticsDashboardData | null> {
  const [profile] = await db.select({
    timezone: user.timezone,
    currentStreak: user.currentStreak,
    lastStreakDate: user.lastStreakDate,
    longestStreak: user.longestStreak,
    gemsBalance: user.gemsBalance,
  }).from(user).where(eq(user.id, userId)).limit(1);
  if (!profile) return null;

  const timeZone = safeTimeZone(profile.timezone);
  const now = new Date();
  const nowMillis = now.getTime();

  // Finished courses stay in the overview, with their marks and certificate.
  const joined = await listEnrollments(userId, true);
  const courseIds = joined.map((enrollment) => enrollment.courseId);
  const enrollmentIds = joined.map((enrollment) => enrollment.id);

  const workspaceResults = await Promise.all(joined.map(async (enrollment) => ({
    enrollment,
    workspace: await getWorkspace(userId, enrollment.slug),
  })));
  const loadedWorkspaces = workspaceResults.flatMap(({ enrollment, workspace }) =>
    workspace.status === "ok" ? [{ enrollment, data: workspace.data }] : []);

  const [completionRows, progressRows, certRows, transactionRows] = await Promise.all([
    db.select({
      moduleItemId: itemProgress.moduleItemId,
      completedOnTime: itemProgress.completedOnTime,
      completedAt: itemProgress.completedAt,
      updatedAt: itemProgress.updatedAt,
      title: moduleItems.title,
      courseTitle: courses.title,
    }).from(itemProgress)
      .innerJoin(enrollments, eq(enrollments.id, itemProgress.enrollmentId))
      .innerJoin(moduleItems, eq(moduleItems.id, itemProgress.moduleItemId))
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .innerJoin(courses, eq(courses.id, modules.courseId))
      .where(and(eq(enrollments.userId, userId), isNull(enrollments.softCancelledAt), eq(itemProgress.isCompleted, true))),
    enrollmentIds.length
      ? db.select({
          enrollmentId: itemProgress.enrollmentId,
          moduleItemId: itemProgress.moduleItemId,
          updatedAt: itemProgress.updatedAt,
        }).from(itemProgress).where(inArray(itemProgress.enrollmentId, enrollmentIds))
      : Promise.resolve([]),
    db.select({
      courseId: certificates.courseId,
      trackingNumber: certificates.trackingNumber,
    }).from(certificates).where(eq(certificates.userId, userId)),
    db.select({
      id: gemTransactions.id, reason: gemTransactions.reason, amount: gemTransactions.amount,
      referenceId: gemTransactions.referenceId, createdAt: gemTransactions.createdAt,
    }).from(gemTransactions).where(eq(gemTransactions.userId, userId)).orderBy(desc(gemTransactions.createdAt)).limit(100),
  ]);

  const eventsByDate = new Map<string, HeatmapEvent[]>();
  for (const row of completionRows) {
    if (row.completedOnTime === null) continue;
    const completedAt = row.completedAt ?? row.updatedAt;
    const key = dateKeyInZone(completedAt, timeZone);
    const event: HeatmapEvent = {
      item_id: row.moduleItemId,
      title: row.title,
      course_title: row.courseTitle,
      completed_at: completedAt.toISOString(),
      on_time: row.completedOnTime,
    };
    const list = eventsByDate.get(key);
    if (list) list.push(event);
    else eventsByDate.set(key, [event]);
  }

  const todayKey = dateKeyInZone(now, timeZone);
  const [todayYear, todayMonth, todayDay] = todayKey.split("-").map(Number);
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const heatmap: HeatmapCell[] = [];
  for (let offset = HEATMAP_DAYS - 1; offset >= 0; offset -= 1) {
    const date = dateKeyForUtcDay(todayUtc - offset * DAY_MS);
    const events = (eventsByDate.get(date) ?? []).slice().sort((a, b) =>
      b.completed_at.localeCompare(a.completed_at));
    heatmap.push({
      date,
      completed_on_time: events.filter((event) => event.on_time === true).length,
      completed_late: events.filter((event) => event.on_time === false).length,
      events,
    });
  }

  const progressUpdatedAt = new Map<string, string>();
  for (const row of progressRows) {
    progressUpdatedAt.set(`${row.enrollmentId}:${row.moduleItemId}`, row.updatedAt.toISOString());
  }
  const certificateByCourse = new Map(certRows.map((row) => [row.courseId, row.trackingNumber]));
  const redeemedRefs = new Set(transactionRows.filter(t => t.reason === "early_unlock_redeem").map(t => t.referenceId));
  let studySeconds = 0;

  const earlyAccessItems: EarlyAccessItem[] = [];
  const courseProgress: CourseProgressRow[] = [];
  const moduleDetails: ModuleDetailRow[] = [];
  const videoWatchHistory: VideoWatchRow[] = [];

  for (const { data } of loadedWorkspaces) {
    const coreModules = data.modules.filter((mod) => !mod.isBonusReward);
    let totalItems = data.later.items;
    let completedItems = 0;
    let modulesCompleted = 0;
    for (const mod of coreModules) {
      const stats = moduleStats(mod);
      totalItems += stats.total;
      completedItems += stats.completed;
      if (stats.total > 0 && stats.completed === stats.total) modulesCompleted += 1;
    }
    const quizzesTotal = coreModules.filter((mod) => mod.hasQuiz).length + data.later.quizzes;
    const quizzesPassed = coreModules.filter((mod) => mod.hasQuiz && mod.quizPassed).length;

    courseProgress.push({
      course_id: data.course.id,
      course_slug: data.course.slug,
      code: data.course.code,
      title: data.course.title,
      category: data.course.category,
      total_hours: data.course.totalHours,
      selected_track: data.enrollment.selectedTrack,
      has_dual_track: data.course.hasDualTrack,
      started_at: data.enrollment.startedAt,
      total_items: totalItems,
      completed_items: completedItems,
      percent: totalItems ? Math.round((completedItems / totalItems) * 100) : 0,
      modules_total: coreModules.length + data.later.modules,
      modules_completed: modulesCompleted,
      quizzes_total: quizzesTotal,
      quizzes_passed: quizzesPassed,
      certificate_tracking_no: certificateByCourse.get(data.course.id) ?? null,
    });

    for (const mod of data.modules) {
      const stats = moduleStats(mod);
      moduleDetails.push({
        module_id: mod.id,
        course_id: data.course.id,
        course_title: data.course.title,
        course_slug: data.course.slug,
        title: mod.title,
        mission_title: mod.missionTitle,
        track_key: mod.trackKey,
        is_bonus_reward: mod.isBonusReward,
        is_career_prep: mod.isCareerPrep,
        order_index: mod.orderIndex,
        unlocked: mod.unlocked,
        unlock_at: mod.unlockAt,
        lock_reason: mod.lockReason,
        quiz_passed: mod.quizPassed,
        has_quiz: mod.hasQuiz,
        total_items: stats.total,
        completed_items: stats.completed,
        percent: stats.percent,
        learning_objectives: mod.learningObjectives,
      });

      for (const item of mod.items) {
        // Only lessons the learner has started belong in the watch history.
        if (!item.progress?.playback && !item.progress?.isCompleted) continue;
        if (item.itemType !== "class" && item.itemType !== "conceptual_session") continue;
        const totalDuration = item.videos.reduce((sum, video) => sum + video.durationSeconds, 0);
        const watched = item.progress.watchedSeconds;
        studySeconds += item.progress.playback?.studySeconds ?? 0;
        const isCompleted = item.progress.isCompleted;
        videoWatchHistory.push({
          item_id: item.id,
          course_id: data.course.id,
          course_title: data.course.title,
          course_slug: data.course.slug,
          module_title: mod.title,
          item_title: item.title,
          item_type: item.itemType,
          videos: item.videos.map((video) => ({
            order_index: video.orderIndex,
            title: video.title,
            youtube_video_id: video.youtubeVideoId,
            duration_seconds: video.durationSeconds,
          })),
          total_duration_seconds: totalDuration,
          watched_seconds: watched,
          percent_watched: totalDuration
            ? Math.min(100, Math.round((watched / totalDuration) * 100))
            : isCompleted ? 100 : 0,
          is_completed: isCompleted,
          completed_on_time: item.progress.completedOnTime,
          last_watched_at: progressUpdatedAt.get(`${data.enrollment.id}:${item.id}`) ?? null,
          unlock_at: item.unlockAt,
        });
      }
    }

    const nextItem = findNextLockedClass(data.modules, nowMillis);
    if (nextItem && !nextItem.lockReason && dateKeyInZone(new Date(nextItem.unlockAt), timeZone) === adjacentDayKey(now, timeZone, 1)) {
      const cycleDate = dateKeyInZone(new Date(nextItem.unlockAt), timeZone);
      const alreadyRedeemed = nextItem.earlyUnlockHours > 0 || enrollmentIds.some(id => redeemedRefs.has(`drip:${cycleDate}:${id}`));
      earlyAccessItems.push({
        module_item_id: nextItem.id,
        course_id: data.course.id,
        course_slug: data.course.slug,
        course_title: data.course.title,
        title: nextItem.title,
        unlock_at: nextItem.unlockAt,
        early_unlock_hours: nextItem.earlyUnlockHours,
        cycle_date: cycleDate,
        can_redeem: profile.gemsBalance >= EARLY_ACCESS_COST && !alreadyRedeemed,
      });
    }
  }

  earlyAccessItems.sort((a, b) => a.unlock_at.localeCompare(b.unlock_at));
  videoWatchHistory.sort((a, b) => {
    if (a.last_watched_at && b.last_watched_at) return b.last_watched_at.localeCompare(a.last_watched_at);
    if (a.last_watched_at) return -1;
    if (b.last_watched_at) return 1;
    return a.course_title.localeCompare(b.course_title);
  });

  const assignmentMarks: AssignmentMarkRow[] = courseIds.length
    ? (await db.select({
        id: assignmentSubmissions.id,
        courseId: courses.id,
        courseTitle: courses.title,
        courseSlug: courses.slug,
        itemTitle: moduleItems.title,
        assignmentType: assignments.type,
        prompt: assignments.prompt,
        scoreOutOf_100: assignmentSubmissions.scoreOutOf_100,
        adminStatus: assignmentSubmissions.adminStatus,
        submissionUrl: assignmentSubmissions.submissionUrl,
        demoUrl: assignmentSubmissions.demoUrl,
        submissionContent: assignmentSubmissions.submissionContent,
        aiFeedback: assignmentSubmissions.aiFeedback,
        createdAt: assignmentSubmissions.createdAt,
      }).from(assignmentSubmissions)
        .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
        .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
        .innerJoin(courses, eq(courses.id, assignments.courseId))
        .where(and(
          inArray(assignmentSubmissions.enrollmentId, enrollmentIds),
          eq(assignmentSubmissions.userId, userId),
          inArray(assignments.courseId, courseIds),
        ))
        .orderBy(desc(assignmentSubmissions.createdAt))).map((row) => ({
          id: row.id,
          course_id: row.courseId,
          course_title: row.courseTitle,
          course_slug: row.courseSlug,
          item_title: row.itemTitle,
          assignment_type: row.assignmentType,
          prompt: row.prompt,
          score_out_of_100: row.scoreOutOf_100,
          admin_status: row.adminStatus,
          submission_url: row.submissionUrl,
          demo_url: row.demoUrl,
          submission_content: row.submissionContent,
          admin_feedback: adminFeedbackFrom(row.aiFeedback),
          created_at: row.createdAt.toISOString(),
        }))
    : [];

  const missedTopics = new Map<string, number>();
  const quizMarks: QuizMarkRow[] = courseIds.length
    ? (await db.select({
        answers: quizAttempts.answers,
        snapshot: quizAttempts.questionsSnapshot,
        attemptId: quizAttempts.id,
        quizId: quizAttempts.quizId,
        courseId: modules.courseId,
        courseTitle: courses.title,
        quizTitle: moduleItems.title,
        scorePercent: quizAttempts.scorePercent,
        status: quizAttempts.status,
        passThreshold: quizzes.passThreshold,
        startedAt: quizAttempts.startedAt,
        submittedAt: quizAttempts.submittedAt,
        cooldownUntil: quizAttempts.cooldownUntil,
      }).from(quizAttempts)
        .innerJoin(quizzes, eq(quizzes.id, quizAttempts.quizId))
        .innerJoin(moduleItems, eq(moduleItems.id, quizzes.moduleItemId))
        .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
        .innerJoin(courses, eq(courses.id, modules.courseId))
        .where(and(
          inArray(quizAttempts.enrollmentId, enrollmentIds),
          eq(quizAttempts.userId, userId),
          inArray(modules.courseId, courseIds),
        ))
        .orderBy(desc(quizAttempts.startedAt))).map((row) => {
          if (row.submittedAt && row.answers && typeof row.answers === "object") {
            const answers = row.answers as Record<string, number>;
            for (const question of readSnapshot(row.snapshot)) {
              if (question.correctIndex === answers[question.id]) continue;
              const topic = typeof question.topic === "string" ? question.topic : row.quizTitle;
              missedTopics.set(topic, (missedTopics.get(topic) ?? 0) + 1);
            }
          }
          return {
          attempt_id: row.attemptId,
          quiz_id: row.quizId,
          course_id: row.courseId,
          course_title: row.courseTitle,
          quiz_title: row.quizTitle,
          score_percent: row.scorePercent,
          status: row.status,
          pass_threshold: row.passThreshold,
          started_at: row.startedAt.toISOString(),
          submitted_at: row.submittedAt ? row.submittedAt.toISOString() : null,
          cooldown_until: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
        }; })
    : [];

  const quizScores = quizMarks
    .map((row) => row.score_percent)
    .filter((score): score is number => score !== null);
  const quizAverage = quizScores.length
    ? Math.round((quizScores.reduce((sum, score) => sum + score, 0) / quizScores.length) * 10) / 10
    : 0;
  const assignmentScores = assignmentMarks
    .map((row) => row.score_out_of_100)
    .filter((score): score is number => score !== null);
  const assignmentAverage = assignmentScores.length
    ? Math.round((assignmentScores.reduce((sum, score) => sum + score, 0) / assignmentScores.length) * 10) / 10
    : 0;

  const streak = visibleStreak(profile.currentStreak, profile.lastStreakDate, timeZone, now);
  return {
    current_streak: streak,
    study_seconds: Math.floor(studySeconds),
    weak_topics: [...missedTopics].sort((a,b) => b[1] - a[1]).slice(0, 10).map(([topic, missed]) => ({topic, missed})),
    transactions: transactionRows.map(row => ({ id: row.id, reason: row.reason, amount: row.amount, created_at: row.createdAt.toISOString() })),
    longest_streak: profile.longestStreak,
    gems_balance: profile.gemsBalance,
    quiz_average: quizAverage,
    assignment_average: assignmentAverage,
    streak: {
      current_streak: streak,
      longest_streak: profile.longestStreak,
      gems_balance: profile.gemsBalance,
      timezone: timeZone,
    },
    heatmap,
    early_access: {
      cost: EARLY_ACCESS_COST,
      hours_options: [2, 3],
      items: earlyAccessItems,
    },
    tabs: {
      course_progress: courseProgress,
      module_details: moduleDetails,
      assignment_marks: assignmentMarks,
      quiz_marks: quizMarks,
      video_watch_history: videoWatchHistory,
    },
  };
}
