import { and, eq, sql } from "drizzle-orm";
import { assignments, classVideos, courses, db, missions, moduleItems, modules, quizzes } from "@/db";
import { MAX_CLASS_PARTS } from "@/lib/class-parts";
import { youtubeId, type StudioChange } from "@/lib/studio";
import { assignmentKinds, courseQuality, validTeachingLanguage, type CourseReview } from "./course-quality";
import { verifyVideo } from "./youtube-sourcer";
import { distinctSegment, hasRegionLimits, hasVerifiedVideo, matchesTeachingAudio } from "./video-verification";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Lesson = CourseReview["lessons"][number];
type Move = Extract<StudioChange, { action: "move" }>;
export class StudioError extends Error {}

function requireValue<T>(value: T | null | undefined, message = "This record does not belong to the selected course."): T {
  if (value == null) throw new StudioError(message);
  return value;
}

function nextOrder(rows: { orderIndex: number }[]) {
  return Math.max(0, ...rows.map(row => row.orderIndex)) + 1;
}

async function invalidateVideos(tx: Tx, id: string) {
  await tx.update(moduleItems).set({ sourcing: { status: "needs_review", reason: "Review the changed lesson and its videos." } })
    .where(eq(moduleItems.id, id));
}

// Each move runs under the parent course lock. A free index prevents a temporary collision
// with the sibling unique constraint even when the existing indexes have gaps.
async function move(tx: Tx, report: CourseReview, change: Move) {
  const lesson = report.lessons.find(row => change.kind === "lesson" ? row.id === change.id :
    row.videos.some(video => video.key === change.id));
  const siblings = change.kind === "mission" ? report.missions
    : change.kind === "module" ? report.modules
      : change.kind === "lesson" ? report.lessons.filter(row => row.moduleId === lesson?.moduleId)
        : requireValue(lesson).videos.map(video => ({ id: video.key, orderIndex: video.orderIndex }));
  const index = siblings.findIndex(row => row.id === change.id);
  const current = requireValue(siblings[index]);
  const other = requireValue(siblings[index + (change.direction === "up" ? -1 : 1)], "Already at the edge of the list.");
  const table = change.kind === "mission" ? missions : change.kind === "module" ? modules
    : change.kind === "lesson" ? moduleItems : classVideos;
  const update = (id: string, orderIndex: number) => tx.update(table).set({ orderIndex }).where(eq(table.id, id));
  if (change.kind === "mission") {
    // Older courses can have overlapping positions across tracks. Normalize the full mission list first.
    const ordered = [...siblings];
    ordered[index] = other;
    ordered[index + (change.direction === "up" ? -1 : 1)] = current;
    const offset = nextOrder(siblings);
    for (const [i, row] of ordered.entries()) await update(row.id, offset + i);
    for (const [i, row] of ordered.entries()) await update(row.id, i + 1);
  } else {
    await update(current.id, nextOrder(siblings));
    await update(other.id, current.orderIndex);
    await update(current.id, other.orderIndex);
  }
  if (change.kind === "video") await invalidateVideos(tx, requireValue(lesson).id);
}

function verifiedTimeRange(start: number, end: number, duration: number) {
  if (start >= end || end > duration) throw new StudioError("Choose a segment inside the verified video duration.");
}

