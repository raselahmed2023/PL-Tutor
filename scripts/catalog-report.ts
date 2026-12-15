import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import { asc } from "drizzle-orm";
import { courses, db } from "../src/db";
import { courseQuality, validPlaylist, validRubric, validTeachingLanguage } from "../src/server/course-quality";
import { describeVideo, scoreVideo } from "../src/server/youtube-sourcer";
import { videoDetails } from "../src/server/youtube-api";

const safe = (s:string) => s.replaceAll("|","/").replace(/[<>\r\n]/g," ").trim();
async function main() {
  const file = process.argv[2];
  if (!file || basename(file)!==file || new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw Error("Staging only.");
  const dir = join(process.env.LOCALAPPDATA || homedir(),"PL-Academy","staging");
  const original = JSON.parse(readFileSync(join(dir,file),"utf8")) as {
    courses:{code:string;is_published:boolean}[];
    class_videos:{module_item_id:string;youtube_video_id:string;youtube_status:string;fallback_suggestions:{videoId:string}[]}[];
  };
  const placements = original.class_videos;
  const ids = [...new Set(placements.flatMap(v=>[v.youtube_video_id,...v.fallback_suggestions.map(f=>f.videoId)]))];
  const api = (await videoDetails(ids)).map(describeVideo);
  const reports:string[] = [], details:string[] = [], quality:string[] = [], issues:string[] = [];
  for (const course of await db.select().from(courses).orderBy(asc(courses.code))) {
    const review = await courseQuality(course.id);
    const classes = review.lessons.filter(l=>l.type==="class" || l.type==="conceptual_session");
    const checkpoints = review.lessons.filter(l=>l.type==="quiz");
    const assignments = review.lessons.filter(l=>["assignment","project","capstone"].includes(l.type));
    const legacy = placements.filter(p=>classes.some(l=>l.id===p.module_item_id));
    const unique = new Set(legacy.map(v=>v.youtube_video_id));
    const live = original.courses.find(c=>c.code===course.code)?.is_published;
    let filled=0, broken=0, unavailable=0, wrong=0, uncertain=0, duration=0, weak=0;
    details.push("","### "+course.code+" · "+safe(course.title),"","|Module and session|Prior IDs|Review flags|Draft|","|---|---|---|---|");
    for (const item of classes) {
      const previous = legacy.filter(v=>v.module_item_id===item.id);
      if (previous.length) filled++;
      const flags = new Set<string>();
      let seconds = 0;
      for (const v of previous) {
        const check = api.find(r=>r.videoId===v.youtube_video_id);
        const detail = check?.detail;
        if (v.youtube_status==="broken") { broken++; flags.add("marked broken"); }
        if (!check?.available || !detail) { unavailable++; flags.add(check?.reason ?? "missing ID"); continue; }
        seconds += detail.durationSeconds;
        if (!detail.languageConfirmed) { uncertain++; flags.add("audio unconfirmed"); }
        else if (!validTeachingLanguage(course.code,detail.language)) { wrong++; flags.add("language mismatch"); }
        const match = scoreVideo(detail,{courseCode:course.code,courseTitle:course.title,title:item.title,moduleTitle:item.module,topicBullets:item.topics,targetDurationMinutes:item.minutes});
        if (!match || match.coverage<0.25) { weak++; flags.add("weak topic evidence"); }
        if (placements.filter(p=>p.youtube_video_id===v.youtube_video_id).length>1) flags.add("repeated ID");
      }
      if (!validPlaylist(item.minutes,seconds,previous.length,item.type==="conceptual_session")) { duration++; flags.add("duration or count"); }
      details.push("|"+safe(item.module+" / "+item.title)+"|"+previous.map(v=>v.youtube_video_id).join(", ")+"|"+[...flags].join(", ")+"|"+
        (item.videos.map(v=>v.id).join(", ") || "pending")+"|");
    }
    const counts = [...unique].filter(id=>legacy.filter(v=>v.youtube_video_id===id).length>1).length;
    reports.push("|"+[course.code,safe(course.title),live?"live":"draft",classes.length,filled,classes.length-filled,legacy.length,unique.size,counts,broken,unavailable,wrong,uncertain,duration,weak,classes.filter(l=>l.videos.length).length].join("|")+"|");
    const repeats = checkpoints.filter(c=>Array.isArray(c.bank)&&new Set(c.bank.map(q=>q.prompt)).size===1);
    quality.push("|"+[course.code,review.missions.length,review.modules.length,classes.length,checkpoints.length,repeats.length,assignments.length,
      assignments.filter(a=>validRubric(a.rubric)).length,review.issues.length].join("|")+"|");
    issues.push("", "### "+course.code, "", ...review.issues.map(issue=>"- "+safe(issue)));
  }
  writeFileSync("docs/video_sourcing_report.md",[
    "# YouTube sourcing and inventory", "",
    "The read-only catalog snapshot from 15 December 2026 contains 17 live legacy courses, 624 classes and seven conceptual sessions. There were 1,081 placements of 17 distinct primary IDs. Backup and primary IDs together yielded "+ids.length+" unique IDs, of which "+api.filter(v=>v.available).length+" were public and embeddable in videos.list. Playback in each region still requires testing.",
    "",
    "The real search.list pilot for the demo draft returned HTTP 429, rateLimitExceeded, defaultSearchListPerDayPerProject (100/day). No search result was accepted. The worker now checkpoints this response, including the daily quota variant of 429, and stops. The database counter covers this worker, not other clients or diagnostic requests. See the [Google quota reference](https://developers.google.com/youtube/v3/determine_quota_cost) for Pacific reset time.",
    "",
    "The staging run checked existing primary and backup IDs with videos.list. The two subject-specific Harvard CS50 SQL lectures were reverified and saved to the local demo draft. Neither is editorially approved. All other live placements remain unchanged. No external AI, publication, or learner migration was involved.",
    "",
    "Numbers through Weak describe the snapshot. Repeat counts distinct IDs reused within that course. Broken counts stored broken flags. Unavailable counts failed public/embed checks. Language and Unknown count mismatched and unconfirmed audio per placement. Duration counts sessions outside the allowed runtime or chapter count. Weak counts placements with less than 25% estimated topic coverage or no eligible language/subject evidence. These flags need human review. Draft counts staged sessions with a selection.",
    "",
    "|Code|Course|State|Sessions|Filled|Empty|Placements|IDs|Repeat|Broken|Unavailable|Language|Unknown|Duration|Weak|Draft|",
    "|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ...reports,"","## Session inventory","",
    "Every pending row is unresolved. Use the staging resume command in the migration guide. The selector weighs topic coverage 35, educational metadata 20, credibility 15, runtime 10, freshness 10 and language evidence 10. Metadata cannot establish instructional accuracy. No watch-time, audio clarity or review outcomes are inferred.",
    ...details,""].join("\n"));
  writeFileSync("docs/course_quality_report.md",[
    "# Course quality review", "",
    "The table describes the isolated draft copies of the December 15 catalog. Video rows were omitted on import, then verified selections were staged. None of the live courses was unpublished or edited. Repeated means a checkpoint with one distinct prompt. Valid rubrics pass structural checks including the 100-point sum. A structural pass does not assess instructional quality.",
    "",
    "|Course|Missions|Modules|Sessions|Quizzes|Repeated|Assignments and projects|Valid rubrics|Draft issues|",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|", ...quality,"",
    "## Review findings by module and lesson","",
    "All courses require editorial review. The publication check recomputes the revision after edits and revalidates videos with YouTube. A failed or unavailable verification blocks publication.",
    ...issues,""].join("\n"));
}
main().catch(error=>{console.error("Inventory failed",error.code ?? error.constructor.name);process.exitCode=1;}).finally(()=>db.$client.end());
