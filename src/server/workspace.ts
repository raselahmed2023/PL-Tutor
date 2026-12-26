import { and, asc, desc, eq, getTableColumns, isNotNull, isNull, sql } from "drizzle-orm";
import {
  assignments,
  assignmentSubmissions,
  classVideos,
  courses,
  db,
  enrollments,
  itemProgress,
  lessonBookmarks,
  missions,
  moduleItems,
  moduleProgress,
  modules,
  quizzes,
  user,
} from "@/db";
import {
  computeSequentialHomeworkGate,
  computeUnlockAt,
  HOUR_MS,
  safeTimeZone,
  type EarlyUnlockHours,
  type HomeworkGateLock,
  type SequentialHomeworkItem,
} from "./drip-engine";
import { workspaceVideo } from "./workspace-video";
import type { Playback } from "@/lib/playback";
import { sanitizeReadingResources, type ReadingResource } from "@/lib/reading-resources";
import { findActiveEnrollment, hasFullAccess, type SelectedTrack } from "./enrollment-service";
import { courseBranchTracks, isBranchTrack } from "@/lib/tracks";

export interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

export type WorkspaceItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";

export type WorkspaceVideo = ReturnType<typeof workspaceVideo>;

export interface WorkspaceSubmission {
  id: string;
  submissionUrl: string | null;
  demoUrl: string | null;
  submissionContent: string | null;
  score?: number | null;
  feedback?: string | null;
  adminStatus: string;
  createdAt: string;
}

export interface WorkspaceQuizInfo {
  id: string;
  passThreshold: number;
}

export interface WorkspaceAssignmentInfo {
  id: string;
  type: string;
  prompt: string;
  rubric: unknown;
}

export interface WorkspaceItemProgress {
  playback: Playback | null;
  watchedSeconds: number;
  isCompleted: boolean;
  completedOnTime: boolean | null;
  earlyUnlockHours: EarlyUnlockHours;
  pluginState: unknown;
}

export interface WorkspaceItem {
  id: string;
  title: string;
  itemType: WorkspaceItemType;
  orderIndex: number;
  targetDurationMinutes: number;
  topicBullets: string[];
  learningInsights: LearningInsights | null;
  instructionMarkdown: string | null;
  pluginData: unknown;
  readingResources: ReadingResource[];
  videos: WorkspaceVideo[];
  quiz: WorkspaceQuizInfo | null;
  assignment: WorkspaceAssignmentInfo | null;
  submission: WorkspaceSubmission | null;
  submissionHistory: WorkspaceSubmission[];
  progress: WorkspaceItemProgress | null;
  bookmarked: boolean;
  unlocked: boolean;
  unlockAt: string;
  earlyUnlockHours: EarlyUnlockHours;
  lockReason: string | null;
  blockedByHomework: HomeworkGateLock | null;
  requiresSubmissionToAdvance: boolean;
  homeworkSubmitted: boolean;
}

export interface WorkspaceModule {
  id: string;
  title: string;
  orderIndex: number;
  missionId: string | null;
  missionTitle: string | null;
  trackKey: typeof missions.$inferSelect.trackKey;
  isBonusReward: boolean;
  isCareerPrep: boolean;
  learningObjectives: string[];
  unlocked: boolean;
  unlockAt: string;
  quizPassed: boolean;
  hasQuiz: boolean;
  lockReason: string | null;
  blockedByHomework: HomeworkGateLock | null;
  items: WorkspaceItem[];
}

export interface WorkspaceMission {
  id: string;
  title: string;
  orderIndex: number;
  trackKey: typeof missions.$inferSelect.trackKey;
  isBonusReward: boolean;
}

export interface WorkspaceCourse {
  id: string;
  slug: string;
  code: string;
  title: string;
  category: string;
  totalHours: number;
  hasDualTrack: boolean;
  maxPlaybackSpeed: number;
  dripHourLocal: number;
  enabledPlugins: string[];
}

export interface WorkspaceData {
  course: WorkspaceCourse;
  enrollment: { id: string; activeItemId: string | null; completedAt: string | null; selectedTrack: SelectedTrack | null; startedAt: string };
  /** Every lesson is open: no nightly wait, and no homework or quiz lock. */
  fullAccess: boolean;
  timeZone: string;
  /** The modules that appear once the learner has chosen a track. Progress counts them from the start. */
  later: { modules: number; items: number; quizzes: number };
  needsTrackSelection: boolean;
  canSelectTrack: boolean;
  gemsBalance: number;
  modules: WorkspaceModule[];
  missions: WorkspaceMission[];
}

