import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getSession } from "@/server/auth-guards";
import { apiError } from "@/server/api-skeleton";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  const body = await request.json().catch(() => null);
  const timezone = body?.timezone;
  if (typeof timezone !== "string" || timezone.length > 100 || !/^[A-Za-z]/.test(timezone)) {
    return apiError(400, "INVALID_TIMEZONE", "Supply an IANA timezone.");
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    return apiError(400, "INVALID_TIMEZONE", "Supply an IANA timezone.");
  }
  await db.update(user).set({ timezone }).where(and(eq(user.id, session.user.id), ne(user.timezone, timezone)));
  return new Response(null, { status: 204 });
}
