import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getSession } from "@/server/auth-guards";
import { apiError } from "@/server/api-skeleton";

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  const body = await request.json().catch(() => null);
  try {
    if (typeof body?.timezone !== "string" || !body.timezone) throw new RangeError();
    new Intl.DateTimeFormat("en", { timeZone: body.timezone });
  } catch {
    return apiError(400, "INVALID_TIMEZONE", "Supply an IANA timezone.");
  }
  await db.update(user).set({ timezone: body.timezone }).where(eq(user.id, session.user.id));
  return new Response(null, { status: 204 });
}
