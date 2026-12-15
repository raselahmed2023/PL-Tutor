import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { publishCourse } from "@/server/admin-service";

import { courseQuality } from "@/server/course-quality";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const { id } = await params;
  try {
    const live = new URL(request.url).searchParams.get("live") === "true";
    return Response.json(await courseQuality(id, undefined, live), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.message === "COURSE_NOT_FOUND") {
      return apiError(404, "COURSE_NOT_FOUND", "This course could not be found.");
    }
    return apiError(503, "REVIEW_UNAVAILABLE", "The course review could not be loaded.");
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const { id } = await params;

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return apiError(400, "INVALID_BODY", "Send a JSON object.");
  }

  try {
    const result = await publishCourse(id, body as Record<string, unknown>);
    if (result.status === "not_found") {
      return apiError(404, "COURSE_NOT_FOUND", "This course could not be found.");
    }
    if (result.status === "invalid") {
      return apiError(400, result.code, result.message);
    }
    if (result.status === "conflict") {
      return apiError(409, "REVISION_CONFLICT", result.message);
    }
    if (!result.course) {
      return apiError(404, "COURSE_NOT_FOUND", "This course could not be found.");
    }
    return Response.json({ course: result.course });
  } catch {
    return apiError(503, "PUBLISH_UNAVAILABLE", "The course could not be published. Please try again.");
  }
}
