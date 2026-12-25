import { createHash } from "node:crypto";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { assignments, classVideos, courses, db, missions, moduleItems, modules, quizzes } from "@/db";
import { validQuiz, validRubric } from "@/lib/assessment-quality";
import { MAX_CLASS_PARTS } from "@/lib/class-parts";
import { courseBranchTracks, isBranchTrack } from "@/lib/tracks";
import { auditYouTubeVideos } from "./youtube-sourcer";
import { distinctSegment, hasRegionLimits, hasVerifiedVideo, matchesTeachingAudio, MAX_CLASS_VIDEO_SECONDS, MIN_CLASS_VIDEO_SECONDS } from "./video-verification";

export { validQuiz, validRubric };

export function curriculumRevision(content: unknown) {
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export function validPlaylist(minutes: number, seconds: number, count: number, _conceptual = false) {
  void _conceptual;
  if (!Number.isFinite(minutes) || minutes < 1 || count < 1 || count > MAX_CLASS_PARTS) return false;
  return Number.isFinite(seconds)
    && seconds >= MIN_CLASS_VIDEO_SECONDS
    && seconds <= MAX_CLASS_VIDEO_SECONDS * count;
}

export const assignmentKinds = {
  assignment: "optional_assignment", project: "module_project", capstone: "final_capstone",
} as const;

export function validTeachingLanguage(code: string, language: unknown, metadata?: {
  englishFallback?: unknown; videoId?: unknown; languageConfirmed?: unknown; defaultAudioLanguage?: unknown;
} | null) {
  if (typeof language !== "string") return false;
  // An English proposal is scoped to the exact course and officially verified audio track.
  // Manual uploads, regular sourcing and direct dead-link swaps keep their original policy.
  if (/^PL-(TUR|ARA|CHN)-101$/.test(code) && /^(en|english)$/i.test(language)) {
    const proof = metadata?.englishFallback;
    return !!proof && typeof proof === "object" && "courseCode" in proof && proof.courseCode === code &&
      "videoId" in proof && typeof proof.videoId === "string" && proof.videoId === metadata?.videoId &&
      metadata.languageConfirmed === true && typeof metadata.defaultAudioLanguage === "string" &&
      /^en(?:[-_]|$)/i.test(metadata.defaultAudioLanguage);
  }
  return /^PL-(TUR|ARA|CHN)-/.test(code)
    ? /^(bn|bangla|bengali)$/i.test(language)
    : /^(en|english|hi|hindi|bn|bangla|bengali)$/i.test(language);
}

async function readCourse(id: string, executor: Pick<typeof db, "select">) {
  // A transaction uses a single pg client. Finish each query before sending the next.
  const [course] = await executor.select({
      id: courses.id, title: courses.title, code: courses.code, slug: courses.slug,
      category: courses.category, summary: courses.summary, totalHours: courses.totalHours,
      language: courses.language, hasDualTrack: courses.hasDualTrack, enabledPlugins: courses.enabledPlugins,
      maxPlaybackSpeed: courses.maxPlaybackSpeed, roadmapMetadata: courses.roadmapMetadata,
      isPublished: courses.isPublished, dripHourLocal: courses.dripHourLocal,
    }).from(courses).where(eq(courses.id, id));
  if (!course) return null;
  const missionRows = await executor.select().from(missions).where(eq(missions.courseId, id)).orderBy(asc(missions.orderIndex), asc(missions.id));
  const moduleRows = await executor.select().from(modules).where(eq(modules.courseId, id)).orderBy(asc(modules.orderIndex), asc(modules.id));
  const rows = await executor.select({
      id: moduleItems.id, moduleId: modules.id, module: modules.title, orderIndex: moduleItems.orderIndex,
      title: moduleItems.title, type: moduleItems.itemType, topics: moduleItems.topicBullets,
      minutes: moduleItems.targetDurationMinutes, insights: moduleItems.learningInsights, sourcing: moduleItems.sourcing,
      instruction: moduleItems.instructionMarkdown, pluginData: moduleItems.pluginData, bank: quizzes.questionBank,
      threshold: quizzes.passThreshold, prompt: assignments.prompt, rubric: assignments.rubric,
      kind: assignments.type, assignmentCourseId: assignments.courseId,
    }).from(moduleItems).innerJoin(modules, eq(moduleItems.moduleId, modules.id))
      .leftJoin(assignments, eq(assignments.moduleItemId, moduleItems.id))
      .leftJoin(quizzes, eq(quizzes.moduleItemId, moduleItems.id))
      .where(eq(modules.courseId, id)).orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex), asc(moduleItems.id));
  const videoRows = await executor.select({
      key: classVideos.id, item: classVideos.moduleItemId, id: classVideos.youtubeVideoId,
      title: classVideos.title, orderIndex: classVideos.orderIndex, metadata: classVideos.metadata,
      status: classVideos.youtubeStatus, duration: classVideos.durationSeconds, backups: classVideos.fallbackSuggestions,
    }).from(classVideos).innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId)).where(eq(modules.courseId, id))
      .orderBy(asc(classVideos.moduleItemId), asc(classVideos.orderIndex), asc(classVideos.id));
  const byItem = new Map<string, typeof videoRows>();
  for (const video of videoRows) {
    const list = byItem.get(video.item) ?? [];
    list.push(video);
    byItem.set(video.item, list);
  }
  const lessons = rows.map(row => ({ ...row, videos: byItem.get(row.id) ?? [] }));
  return { course, missions: missionRows, modules: moduleRows, lessons };
}

