import { basename, join } from "node:path";
import { homedir } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { classVideos, courses, db, moduleItems, modules } from "../src/db";
import { failureText } from "../src/db/failure";
import { videoDetails } from "../src/server/youtube-api";
import { describeVideo, scoreVideo } from "../src/server/youtube-sourcer";
import { validPlaylist, validTeachingLanguage } from "../src/server/course-quality";
import { withReviewedLanguage } from "../src/server/video-verification";
import editorial from "./academic-proposals.json";

type Proposal = { code:string; lesson:string; video:string; start?:number; end?:number; rationale:string;
  language?:string; languageNote?:string };

// Input links are supplied by an editor from teaching institutions' course pages.
// No page is requested by this tool. Video properties come only from YouTube.
async function main() {
  const [file, choices] = process.argv.slice(2);
  if ([file,choices].some(f=>f && basename(f)!==f) ||
      new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw Error("Local staging only.");
  const dir = join(process.env.LOCALAPPDATA || homedir(),"PL-Academy","staging");
  const refs:Record<string,string[]> = file ? JSON.parse(readFileSync(join(dir,file),"utf8")) : {};
  if (!file) for (const proposal of editorial) (refs[proposal.reference] ??= []).push(proposal.video);
  const ids = [...new Set(Object.values(refs).flat())];
  if (ids.length>500 || ids.some(id=>!/^[-\w]{11}$/.test(id))) throw Error("Check candidate IDs.");
  const details = (await videoDetails(ids, !file || !!choices)).map(describeVideo);
  const verified = details.flatMap(c=>c.available && c.detail ? [c.detail] : []);
  if (file && !choices) {
    writeFileSync(join(dir,"academic-metadata.json"),JSON.stringify(verified),{ mode:0o600 });
    console.log(verified.length,"of",ids.length,"candidates have verified public embeds.");
    return;
  }
  const proposals:Proposal[] = choices ? JSON.parse(readFileSync(join(dir,choices),"utf8")) : editorial;
  for (const proposal of proposals) {
    const found = verified.find(v=>v.videoId===proposal.video);
    const video = found && withReviewedLanguage(found,proposal);
    const reference = Object.keys(refs).find(key=>refs[key].includes(proposal.video));
    if (!video || !reference || !proposal.rationale.trim()) {
      console.log(proposal.code,proposal.video,"No verified public embed or rationale. Skipped.");
      continue;
    }
    await db.transaction(async tx=>{
      const [course] = await tx.select().from(courses).where(eq(courses.code,proposal.code)).for("update");
      if (!course || course.isPublished) throw Error("Draft required.");
      const lessons = await tx.select({item:moduleItems,mod:modules.title}).from(moduleItems)
        .innerJoin(modules,eq(modules.id,moduleItems.moduleId)).where(and(eq(modules.courseId,course.id),
          eq(moduleItems.title,proposal.lesson)));
      if (lessons.length!==1) throw Error("Specify a unique lesson title.");
      const {item,mod} = lessons[0];
      if (item.sourcing?.status==="approved" || !["class","conceptual_session"].includes(item.itemType)) throw Error("Protected lesson.");
      const start = proposal.start ?? 0, end = proposal.end ?? video.durationSeconds;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start<0 || end>video.durationSeconds ||
        !validPlaylist(item.targetDurationMinutes,end-start,1,item.itemType==="conceptual_session")) throw Error("Runtime mismatch.");
      const [assigned] = await tx.select().from(classVideos).where(eq(classVideos.moduleItemId,item.id));
      if (assigned) {
        if (assigned.youtubeVideoId === video.videoId) return;
        throw Error("Existing playlist preserved.");
      }
      if ((await tx.select().from(classVideos).where(eq(classVideos.youtubeVideoId,video.videoId))).length) throw Error("Duplicate.");
      if (!video.languageConfirmed || !validTeachingLanguage(proposal.code,video.language) || video.regionRestriction) {
        await tx.update(moduleItems).set({sourcing:{...item.sourcing,status:"needs_review",reference,
          reason:"Verify audio language and regional availability before assigning "+proposal.video+".",
          candidates:[video]}}).where(eq(moduleItems.id,item.id));
        console.log(course.code,proposal.video,"Unconfirmed teaching language or regional limits. Left for review.");
        return;
      }
      const estimate = scoreVideo(video,{courseCode:course.code,courseTitle:course.title,title:item.title,moduleTitle:mod,
        topicBullets:item.topicBullets,targetDurationMinutes:item.targetDurationMinutes});
      await tx.insert(classVideos).values({moduleItemId:item.id,orderIndex:1,title:video.title,
        youtubeVideoId:video.videoId,durationSeconds:video.durationSeconds,
        metadata:{...(estimate ?? video),reference,startSeconds:start,endSeconds:end,rationale:proposal.rationale}});
      await tx.update(moduleItems).set({sourcing:{...item.sourcing,status:"selected",reason:"Check coverage, teaching quality and timestamps.",
        rationale:proposal.rationale,reference}}).where(eq(moduleItems.id,item.id));
      console.log(course.code,item.title,video.videoId,end-start);
    });
  }
}
main().catch(error=>{ console.error("Editorial import stopped:", failureText(error));process.exitCode=1; })
  .finally(()=>db.$client.end());
