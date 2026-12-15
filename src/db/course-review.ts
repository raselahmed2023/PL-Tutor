import "./load-env";
import {and,eq,inArray} from "drizzle-orm";
import {db,courses,moduleItems,modules,quizzes,classVideos} from "./index";
import {courseQuality} from "../server/course-quality";
import {auditYouTubeVideos} from "../server/youtube-sourcer";
import {reviewBank} from "./review-bank";
import {parseQuestionBank} from "../server/quiz-service";

async function main() {
  const [code,action,itemId,...ids] = process.argv.slice(2);
  if (!code || (action && !["--prepare","--video"].includes(action))) throw Error("Expected COURSE_CODE [--prepare | --video ITEM_ID VIDEO_ID...]");
  const [course] = await db.select().from(courses).where(eq(courses.code,code));
  if (!course) throw Error("Course not found");
  const report = await courseQuality(course.id);
  const legacy = report.lessons.filter(row=>{
    const bank = parseQuestionBank(row.bank);
    return row.type==="quiz" && bank.length===20 && bank.every(q=>q.prompt===bank[0].prompt) &&
      /Which concept is part of the core workflow of|এর মূল কার্যপ্রবাহের কোন ধারণাটি সঠিক/.test(bank[0].prompt);
  });
  const counts = new Map<string,number>();
  for (const video of report.lessons.flatMap(row=>row.videos)) counts.set(video.id,(counts.get(video.id)??0)+1);
  const repeated = [...counts].filter(([,count])=>count>1).map(([id])=>id);
  console.log(code,course.isPublished?"published":"draft",legacy.length,"template quizzes",repeated.length,"repeated video IDs");
  if (!action) {
    for (const row of report.lessons) if (["class","conceptual_session"].includes(row.type)) console.log(row.id,row.title,row.videos.map(v=>v.id));
    console.log(report.issues);
    return;
  }
  if (action==="--prepare") {
    if (!legacy.length || code==="PL-DEMO-101") throw Error("No legacy template quizzes. No changes.");
    await db.transaction(async tx=>{
      await tx.select().from(courses).where(eq(courses.id,course.id)).for("update");
      if ((await courseQuality(course.id,tx)).revision!==report.revision) throw Error("Materials changed. Retry.");
      await tx.update(courses).set({isPublished:false}).where(eq(courses.id,course.id));
      for (const row of legacy) {
        await tx.update(quizzes).set({questionBank:reviewBank(code,row.title)}).where(eq(quizzes.moduleItemId,row.id));
      }
      // Retain the rows for manual inspection. Resync only replaces flagged slots.
      if (repeated.length) await tx.update(classVideos).set({youtubeStatus:"broken"}).where(and(
        inArray(classVideos.moduleItemId,report.lessons.map(r=>r.id)),inArray(classVideos.youtubeVideoId,repeated)));
    });
    return;
  }
  const lesson = report.lessons.find(row=>row.id===itemId && ["class","conceptual_session"].includes(row.type));
  if (!lesson || course.isPublished || !ids.length || new Set(ids).size!==ids.length ||
      ids.some(id=>!/^[\w-]{11}$/.test(id))) throw Error("Supply unique video IDs for a draft lesson.");
  const checks = await auditYouTubeVideos(ids);
  const values=ids.map((id,index)=>{
    const check=checks.get(id);
    if (!check?.available || !check.detail?.title || !check.detail.durationSeconds) throw Error("Cannot verify "+id);
    return {moduleItemId:itemId,youtubeVideoId:id,title:check.detail.title,orderIndex:index+1,durationSeconds:check.detail.durationSeconds};
  });
  await db.transaction(async tx=>{
    const [current]=await tx.select().from(courses).where(eq(courses.id,course.id)).for("update");
    if (current.isPublished || (await courseQuality(course.id,tx)).revision!==report.revision) throw Error("Review the updated draft before editing.");
    const duplicates=await tx.select({item:classVideos.moduleItemId}).from(classVideos)
      .innerJoin(moduleItems,eq(classVideos.moduleItemId,moduleItems.id)).innerJoin(modules,eq(modules.id,moduleItems.moduleId))
      .where(and(eq(modules.courseId,course.id),inArray(classVideos.youtubeVideoId,ids)));
    if (duplicates.some(row=>row.item!==itemId)) throw Error("Video already used in another lesson");
    await tx.delete(classVideos).where(eq(classVideos.moduleItemId,itemId));
    await tx.insert(classVideos).values(values);
  });
}
main().catch(error=>{ console.error(error);process.exitCode=1; }).finally(()=>db.$client.end());
