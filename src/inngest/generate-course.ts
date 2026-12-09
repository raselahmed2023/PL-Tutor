import { NonRetriableError } from "inngest";
import { inngest } from "./client";

export const generateCourse = inngest.createFunction(
  { id: "generate-course" },
  { event: "academy/course.generate" },
  async () => { throw new NonRetriableError("Job implementation is pending."); },
);