export type WorkspaceResult =
  | { status: "not_found" }
  | { status: "not_enrolled"; course: WorkspaceCourse }
  | { status: "ok"; data: WorkspaceData };

interface PacingModule {
  id: string;
  missionId: string | null;
}

interface PacingItem {
  id: string;
  itemType: string;
  title: string;
  orderIndex: number;
  assignmentId: string | null;
}

function activeTrack(course: WorkspaceCourse, selectedTrack: SelectedTrack | null) {
  if (!course.hasDualTrack) return null;
  return selectedTrack;
}

function isModuleInTrack(
  mission: { trackKey: string; isBonusReward: boolean } | undefined,
  track: SelectedTrack | null,
  orderIndex: number,
  branchStart: number,
) {
  if (mission?.isBonusReward || mission?.trackKey === "bonus") return true;
  // Shared closing modules follow the selected branch. Hiding both branches must not unlock the finale.
  if (!mission || mission.trackKey === "shared") return track !== null || orderIndex < branchStart;
  return track !== null && mission.trackKey === track;
}

type FoundationModule = Pick<WorkspaceModule, "trackKey" | "orderIndex" | "quizPassed"> & {
  items: Array<Pick<WorkspaceItem, "itemType" | "requiresSubmissionToAdvance"> & {
    progress?: { isCompleted: boolean } | null;
    submission?: { adminStatus: string } | null;
  }>;
};

export function foundationComplete(modules: FoundationModule[], branchStart: number) {
  const foundation = modules.filter(m => m.trackKey === "shared" && m.orderIndex < branchStart);
  if (!Number.isFinite(branchStart) || !foundation.length) return false;
  return foundation.every(mod => mod.items.every(item => {
    if (item.itemType === "quiz") return mod.quizPassed;
    if (item.itemType === "class" || item.itemType === "conceptual_session") return item.progress?.isCompleted === true;
    if (item.itemType === "project" || item.requiresSubmissionToAdvance) return item.submission?.adminStatus === "approved";
    return true;
  }));
}

/** New content or another time zone can move the schedule. Whatever the learner has already worked on stays open. */
function staysOpen(lesson: { studied?: boolean; submitted: boolean; quizPassed: boolean }) {
  return !!lesson.studied || lesson.submitted || lesson.quizPassed;
}

interface ScheduleMaps {
  itemUnlock: Map<string, Date>;
  moduleUnlock: Map<string, Date>;
  moduleGate: Map<string, boolean>;
}

export function scheduleModules(
  moduleList: PacingModule[],
  itemsByModule: Map<string, PacingItem[]>,
  options: {
    startedAt: Date;
    timeZone: string;
    earlyByItem: Map<string, number>;
    passedModules: Set<string>;
    startOrdinal?: number;
    ignoreGate?: boolean;
  },
): ScheduleMaps & { classCount: number } {
  const itemUnlock = new Map<string, Date>();
  const moduleUnlock = new Map<string, Date>();
  const moduleGate = new Map<string, boolean>();
  let ordinal = options.startOrdinal ?? 0;
  let gate = true;

  for (const mod of moduleList) {
    const items = [...(itemsByModule.get(mod.id) ?? [])].sort((a, b) => a.orderIndex - b.orderIndex);
    let lastClassUnlock: Date | null = null;
    let firstClassUnlock: Date | null = null;
    for (const item of items) {
      if (item.itemType === "class" || item.itemType === "conceptual_session") {
        ordinal += 1;
        const early = (options.earlyByItem.get(item.id) ?? 0) as EarlyUnlockHours;
        const unlock = computeUnlockAt(ordinal, options.startedAt, options.timeZone, early);
        itemUnlock.set(item.id, unlock);
        firstClassUnlock ??= unlock;
        lastClassUnlock = unlock;
      } else if (lastClassUnlock) {
        itemUnlock.set(item.id, lastClassUnlock);
      }
    }
    const baseline = firstClassUnlock
      ?? computeUnlockAt(Math.max(ordinal, 1), options.startedAt, options.timeZone);
    for (const item of items) {
      if (!itemUnlock.has(item.id)) itemUnlock.set(item.id, baseline);
    }
    moduleUnlock.set(mod.id, baseline);
    moduleGate.set(mod.id, options.ignoreGate ? true : gate);

    const hasQuiz = items.some((item) => item.itemType === "quiz");
    gate = gate && (!hasQuiz || options.passedModules.has(mod.id));
  }

  return { itemUnlock, moduleUnlock, moduleGate, classCount: ordinal };
}

