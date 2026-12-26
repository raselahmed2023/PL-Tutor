import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import { eq } from "drizzle-orm";
import { classVideos, courses, db, moduleItems } from "../src/db";
import { failureText } from "../src/db/failure";
import { courseQuality, validPlaylist } from "../src/server/course-quality";
import { auditYouTubeVideos, scoreVideo, type VideoMetadata } from "../src/server/youtube-sourcer";

// Only reusable public metadata from catalog records is inspected. The original URL is never fetched.
async function main() {
  const name = process.argv[2];
  if (!name || basename(name) !== name || new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw Error("Local staging only.");
  const dir = join(process.env.LOCALAPPDATA || homedir(),"PL-Academy","staging");
  const data = JSON.parse(readFileSync(join(dir,name),"utf8")) as {
    class_videos: {youtube_video_id:string; fallback_suggestions: {videoId:string}[]}[];
  };
  const ids = [...new Set(data.class_videos.flatMap(v => [v.youtube_video_id,...v.fallback_suggestions.map(f => f.videoId)]))];
  const checks = await auditYouTubeVideos(ids);
  if ([...checks.values()].some(c => c.reason === "api_unavailable")) throw Error("Verification unavailable.");
  const valid = [...checks.values()].flatMap(c => c.available && c.detail ? [c.detail] : []);
  console.log("Checked", ids.length, "unique primary and backup IDs.", valid.length,"public and embeddable.");
  const used = new Set((await db.select().from(classVideos)).map(v => v.youtubeVideoId));
  const drafts = await db.select().from(courses).where(eq(courses.isPublished,false));
  for (const course of drafts.sort((a,b) => Number(b.code==="PL-DEMO-101") - Number(a.code==="PL-DEMO-101"))) {
    const draft = await courseQuality(course.id);
    let matched = 0, suggested = 0;
    await db.transaction(async tx => {
      const [current] = await tx.select().from(courses).where(eq(courses.id,course.id)).for("update");
      if (current.isPublished || (await courseQuality(course.id,tx)).revision !== draft.revision) throw Error("Changed draft.");
      for (const item of draft.lessons) {
        if (!["class","conceptual_session"].includes(item.type) || item.videos.length || item.sourcing?.status === "approved") continue;
        const req = { title:item.title, courseTitle:course.title, courseCode:course.code,
          moduleTitle:item.module, topicBullets:item.topics, targetDurationMinutes:item.minutes };
        const ranked = valid.flatMap(v => scoreVideo(v,req) ?? []).filter(v => !used.has(v.videoId) && v.coverage >= 0.4)
          .sort((a,b) => b.score - a.score);
        // The two authored SQL lectures have an explicit lesson mapping in the original demo curriculum.
        // Require the live channel title and actual duration before importing either into the draft.
        const demo = course.code === "PL-DEMO-101" && item.topics.includes("Outer joins") ? "_2t18Hy9Z0Y" :
          course.code === "PL-DEMO-101" && item.topics.includes("Triggers") ? "BD08USRd2M8" : null;
        const exact = valid.find(v => v.videoId === demo && /CS50/i.test(v.title) && /CS50/i.test(v.channelTitle ?? ""));
        const fits = (v:VideoMetadata) => !used.has(v.videoId) && v.languageConfirmed && !v.regionRestriction &&
          validPlaylist(item.minutes,v.durationSeconds,1,item.type==="conceptual_session");
        const selection = exact && fits(exact) ? scoreVideo(exact,req) ?? exact :
          ranked.find(v => fits(v) && v.coverage >= 0.75 && v.score >= 65);
        const alternatives = ranked.filter(v => v.videoId !== selection?.videoId && fits(v)).slice(0,3)
          .map(v => ({ ...v, youtubeVideoId:v.videoId }));
        if (selection) {
          await tx.insert(classVideos).values({ moduleItemId:item.id,orderIndex:1,youtubeVideoId:selection.videoId,
            title:selection.title, durationSeconds:selection.durationSeconds, metadata:{ ...selection },fallbackSuggestions:alternatives });
          used.add(selection.videoId);
          console.log(course.code,item.title,"=>",selection.title,selection.durationSeconds,"s");
          matched++;
        }
        if (ranked.length) suggested++;
        await tx.update(moduleItems).set({ sourcing:{
          status:selection ? "selected" : "pending", candidates:ranked.slice(0,3), checkedAt:new Date().toISOString(),
          reason:selection ? "Verified catalog candidate. Editorial approval required." :
            "No confirmed catalog match. Resume multilingual search after quota reset.",
        }}).where(eq(moduleItems.id,item.id));
      }
    });
    console.log(course.code,matched,"selected,",suggested,"sessions with possible catalog matches");
  }
}
main().catch(error => { console.error("Catalog check stopped:", failureText(error));process.exitCode=1; })
  .finally(() => db.$client.end());
