import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { generateCourse } from "@/inngest/generate-course";
import { dailyDeadLinkAudit } from "@/inngest/daily-dead-link-audit";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: process.env.INNGEST_ENABLE_JOBS === "true" ? [generateCourse, dailyDeadLinkAudit] : [],
});