export type Curriculum = NonNullable<Awaited<ReturnType<typeof readCourse>>>;
type Lesson = Curriculum["lessons"][number];

export function inspectCurriculum({ course, missions, modules, lessons }: Curriculum) {
  const issues: string[] = [];
  if (!course.title.trim() || !course.summary.trim() || !course.language.trim() || !course.slug.trim()
      || course.totalHours < 1) issues.push("Supply a course title, summary, language, slug and positive hours.");
  if (!modules.length) issues.push("Add modules to the course roadmap.");
  const branches = courseBranchTracks(missions);
  if (course.hasDualTrack && !["shared", ...branches].every(key => missions.some(m => m.trackKey === key))) {
    issues.push(`Dual-track roadmaps need shared, ${branches[0]} and ${branches[1]} missions.`);
  }
  for (const mission of missions) {
    if (!mission.title.trim() || !modules.some(m => m.missionId === mission.id)) {
      issues.push(mission.title + " — name this mission and add modules.");
    }
    if (mission.isBonusReward !== (mission.trackKey === "bonus") ||
        (!course.hasDualTrack && isBranchTrack(mission.trackKey))) {
      issues.push(mission.title + " — check the mission track and bonus settings.");
    }
  }
  const trackByModule = new Map<string, string>();
  for (const mod of modules) {
    const mission = missions.find(m => m.id === mod.missionId);
    const track = mission?.trackKey ?? "shared";
    trackByModule.set(mod.id, track);
    const items = lessons.filter(row => row.moduleId === mod.id);
    if (!mod.title.trim() || !items.length || (mod.missionId && !mission) ||
        !Array.isArray(mod.learningObjectives) || !mod.learningObjectives.some(o => typeof o === "string" && o.trim())) {
      issues.push(mod.title + " — check module title, mission, learning objectives and roadmap items.");
    }
    const taught = items.filter(item => item.type === "class" || item.type === "conceptual_session");
    const gates = items.filter(item => item.type === "quiz");
    // Progress has a single quizPassedAt per module. A second quiz would inherit the first pass.
    if (gates.length > 1) {
      issues.push(mod.title + " — use one checkpoint per module. Move additional quizzes into separate modules.");
    } else if (taught.length && track !== "bonus" &&
        (!gates.length || gates[0].orderIndex <= taught[taught.length - 1].orderIndex)) {
      issues.push(mod.title + " — place a quiz after the final teaching session.");
    }
  }
  if (course.hasDualTrack) {
    const firstBranch = modules.find(mod => isBranchTrack(trackByModule.get(mod.id)));
    const hasFoundation = firstBranch && modules.some(mod => mod.orderIndex < firstBranch.orderIndex &&
      trackByModule.get(mod.id) === "shared" && lessons.some(row => row.moduleId === mod.id && row.type === "class"));
    if (!hasFoundation) issues.push("Place a shared foundation class before the specialization branches.");
  }
  for (const key of course.hasDualTrack ? branches : ["shared"]) {
    const path = lessons.filter(row => ["shared", key].includes(trackByModule.get(row.moduleId) ?? ""));
    if (!path.some(r => r.type === "class") || !path.some(r => r.type === "quiz")) {
      issues.push(key + " path — include core classes and a checkpoint.");
    }
    if (path.filter(r => r.type === "capstone").length !== 1) issues.push(key + " path — require exactly one capstone.");
    if (!path.some(r => r.type === "project")) issues.push(key + " path — add an applied module or mission project.");
    if (!path.some(r => r.type === "assignment")) issues.push(key + " path — add a practical assignment.");
  }
  const seen = new Map<string, Array<{ item: string; start: number; end: number; justified: boolean }>>();
  for (const row of lessons) {
    const label = row.module + " / " + row.title + " — ";
    if (!row.title.trim() || row.minutes < 1) issues.push(label + "check title and duration.");
    if (row.type === "class" || row.type === "conceptual_session") {
      if (!Array.isArray(row.topics) || row.topics.length < (row.type === "class" ? 6 : 1) ||
          row.topics.length > 10 || row.topics.some(t => typeof t !== "string" || !t.trim()) ||
          new Set(row.topics).size !== row.topics.length) issues.push(label + "check the syllabus bullets.");
      if (!row.insights?.outcome?.trim() || !row.insights.whyLearn?.trim() || !row.insights.practicalConnection?.trim() ||
          !row.insights.applications?.length) issues.push(label + "complete Learning Insights and the lesson outcome.");
      if (!row.videos.length) {
        issues.push(label + "missing video.");
        continue;
      }
      if (row.sourcing?.status !== "approved" || row.sourcing?.coverageConfirmed !== true) {
        issues.push(label + "review teaching language, topic coverage and playlist quality.");
      }
      let seconds = 0;
      for (const video of row.videos) {
        const data = video.metadata;
        const start = Number(data?.startSeconds ?? 0);
        const end = Number(data?.endSeconds ?? video.duration);
        const segments = seen.get(video.id) ?? [];
        const justified = typeof data?.reuseReason === "string" && !!data.reuseReason.trim();
        if (segments.some(previous => previous.item === row.id || (!justified && !previous.justified) ||
            (start < previous.end && end > previous.start))) issues.push(label + "repeated video " + video.id);
        segments.push({ item: row.id, start, end, justified });
        seen.set(video.id, segments);
        if (video.status !== "active" || !hasVerifiedVideo(data, video.id, video.title, video.duration) ||
            !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > video.duration) {
          issues.push(label + "unverified, broken or invalid video " + video.id);
        }
        if (!data?.approvedAt || data.languageConfirmed !== true || !validTeachingLanguage(course.code, data.language, data) ||
            !matchesTeachingAudio(data.defaultAudioLanguage, data.language)) {
          issues.push(label + "confirm teaching language and approve " + video.id);
        }
        seconds += end - start;
      }
      if (!validPlaylist(row.minutes, seconds, row.videos.length, row.type === "conceptual_session")) {
        issues.push(label + "duration or sequence mismatch. " + Math.round(seconds / 60) + " min across "
          + row.videos.length + " videos for a " + row.minutes + " min session.");
      }
    } else if (row.type === "quiz") {
      if (!validQuiz(row.bank) || row.threshold !== 90 || row.minutes !== 20) {
        issues.push(label + "supply 20 distinct questions with answer keys, explanations, objectives, topic, skill and difficulty. Set 20 minutes and 90%.");
      }
      if (Array.isArray(row.bank) && row.bank.some(q => q?.draft === true)) {
        issues.push(label + "review the draft questions and confirm their educational accuracy.");
      }
    } else if (row.type === "assignment" || row.type === "project" || row.type === "capstone") {
      if (!row.prompt?.trim() || !validRubric(row.rubric) || row.kind !== assignmentKinds[row.type] ||
          row.assignmentCourseId !== course.id || row.prompt.startsWith('Complete "') && row.prompt.endsWith("evidence of verification.")) {
        issues.push(label + "check deliverables, assignment type and 100-point rubric.");
      }
    } else if (!row.instruction?.trim()) issues.push(label + "add instructions.");
  }
  return issues;
}

