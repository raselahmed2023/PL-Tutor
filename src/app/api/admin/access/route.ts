import { z } from "zod";
import { requireAdminSession } from "@/server/admin-guard";
import { apiError } from "@/server/api-skeleton";
import { grantCourseAccess, listCourseAccess, removeCourseAccess } from "@/server/course-access";

const GrantSchema = z.object({
  course_id: z.string().trim().min(1, "Select a course.").max(160),
  person: z.string().trim().min(3, "Enter an email address or a student ID.").max(320),
});

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  try {
    return Response.json({ access: await listCourseAccess() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "ACCESS_UNAVAILABLE", "The access list is temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  const parsed = GrantSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "INVALID_ACCESS", parsed.error.issues[0]?.message ?? "Check the course and the person.");
  }

  try {
    const result = await grantCourseAccess(guard.session.user.id, parsed.data.course_id, parsed.data.person);
    switch (result.status) {
      case "course_not_found":
        return apiError(404, "COURSE_NOT_FOUND", "This course isn't published.");
      case "student_not_found":
        return apiError(404, "PERSON_NOT_FOUND", "No account has this email address or student ID. The person must sign in once first.");
      case "is_admin":
        return apiError(409, "ALREADY_ADMIN", "This person is an admin and can already open every course.");
      default:
        return Response.json({
          name: result.name, course_title: result.courseTitle, already_granted: result.status === "already_granted",
        }, { status: result.status === "granted" ? 201 : 200 });
    }
  } catch {
    return apiError(503, "ACCESS_UNAVAILABLE", "Full access could not be given. Please try again.");
  }
}

export async function DELETE(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  const id = new URL(request.url).searchParams.get("id");
  try {
    if (!id || !(await removeCourseAccess(guard.session.user.id, id))) {
      return apiError(404, "ACCESS_NOT_FOUND", "This access was already removed.");
    }
    return new Response(null, { status: 204 });
  } catch {
    return apiError(503, "ACCESS_UNAVAILABLE", "Full access could not be removed. Please try again.");
  }
}
