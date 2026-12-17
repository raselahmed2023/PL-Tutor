import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, courses, moduleItems, modules, classVideos } from "@/db";
import { auditYouTubeVideos, sourceClassVideos, type ClassSourcingRequest } from "./youtube-sourcer";
import { usage, YouTubeError } from "./youtube-api";

export type SourceMode = "all" | "missing" | "retry" | "single" | "resume" | "audit";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}
function list(value:unknown) {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export function classRequest(course: typeof courses.$inferSelect, mod: typeof modules.$inferSelect,
  item: typeof moduleItems.$inferSelect): ClassSourcingRequest {
  const extra = asRecord(item.pluginData);
  const level = extra.difficulty ?? asRecord(course.roadmapMetadata).difficulty;
  return {
    title:item.title, courseTitle:course.title, courseCode:course.code, moduleTitle:mod.title,
    topicBullets:item.topicBullets, objectives:mod.learningObjectives, prerequisites:list(extra.prerequisites),
    difficulty: typeof level === "string" ? level : undefined, targetDurationMinutes:item.targetDurationMinutes,
    conceptual:item.itemType === "conceptual_session",
  };
}

export async function sourceCourse(courseId: string, mode: SourceMode, limit = 1, itemId?: string, attempted?: Set<string>) {
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
  if (!course) throw Error("COURSE_NOT_FOUND");
  if (course.isPublished && mode !== "audit") throw Error("DRAFT_ONLY");
  const lessons = await db.select({ id: moduleItems.id, status: sql<string | null>`${moduleItems.sourcing}->>'status'` }).from(moduleItems)
    .innerJoin(modules,eq(moduleItems.moduleId,modules.id)).where(and(eq(modules.courseId,courseId),
      inArray(moduleItems.itemType,["class","conceptual_session"]))).orderBy(asc(modules.orderIndex),asc(moduleItems.orderIndex));
  if (mode === "single" && !lessons.some(l => l.id === itemId)) throw Error("LESSON_NOT_FOUND");
  const existing = await db.select({ item: classVideos.moduleItemId, video: classVideos.youtubeVideoId,
    id:classVideos.id }).from(classVideos);
  const used = new Set(existing.map(v => v.video));
  const filled = new Set(existing.map(v => v.item));
  const queue = lessons.filter(item => {
    if (item.status === "approved" || attempted?.has(item.id)) return false;
    if (mode === "single") return itemId === item.id;
    if (mode === "retry") return item.status === "needs_review" || item.status === "pending";
    if (filled.has(item.id)) return false;
    return mode === "missing" || !item.status || item.status === "pending";
  });
  let processed = 0, selected = 0;
  let reason: string | undefined;
  if (mode === "audit") {
    const scoped = existing.filter(v => lessons.some(l => l.id === v.item));
    const checks = await auditYouTubeVideos(scoped.map(v => v.video));
    for (const v of scoped) {
      const check = checks.get(v.video);
      if (!check || check.reason === "api_unavailable") { reason = "Verification unavailable"; continue; }
      processed++;
      if (check.available) selected++;
      else if (!course.isPublished) {
        await db.update(classVideos).set({ youtubeStatus:"broken" }).where(and(eq(classVideos.id,v.id),
          eq(classVideos.youtubeVideoId,v.video),sql`exists (select 1 from courses where id = ${courseId} and is_published = false)`));
      }
    }
    return { processed, selected, pending:scoped.length - processed, usage:await usage(), reason: reason ?? (processed-selected)+" unavailable" };
  }
  for (const queued of queue.slice(0,limit)) {
    const [snapshot] = await db.select({item:moduleItems,mod:modules}).from(moduleItems)
      .innerJoin(modules,eq(moduleItems.moduleId,modules.id))
      .where(and(eq(moduleItems.id,queued.id),eq(modules.courseId,courseId)));
    if (!snapshot || snapshot.item.sourcing?.status === "approved") throw Error("STALE");
    const {item,mod} = snapshot;
    const request = { ...classRequest(course,mod,item), excludeVideoIds:[...used] };
    let result: Awaited<ReturnType<typeof sourceClassVideos>> | undefined;
    try { result = await sourceClassVideos(request); }
    catch (err) {
      if (!(err instanceof YouTubeError)) throw err;
      reason = err.message;
    }
    const selection = result;
    const changed = await db.transaction(async tx => {
      const [current] = await tx.select().from(courses).where(eq(courses.id,courseId)).for("update");
      if (!current || current.isPublished) throw Error("DRAFT_ONLY");
      const [live] = await tx.select().from(moduleItems).where(eq(moduleItems.id,item.id)).for("update");
      const [parent] = await tx.select().from(modules).where(eq(modules.id,mod.id));
      if (!live || JSON.stringify(live) !== JSON.stringify(item) || JSON.stringify(parent) !== JSON.stringify(mod) ||
          current.title !== course.title || current.code !== course.code) throw Error("STALE");
      const videos = selection?.videos ?? [];
      const ids = videos.map(v => v.videoId).sort();
      for (const id of ids) await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"yt:" + id}))`);
      const duplicate = ids.length && (await tx.select({id:classVideos.id}).from(classVideos)
        .where(inArray(classVideos.youtubeVideoId,ids)).limit(1)).length;
      const hasVideo = !!(await tx.select({id:classVideos.id}).from(classVideos).where(eq(classVideos.moduleItemId,item.id)).limit(1)).length;
      const save = videos.length && !hasVideo && !duplicate;
      if (save) {
        await tx.insert(classVideos).values(videos.map((v, i) => ({
          moduleItemId:item.id, orderIndex:i+1, title:v.title, youtubeVideoId:v.videoId,
          durationSeconds:v.durationSeconds, metadata:{...v}, fallbackSuggestions:selection?.fallbackSuggestions ?? [],
        })));
      }
      const sourcing = {
        ...item.sourcing,
        status:reason ? "pending" : save ? "selected" : "needs_review",
        reason:reason ?? (save ? "Metadata estimate. Confirm teaching quality and coverage." :
          hasVideo ? "Existing playlist preserved. Review alternatives." :
          duplicate ? "Video already assigned." : "No verified playlist met topic, language and duration criteria."),
        checkedAt:new Date().toISOString(), coverage:selection?.coverage ?? item.sourcing?.coverage,
        searched:selection?.searched ?? item.sourcing?.searched,
        candidates:selection?.candidates.length ? selection.candidates : item.sourcing?.candidates ?? [],
        backups:selection?.fallbackSuggestions.length ? selection.fallbackSuggestions : item.sourcing?.backups ?? [],
      };
      await tx.update(moduleItems).set({sourcing}).where(eq(moduleItems.id,item.id));
      return !!save;
    });
    if (reason) break;
    attempted?.add(item.id);
    processed++;
    if (changed) { selected++; result?.videos.forEach(v => used.add(v.videoId)); }
  }
  return { processed, selected, pending:queue.length-processed, usage:await usage(), reason };
}