export async function courseQuality(id: string, executor: Pick<typeof db, "select"> = db, live = false) {
  const data = await readCourse(id, executor);
  if (!data) throw new Error("COURSE_NOT_FOUND");
  const issues = inspectCurriculum(data);
  const videos = data.lessons.flatMap((lesson: Lesson) => lesson.videos.map(video => ({ video, lesson })));
  const ids = [...new Set(videos.map(v => v.video.id))];
  if (ids.length) {
    const others = await executor.select({
      id: classVideos.youtubeVideoId, code: courses.code, duration: classVideos.durationSeconds,
      start: sql<string | null>`${classVideos.metadata}->>'startSeconds'`,
      end: sql<string | null>`${classVideos.metadata}->>'endSeconds'`,
      reason: sql<string | null>`${classVideos.metadata}->>'reuseReason'`,
    }).from(classVideos).innerJoin(moduleItems,eq(classVideos.moduleItemId,moduleItems.id))
      .innerJoin(modules,eq(moduleItems.moduleId,modules.id)).innerJoin(courses,eq(courses.id,modules.courseId))
      .where(and(ne(modules.courseId,id),inArray(classVideos.youtubeVideoId,ids)));
    for (const {video,lesson} of videos) {
      const meta = video.metadata;
      const conflict = others.find(other => other.id === video.id && !distinctSegment(
        Number(meta?.startSeconds ?? 0), Number(meta?.endSeconds ?? video.duration),
        Number(other.start ?? 0), Number(other.end ?? other.duration), meta?.reuseReason || other.reason,
      ));
      if (conflict) issues.push(lesson.module + " / " + lesson.title + " — video " + video.id +
        " also appears in " + conflict.code + ". Review the segment and reuse reason.");
    }
  }
  if (live) {
    const checks = await auditYouTubeVideos(ids);
    for (const { video, lesson } of videos) {
      const check = checks.get(video.id);
      if (!check?.available || !check.detail || check.reason === "api_unavailable" ||
          check.detail.embeddable !== true || check.detail.privacyStatus !== "public" ||
          hasRegionLimits(check.detail.regionRestriction) ||
          !matchesTeachingAudio(check.detail.defaultAudioLanguage,video.metadata?.language) ||
          (video.metadata?.englishFallback && !check.detail.defaultAudioLanguage) ||
          check.detail.durationSeconds !== video.duration || check.detail.title !== video.title) {
        issues.push(lesson.module + " / " + lesson.title + " — live verification failed or metadata changed for " + video.id);
      }
    }
  }
  return { ...data, issues, revision: curriculumRevision(data) };
}

export type CourseReview = Awaited<ReturnType<typeof courseQuality>>;
