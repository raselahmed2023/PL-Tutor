import { sql } from "drizzle-orm";
import { apiRateLimits as counters, db } from "@/db";
import { apiError } from "./api-skeleton";

const perMinute = { chat: 15, voice: 4, post: 5, comment: 12, like: 30, note: 20, request: 5, leetcode: 10 };
// Mentor calls on the academy's keys. Learners with a key of their own aren't counted.
const perDay = { chat_day: 200, voice_day: 10 };
const limits = { ...perMinute, ...perDay };

// One reusable row per learner and operation. PostgreSQL serializes competing upserts.
export async function checkLimit(userId: string, operation: keyof typeof limits) {
  const daily = operation in perDay;
  const until = daily ? sql`now() + interval '1 day'` : sql`now() + interval '1 minute'`;
  const expired = sql`${counters.resetsAt} <= now()`;
  try {
    const [entry] = await db.insert(counters).values({
      id: operation + "/" + userId, userId, hits: 1, resetsAt: until,
    }).onConflictDoUpdate({
      target: counters.id,
      set: {
        hits: sql`case when ${expired} then 1 else ${counters.hits} + 1 end`,
        resetsAt: sql`case when ${expired} then ${until} else ${counters.resetsAt} end`,
      },
      setWhere: sql`${expired} or ${counters.hits} < ${limits[operation]}`,
    }).returning({ id: counters.id });
    if (entry) return null;
    const response = daily
      ? apiError(429, "DAILY_LIMIT", "You have reached today's limit. Try again tomorrow or add your own key in the profile settings.")
      : apiError(429, "RATE_LIMITED", "Please wait a minute before trying again.");
    response.headers.set("Retry-After", daily ? "86400" : "60");
    return response;
  } catch {
    return apiError(503, "SERVICE_UNAVAILABLE", "Please try again shortly.");
  }
}
