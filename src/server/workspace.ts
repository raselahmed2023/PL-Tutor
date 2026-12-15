import { and, asc, desc, eq, gte, isNotNull } from "drizzle-orm";
import {
  assignments,
  assignmentSubmissions,
  classVideos,
  courses,
  db,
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
  safeTimeZone,
  type EarlyUnlockHours,
  type HomeworkGateLock,
  type SequentialHomeworkItem,
} from "./drip-engine";
import { findActiveEnrollment, type SelectedTrack } from "./enrollment-service";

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

export interface WorkspaceVideo {
  id: string;
  orderIndex: number;
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
}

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
  videos: WorkspaceVideo[];
  quiz: WorkspaceQuizInfo | null;
  assignment: WorkspaceAssignmentInfo | null;
  submission: WorkspaceSubmission | null;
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
  enrollment: { id: string; selectedTrack: SelectedTrack | null; startedAt: string };
  needsTrackSelection: boolean;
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
  return selectedTrack ?? "industry";
}

function isModuleInTrack(
  mission: { trackKey: string; isBonusReward: boolean } | undefined,
  track: SelectedTrack | null,
) {
  if (!mission) return true;
  if (mission.isBonusReward || mission.trackKey === "shared" || mission.trackKey === "bonus") return true;
  return track !== null && mission.trackKey === track;
}

interface ScheduleMaps {
  itemUnlock: Map<string, Date>;
  moduleUnlock: Map<string, Date>;
  moduleGate: Map<string, boolean>;
}

