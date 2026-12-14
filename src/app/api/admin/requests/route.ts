import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listCourseRequests } from "@/server/admin-service";

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  try {
    const requests = await listCourseRequests();
    return Response.json({ requests }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "REQUESTS_UNAVAILABLE", "Course requests are temporarily unavailable.");
  }
}
