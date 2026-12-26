import { and, asc, eq } from "drizzle-orm";
import { assignments, courses, db, missions, moduleItems, modules } from "@/db";

const catalogFields = {
  id: courses.id,
  code: courses.code,
  slug: courses.slug,
  title: courses.title,
  summary: courses.summary,
  category: courses.category,
  language: courses.language,
  totalHours: courses.totalHours,
  hasDualTrack: courses.hasDualTrack,
  enabledPlugins: courses.enabledPlugins,
};

type CourseCategory = typeof courses.$inferSelect.category;

export async function listPublishedCourses(category?: CourseCategory) {
  return db.select(catalogFields).from(courses)
    .where(and(eq(courses.isPublished, true), category && eq(courses.category, category)))
    .orderBy(asc(courses.title), asc(courses.code));
}

export type PublishedCourse = Awaited<ReturnType<typeof listPublishedCourses>>[number];

export async function getPublishedSummary(slug: string) {
  const [course] = await db.select({ title: courses.title, summary: courses.summary }).from(courses)
    .where(and(eq(courses.slug, slug), eq(courses.isPublished, true))).limit(1);
  return course ?? null;
}

export function serializePublicCourse({ totalHours, hasDualTrack, enabledPlugins, ...details }: PublishedCourse) {
  return { ...details, total_hours: totalHours, has_dual_track: hasDualTrack, enabled_plugins: enabledPlugins };
}

export async function getPublishedRoadmap(slug: string) {
  return db.transaction(async (tx) => {
    const [course] = await tx.select(catalogFields).from(courses)
      .where(and(eq(courses.slug, slug), eq(courses.isPublished, true))).limit(1);
    if (!course) return null;

    const courseMissions = await tx.select({
      id: missions.id,
      title: missions.title,
      order_index: missions.orderIndex,
      track_key: missions.trackKey,
      is_bonus_reward: missions.isBonusReward,
    }).from(missions).where(eq(missions.courseId, course.id)).orderBy(asc(missions.orderIndex), asc(missions.id));

    const courseModules = await tx.select({
      id: modules.id,
      mission_id: modules.missionId,
      order_index: modules.orderIndex,
      title: modules.title,
      learning_objectives: modules.learningObjectives,
    }).from(modules).where(eq(modules.courseId, course.id)).orderBy(asc(modules.orderIndex));

    // The public preview contains item titles, planned effort, and assignment briefs. Answer keys and lesson content stay private.
    const items = await tx.select({
      module_id: moduleItems.moduleId,
      id: moduleItems.id,
      title: moduleItems.title,
      item_type: moduleItems.itemType,
      order_index: moduleItems.orderIndex,
      target_duration_minutes: moduleItems.targetDurationMinutes,
      topic_bullets: moduleItems.topicBullets,
      assignment_prompt: assignments.prompt,
      assignment_type: assignments.type,
    }).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .leftJoin(assignments, eq(assignments.moduleItemId, moduleItems.id))
      .where(eq(modules.courseId, course.id)).orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex));

    const itemsByModule = new Map<string, typeof items>();
    for (const item of items) {
      const stageItems = itemsByModule.get(item.module_id);
      if (stageItems) stageItems.push(item);
      else itemsByModule.set(item.module_id, [item]);
    }
    const stages = courseModules.map((stage) => ({ ...stage, items: itemsByModule.get(stage.id) ?? [] }));
    return { course: serializePublicCourse(course), missions: courseMissions, stages };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
