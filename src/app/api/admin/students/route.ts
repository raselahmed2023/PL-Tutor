import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { getAdminStudentAnalytics } from "@/server/admin-service";

export async function GET(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  const params = new URL(request.url).searchParams;
  const course = params.get("course") ?? params.get("courseSlug") ?? params.get("courseId") ?? params.get("course_id");
  const status = params.get("status") ?? params.get("filter");

  try {
    const analytics = await getAdminStudentAnalytics({ course, status });
    return Response.json(analytics, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "STUDENT_ANALYTICS_UNAVAILABLE", "Student analytics are temporarily unavailable.");
  }
}
