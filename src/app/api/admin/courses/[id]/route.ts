import { z } from "zod";
import { studioChange } from "@/lib/studio";
import { requireAdminSession } from "@/server/admin-guard";
import { apiError } from "@/server/api-skeleton";
import { editCourse, StudioError } from "@/server/course-studio";

const input = z.strictObject({ revision: z.string().regex(/^[a-f0-9]{64}$/), change: studioChange });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return apiError(400, "INVALID_DRAFT", issue.path.slice(1).join(" / ") + " — " + issue.message);
  }
  try {
    const { id } = await params;
    await editCourse(id, parsed.data.revision, parsed.data.change, guard.session.user.id);
    return Response.json({ saved: true });
  } catch (error) {
    if (error instanceof StudioError) return apiError(409, "DRAFT_CONFLICT", error.message);
    return apiError(503, "STUDIO_UNAVAILABLE", "The edit could not be saved. Refresh the draft and try again.");
  }
}
