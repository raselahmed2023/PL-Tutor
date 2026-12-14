import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listAdminCourses } from "@/server/admin-service";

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
