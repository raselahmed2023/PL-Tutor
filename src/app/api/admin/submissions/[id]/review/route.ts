import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { reviewSubmission } from "@/server/admin-service";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const { id } = await params;

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError(400, "INVALID_BODY", "Send a JSON object.");
  }

  try {
    const result = await reviewSubmission(id, guard.session.user.id, body as Record<string, unknown>);
    if (result.status === "not_found") {
      return apiError(404, "SUBMISSION_NOT_FOUND", "This submission could not be found.");
    }
    if (result.status === "invalid") {
      return apiError(400, result.code, result.message);
    }
    return Response.json(result.payload);
  } catch {
    return apiError(503, "REVIEW_UNAVAILABLE", "The submission could not be reviewed. Please try again.");
  }
}