function scheduleModules(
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
    for (const item of items) {
      if (item.itemType === "class" || item.itemType === "conceptual_session") {
        ordinal += 1;
        const early = (options.earlyByItem.get(item.id) ?? 0) as EarlyUnlockHours;
        const unlock = computeUnlockAt(ordinal, options.startedAt, options.timeZone, early);
        itemUnlock.set(item.id, unlock);
        lastClassUnlock = unlock;
      } else if (lastClassUnlock) {
        itemUnlock.set(item.id, lastClassUnlock);
      }
    }
    const baseline = lastClassUnlock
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

  const [learner] = await db.select({ timezone: user.timezone, gemsBalance: user.gemsBalance })
    .from(user).where(eq(user.id, userId));
  const timeZone = safeTimeZone(learner?.timezone);

  const courseMissions = await db.select({
    id: missions.id,
    title: missions.title,
    orderIndex: missions.orderIndex,
    trackKey: missions.trackKey,
    isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, course.id))
    .orderBy(asc(missions.orderIndex), asc(missions.id));
  const missionById = new Map(courseMissions.map((mission) => [mission.id, mission]));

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
  }).from(moduleItems)
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, course.id))
    .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex));

  const videoRows = await db.select({
    id: classVideos.id,
    moduleItemId: classVideos.moduleItemId,
    orderIndex: classVideos.orderIndex,
    title: classVideos.title,
    youtubeVideoId: classVideos.youtubeVideoId,
    durationSeconds: classVideos.durationSeconds,
  }).from(classVideos)
    .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(and(eq(modules.courseId, course.id),eq(classVideos.youtubeStatus,"active")))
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
    .where(and(eq(assignmentSubmissions.userId, userId), gte(assignmentSubmissions.createdAt, enrollment.startedAt), eq(assignments.courseId, course.id)))
    .orderBy(desc(assignmentSubmissions.createdAt), desc(assignmentSubmissions.id));
  const latestSubmission = new Map<string, WorkspaceSubmission>();
  for (const row of submissionRows) {
    if (!latestSubmission.has(row.assignmentId)) {
      latestSubmission.set(row.assignmentId, {
        id: row.id,
        submissionUrl: row.submissionUrl,
        demoUrl: row.demoUrl,
        submissionContent: row.submissionContent,
        score: row.score,
        feedback: typeof row.feedback === "object" && row.feedback && "admin_feedback" in row.feedback && typeof row.feedback.admin_feedback === "string" ? row.feedback.admin_feedback : null,
        adminStatus: row.adminStatus,
        createdAt: row.createdAt.toISOString(),
      });
    }
  }

  const videosByItem = new Map<string, WorkspaceVideo[]>();
  for (const video of videoRows) {
    const list = videosByItem.get(video.moduleItemId);
    const entry: WorkspaceVideo = {
      id: video.id,
      orderIndex: video.orderIndex,
      title: video.title,
      youtubeVideoId: video.youtubeVideoId,
      durationSeconds: video.durationSeconds,
    };
    if (list) list.push(entry);
    else videosByItem.set(video.moduleItemId, [entry]);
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
  const includedModules = courseModules.filter((module) =>
    isModuleInTrack(module.missionId ? missionById.get(module.missionId) : undefined, track));
  const coreModules = includedModules.filter((module) => {
    const mission = module.missionId ? missionById.get(module.missionId) : undefined;
    return !mission?.isBonusReward;
  });
  const bonusModules = includedModules.filter((module) => {
    const mission = module.missionId ? missionById.get(module.missionId) : undefined;
    return !!mission?.isBonusReward;
  });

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

  const submittedAssignmentIds = new Set([...latestSubmission].filter(([,s])=>s.adminStatus !== "revision_requested").map(([id])=>id));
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
    const moduleUnlockAt = moduleUnlock.get(module.id) ?? enrollment.startedAt;
    const gateOpen = moduleGate.get(module.id) ?? true;
    const moduleHomeworkLock = homeworkLockByModule.get(module.id) ?? null;
    const moduleIsUnlocked = gateOpen && !moduleHomeworkLock && now >= moduleUnlockAt.getTime();
    const quizPassed = passedModules.has(module.id);

    const builtItems: WorkspaceItem[] = items.map((item) => {
      const progress = progressByItem.get(item.id);
      const early = (progress?.earlyUnlockHours ?? 0) as EarlyUnlockHours;
      const unlockAt = itemUnlock.get(item.id) ?? moduleUnlockAt;
      const itemHomeworkLock = homeworkLockByItem.get(item.id) ?? null;
      const itemIsUnlocked = gateOpen && !itemHomeworkLock && now >= unlockAt.getTime();
      const quiz = quizByItem.get(item.id) ?? null;
      const assignment = assignmentByItem.get(item.id) ?? null;
      return {
        id: item.id,
        title: item.title,
        itemType: item.itemType as WorkspaceItemType,
        orderIndex: item.orderIndex,
        targetDurationMinutes: item.targetDurationMinutes,
        topicBullets: item.topicBullets ?? [],
        learningInsights: item.learningInsights ?? null,
        instructionMarkdown: item.instructionMarkdown ?? null,
        pluginData: item.pluginData ?? null,
        videos: itemIsUnlocked ? videosByItem.get(item.id) ?? [] : [],
        quiz,
        assignment,
        submission: assignment ? latestSubmission.get(assignment.id) ?? null : null,
        progress: progress
          ? {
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
        lockReason: !gateOpen ? "Pass the previous quiz first" : itemHomeworkLock?.message ?? null,
        blockedByHomework: itemHomeworkLock,
        requiresSubmissionToAdvance: homeworkGateItemIds.has(item.id),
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
      lockReason: moduleHomeworkLock?.message ?? null,
      blockedByHomework: moduleHomeworkLock,
      items: builtItems,
    };
  });

  // Order: core by module order, then bonus.
  builtModules.sort((a, b) => {
    if (a.isBonusReward !== b.isBonusReward) return a.isBonusReward ? 1 : -1;
    return a.orderIndex - b.orderIndex;
  });

  return {
    status: "ok",
    data: {
      course,
      enrollment: {
        id: enrollment.id,
        selectedTrack: enrollment.selectedTrack,
        startedAt: enrollment.startedAt.toISOString(),
      },
      needsTrackSelection: course.hasDualTrack && !enrollment.selectedTrack,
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
  unlockAt: Date;
  hasDualTrack: boolean;
  homeworkLock: HomeworkGateLock | null;
}

export async function getItemSchedule(userId: string, itemId: string): Promise<ItemSchedule | null> {
  const [row] = await db.select({
    id: moduleItems.id,
    itemType: moduleItems.itemType,
    moduleId: moduleItems.moduleId,
    courseId: modules.courseId,
    missionId: modules.missionId,
  }).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(moduleItems.id, itemId)).limit(1);
  if (!row) return null;

  const enrollment = await findActiveEnrollment(userId, row.courseId);
  if (!enrollment) return null;

  const [course] = await db.select({ hasDualTrack: courses.hasDualTrack, slug: courses.slug }).from(courses)
    .where(and(eq(courses.id, row.courseId),eq(courses.isPublished,true)));
  if (!course) return null;
  const [learner] = await db.select({ timezone: user.timezone }).from(user).where(eq(user.id, userId));
  const timeZone = safeTimeZone(learner?.timezone);

  const courseMissions = await db.select({
    id: missions.id, trackKey: missions.trackKey, isBonusReward: missions.isBonusReward,
  }).from(missions).where(eq(missions.courseId, row.courseId));
  const missionById = new Map(courseMissions.map((mission) => [mission.id, mission]));
  const track: SelectedTrack | null = course?.hasDualTrack ? enrollment.selectedTrack ?? "industry" : null;

  const courseModules = await db.select({
    id: modules.id, missionId: modules.missionId, orderIndex: modules.orderIndex,
  }).from(modules).where(eq(modules.courseId, row.courseId)).orderBy(asc(modules.orderIndex));
  const itemRows = await db.select({
    id: moduleItems.id,
    moduleId: moduleItems.moduleId,
    itemType: moduleItems.itemType,
    title: moduleItems.title,
    orderIndex: moduleItems.orderIndex,
  }).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, row.courseId))
    .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex));
  const assignmentRows = await db.select({
    id: assignments.id,
    moduleItemId: assignments.moduleItemId,
  }).from(assignments)
    .innerJoin(moduleItems, eq(moduleItems.id, assignments.moduleItemId))
    .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .where(eq(modules.courseId, row.courseId));
  const assignmentIdByItem = new Map(assignmentRows.map((entry) => [entry.moduleItemId, entry.id]));
  const submissionRows = await db.selectDistinctOn([assignmentSubmissions.assignmentId],{ assignmentId: assignmentSubmissions.assignmentId, status:assignmentSubmissions.adminStatus })
    .from(assignmentSubmissions)
    .innerJoin(assignments, eq(assignments.id, assignmentSubmissions.assignmentId))
    .where(and(eq(assignmentSubmissions.userId, userId), gte(assignmentSubmissions.createdAt, enrollment.startedAt), eq(assignments.courseId, row.courseId)))
    .orderBy(assignmentSubmissions.assignmentId,desc(assignmentSubmissions.createdAt),desc(assignmentSubmissions.id));
  const submittedAssignmentIds = new Set(submissionRows.filter(s=>s.status !== "revision_requested").map((entry) => entry.assignmentId));
  const earlyRows = await db.select({
    moduleItemId: itemProgress.moduleItemId, earlyUnlockHours: itemProgress.earlyUnlockHours,
  }).from(itemProgress).where(eq(itemProgress.enrollmentId, enrollment.id));
  const passedRows = await db.select({ moduleId: moduleProgress.moduleId, quizPassedAt: moduleProgress.quizPassedAt })
    .from(moduleProgress).where(eq(moduleProgress.enrollmentId, enrollment.id));
  const passedModules = new Set(passedRows.filter((m) => m.quizPassedAt !== null).map((m) => m.moduleId));

  const included = courseModules.filter((module) =>
    isModuleInTrack(module.missionId ? missionById.get(module.missionId) : undefined, track));
  const coreModules = included.filter((module) => !missionById.get(module.missionId ?? "")?.isBonusReward);
  const bonusModules = included.filter((module) => missionById.get(module.missionId ?? "")?.isBonusReward);
  const itemsByModule = new Map<string, PacingItem[]>();
  const gateItemsByModule = new Map<string, SequentialHomeworkItem[]>();
  for (const item of itemRows) {
    const assignmentId = assignmentIdByItem.get(item.id) ?? null;
    const list = itemsByModule.get(item.moduleId);
    const entry = {
      id: item.id,
      itemType: item.itemType,
      title: item.title,
      orderIndex: item.orderIndex,
      assignmentId,
    };
    if (list) list.push(entry);
    else itemsByModule.set(item.moduleId, [entry]);
    const gateList = gateItemsByModule.get(item.moduleId);
    const gateEntry = {
      id: item.id,
      moduleId: item.moduleId,
      orderIndex: item.orderIndex,
      itemType: item.itemType,
      title: item.title,
      assignmentId,
    };
    if (gateList) gateList.push(gateEntry);
    else gateItemsByModule.set(item.moduleId, [gateEntry]);
  }
  const earlyByItem = new Map(earlyRows.map((r) => [r.moduleItemId, r.earlyUnlockHours]));
  const coreHomeworkGate = computeSequentialHomeworkGate(coreModules, gateItemsByModule, submittedAssignmentIds);
  const bonusHomeworkGate = computeSequentialHomeworkGate(bonusModules, gateItemsByModule, submittedAssignmentIds);

  const core = scheduleModules(coreModules, itemsByModule, {
    startedAt: enrollment.startedAt, timeZone, earlyByItem, passedModules,
  });
  const bonus = scheduleModules(bonusModules, itemsByModule, {
    startedAt: enrollment.startedAt, timeZone, earlyByItem, passedModules,
    startOrdinal: core.classCount, ignoreGate: true,
  });
  const unlockAt = core.itemUnlock.get(itemId) ?? bonus.itemUnlock.get(itemId);
  if (!unlockAt || !(core.moduleGate.get(row.moduleId) ?? bonus.moduleGate.get(row.moduleId))) return null;
  const homeworkLock = coreHomeworkGate.lockByItemId.get(itemId)
    ?? bonusHomeworkGate.lockByItemId.get(itemId)
    ?? null;

  return {
    enrollmentId: enrollment.id,
    courseId: row.courseId,
    courseSlug: course?.slug ?? "",
    itemType: row.itemType as WorkspaceItemType,
    unlockAt,
    hasDualTrack: course?.hasDualTrack ?? false,
    homeworkLock,
  };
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
