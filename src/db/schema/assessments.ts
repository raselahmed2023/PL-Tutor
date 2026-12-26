import { nanoid } from "nanoid";
import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { enrollments } from "./pacing";
import { courses, moduleItems } from "./courses";
import { user } from "./auth";
import { assignmentTypes, quizStatuses, reviewStatuses } from "./domains";

export const quizzes = pgTable("quizzes", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).unique().notNull(),
  questionBank: jsonb("question_bank").notNull(),
  passThreshold: integer("pass_threshold").notNull().default(90),
}, (t) => [check("quizzes_pass_threshold_check", sql`${t.passThreshold} between 90 and 100`)]);

export const quizAttempts = pgTable("quiz_attempts", {
  enrollmentId: text("enrollment_id").references(() => enrollments.id),
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  quizId: text("quiz_id").references(() => quizzes.id, { onDelete: "cascade" }).notNull(),
  questionsSnapshot: jsonb("questions_snapshot").notNull(),
  answers: jsonb("answers"),
  scorePercent: integer("score_percent"),
  status: text("status", quizStatuses).notNull(),
  cooldownUntil: timestamp("cooldown_until", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
}, (t) => [
  quizStatuses.check(t.status),
  index("quiz_attempts_enrollment_quiz").on(t.enrollmentId, t.quizId, t.startedAt),
  index("quiz_attempts_user_started").on(t.userId, t.startedAt),
]);

export const assignments = pgTable("assignments", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).unique().notNull(),
  courseId: text("course_id").references(() => courses.id, { onDelete: "cascade" }).notNull(),
  type: text("type", assignmentTypes).notNull(),
  prompt: text("prompt").notNull(),
  rubric: jsonb("rubric").notNull().default([]),
}, (t) => [assignmentTypes.check(t.type)]);

export const assignmentSubmissions = pgTable("assignment_submissions", {
  enrollmentId: text("enrollment_id").references(() => enrollments.id),
  id: text("id").primaryKey().$defaultFn(nanoid),
  assignmentId: text("assignment_id").references(() => assignments.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  submissionUrl: text("submission_url"),
  demoUrl: text("demo_url"),
  submissionContent: text("submission_content"),
  scoreOutOf_100: integer("score_out_of_100"),
  aiFeedback: jsonb("ai_feedback"),
  adminStatus: text("admin_status", reviewStatuses).notNull().default("pending"),
  reviewedByAdminId: text("reviewed_by_admin_id").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  reviewStatuses.check(t.adminStatus),
  index("submissions_enrollment_assignment").on(t.enrollmentId, t.assignmentId, t.createdAt),
]);