export async function getWorkspace(userId: string, slug: string): Promise<WorkspaceResult> {
  const [courseRow] = await db.select({
    id: courses.id,
    slug: courses.slug,
    code: courses.code,
    title: courses.title,
    category: courses.category,
    totalHours: courses.totalHours,
    hasDualTrack: courses.hasDualTrack,
    maxPlaybackSpeed: courses.maxPlaybackSpeed,
    dripHourLocal: courses.dripHourLocal,
    enabledPlugins: courses.enabledPlugins,
  }).from(courses).where(and(eq(courses.slug, slug), eq(courses.isPublished, true))).limit(1);
  if (!courseRow) return { status: "not_found" };

  const course: WorkspaceCourse = courseRow;
  const enrollment = await findActiveEnrollment(userId, course.id);
  if (!enrollment) return { status: "not_enrolled", course };

  const [learner] = await db.select({ timezone: user.timezone, gemsBalance: user.gemsBalance, role: user.role })
    .from(user).where(eq(user.id, userId));
  const timeZone = safeTimeZone(learner?.timezone);
  const fullAccess = hasFullAccess(learner?.role, enrollment.fullAccessAt);

  const courseMissions = await db.select({
    id: missions.id,
    title: missions.title,
    orderIndex: missions.orderIndex,
    trackKey: missions.trackKey,
    isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, course.id))
    .orderBy(asc(missions.orderIndex), asc(missions.id));
  const missionById = new Map(courseMissions.map((mission) => [mission.id, { ...mission, isBonusReward: mission.isBonusReward || mission.trackKey === "bonus" }]));

  const courseModules = await db.select({
    id: modules.id,
    missionId: modules.missionId,
    orderIndex: modules.orderIndex,
    title: modules.title,
    isCareerPrep: modules.isCareerPrep,
    learningObjectives: modules.learningObjectives,
  }).from(modules).where(eq(modules.courseId, course.id)).orderBy(asc(modules.orderIndex));

  const itemRows = await db.select({
    id: moduleItems.id,
    moduleId: moduleItems.moduleId,
    orderIndex: moduleItems.orderIndex,
    itemType: moduleItems.itemType,
    title: moduleItems.title,
    targetDurationMinutes: moduleItems.targetDurationMinutes,
    topicBullets: moduleItems.topicBullets,
    learningInsights: moduleItems.learningInsights,
    instructionMarkdown: moduleItems.instructionMarkdown,
    pluginData: moduleItems.pluginData,
    readingResources: moduleItems.readingResources,
  }).from(moduleItems)
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, course.id))
    .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex));

  // The stored search details are up to 430 KB per course. The player only needs these.
  const videoRows = await db.select({ video: { ...getTableColumns(classVideos),
    metadata: sql<Record<string, unknown> | null>`jsonb_build_object('startSeconds', ${classVideos.metadata}->'startSeconds',
      'endSeconds', ${classVideos.metadata}->'endSeconds', 'covers', ${classVideos.metadata}->'covers', 'replacedAt', ${classVideos.metadata}->'replacedAt')`,
  } }).from(classVideos)
    .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, course.id))
    .orderBy(asc(classVideos.orderIndex), asc(classVideos.id));

  const quizRows = await db.select({
    id: quizzes.id,
    moduleItemId: quizzes.moduleItemId,
    passThreshold: quizzes.passThreshold,
  }).from(quizzes)
    .innerJoin(moduleItems, eq(moduleItems.id, quizzes.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, course.id));

  const assignmentRows = await db.select({
    id: assignments.id,
    moduleItemId: assignments.moduleItemId,
    type: assignments.type,
    prompt: assignments.prompt,
    rubric: assignments.rubric,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, course.id));

  const progressRows = await db.select({
    moduleItemId: itemProgress.moduleItemId,
    playback: itemProgress.playback,
    watchedSeconds: itemProgress.watchedSeconds,
    isCompleted: itemProgress.isCompleted,
    completedOnTime: itemProgress.completedOnTime,
    earlyUnlockHours: itemProgress.earlyUnlockHours,
    pluginState: itemProgress.pluginState,
  }).from(itemProgress).where(eq(itemProgress.enrollmentId, enrollment.id));

  const passedRows = await db.select({ moduleId: moduleProgress.moduleId })
    .from(moduleProgress)
    .where(and(eq(moduleProgress.enrollmentId, enrollment.id), isNotNull(moduleProgress.quizPassedAt)));
  const passedModules = new Set(passedRows.map((row) => row.moduleId));

  const bookingRows = await db.select({ moduleItemId: lessonBookmarks.moduleItemId })
    .from(lessonBookmarks).where(eq(lessonBookmarks.userId, userId));
  const bookmarked = new Set(bookingRows.map((row) => row.moduleItemId));

  const submissionRows = await db.select({
    id: assignmentSubmissions.id,
    assignmentId: assignmentSubmissions.assignmentId,
    submissionUrl: assignmentSubmissions.submissionUrl,
    demoUrl: assignmentSubmissions.demoUrl,
    submissionContent: assignmentSubmissions.submissionContent,
    score: assignmentSubmissions.scoreOutOf_100,
    feedback: assignmentSubmissions.aiFeedback,
    adminStatus: assignmentSubmissions.adminStatus,
    createdAt: assignmentSubmissions.createdAt,
  }).from(assignmentSubmissions)
    .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
    .where(and(eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.enrollmentId, enrollment.id), eq(assignments.courseId, course.id)))
    .orderBy(desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id));
  const latestSubmission = new Map<string, WorkspaceSubmission>();
  const submissionHistory = new Map<string, WorkspaceSubmission[]>();
  for (const row of submissionRows) {
      const entry = {
        id: row.id,
        submissionUrl: row.submissionUrl,
        demoUrl: row.demoUrl,
        submissionContent: row.submissionContent,
        score: row.score,
        feedback: typeof row.feedback === "object" && row.feedback && "admin_feedback" in row.feedback && typeof row.feedback.admin_feedback === "string" ? row.feedback.admin_feedback : null,
        adminStatus: row.adminStatus,
        createdAt: row.createdAt.toISOString(),
      };
      if (!latestSubmission.has(row.assignmentId)) latestSubmission.set(row.assignmentId, entry);
      const history = submissionHistory.get(row.assignmentId) ?? [];
      history.push(entry);
      submissionHistory.set(row.assignmentId, history);
  }

  const videosByItem = new Map<string, WorkspaceVideo[]>();
  for (const { video } of videoRows) {
    const list = videosByItem.get(video.moduleItemId) ?? [];
    list.push(workspaceVideo(video));
    videosByItem.set(video.moduleItemId, list);
  }
  const quizByItem = new Map(quizRows.map((row) => [row.moduleItemId, { id: row.id, passThreshold: row.passThreshold }]));
  const assignmentByItem = new Map(assignmentRows.map((row) => [row.moduleItemId, {
    id: row.id, type: row.type, prompt: row.prompt, rubric: row.rubric,
  }]));
  const assignmentIdByItem = new Map(assignmentRows.map((row) => [row.moduleItemId, row.id]));
  const progressByItem = new Map(progressRows.map((row) => [row.moduleItemId, row]));
  const itemsByModule = new Map<string, typeof itemRows>();
  for (const item of itemRows) {
    const list = itemsByModule.get(item.moduleId);
    if (list) list.push(item);
    else itemsByModule.set(item.moduleId, [item]);
  }

  const track = activeTrack(course, enrollment.selectedTrack);
  const branchStart = course.hasDualTrack ? courseModules.find(mod =>
    mod.missionId && isBranchTrack(missionById.get(mod.missionId)?.trackKey)
  )?.orderIndex ?? Infinity : Infinity;
  const includedModules = courseModules.filter((module) =>
    isModuleInTrack(module.missionId ? missionById.get(module.missionId) : undefined, track, module.orderIndex, branchStart));
  const coreModules = includedModules.filter((module) => {
    const mission = module.missionId ? missionById.get(module.missionId) : undefined;
    return !mission?.isBonusReward;
  });
  const bonusModules = includedModules.filter((module) => {
    const mission = module.missionId ? missionById.get(module.missionId) : undefined;
    return !!mission?.isBonusReward;
  });

  const paths = course.hasDualTrack && !track ? courseBranchTracks(courseMissions).map((key) => {
    const hidden = courseModules.filter((module) => !includedModules.includes(module)
      && isModuleInTrack(module.missionId ? missionById.get(module.missionId) : undefined, key, module.orderIndex, branchStart));
    const items = hidden.flatMap((module) => itemsByModule.get(module.id) ?? []);
    return { modules: hidden.length, items: items.length, quizzes: items.filter((item) => item.itemType === "quiz").length };
  }) : [];
  // The longer track counts, so the percentage never drops after the choice.
  const later = paths.sort((a, b) => b.items - a.items)[0] ?? { modules: 0, items: 0, quizzes: 0 };

  const earlyByItem = new Map(progressRows.map((row) => [row.moduleItemId, row.earlyUnlockHours]));
  const pacingModules = [...coreModules, ...bonusModules];
  const pacingItemsByModule = new Map<string, PacingItem[]>();
  const gateItemsByModule = new Map<string, SequentialHomeworkItem[]>();
  for (const mod of pacingModules) {
    const moduleItemsForPacing = itemsByModule.get(mod.id) ?? [];
    pacingItemsByModule.set(mod.id, moduleItemsForPacing.map((item) => ({
      id: item.id,
      itemType: item.itemType,
      title: item.title,
      orderIndex: item.orderIndex,
      assignmentId: assignmentIdByItem.get(item.id) ?? null,
    })));
    gateItemsByModule.set(mod.id, moduleItemsForPacing.map((item) => ({
      id: item.id,
      moduleId: item.moduleId,
      orderIndex: item.orderIndex,
      itemType: item.itemType,
      title: item.title,
      assignmentId: assignmentIdByItem.get(item.id) ?? null,
    })));
  }

  const submittedAssignmentIds = new Set([...latestSubmission].filter(([,s])=>s.adminStatus === "approved").map(([id])=>id));
  const coreHomeworkGate = computeSequentialHomeworkGate(coreModules, gateItemsByModule, submittedAssignmentIds);
  const bonusHomeworkGate = computeSequentialHomeworkGate(bonusModules, gateItemsByModule, submittedAssignmentIds);
  const homeworkLockByItem = new Map([...coreHomeworkGate.lockByItemId, ...bonusHomeworkGate.lockByItemId]);
  const homeworkLockByModule = new Map([...coreHomeworkGate.lockByModuleId, ...bonusHomeworkGate.lockByModuleId]);
  const homeworkGateItemIds = new Set([...coreHomeworkGate.homeworkItemIds, ...bonusHomeworkGate.homeworkItemIds]);
  const submittedHomeworkItemIds = new Set([
    ...coreHomeworkGate.submittedHomeworkItemIds,
    ...bonusHomeworkGate.submittedHomeworkItemIds,
  ]);

  const core = scheduleModules(coreModules, pacingItemsByModule, {
    startedAt: enrollment.startedAt,
    timeZone,
    earlyByItem,
    passedModules,
  });
  const bonus = scheduleModules(bonusModules, pacingItemsByModule, {
    startedAt: enrollment.startedAt,
    timeZone,
    earlyByItem,
    passedModules,
    startOrdinal: core.classCount,
    ignoreGate: true,
  });
  const itemUnlock = new Map([...core.itemUnlock, ...bonus.itemUnlock]);
  const moduleUnlock = new Map([...core.moduleUnlock, ...bonus.moduleUnlock]);
  const moduleGate = new Map([...core.moduleGate, ...bonus.moduleGate]);

  const now = Date.now();
  const builtModules: WorkspaceModule[] = includedModules.map((module) => {
    const mission = module.missionId ? missionById.get(module.missionId) : undefined;
    const items = itemsByModule.get(module.id) ?? [];
    const moduleUnlockAt = fullAccess ? enrollment.startedAt : moduleUnlock.get(module.id) ?? enrollment.startedAt;
    const gateOpen = fullAccess || (moduleGate.get(module.id) ?? true);
    const moduleHomeworkLock = fullAccess ? null : homeworkLockByModule.get(module.id) ?? null;
    const moduleIsUnlocked = fullAccess || (gateOpen && !moduleHomeworkLock && now >= moduleUnlockAt.getTime());
    const quizPassed = passedModules.has(module.id);

    const builtItems: WorkspaceItem[] = items.map((item) => {
      const progress = progressByItem.get(item.id);
      const early = (progress?.earlyUnlockHours ?? 0) as EarlyUnlockHours;
      const unlockAt = fullAccess ? moduleUnlockAt : itemUnlock.get(item.id) ?? moduleUnlockAt;
      const quiz = quizByItem.get(item.id) ?? null;
      const assignment = assignmentByItem.get(item.id) ?? null;
      const alwaysOpen = fullAccess || staysOpen({
        studied: progress?.isCompleted || !!progress?.playback, submitted: !!assignment && latestSubmission.has(assignment.id),
        quizPassed: !!quiz && quizPassed,
      });
      const itemHomeworkLock = alwaysOpen ? null : homeworkLockByItem.get(item.id) ?? null;
      const itemIsUnlocked = alwaysOpen || (gateOpen && !itemHomeworkLock && now >= unlockAt.getTime());
      return {
        id: item.id,
        title: item.title,
        itemType: item.itemType as WorkspaceItemType,
        orderIndex: item.orderIndex,
        targetDurationMinutes: item.targetDurationMinutes,
        topicBullets: itemIsUnlocked ? item.topicBullets ?? [] : [],
        learningInsights: itemIsUnlocked ? item.learningInsights ?? null : null,
        instructionMarkdown: itemIsUnlocked ? item.instructionMarkdown ?? null : null,
        pluginData: itemIsUnlocked ? item.pluginData ?? null : null,
        readingResources: itemIsUnlocked ? sanitizeReadingResources(item.readingResources) : [],
        videos: itemIsUnlocked ? videosByItem.get(item.id) ?? [] : [],
        quiz,
        assignment: itemIsUnlocked ? assignment : null,
        submissionHistory: assignment ? submissionHistory.get(assignment.id) ?? [] : [],
        submission: assignment ? latestSubmission.get(assignment.id) ?? null : null,
        progress: progress
          ? {
              playback: progress.playback,
              watchedSeconds: progress.watchedSeconds,
              isCompleted: progress.isCompleted,
              completedOnTime: progress.completedOnTime,
              earlyUnlockHours: early,
              pluginState: progress.pluginState,
            }
          : null,
        bookmarked: bookmarked.has(item.id),
        unlocked: itemIsUnlocked,
        unlockAt: unlockAt.toISOString(),
        earlyUnlockHours: early,
        lockReason: itemIsUnlocked ? null : !gateOpen ? "Pass the previous quiz first" : itemHomeworkLock?.message ?? null,
        blockedByHomework: itemHomeworkLock,
        requiresSubmissionToAdvance: !fullAccess && homeworkGateItemIds.has(item.id),
        homeworkSubmitted: submittedHomeworkItemIds.has(item.id),
      };
    });

    return {
      id: module.id,
      title: module.title,
      orderIndex: module.orderIndex,
      missionId: module.missionId,
      missionTitle: mission?.title ?? null,
      trackKey: mission?.isBonusReward ? "bonus" : mission?.trackKey ?? "shared",
      isBonusReward: !!mission?.isBonusReward,
      isCareerPrep: module.isCareerPrep,
      learningObjectives: module.learningObjectives ?? [],
      unlocked: moduleIsUnlocked,
      unlockAt: moduleUnlockAt.toISOString(),
      quizPassed,
      hasQuiz: items.some((item) => item.itemType === "quiz"),
      lockReason: !gateOpen ? "Pass the previous quiz first" : moduleHomeworkLock?.message ?? null,
      blockedByHomework: moduleHomeworkLock,
      items: builtItems,
    };
  });

  // Order: core by module order, then bonus.
  builtModules.sort((a, b) => {
    if (a.isBonusReward !== b.isBonusReward) return a.isBonusReward ? 1 : -1;
    return a.orderIndex - b.orderIndex;
  });

  const canSelectTrack = course.hasDualTrack && !enrollment.completedAt
    && (fullAccess || foundationComplete(builtModules, branchStart));
  return {
    status: "ok",
    data: {
      course,
      enrollment: {
        id: enrollment.id,
        activeItemId: enrollment.activeItemId,
        completedAt: enrollment.completedAt?.toISOString() ?? null,
        selectedTrack: enrollment.selectedTrack,
        startedAt: enrollment.startedAt.toISOString(),
      },
      fullAccess,
      timeZone,
      later,
      canSelectTrack,
      needsTrackSelection: canSelectTrack && !enrollment.selectedTrack,
      gemsBalance: learner?.gemsBalance ?? 0,
      modules: builtModules,
      missions: courseMissions.map((mission) => ({
        id: mission.id,
        title: mission.title,
        orderIndex: mission.orderIndex,
        trackKey: mission.trackKey,
        isBonusReward: mission.isBonusReward,
      })),
    },
  };
}