export async function assertCatalogVideoUsage(tx: Tx, proposed: {
  videoId: string; itemId: string; key?: string; start: number; end: number; reuseReason?: string;
}) {
  // Share the automatic worker's lock, including when no placement exists yet.
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"yt:" + proposed.videoId}))`);
  const placements = await tx.select({
    key: classVideos.id, itemId: classVideos.moduleItemId, title: moduleItems.title, code: courses.code,
    duration: classVideos.durationSeconds,
    start: sql<string | null>`${classVideos.metadata}->>'startSeconds'`,
    end: sql<string | null>`${classVideos.metadata}->>'endSeconds'`,
  }).from(classVideos).innerJoin(moduleItems,eq(classVideos.moduleItemId,moduleItems.id))
    .innerJoin(modules,eq(moduleItems.moduleId,modules.id)).innerJoin(courses,eq(courses.id,modules.courseId))
    .where(eq(classVideos.youtubeVideoId,proposed.videoId));
  for (const row of placements) {
    if (row.key === proposed.key && row.itemId === proposed.itemId) continue;
    if (row.itemId === proposed.itemId || !distinctSegment(proposed.start,proposed.end,
        Number(row.start ?? 0),Number(row.end ?? row.duration),proposed.reuseReason)) {
      throw new StudioError("Video already used in " + row.code + " / " + row.title +
        ". Reuse requires separate lessons, non-overlapping segments and a reason.");
    }
  }
}

async function applyVideo(tx: Tx, lesson: Lesson, change: Extract<StudioChange, { action: "video" }>,
  details: Awaited<ReturnType<typeof verifyVideo>>) {
  const detail = requireValue(details, "YouTube could not verify a public, embeddable video. No changes were saved.");
  if (hasRegionLimits(detail.regionRestriction)) throw new StudioError("Choose a lecture without regional restrictions.");
  const old = change.key ? requireValue(lesson.videos.find(v => v.key === change.key)) : null;
  if (old && !change.confirmReplace) throw new StudioError("Confirm the video replacement.");
  if (!old && lesson.videos.length >= MAX_CLASS_PARTS) throw new StudioError(`Each class can contain at most ${MAX_CLASS_PARTS} videos.`);
  const start = change.start ?? 0;
  const end = change.end ?? detail.durationSeconds;
  verifiedTimeRange(start, end, detail.durationSeconds);
  await assertCatalogVideoUsage(tx, { videoId:detail.videoId, itemId:lesson.id, key:change.key,
    start, end, reuseReason:change.reuseReason });
  const values = {
    title: detail.title, durationSeconds: detail.durationSeconds, youtubeVideoId: detail.videoId,
    youtubeStatus: "active" as const, fallbackSuggestions: [],
    metadata: { ...detail, startSeconds: start, endSeconds: end, reuseReason: change.reuseReason,
      ...(old ? { replacedAt: new Date().toISOString() } : {}) },
  };
  if (old) await tx.update(classVideos).set(values).where(eq(classVideos.id, old.key));
  else await tx.insert(classVideos).values({ ...values, moduleItemId: lesson.id, orderIndex: nextOrder(lesson.videos) });
  await invalidateVideos(tx, lesson.id);
}

async function approveVideos(tx: Tx, report: CourseReview, lesson: Lesson, languages: string[], adminId: string) {
  if (!lesson.videos.length || lesson.videos.length !== languages.length ||
      languages.some((language, i) => !validTeachingLanguage(report.course.code, language, lesson.videos[i].metadata))) {
    throw new StudioError("Confirm the teaching language. Bangla-medium lessons allow English only for verified beginner fallback proposals.");
  }
  const approvedAt = new Date().toISOString();
  for (const [i, video] of lesson.videos.entries()) {
    const data = video.metadata;
    if (video.status !== "active" || !hasVerifiedVideo(data, video.id, video.title, video.duration)) {
      throw new StudioError("Verify each video using a live YouTube check before approval.");
    }
    if (!matchesTeachingAudio(data?.defaultAudioLanguage,languages[i])) {
      throw new StudioError("Teaching language conflicts with the verified audio track for " + video.title + ".");
    }
    await tx.update(classVideos).set({
      metadata: { ...data, approvedAt, approvedBy: adminId, language: languages[i], languageConfirmed: true },
    }).where(eq(classVideos.id, video.key));
  }
  await tx.update(moduleItems).set({
    sourcing: { ...lesson.sourcing, status: "approved", reason: null, approvedAt, approvedBy: adminId, coverageConfirmed: true },
  }).where(eq(moduleItems.id, lesson.id));
}

export async function editCourse(courseId: string, revision: string, change: StudioChange, adminId: string) {
  const videoId = change.action === "video" ? requireValue(youtubeId(change.url), "Enter a valid HTTPS YouTube URL or video ID.") : null;
  // Do not hold database locks over network calls.
  const details = videoId ? await verifyVideo(videoId) : null;
  await db.transaction(async tx => {
    const [row] = await tx.select({ isPublished: courses.isPublished }).from(courses).where(eq(courses.id, courseId)).for("update");
    if (!row || row.isPublished) throw new StudioError("Only draft courses can be edited. Reload Course Studio.");
    const report = await courseQuality(courseId, tx);
    if (report.revision !== revision) throw new StudioError("The course changed since this preview. Reload it before saving.");
    if (change.action === "course") {
      const { title, summary, language, totalHours, category, hasDualTrack, maxPlaybackSpeed, enabledPlugins, difficulty } = change;
      const metadata = report.course.roadmapMetadata;
      await tx.update(courses).set({
        title, summary, language, totalHours, category, hasDualTrack, maxPlaybackSpeed, enabledPlugins,
        roadmapMetadata: { ...(metadata && typeof metadata === "object" ? metadata : {}), difficulty },
      }).where(eq(courses.id, courseId));
    } else if (change.action === "mission") {
      const values = { title: change.title, trackKey: change.trackKey, isBonusReward: change.trackKey === "bonus" };
      if (change.id) {
        const current = requireValue(report.missions.find(m => m.id === change.id));
        const conflict = report.missions.some(m => m.id !== current.id && m.trackKey === change.trackKey && m.orderIndex === current.orderIndex);
        await tx.update(missions).set({ ...values, orderIndex: conflict ? nextOrder(report.missions) : current.orderIndex })
          .where(eq(missions.id, current.id));
      } else await tx.insert(missions).values({ ...values, courseId, orderIndex: nextOrder(report.missions) });
    } else if (change.action === "module") {
      if (change.missionId) requireValue(report.missions.find(m => m.id === change.missionId));
      const { title, missionId, learningObjectives, isCareerPrep } = change;
      const values = { title, missionId, learningObjectives, isCareerPrep };
      if (change.id) {
        requireValue(report.modules.find(m => m.id === change.id));
        await tx.update(modules).set(values).where(eq(modules.id, change.id));
      } else await tx.insert(modules).values({ ...values, courseId, orderIndex: nextOrder(report.modules) });
    } else if (change.action === "lesson") {
      requireValue(report.modules.find(m => m.id === change.moduleId));
      const siblings = report.lessons.filter(l => l.moduleId === change.moduleId);
      const values = {
        title: change.title, targetDurationMinutes: change.type === "quiz" ? 20 : change.minutes,
        learningInsights: change.insights, instructionMarkdown: change.instruction || null, topicBullets: change.topics,
      };
      if (change.id) {
        const lesson = requireValue(siblings.find(l => l.id === change.id && l.type === change.type));
        await tx.update(moduleItems).set(values).where(eq(moduleItems.id, lesson.id));
        if (lesson.videos.length) await invalidateVideos(tx, lesson.id);
      } else await tx.insert(moduleItems).values({
        ...values, moduleId: change.moduleId, itemType: change.type, orderIndex: nextOrder(siblings),
      });
    } else if (change.action === "move") {
      await move(tx, report, change);
    } else {
      const lesson = requireValue(report.lessons.find(l => l.id === change.id));
      if (change.action === "quiz") {
        if (lesson.type !== "quiz") throw new StudioError("Select a quiz checkpoint.");
        const questionBank = change.questions.map(q => ({ ...q, draft: !change.reviewed }));
        const values = { questionBank, passThreshold: 90 };
        await tx.insert(quizzes).values({ ...values, moduleItemId: lesson.id })
          .onConflictDoUpdate({ target: quizzes.moduleItemId, set: values });
        await tx.update(moduleItems).set({ targetDurationMinutes: 20 }).where(eq(moduleItems.id, lesson.id));
      } else if (change.action === "assignment") {
        if (lesson.type !== "assignment" && lesson.type !== "project" && lesson.type !== "capstone") {
          throw new StudioError("Select an assignment, project or capstone.");
        }
        const values = { courseId, prompt: change.prompt, rubric: change.rubric, type: assignmentKinds[lesson.type] };
        await tx.insert(assignments).values({ ...values, moduleItemId: lesson.id })
          .onConflictDoUpdate({ target: assignments.moduleItemId, set: values });
        await tx.update(moduleItems).set({ instructionMarkdown: change.prompt }).where(eq(moduleItems.id, lesson.id));
      } else {
        if (!["class", "conceptual_session"].includes(lesson.type)) throw new StudioError("Select a teaching session.");
        if (change.action === "video") await applyVideo(tx, lesson, change, details);
        if (change.action === "removeVideo") {
          requireValue(lesson.videos.find(v => v.key === change.key));
          await tx.delete(classVideos).where(and(eq(classVideos.id, change.key), eq(classVideos.moduleItemId, lesson.id)));
          await invalidateVideos(tx, lesson.id);
        }
        if (change.action === "approveVideos") await approveVideos(tx, report, lesson, change.languages, adminId);
      }
    }
  });
}
