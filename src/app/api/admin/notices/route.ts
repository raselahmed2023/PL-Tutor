import { z } from "zod";
import { apiError } from "@/server/api-skeleton";
import { requireAdminSession } from "@/server/admin-guard";
import { listAdminNotices, sendAdminNotice } from "@/server/admin-service";

const SendNoticeSchema = z.object({
  course_id: z.string().trim().min(1, "Select a course."),
  target: z.enum(["course_all", "course_inactive", "specific_student"]),
  student_id: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1, "Notice title is required.").max(160, "Title must be 160 characters or fewer."),
  message: z.string().trim().min(1, "Notice message is required.").max(2000, "Message must be 2000 characters or fewer."),
});

export async function GET() {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  try {
    const notices = await listAdminNotices();
    return Response.json({ notices }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(503, "NOTICES_UNAVAILABLE", "Admin notices are temporarily unavailable.");
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminSession();
  if ("error" in guard) return guard.error;

  const rawBody = await request.json().catch(() => null);
  const parsed = SendNoticeSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return apiError(400, "INVALID_NOTICE", firstIssue?.message ?? "Check the notice title, message, and target.");
  }

  if (parsed.data.target === "specific_student" && !parsed.data.student_id) {
    return apiError(400, "STUDENT_REQUIRED", "Select a specific student for this target.");
  }

  try {
    const result = await sendAdminNotice(guard.session.user.id, parsed.data);
    if (result.status === "course_not_found") {
      return apiError(404, "COURSE_NOT_FOUND", "Selected course was not found.");
    }
    if (result.status === "no_recipients") {
      return apiError(400, "NO_RECIPIENTS", result.message);
    }
    return Response.json(
      {
        sent_count: result.sent_count,
        course_id: result.course_id,
        course_title: result.course_title,
        target: result.target,
      },
      { status: 201 },
    );
  } catch {
    return apiError(503, "NOTICE_SEND_FAILED", "Could not send the notice right now. Please try again.");
  }
}
