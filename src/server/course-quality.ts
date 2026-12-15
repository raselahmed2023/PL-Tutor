import {createHash} from "node:crypto";
import {asc,eq} from "drizzle-orm";
import {db, modules, moduleItems, assignments, quizzes, classVideos} from "@/db";
import {parseQuestionBank} from "./quiz-service";
import {auditYouTubeVideos} from "./youtube-sourcer";

const normalize = (value:string) => value.normalize("NFKC").toLowerCase().replace(/[\s?!.,।]+/g," ").trim();
export function validQuiz(value:unknown) {
  const bank = parseQuestionBank(value);
  return Array.isArray(value) && value.length === 20 && bank.length === 20 &&
    new Set(bank.map(q=>q.id)).size === 20 &&
    new Set(bank.map(q=>normalize(q.prompt))).size === 20 &&
    bank.every(q=>normalize(q.prompt) && q.options.length >= 3 &&
      new Set(q.options.map(normalize)).size === q.options.length);
}
export function validRubric(value:unknown) {
  return Array.isArray(value) && value.length > 0 && value.every(row =>
    typeof row?.criterion === "string" && row.criterion.trim() && Number.isInteger(row.points) && row.points>0)
    && value.reduce((total,row)=>total+row.points,0)===100;
}

export async function courseQuality(id:string, executor:Pick<typeof db,"select">=db, live=false) {
  const rows = await executor.select({
    id:moduleItems.id, module:modules.title, title:moduleItems.title, type:moduleItems.itemType,
    topics:moduleItems.topicBullets, minutes:moduleItems.targetDurationMinutes, bank:quizzes.questionBank,
    threshold:quizzes.passThreshold, prompt:assignments.prompt,rubric:assignments.rubric,kind:assignments.type
  }).from(moduleItems).innerJoin(modules,eq(moduleItems.moduleId,modules.id))
    .leftJoin(assignments,eq(assignments.moduleItemId,moduleItems.id)).leftJoin(quizzes,eq(quizzes.moduleItemId,moduleItems.id))
    .where(eq(modules.courseId,id)).orderBy(asc(modules.orderIndex),asc(moduleItems.orderIndex),asc(moduleItems.id));
  const videoRows = await executor.select({item:classVideos.moduleItemId,id:classVideos.youtubeVideoId,title:classVideos.title,
    status:classVideos.youtubeStatus,duration:classVideos.durationSeconds}).from(classVideos)
    .innerJoin(moduleItems,eq(moduleItems.id,classVideos.moduleItemId)).innerJoin(modules,eq(modules.id,moduleItems.moduleId))
    .where(eq(modules.courseId,id)).orderBy(asc(classVideos.moduleItemId),asc(classVideos.orderIndex));
  const issues:string[]=[];
  const seen = new Set<string>();
  const lessons = rows.map(row=>{
    const videos = videoRows.filter(v=>v.item===row.id);
    const label = row.module+" / "+row.title;
    if (row.type==="class" || row.type==="conceptual_session") {
      if (!videos.length) issues.push(label+" — missing video");
      for (const v of videos) {
        if (seen.has(v.id)) issues.push(label+" — repeated video "+v.id);
        if (v.status!=="active" || !/^[\w-]{11}$/.test(v.id) || v.duration<=0) issues.push(label+" — invalid video");
        seen.add(v.id);
      }
    }
    if (row.type==="quiz" && (!validQuiz(row.bank) || (row.threshold??0)<90)) issues.push(label+" — supply 20 distinct valid questions and a 90%+ threshold");
    if (["assignment","project","capstone"].includes(row.type) && (!row.prompt?.trim() || !validRubric(row.rubric)
      || (row.type==="capstone" && row.kind!=="final_capstone"))) issues.push(label+" — check assignment and 100-point rubric");
    return {...row,videos};
  });
  if (!rows.some(r=>r.type==="class") || !rows.some(r=>r.type==="quiz") || !rows.some(r=>r.type==="capstone")) {
    issues.push("Include a class, quiz and final capstone.");
  }
  if (live && !issues.length) {
    const checks = await auditYouTubeVideos([...seen]);
    for (const video of seen) {
      const check = checks.get(video);
      if (!check?.available || !check.detail) {
        issues.push(check?.reason==="api_unavailable"?"YouTube verification unavailable. Check the API key and quota.":"Unavailable video "+video);
        if (check?.reason==="api_unavailable") break;
      }
    }
  }
  const revision = createHash("sha256").update(JSON.stringify(lessons)).digest("hex");
  return {lessons,issues,revision};
}
