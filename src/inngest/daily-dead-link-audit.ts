import { and, eq, lt } from "drizzle-orm";
import { inngest } from "./client";
import { classVideos, courses, db, moduleItems, modules, youtubeCache } from "@/db";
import { refreshVideoStatus } from "@/server/video-status";
import { sourceClassVideos } from "@/server/youtube-sourcer";
import { YouTubeError } from "@/server/youtube-api";

export const dailyDeadLinkAudit = inngest.createFunction(
  { id: "daily-dead-link-audit", name: "Daily Dead-Link Audit", retries: 1 },
  { cron: "0 3 * * *" },
  async ({ step }) => {
    await step.run("expire-cache", () => db.delete(youtubeCache).where(lt(youtubeCache.expiresAt,new Date())).then(() => true));
    if (!process.env.YOUTUBE_API_KEY?.trim()) return { skipped:true };
    // Broken videos are checked too, because some become public again.
    const audit = await step.run("audit-unique-ids", async () => refreshVideoStatus(await db.select({
      id:classVideos.id, videoId:classVideos.youtubeVideoId, status:classVideos.youtubeStatus,
    }).from(classVideos)));
    // Retry previously deferred suggestions, always using the specific lesson's context.
    const jobs = await step.run("pending-backups",async () => {
      const rows = await db.select({id:classVideos.moduleItemId,backups:classVideos.fallbackSuggestions}).from(classVideos)
        .where(eq(classVideos.youtubeStatus,"broken"));
      return [...new Set(rows.filter(r => !Array.isArray(r.backups) || !r.backups.some(v => v.verifiedAt)).map(r => r.id))];
    });
    for (const id of jobs) {
      const status = await step.run("backups-" + id,async () => {
        const [lesson] = await db.select({title:moduleItems.title, moduleTitle:modules.title, courseTitle:courses.title,
          courseCode:courses.code, topicBullets:moduleItems.topicBullets, targetDurationMinutes:moduleItems.targetDurationMinutes,
        }).from(moduleItems).innerJoin(modules,eq(modules.id,moduleItems.moduleId))
          .innerJoin(courses,eq(courses.id,modules.courseId)).where(eq(moduleItems.id,id));
        if (!lesson) return "skip";
        try {
          const used = await db.selectDistinct({id:classVideos.youtubeVideoId}).from(classVideos);
          const found = await sourceClassVideos({ ...lesson,excludeVideoIds:used.map(r => r.id) });
          const suggestions = [...found.videos.map(v => ({...v,youtubeVideoId:v.videoId})),...found.fallbackSuggestions].slice(0,3);
          if (suggestions.length) await db.update(classVideos).set({fallbackSuggestions:suggestions})
            .where(and(eq(classVideos.moduleItemId,id),eq(classVideos.youtubeStatus,"broken")));
          return "ok";
        } catch (error) {
          if (error instanceof YouTubeError) return "deferred";
          throw error;
        }
      });
      if (status === "deferred") break;
    }
    return audit;
  },
);
