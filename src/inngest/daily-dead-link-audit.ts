import { eq } from "drizzle-orm";
import { inngest } from "./client";
import { classVideos, courses, db, moduleItems, modules } from "@/db";
import {
  auditYouTubeVideos,
  findAcademicFallbackSuggestions,
  type FallbackSuggestion,
} from "@/server/youtube-sourcer";

async function mapLimit<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) return;
      await task(items[current]);
    }
  });
  await Promise.all(workers);
}

export const dailyDeadLinkAudit = inngest.createFunction(
  { id: "daily-dead-link-audit", name: "Daily Dead-Link Audit", retries: 1 },
  { cron: "0 3 * * *" },
  async ({ step }) => {
    const activeVideos = await step.run("load-active-class-videos", async () =>
      db.select({
        id: classVideos.id,
        youtubeVideoId: classVideos.youtubeVideoId,
        title: classVideos.title,
        itemTitle: moduleItems.title,
        moduleTitle: modules.title,
        courseTitle: courses.title,
        courseLanguage: courses.language,
      }).from(classVideos)
        .innerJoin(moduleItems, eq(moduleItems.id, classVideos.moduleItemId))
        .innerJoin(modules, eq(modules.id, moduleItems.moduleId))
        .innerJoin(courses, eq(courses.id, modules.courseId))
        .where(eq(classVideos.youtubeStatus, "active")));

    if (!activeVideos.length) {
      return { checked: 0, broken: 0, skipped: false as const };
    }
    if (!process.env.YOUTUBE_API_KEY?.trim()) {
      return { checked: 0, broken: 0, skipped: true as const };
    }

    const uniqueVideoIds = [...new Set(activeVideos.map((video) => video.youtubeVideoId))];
    const audit = await step.run("audit-youtube-data-api", async () => {
      const results = await auditYouTubeVideos(uniqueVideoIds);
      return [...results.entries()].map(([videoId, result]) => ({
        videoId,
        available: result.available,
        reason: result.reason ?? null,
      }));
    });

    const auditByVideoId = new Map(audit.map((entry) => [entry.videoId, entry]));
    const brokenRows = activeVideos.filter((video) => auditByVideoId.get(video.youtubeVideoId)?.available === false);
    if (!brokenRows.length) {
      return { checked: activeVideos.length, broken: 0, skipped: false as const };
    }

    const brokenIds = [...new Set(brokenRows.map((row) => row.youtubeVideoId))];
    const contextByVideoId = new Map<string, typeof brokenRows[number]>();
    for (const row of brokenRows) {
      if (!contextByVideoId.has(row.youtubeVideoId)) contextByVideoId.set(row.youtubeVideoId, row);
    }

    const fallbackByVideoId = new Map<string, FallbackSuggestion[]>();
    await step.run("fetch-academic-fallback-suggestions", async () => {
      await mapLimit(brokenIds, 3, async (videoId) => {
        const context = contextByVideoId.get(videoId);
        if (!context) return;
        const query = `${context.itemTitle} ${context.title} ${context.moduleTitle} ${context.courseTitle}`;
        const suggestions = await findAcademicFallbackSuggestions(query, {
          preferredLanguage: context.courseLanguage,
          excludeVideoIds: uniqueVideoIds,
          count: 3,
        });
        fallbackByVideoId.set(videoId, suggestions);
      });
      return [...fallbackByVideoId.entries()].map(([videoId, suggestions]) => ({ videoId, suggestions }));
    });

    const updated = await step.run("mark-broken-and-store-fallbacks", async () => {
      let count = 0;
      for (const row of brokenRows) {
        const suggestions = fallbackByVideoId.get(row.youtubeVideoId) ?? [];
        await db.update(classVideos).set({
          youtubeStatus: "broken",
          fallbackSuggestions: suggestions,
        }).where(eq(classVideos.id, row.id));
        count += 1;
      }
      return count;
    });

    return {
      checked: activeVideos.length,
      broken: updated,
      brokenVideoIds: brokenIds,
      skipped: false as const,
    };
  },
);
