import { eq } from "drizzle-orm";
import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import { courseRequests, db, notifications } from "@/db";
import { generateCourseFromRequest, reopenCourseRequest } from "@/server/curriculum-engine";
import { sourceCourse } from "@/server/video-job";

export const generateCourse = inngest.createFunction(
  {
    id: "generate-course", name: "Generate Course Draft", retries: 1,
    // Also runs when the host cut the job off, which the engine can't notice itself.
    onFailure: async ({ event }) => {
      const { requestId, adminId } = (event.data.event.data ?? {}) as { requestId?: unknown; adminId?: unknown };
      if (typeof requestId !== "string") return;
      await reopenCourseRequest(requestId);
      const [request] = await db.select({ title: courseRequests.title }).from(courseRequests).where(eq(courseRequests.id, requestId));
      if (!request || typeof adminId !== "string") return;
      await db.insert(notifications).values({
        userId: adminId, targetScope: "specific_student", title: "A course draft could not be created",
        message: `“${request.title}” is open again in the course request queue. Check the AI provider and start it once more.`,
      });
    },
  },
  { event: "academy/course.generate" },
  async ({ event, step }) => {
    const data = (event.data ?? {}) as { requestId?: unknown; adminId?: unknown };
    const requestId = typeof data.requestId === "string" ? data.requestId : null;
    const adminId = typeof data.adminId === "string" ? data.adminId : undefined;
    if (!requestId) throw new NonRetriableError("The course generation event is missing requestId.");

    const result = await step.run("run-two-pass-curriculum-engine", () =>
      generateCourseFromRequest(requestId, adminId));
    if (result.status === "generated" && process.env.YOUTUBE_API_KEY) {
      for (let n = 0; n < result.course.itemCount; n++) {
        const progress = await step.run("source-lesson-" + n, () => sourceCourse(result.course.id, "resume"));
        if (progress.reason || !progress.pending || !progress.processed) return { ...result, progress };
      }
    }
    return result;
  },
);
