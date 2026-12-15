import { and, eq } from "drizzle-orm";
import { db, lessonBookmarks } from "@/db";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { getItemSchedule } from "@/server/workspace";

async function access(sessionUserId: string, itemId: string) {
  const access = await getItemSchedule(sessionUserId, itemId).catch(() => null);
  return access && !access.homeworkLock && access.unlockAt.getTime() <= Date.now();
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to bookmark lessons.");
  const { id } = await params;
  if (!(await access(session.user.id, id))) return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");

  await db.insert(lessonBookmarks).values({ userId: session.user.id, moduleItemId: id })
    .onConflictDoNothing({ target: [lessonBookmarks.userId, lessonBookmarks.moduleItemId] });
  return Response.json({ bookmarked: true }, { status: 201 });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to manage bookmarks.");
  const { id } = await params;
  if (!(await access(session.user.id, id))) return apiError(404, "ITEM_NOT_FOUND", "This lesson is unavailable.");

  await db.delete(lessonBookmarks).where(and(
    eq(lessonBookmarks.userId, session.user.id),
    eq(lessonBookmarks.moduleItemId, id),
  ));
  return Response.json({ bookmarked: false });
}
