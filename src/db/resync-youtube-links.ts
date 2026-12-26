import "./load-env";
import { asc, eq } from "drizzle-orm";
import { failureText } from "./failure";
import { courses, db } from "./index";
import { sourceCourse } from "../server/video-job";

async function main() {
  const args = process.argv.slice(2);
  const codes = args.filter(arg => !arg.startsWith("--"));
  const limit = Number(args.find(a => a.startsWith("--limit="))?.split("=")[1] ?? 1000);
  if (!Number.isSafeInteger(limit) || limit < 1 || !process.env.YOUTUBE_API_KEY?.trim()) throw Error("CONFIGURATION");
  const all = await db.select().from(courses).where(eq(courses.isPublished,false)).orderBy(asc(courses.code));
  const drafts = all.filter(c => !codes.length || codes.includes(c.code));
  if (!drafts.length) { console.log("No matching drafts. Published courses are protected."); return; }
  let remaining = limit;
  // One lesson per course per round prevents the first long course consuming the day's entire budget.
  const pending = new Set(drafts);
  const attempted = new Set<string>();
  while (pending.size && remaining > 0) {
    for (const course of pending) {
      const stats = await sourceCourse(course.id,args.includes("--retry") ? "retry" : "resume",1,undefined,attempted);
      console.log(course.code, JSON.stringify(stats));
      remaining -= stats.processed;
      if (stats.reason) { process.exitCode = 2; return; }
      if (!stats.pending || !stats.processed) pending.delete(course);
      if (!remaining) break;
    }
  }
}
main().catch(error => {
  console.error("Sourcing stopped safely:", failureText(error));
  process.exitCode=1;
}).finally(()=>db.$client.end());
