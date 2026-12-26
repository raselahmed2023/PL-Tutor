import { nanoid } from "nanoid";
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { classVideos, courses, moduleItems, modules } from "./courses";
import type { Playback } from "@/lib/playback";
import { selectedTracks } from "./domains";

export const enrollments = pgTable("enrollments", {
  activeItemId: text("active_item_id").references(() => moduleItems.id, { onDelete: "set null" }),
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  courseId: text("course_id").references(() => courses.id, { onDelete: "cascade" }).notNull(),
  selectedTrack: text("selected_track", selectedTracks),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  softCancelledAt: timestamp("soft_cancelled_at", { withTimezone: true }),
  // An admin opened every lesson of this course for this person.
  fullAccessAt: timestamp("full_access_at", { withTimezone: true }),
  fullAccessBy: text("full_access_by").references(() => user.id, { onDelete: "set null" }),
}, (t) => [
  uniqueIndex("enrollments_key").on(t.userId, t.courseId).where(sql`${t.softCancelledAt} is null`),
  selectedTracks.check(t.selectedTrack),
]);

export const moduleProgress = pgTable("module_progress", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  enrollmentId: text("enrollment_id").references(() => enrollments.id, { onDelete: "cascade" }).notNull(),
  moduleId: text("module_id").references(() => modules.id, { onDelete: "cascade" }).notNull(),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull(),
  quizPassedAt: timestamp("quiz_passed_at", { withTimezone: true }),
}, (t) => [uniqueIndex("module_progress_key").on(t.enrollmentId, t.moduleId)]);

export const itemProgress = pgTable("item_progress", {
  playback: jsonb("playback").$type<Playback>(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  id: text("id").primaryKey().$defaultFn(nanoid),
  enrollmentId: text("enrollment_id").references(() => enrollments.id, { onDelete: "cascade" }).notNull(),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).notNull(),
  watchedSeconds: integer("watched_seconds").notNull().default(0),
  isCompleted: boolean("is_completed").notNull().default(false),
  completedOnTime: boolean("completed_on_time"),
  earlyUnlockHours: integer("early_unlock_hours").notNull().default(0),
  pluginState: jsonb("plugin_state"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("item_progress_key").on(t.enrollmentId, t.moduleItemId),
  check("item_progress_early_unlock_hours_check", sql`${t.earlyUnlockHours} in (0, 2, 3)`),
]);

export const lessonNotes = pgTable("lesson_notes", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).notNull(),
  videoTimestamp: text("video_timestamp").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("lesson_notes_user_item").on(t.userId, t.moduleItemId)]);

export const videoReports = pgTable("video_reports", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  enrollmentId: text("enrollment_id").references(() => enrollments.id, { onDelete: "cascade" }).notNull(),
  classVideoId: text("class_video_id").references(() => classVideos.id, { onDelete: "cascade" }).notNull(),
  youtubeVideoId: text("youtube_video_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("video_reports_key").on(t.classVideoId, t.youtubeVideoId, t.enrollmentId)]);

export const lessonBookmarks = pgTable("lesson_bookmarks", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("lesson_bookmarks_key").on(t.userId, t.moduleItemId)]);

