import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import { generateCourseFromRequest } from "@/server/curriculum-engine";

import { sourceCourse } from "@/server/video-job";

export const generateCourse = inngest.createFunction(
  { id: "generate-course", name: "Generate Course Draft", retries: 1 },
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
