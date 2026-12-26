import { sql } from "drizzle-orm";
import { apiRateLimits as counters, db } from "@/db";
import { apiError } from "./api-skeleton";

const limits = { chat: 15, voice: 4, post: 5, comment: 12, like: 30, request: 5, leetcode: 10 } as const;

// One reusable row per learner and operation. PostgreSQL serializes competing upserts.
export async function checkLimit(userId: string, operation: keyof typeof limits) {
  const until = sql`now() + interval '1 minute'`;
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
    const response = apiError(429, "RATE_LIMITED", "Please wait a minute before trying again.");
    response.headers.set("Retry-After", "60");
    return response;
  } catch {
    return apiError(503, "SERVICE_UNAVAILABLE", "Please try again shortly.");
  }
}