export interface ItemSchedule {
  enrollmentId: string;
  courseId: string;
  courseSlug: string;
  itemType: WorkspaceItemType;
  /** When the lesson opens for this person. */
  unlockAt: Date;
  /** The nightly time in the normal schedule, also when Gems opened the class earlier. It decides whether a class was finished on time. */
  scheduledAt: Date;
  hasDualTrack: boolean;
  maxPlaybackSpeed: number;
  homeworkLock: HomeworkGateLock | null;
}

export async function getItemSchedule(userId: string, itemId: string): Promise<ItemSchedule | null> {
  const [row] = await db.select({
    itemType: moduleItems.itemType, moduleId: modules.id,
    courseId: courses.id, slug: courses.slug, hasDualTrack: courses.hasDualTrack,
    maxPlaybackSpeed: courses.maxPlaybackSpeed, timezone: user.timezone,
    enrollmentId: enrollments.id, selectedTrack: enrollments.selectedTrack, startedAt: enrollments.startedAt,
    role: user.role, fullAccessAt: enrollments.fullAccessAt,
  }).from(moduleItems)
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .innerJoin(enrollments, eq(enrollments.courseId, courses.id))
    .innerJoin(user, eq(user.id, enrollments.userId))
    .where(and(eq(moduleItems.id, itemId), eq(user.id, userId), isNull(enrollments.softCancelledAt), eq(courses.isPublished, true))).limit(1);
  if (!row) return null;
  const timeZone = safeTimeZone(row.timezone);
  // This path runs for every playback heartbeat. Fetch only pacing data, never video metadata or quiz banks.
  const [itemRows, submissionRows] = await Promise.all([
    db.select({
      id: moduleItems.id, itemType: moduleItems.itemType, title: moduleItems.title, orderIndex: moduleItems.orderIndex,
      moduleId: modules.id, moduleOrder: modules.orderIndex, missionId: modules.missionId,
      track: missions.trackKey, isBonusReward: missions.isBonusReward, assignmentId: assignments.id,
      early: itemProgress.earlyUnlockHours, passedAt: moduleProgress.quizPassedAt,
      studied: sql<boolean>`coalesce(${itemProgress.isCompleted}, false) or ${itemProgress.playback} is not null`,
    }).from(moduleItems)
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .leftJoin(missions, eq(missions.id, modules.missionId))
      .leftJoin(assignments, eq(assignments.moduleItemId, moduleItems.id))
      .leftJoin(itemProgress, and(eq(itemProgress.enrollmentId, row.enrollmentId), eq(itemProgress.moduleItemId, moduleItems.id)))
      .leftJoin(moduleProgress, and(eq(moduleProgress.enrollmentId, row.enrollmentId), eq(moduleProgress.moduleId, modules.id)))
      .where(eq(modules.courseId, row.courseId))
      .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex)),
    db.selectDistinctOn([assignmentSubmissions.assignmentId], {
      assignmentId: assignmentSubmissions.assignmentId, status: assignmentSubmissions.adminStatus,
    }).from(assignmentSubmissions)
      .where(and(eq(assignmentSubmissions.userId, userId), eq(assignmentSubmissions.enrollmentId, row.enrollmentId)))
      .orderBy(assignmentSubmissions.assignmentId, desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id)),
  ]);
  const approvedIds = new Set(submissionRows.filter(s => s.status === "approved").map(entry => entry.assignmentId));
  const track = row.hasDualTrack ? row.selectedTrack : null;
  const branchStart = row.hasDualTrack
    ? itemRows.find(item => isBranchTrack(item.track))?.moduleOrder ?? Infinity
    : Infinity;
  const coreModules: (PacingModule & {orderIndex:number})[] = [];
  const bonusModules: typeof coreModules = [];
  const itemsByModule = new Map<string, (SequentialHomeworkItem & PacingItem)[]>();
  const earlyByItem = new Map<string, number>();
  const passedModules = new Set<string>();
  for (const item of itemRows) {
    const bonus = item.isBonusReward === true || item.track === "bonus";
    if (!isModuleInTrack({ trackKey: item.track ?? "shared", isBonusReward: bonus }, track, item.moduleOrder, branchStart)) continue;
    if (item.passedAt) passedModules.add(item.moduleId);
    if (item.early) earlyByItem.set(item.id, item.early);
    if (!itemsByModule.has(item.moduleId)) {
      (bonus ? bonusModules : coreModules).push({ id:item.moduleId, missionId:item.missionId, orderIndex:item.moduleOrder });
      itemsByModule.set(item.moduleId, []);
    }
    itemsByModule.get(item.moduleId)!.push(item);
  }
  const coreHomeworkGate = computeSequentialHomeworkGate(coreModules, itemsByModule, approvedIds);
  const bonusHomeworkGate = computeSequentialHomeworkGate(bonusModules, itemsByModule, approvedIds);

  const core = scheduleModules(coreModules, itemsByModule, {
    startedAt: row.startedAt, timeZone, earlyByItem, passedModules,
  });
  const bonus = scheduleModules(bonusModules, itemsByModule, {
    startedAt: row.startedAt, timeZone, earlyByItem, passedModules,
    startOrdinal: core.classCount, ignoreGate: true,
  });
  const lesson = itemRows.find(item => item.id === itemId);
  const alwaysOpen = hasFullAccess(row.role, row.fullAccessAt) || staysOpen({
    studied: lesson?.studied, submitted: submissionRows.some(entry => entry.assignmentId === lesson?.assignmentId),
    quizPassed: row.itemType === "quiz" && passedModules.has(row.moduleId),
  });
  const opensAt = core.itemUnlock.get(itemId) ?? bonus.itemUnlock.get(itemId);
  if (!opensAt || !(alwaysOpen || (core.moduleGate.get(row.moduleId) ?? bonus.moduleGate.get(row.moduleId)))) return null;
  const homeworkLock = alwaysOpen ? null : coreHomeworkGate.lockByItemId.get(itemId)
    ?? bonusHomeworkGate.lockByItemId.get(itemId)
    ?? null;

  return {
    enrollmentId: row.enrollmentId,
    courseId: row.courseId,
    courseSlug: row.slug,
    itemType: row.itemType as WorkspaceItemType,
    unlockAt: alwaysOpen ? row.startedAt : opensAt,
    scheduledAt: new Date(opensAt.getTime() + (earlyByItem.get(itemId) ?? 0) * HOUR_MS),
    hasDualTrack: row.hasDualTrack,
    maxPlaybackSpeed: row.maxPlaybackSpeed,
    homeworkLock,
  };
}

export async function canAccessStudyTools(userId: string, itemId: string) {
  const access = await getItemSchedule(userId, itemId);
  return !!access && access.itemType !== "quiz" && !access.homeworkLock && access.unlockAt.getTime() <= Date.now();
}

export async function getCourseBySlugForEnrollment(slug: string) {
  const [course] = await db.select({
    id: courses.id,
    slug: courses.slug,
    code: courses.code,
    title: courses.title,
    category: courses.category,
    totalHours: courses.totalHours,
    hasDualTrack: courses.hasDualTrack,
    maxPlaybackSpeed: courses.maxPlaybackSpeed,
    dripHourLocal: courses.dripHourLocal,
    enabledPlugins: courses.enabledPlugins,
  }).from(courses).where(and(eq(courses.slug, slug), eq(courses.isPublished, true))).limit(1);
  return course ?? null;
}
