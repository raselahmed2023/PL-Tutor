import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listDeadLinks, swapDeadLink } from "@/server/admin-service";

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  try {
    const dead_links = await listDeadLinks();
    return Response.json({ dead_links }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "DEAD_LINKS_UNAVAILABLE", "The dead-link queue is temporarily unavailable.");
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError(400, "INVALID_BODY", "Send a JSON object.");
  }

  try {
    const result = await swapDeadLink(body as Record<string, unknown>, guard.session.user.id);
    if (result.status === "invalid") return apiError(400, "INVALID_VIDEO", result.message);
    if (result.status === "not_found") return apiError(404, "VIDEO_NOT_FOUND", "This video could not be found.");
    return Response.json({ video: result.video });
  } catch {
    return apiError(503, "SWAP_UNAVAILABLE", "The video link could not be replaced. Please try again.");
  }
}
