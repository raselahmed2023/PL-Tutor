import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { startCourseGeneration } from "@/server/admin-service";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const { id } = await params;

  try {
    const result = await startCourseGeneration(id);
    if (result.status === "not_found") {
      return apiError(404, "REQUEST_NOT_FOUND", "This course request could not be found.");
    }
    if (result.status === "already_approved") {
      return apiError(409, "REQUEST_ALREADY_APPROVED", "This request has already been approved.");
    }
    return Response.json(result.request, { status: 202 });
  } catch {
    return apiError(503, "GENERATION_UNAVAILABLE", "Draft generation could not be started. Please try again.");
  }
}
