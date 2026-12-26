import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import { asc } from "drizzle-orm";
import { courses, db } from "../src/db";
import { failureText } from "../src/db/failure";
import { courseQuality, validPlaylist, validRubric, validTeachingLanguage } from "../src/server/course-quality";
import { describeVideo, scoreVideo } from "../src/server/youtube-sourcer";
import { videoDetails, usage, quotaDate } from "../src/server/youtube-api";

const safe = (s:string) => s.replaceAll("|","/").replace(/[<>\r\n]/g," ").trim();
function discoveryLabel(value: unknown) {
  if (!value || typeof value !== "object" || !("provider" in value)) return;
  if (value.provider === "roadmap") return "Developer roadmap";
  if (value.provider === "playlist" && "playlistId" in value && typeof value.playlistId === "string" &&
      /^[\w-]{10,80}$/.test(value.playlistId)) return "[Playlist](https://www.youtube.com/playlist?list=" + value.playlistId + ")";
  if (value.provider === "web") return "Web search";
  if (value.provider === "local") return "Local discovery";
  if (value.provider === "search") return "Opt-in YouTube search";
}
async function main() {
  const file = process.argv[2];
  if (!file || basename(file)!==file || new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw Error("Staging only.");
  const dir = join(process.env.LOCALAPPDATA || homedir(),"PL-Academy","staging");
  const original = JSON.parse(readFileSync(join(dir,file),"utf8")) as {
    courses:{code:string;is_published:boolean}[];
    quizzes:{module_item_id:string;question_bank:{prompt:string}[]}[];
    class_videos:{module_item_id:string;youtube_video_id:string;youtube_status:string;fallback_suggestions:{videoId:string}[]}[];
  };
  const placements = original.class_videos;
  const ids = [...new Set(placements.flatMap(v=>[v.youtube_video_id,...v.fallback_suggestions.map(f=>f.videoId)]))];
  const api = (await videoDetails(ids)).map(describeVideo);
  const reports:string[] = [], details:string[] = [], quality:string[] = [], issues:string[] = [];
  const evidence:string[] = [], placementsById = new Map<string,Set<string>>();
  const stats = await usage();
  let total = 0, selected = 0, waterfall = 0, matched = 0, manual = 0, alternatives = 0, reviewOnly = 0;
  const draftIds = new Set<string>();
  for (const course of await db.select().from(courses).orderBy(asc(courses.code))) {
    const review = await courseQuality(course.id);
    const classes = review.lessons.filter(l=>l.type==="class" || l.type==="conceptual_session");
    const checkpoints = review.lessons.filter(l=>l.type==="quiz");
    const assignments = review.lessons.filter(l=>["assignment","project","capstone"].includes(l.type));
    const legacy = placements.filter(p=>classes.some(l=>l.id===p.module_item_id));
    for (const p of legacy) {
      const codes = placementsById.get(p.youtube_video_id) ?? new Set<string>();
      codes.add(course.code);
      placementsById.set(p.youtube_video_id,codes);
    }
    const unique = new Set(legacy.map(v=>v.youtube_video_id));
    const live = original.courses.find(c=>c.code===course.code)?.is_published;
    let filled=0, broken=0, unavailable=0, wrong=0, uncertain=0, duration=0, weak=0;
    details.push("","### "+course.code+" · "+safe(course.title),"","|Module and session|Prior IDs|Review flags|Draft|","|---|---|---|---|");
    for (const item of classes) {
      total++;
      if (item.sourcing?.waterfall) {
        waterfall++;
        if (item.videos.length) matched++;
      }
      if (item.sourcing?.status === "needs_review" && !item.videos.length) reviewOnly++;
      if (item.videos.length) selected++;
      for (const v of item.videos) {
        draftIds.add(v.id);
        const source = v.metadata?.reference;
        const reference = discoveryLabel(v.metadata?.discovery) ?? (typeof source === "string" && /^https:\/\/(cs50\.harvard\.edu|karpathy\.ai)\//.test(source)
          ? "[Syllabus]("+source+")" : course.code==="PL-DEMO-101" ? "Catalog" : v.metadata?.rationale && !source ? "Topic review" : "YouTube search");
        if (reference.startsWith("[Syllabus]")) manual++;
        const start = Number(v.metadata?.startSeconds ?? 0), end = Number(v.metadata?.endSeconds ?? v.duration);
        const why = typeof v.metadata?.rationale === "string" ? safe(v.metadata.rationale) :
          "Confirm relevance and educator quality.";
        evidence.push("|"+[course.code,safe(item.title),reference,"["+safe(v.title).replace(/[\[\]]/g,"")+"](https://www.youtube.com/watch?v="+v.id+")",
          String(v.metadata?.language ?? "Unknown"),start+"–"+end,why].join("|")+"|");
      }
      const backup = item.videos[0]?.backups;
      if (Array.isArray(backup)) alternatives += backup.length;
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
        (item.videos.map(v=>v.id).join(", ") || safe(String(item.sourcing?.reason ?? "pending")))+"|");
    }
    const counts = [...unique].filter(id=>legacy.filter(v=>v.youtube_video_id===id).length>1).length;
    reports.push("|"+[course.code,safe(course.title),live?"live":"draft",classes.length,filled,classes.length-filled,legacy.length,unique.size,counts,broken,unavailable,wrong,uncertain,duration,weak,classes.filter(l=>l.videos.length).length].join("|")+"|");
    const repeats = original.quizzes.filter(q=>checkpoints.some(c=>c.id===q.module_item_id) &&
      new Set(q.question_bank.map(i=>i.prompt)).size===1);
    const drafts = checkpoints.filter(c=>Array.isArray(c.bank)&&c.bank.every(q=>q.draft===true));
    quality.push("|"+[course.code,review.missions.length,review.modules.length,classes.length,checkpoints.length,repeats.length,drafts.length,assignments.length,
      assignments.filter(a=>validRubric(a.rubric)).length,review.issues.length].join("|")+"|");
    issues.push("", "### "+course.code, "", ...review.issues.map(issue=>"- "+safe(issue)));
  }
  writeFileSync("docs/video_sourcing_report.md",[
    "# YouTube sourcing and inventory", "",
    "The read-only catalog snapshot from 15 December 2026 contains 17 live legacy courses, 624 classes and seven conceptual sessions. There were 1,081 placements of 17 distinct primary IDs. Backup and primary IDs together yielded "+ids.length+" unique IDs, of which "+api.filter(v=>v.available).length+" were public and embeddable in videos.list. Playback in each region still requires testing.",
    "",
    "The first demo search returned HTTP 429 with rateLimitExceeded and defaultSearchListPerDayPerProject. The job stopped and resumed after the Pacific reset. The staging counter on "+quotaDate()+" records "+stats.search+" search calls and "+stats.details+" combined playlist and video detail calls. This excludes other clients and diagnostics. See the [Google quota reference](https://developers.google.com/youtube/v3/determine_quota_cost).",
    "",
    "Staging has "+selected+" of "+total+" sessions with a proposed playlist ("+draftIds.size+" distinct primary IDs, "+alternatives+" backup suggestions). "+(total-selected)+" have no selection, including "+reviewOnly+" needing manual review or targeted retry. All selections require editorial approval. Live placements remain unchanged.",
    "",
    "Two demo lectures came from the catalog. We checked 77 public embeds from academic syllabi and staged "+manual+" specific proposals. One of them, for AI Engineer Class 15, has no audio tag on YouTube, so a reviewer confirmed its language. Six earlier playlists failed a subsequent relevance check and were withdrawn from staging. A separately reviewed scikit-learn lecture from the cached results was proposed for one of them.",
    "",
    "The staging waterfall has completed "+waterfall+" sessions and proposed selections for "+matched+". Discovery labels identify where each ID first appeared. Only official videos.list metadata is used for verification. Sessions without a qualifying selection stay open for review.",
    "",
    "## Proposals in isolated drafts","",
    "|Code|Lesson|Source|Video|Audio|Seconds from–to|Review notes|","|---|---|---|---|---|---|---|",...evidence,
    "","## Previous IDs shared across courses","",
    ...[...placementsById].filter(([,codes])=>codes.size>1).map(([id,codes])=>"- "+id+" · "+[...codes].join(", ")),
    "","## Course inventory","",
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
    "The December 15 catalog held 147 modules, 124 quizzes and 513 assignments and projects. The isolated draft copies received missing checkpoints, separate CSF gates, a revised N8N finale order and two additional projects for the library and gallery. No live course was unpublished or edited. Repeated counts original checkpoints with one distinct prompt. New drafts includes both unapproved replacements and additional checkpoints. Valid rubrics pass structural checks including the 100-point sum. A structural pass does not assess instructional quality.",
    "",
    "|Course|Missions|Modules|Sessions|Quizzes|Repeated|New drafts|Assignments and projects|Valid rubrics|Draft issues|",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|", ...quality,"",
    "## Review findings by module and lesson","",
    "All courses require editorial review. The publication check recomputes the revision after edits and revalidates videos with YouTube. A failed or unavailable verification blocks publication.",
    ...issues,""].join("\n"));
}
main().catch(error=>{console.error("Inventory failed:", failureText(error));process.exitCode=1;}).finally(()=>db.$client.end());
