import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { startCourseGeneration } from "@/server/admin-service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const { id } = await params;
  const body = await request.json().catch(() => null);

  try {
    const result = await startCourseGeneration(id, guard.session.user.id, body?.restart === true);
    if (result.status === "not_found") {
      return apiError(404, "REQUEST_NOT_FOUND", "This course request could not be found.");
    }
    if (result.status === "already_approved") {
      return apiError(409, "REQUEST_ALREADY_APPROVED", "This request has already been approved.");
    }
    if (result.status === "in_progress") {
      return apiError(409, "REQUEST_IN_PROGRESS", "Generation is already in progress. Refresh to check its status.");
    }
    if (result.status === "failed") {
      return apiError(502, "GENERATION_FAILED", result.message);
    }
    if (result.status === "queued") {
      return Response.json({
        ...result.request,
        request: result.request,
        queued: true,
        mode: "inngest",
      }, { status: 202 });
    }
    return Response.json({
      ...result.request,
      request: result.request,
      queued: false,
      mode: "sync",
      course: result.course,
    });
  } catch {
    return apiError(503, "GENERATION_UNAVAILABLE", "Draft generation could not be started. Please try again.");
  }
}
