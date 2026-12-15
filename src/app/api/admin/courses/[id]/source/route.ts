import { z } from "zod";
import { requireAdminSession } from "@/server/admin-guard";
import { apiError } from "@/server/api-skeleton";
import { sourceCourse } from "@/server/video-job";

const input = z.object({
  mode:z.enum(["all","missing","single","resume","retry","audit"]), itemId:z.string().min(1).optional(),
});
export const maxDuration = 60;
export async function POST(request:Request, context: {params:Promise<{id:string}>}) {
  const guard = await requireAdminSession();
  if (guard.error) return guard.error;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400,"BAD_REQUEST","Choose a sourcing action.");
  try {
    const {id} = await context.params;
    return Response.json(await sourceCourse(id, parsed.data.mode, 1, parsed.data.itemId));
  } catch (error) {
    if (error instanceof Error && ["DRAFT_ONLY","STALE","COURSE_NOT_FOUND","LESSON_NOT_FOUND"].includes(error.message)) {
      return apiError(409,error.message,"Refresh the draft and select a current lesson.");
    }
    return apiError(503,"SOURCE_FAILED","Sourcing interrupted. Resume from the saved lesson.");
  }
}
