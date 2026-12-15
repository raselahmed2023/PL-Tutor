import { eq } from "drizzle-orm";
import { z } from "zod";
import { courses, db } from "@/db";
import { checkLimit } from "@/server/api-limit";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { getItemSchedule } from "@/server/workspace";

const input = z.object({
  lesson: z.string().min(1).max(160),
  username: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,40}$/),
  problem: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(180),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to verify practice.");
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "INVALID_PRACTICE", "Check the username and problem slug.");
  const { lesson, username, problem } = parsed.data;
  const limited = await checkLimit(session.user.id, "leetcode");
  if (limited) return limited;
  const schedule = await getItemSchedule(session.user.id, lesson);
  if (!schedule || schedule.itemType !== "class" || schedule.homeworkLock || schedule.unlockAt.getTime() > Date.now()) {
    return apiError(403, "CLASS_LOCKED", "Select an unlocked class.");
  }
  const [course] = await db.select({ plugins: courses.enabledPlugins }).from(courses).where(eq(courses.id, schedule.courseId));
  if (!course?.plugins.includes("leetcode")) return apiError(403, "PLUGIN_DISABLED", "This course does not include LeetCode practice.");
  try {
    const response = await fetch("https://leetcode.com/graphql/", {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "query RecentPractice($username: String!) { recentAcSubmissionList(username: $username, limit: 20) { titleSlug } }",
        variables: { username },
      }),
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    const accepted = z.array(z.object({ titleSlug: z.string() })).parse(result?.data?.recentAcSubmissionList);
    if (result?.errors?.length) throw Error();
    // A public username is not proof of ownership. Never grade or unlock anything here.
    return Response.json({ found: accepted.some(entry => entry.titleSlug === problem) }, { headers: { "Cache-Control": "no-store" } });
  } catch { return apiError(503, "PRACTICE_UNAVAILABLE", "Recent public submissions could not be checked."); }
}
