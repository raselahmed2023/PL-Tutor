import "./load-env";
import { asc, eq, sql } from "drizzle-orm";
import { classVideos, courses, db, moduleItems, modules } from "./index";
import {
  sourceClassVideos,
  type FallbackSuggestion,
  type SourcedClassVideos,
  type VideoCandidate,
} from "../server/youtube-sourcer";

async function mapLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>) {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) return;
      results[current] = await task(items[current]);
    }
  });
  await Promise.all(workers);
  return results;
}

function durationLabel(seconds: number) {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return [hours && `${hours}h`, minutes && `${minutes}m`].filter(Boolean).join(" ") || "0m";
}

interface ResyncItemResult {
  item: { id: string; title: string };
  sourced: SourcedClassVideos | null;
  error: string | null;
}

async function syncCourseVideos(
  courseId: string,
  results: ResyncItemResult[],
) {
  const videoRows: Array<typeof classVideos.$inferInsert> = [];
  const maxOrderByItem = new Map<string, number>();

  for (const result of results) {
    if (!result.sourced || !result.sourced.videos.length) continue;
    const { item, sourced } = result;
    maxOrderByItem.set(item.id, sourced.videos.length);
    sourced.videos.forEach((video: VideoCandidate, index: number) => {
      const orderIndex = index + 1;
      videoRows.push({
        moduleItemId: item.id,
        orderIndex,
        title: video.title || `${item.title} — Part ${orderIndex}`,
        youtubeVideoId: video.videoId,
        durationSeconds: video.durationSeconds,
        youtubeStatus: "active",
        fallbackSuggestions: sourced.fallbackSuggestions as FallbackSuggestion[],
      });
    });
  }

  if (!videoRows.length) return;

  await db.transaction(async (tx) => {
    const existing = await tx.select({
      id: classVideos.id,
      moduleItemId: classVideos.moduleItemId,
      orderIndex: classVideos.orderIndex,
    }).from(classVideos)
      .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .where(eq(modules.courseId, courseId));

    await tx.insert(classVideos).values(videoRows)
      .onConflictDoUpdate({
        target: [classVideos.moduleItemId, classVideos.orderIndex],
        set: {
          title: sql`excluded.title`,
          youtubeVideoId: sql`excluded.youtube_video_id`,
          durationSeconds: sql`excluded.duration_seconds`,
          youtubeStatus: sql`excluded.youtube_status`,
          fallbackSuggestions: sql`excluded.fallback_suggestions`,
        },
      });

    for (const row of existing) {
      const maxOrder = maxOrderByItem.get(row.moduleItemId);
      if (maxOrder !== undefined && row.orderIndex > maxOrder) {
        await tx.delete(classVideos).where(eq(classVideos.id, row.id));
      }
    }
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not configured.");
    process.exitCode = 1;
    return;
  }
  if (!process.env.YOUTUBE_API_KEY?.trim()) {
    console.log("Skipped YouTube resync: YOUTUBE_API_KEY is not configured.");
    return;
  }

  const allCourses = await db.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    category: courses.category,
    language: courses.language,
  }).from(courses).orderBy(asc(courses.code));
  const requestedCodes = process.argv.slice(2).map((value) => value.trim().toUpperCase()).filter(Boolean);
  const targetCourses = requestedCodes.length
    ? allCourses.filter((course) => requestedCodes.includes(course.code.toUpperCase()))
    : allCourses;

  const overallLanguages: Record<string, number> = { Hindi: 0, English: 0, Bangla: 0 };
  let totalItems = 0;
  let totalUpdatedVideos = 0;

  for (const course of targetCourses) {
    const items = (await db.select({
      id: moduleItems.id,
      title: moduleItems.title,
      itemType: moduleItems.itemType,
      targetDurationMinutes: moduleItems.targetDurationMinutes,
      topicBullets: moduleItems.topicBullets,
      moduleTitle: modules.title,
      moduleOrder: modules.orderIndex,
    }).from(moduleItems)
      .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
      .where(eq(modules.courseId, course.id))
      .orderBy(asc(modules.orderIndex), asc(moduleItems.orderIndex)))
      .filter((item) => item.itemType === "class" || item.itemType === "conceptual_session");

    if (!items.length) {
      console.log(`\n${course.code} — ${course.title}: no class items found.`);
      continue;
    }

    const results = await mapLimit<typeof items[number], ResyncItemResult>(items, 5, async (item) => {
      try {
        const sourced = await sourceClassVideos({
          title: `${item.title} — ${item.moduleTitle}`,
          topicBullets: item.topicBullets ?? [],
          requiredLanguage: course.language === "Bangla" ? "Bangla" : undefined,
          targetDurationMinutes: item.targetDurationMinutes ?? 120,
        });
        return { item, sourced, error: null };
      } catch (error) {
        return {
          item,
          sourced: null,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    });

    try {
      await syncCourseVideos(course.id, results);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      for (const result of results) result.error = result.error ?? message;
    }

    console.log(`\n=== ${course.code} — ${course.title} (${course.category}) ===`);
    const courseLanguageCounts: Record<string, number> = {};
    for (const result of results) {
      if (!result.sourced) {
        console.log(`  ${result.item.title} -> FAILED: ${result.error ?? "unknown error"}`);
        continue;
      }
      totalItems += 1;
      totalUpdatedVideos += result.sourced.videos.length;
      const language = result.sourced.language ?? result.sourced.videos[0]?.language ?? "Unknown";
      courseLanguageCounts[language] = (courseLanguageCounts[language] ?? 0) + 1;
      if (language in overallLanguages) overallLanguages[language] += 1;
      const matched = result.sourced.coverage?.matched;
      const total = result.sourced.coverage?.total;
      const coverage = typeof matched === "number" && typeof total === "number"
        ? `${matched}/${total}`
        : "n/a";
      const mode = result.sourced.mode === "fallback" ? "fallback" : result.sourced.mode;
      console.log(
        `  ${result.item.title} -> ${language} (${mode}, ${result.sourced.videos.length} video${result.sourced.videos.length === 1 ? "" : "s"}, ` +
        `${durationLabel(result.sourced.totalDurationSeconds)}, topic coverage ${coverage})` +
        `${result.error ? ` [db error: ${result.error}]` : ""}`,
      );
    }
    const languageSummary = Object.entries(courseLanguageCounts)
      .map(([language, count]) => `${language}: ${count}`)
      .join(", ");
    console.log(`  Summary: ${items.length} classes; languages -> ${languageSummary}`);
  }

  console.log(
    `\nResync complete: ${targetCourses.length} courses, ${totalItems} class/conceptual items, ` +
    `${totalUpdatedVideos} active class_videos rows. ` +
    `Languages -> Hindi: ${overallLanguages.Hindi}, English: ${overallLanguages.English}, Bangla: ${overallLanguages.Bangla}.`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$client.end());
