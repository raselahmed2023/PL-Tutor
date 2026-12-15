import { nanoid } from "nanoid";
import { date, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { courses } from "./courses";
import { enrollments } from "./pacing";
import { badgeTypes, selectedTracks } from "./domains";

export const certificates = pgTable("certificates", {
  enrollmentId: text("enrollment_id").references(() => enrollments.id).unique(),
  id: text("id").primaryKey().$defaultFn(nanoid),
  trackingNumber: text("tracking_number").unique().notNull(),
  userId: text("user_id").references(() => user.id).notNull(),
  courseId: text("course_id").references(() => courses.id).notNull(),
  courseCode: text("course_code").notNull(),
  selectedTrack: text("selected_track", selectedTracks),
  totalHours: integer("total_hours").notNull(),
  startDate: date("start_date").notNull(),
  finishedDate: date("finished_date").notNull(),
  quizAvgPercent: real("quiz_avg_percent").notNull(),
  onTimeRatePercent: real("on_time_rate_percent").notNull(),
  sha256Hash: text("sha256_hash").unique().notNull(),
  openBadgeJson: jsonb("open_badge_json").notNull(),
  capstoneProofUrls: jsonb("capstone_proof_urls").$type<string[]>().notNull().default([]),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [selectedTracks.check(t.selectedTrack)]);

export const badges = pgTable("badges", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id).notNull(),
  courseId: text("course_id").references(() => courses.id).notNull(),
  badgeType: text("badge_type", badgeTypes).notNull(),
  awardedByAdminId: text("awarded_by_admin_id").references(() => user.id).notNull(),
  awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("badges_key").on(t.userId, t.courseId, t.badgeType),
  badgeTypes.check(t.badgeType),
]);

