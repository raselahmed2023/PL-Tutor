import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { setSelectedTrack } from "@/server/enrollment-service";
import { getWorkspace } from "@/server/workspace";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to choose a specialization.");
  const { slug } = await params;
  const body = await request.json().catch(() => null);

  try {
    const workspace = await getWorkspace(session.user.id, slug);
    const result = await setSelectedTrack(session.user.id, workspace, body?.selected_track);
    switch (result.status) {
      case "ok":
        return Response.json({ selected_track: body?.selected_track });
      case "invalid_track":
        return apiError(400, "INVALID_TRACK", "Choose one of this course's specialization tracks.");
      case "no_dual_track":
        return apiError(409, "NO_DUAL_TRACK", "This course does not offer specializations.");
      case "foundation_incomplete":
        return apiError(403, "FOUNDATION_INCOMPLETE", "Finish your shared foundation before choosing a specialization.");
      case "not_enrolled":
        return apiError(404, "NOT_ENROLLED", "You are not actively enrolled in this course.");
    }
  } catch {
    return apiError(503, "TRACK_UNAVAILABLE", "Your specialization could not be saved. Please try again.");
  }
}
