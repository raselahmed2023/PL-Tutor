import "./load-env";
import { and, asc, eq } from "drizzle-orm";
import { classVideos, courses, db, moduleItems, modules } from "./index";
import {
  sourceClassVideos,
  type FallbackSuggestion,
  type SourcedClassVideos,
  type VideoCandidate,
} from "../server/youtube-sourcer";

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
  for (const result of results) {
    if (!result.sourced || !result.sourced.videos.length) continue;
    const { item, sourced } = result;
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
    const [course] = await tx.select().from(courses).where(eq(courses.id,courseId)).for("update");
    if (!course || course.isPublished) throw Error("Only draft courses may change.");
    for (const item of results) {
      await tx.delete(classVideos).where(and(eq(classVideos.moduleItemId,item.item.id),eq(classVideos.youtubeStatus,"broken")));
    }
    await tx.insert(classVideos).values(videoRows);
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not configured.");
    process.exitCode = 1;
    return;
  }
  if (!process.env.YOUTUBE_API_KEY?.trim()) {
    console.error("YOUTUBE_API_KEY is not configured. No videos changed.");
    process.exitCode = 1;
    return;
  }

  const allCourses = await db.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    published: courses.isPublished,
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
    if (course.published) {
      console.log(course.code+" is published. Move it to draft before editing videos.");
      continue;
    }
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

    const existing = await db.select({item:classVideos.moduleItemId,video:classVideos.youtubeVideoId,status:classVideos.youtubeStatus})
      .from(classVideos).innerJoin(moduleItems,eq(moduleItems.id,classVideos.moduleItemId))
      .innerJoin(modules,eq(modules.id,moduleItems.moduleId)).where(eq(modules.courseId,course.id));
    const used = new Set(existing.map(row=>row.video));
    const filled = new Set(existing.filter(row=>row.status==="active").map(row=>row.item));
    const results: ResyncItemResult[] = [];
    // Commit each match before the next search so quota-limited runs can resume.
    for (const item of items) {
      if (filled.has(item.id)) continue;
      try {
        const sourced = await sourceClassVideos({
          title: `${item.title} — ${item.moduleTitle} — ${course.title}`,
          excludeVideoIds:[...used],
          topicBullets: item.topicBullets ?? [],
          requiredLanguage: course.language === "Bangla" ? "Bangla" : undefined,
          targetDurationMinutes: item.targetDurationMinutes ?? 120,
        });
        if (sourced.mode==="fallback" || !sourced.videos.length || !sourced.coverage ||
            sourced.coverage.matched < Math.max(1,Math.ceil(sourced.coverage.total/2)) ||
            sourced.videos.some(v=>used.has(v.videoId))) {
          throw Error("No unique high-coverage match. Check the API quota or review manually.");
        }
        const result = {item,sourced,error:null};
        await syncCourseVideos(course.id,[result]);
        sourced.videos.forEach(v=>used.add(v.videoId));
        results.push(result);
      } catch (e) {
        results.push({item,sourced:null,error:e instanceof Error ? e.message : "Search failed"});
        process.exitCode = 1;
      }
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
