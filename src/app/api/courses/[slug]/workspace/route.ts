import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { getWorkspace } from "@/server/workspace";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to open this workspace.");
  const { slug } = await params;

  try {
    const result = await getWorkspace(session.user.id, slug);
    if (result.status === "not_found") return apiError(404, "COURSE_NOT_FOUND", "This course could not be found.");
    if (result.status === "not_enrolled") return apiError(403, "NOT_ENROLLED", "Enroll in this course to open the workspace.");
    return Response.json(result.data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "WORKSPACE_UNAVAILABLE", "The workspace is temporarily unavailable. Please try again.");
  }
}
