import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { assignments, courses, db, enrollments, moduleItems, modules, quizAttempts } from "@/db";
import { apiError } from "./api-skeleton";
import { checkLimit } from "./api-limit";
import { isAcademyRequest } from "./request-origin";
import { getItemSchedule } from "./workspace";
import { touModes, touSystemPrompt } from "./ai-router";

export const touRequest = z.object({
  mode: z.enum(Object.keys(touModes) as [keyof typeof touModes, ...(keyof typeof touModes)[]]),
  lesson: z.string().trim().min(1).max(160),
  provider: z.enum(["gemini", "anthropic", "openai", "auto"]),
});

export async function authorizeTou(request: Request, userId: string, input: z.infer<typeof touRequest>, operation: "chat" | "voice") {
  if (!isAcademyRequest(request)) {
    return { error: apiError(403, "FORBIDDEN", "Use the academy workspace.") };
  }
  const provider = request.headers.get("x-user-ai-provider");
  const key = request.headers.get("x-user-ai-key");
  if ((provider || key) && (!provider || !key || !/^[!-~]{1,512}$/.test(key) || provider !== input.provider || provider === "auto")) {
    return { error: apiError(400, "INVALID_KEY", "Check your provider and key.") };
  }
  const limited = await checkLimit(userId, operation);
  if (limited) return { error: limited };

  const [active] = await db.select({ id: quizAttempts.id }).from(quizAttempts)
    .innerJoin(enrollments, eq(enrollments.id, quizAttempts.enrollmentId))
    .where(and(eq(quizAttempts.userId, userId), isNull(enrollments.softCancelledAt),
      eq(quizAttempts.status, "in_progress"), gt(quizAttempts.startedAt, new Date(Date.now() - 20 * 60000)))).limit(1);
  if (active) return { error: apiError(409, "QUIZ_ACTIVE", "Finish your quiz before asking Professor Tou.") };

  const schedule = await getItemSchedule(userId, input.lesson);
  if (!schedule || schedule.itemType === "quiz" || schedule.homeworkLock || schedule.unlockAt.getTime() > Date.now()) {
    return { error: apiError(403, "LESSON_LOCKED", "Choose an unlocked lesson outside a quiz.") };
  }
  const [context] = await db.select({
    course: courses.title, module: modules.title, lesson: moduleItems.title, topics: moduleItems.topicBullets,
    objectives: modules.learningObjectives, insights: moduleItems.learningInsights, brief: assignments.prompt,
  }).from(moduleItems).innerJoin(modules, eq(modules.id, moduleItems.moduleId))
    .innerJoin(courses, eq(courses.id, modules.courseId))
    .leftJoin(assignments, eq(assignments.moduleItemId, moduleItems.id))
    .where(eq(moduleItems.id, input.lesson)).limit(1);
  if (!context) return { error: apiError(404, "LESSON_MISSING", "Lesson unavailable.") };
  const spent = key ? null : await checkLimit(userId, operation === "chat" ? "chat_day" : "voice_day");
  if (spent) return { error: spent };
  return { system: touSystemPrompt(input.mode, JSON.stringify(context).slice(0, 4500)), key: key ?? undefined };
}
