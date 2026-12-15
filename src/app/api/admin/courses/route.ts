import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listAdminCourses } from "@/server/admin-service";
import { courses, db } from "@/db";
import { createCourseSchema } from "@/lib/studio";

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  try {
    const courses = await listAdminCourses();
    return Response.json({ courses }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "COURSES_UNAVAILABLE", "Courses are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const parsed = createCourseSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "INVALID_COURSE", parsed.error.issues[0].message);
  try {
    const [draft] = await db.insert(courses).values({
      ...parsed.data, createdByAdminId: guard.session.user.id, isPublished: false,
    }).onConflictDoNothing().returning({ id: courses.id, code: courses.code });
    if (!draft) return apiError(409, "DUPLICATE_COURSE", "That course code or slug is in use.");
    return Response.json({ course: draft }, { status: 201 });
  } catch {
    return apiError(503, "CREATE_UNAVAILABLE", "The draft could not be created. Please try again.");
  }
}
