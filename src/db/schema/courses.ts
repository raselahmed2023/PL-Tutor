import { nanoid } from "nanoid";
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, real, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { categories, itemTypes, missionTracks, requestModes, requestStatuses, videoStatuses } from "./domains";
import type { ReadingResource } from "../../lib/reading-resources";

interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

export const courseRequests = pgTable("course_requests", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  title: text("title").notNull(),
  category: text("category", categories).notNull(),
  inputMode: text("input_mode", requestModes).notNull(),
  sourceDriveUrl: text("source_drive_url"),
  viewPermissionConfirmed: boolean("view_permission_confirmed").notNull().default(false),
  rawOutline: text("raw_outline"),
  preferredLanguage: text("preferred_language").notNull(),
  enableDualTrack: boolean("enable_dual_track").notNull().default(false),
  goals: text("goals"),
  status: text("status", requestStatuses).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  categories.check(t.category),
  requestModes.check(t.inputMode),
  requestStatuses.check(t.status),
]);

export const courses = pgTable("courses", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  code: text("code").unique().notNull(),
  slug: text("slug").unique().notNull(),
  category: text("category", categories).notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  language: text("language").notNull(),
  totalHours: integer("total_hours").notNull(),
  hasDualTrack: boolean("has_dual_track").notNull().default(false),
  maxPlaybackSpeed: real("max_playback_speed").notNull().default(2.0),
  dripHourLocal: integer("drip_hour_local").notNull().default(21),
  enabledPlugins: jsonb("enabled_plugins").$type<string[]>().notNull().default([]),
  roadmapMetadata: jsonb("roadmap_metadata").notNull().default({}),
  isPublished: boolean("is_published").notNull().default(false),
  createdByAdminId: text("created_by_admin_id").references(() => user.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  categories.check(t.category),
  check("courses_max_playback_speed_check", sql`${t.maxPlaybackSpeed} in (2.0, 2.5)`),
]);

export const missions = pgTable("missions", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  courseId: text("course_id").references(() => courses.id, { onDelete: "cascade" }).notNull(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  trackKey: text("track_key", missionTracks).notNull().default("shared"),
  isBonusReward: boolean("is_bonus_reward").notNull().default(false),
}, (t) => [
  uniqueIndex("missions_key").on(t.courseId, t.trackKey, t.orderIndex),
  missionTracks.check(t.trackKey),
]);

export const modules = pgTable("modules", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  courseId: text("course_id").references(() => courses.id, { onDelete: "cascade" }).notNull(),
  missionId: text("mission_id").references(() => missions.id, { onDelete: "set null" }),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  isCareerPrep: boolean("is_career_prep").notNull().default(false),
  learningObjectives: jsonb("learning_objectives").$type<string[]>().notNull().default([]),
}, (t) => [uniqueIndex("modules_key").on(t.courseId, t.orderIndex)]);

export const moduleItems = pgTable("module_items", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  moduleId: text("module_id").references(() => modules.id, { onDelete: "cascade" }).notNull(),
  orderIndex: integer("order_index").notNull(),
  itemType: text("item_type", itemTypes).notNull(),
  title: text("title").notNull(),
  targetDurationMinutes: integer("target_duration_minutes").notNull().default(120),
  topicBullets: jsonb("topic_bullets").$type<string[]>().notNull().default([]),
  learningInsights: jsonb("learning_insights").$type<LearningInsights>(),
  instructionMarkdown: text("instruction_markdown"),
  pluginData: jsonb("plugin_data"),
  readingResources: jsonb("reading_resources").$type<ReadingResource[]>().notNull().default([]),
  sourcing: jsonb("sourcing").$type<Record<string, unknown>>(),
}, (t) => [
  uniqueIndex("module_items_key").on(t.moduleId, t.orderIndex),
  itemTypes.check(t.itemType),
]);

export const classVideos = pgTable("class_videos", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  moduleItemId: text("module_item_id").references(() => moduleItems.id, { onDelete: "cascade" }).notNull(),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  youtubeVideoId: text("youtube_video_id").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  youtubeStatus: text("youtube_status", videoStatuses).notNull().default("active"),
  fallbackSuggestions: jsonb("fallback_suggestions").notNull().default([]),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
}, (t) => [
  index("video_lookup").on(t.youtubeVideoId),
  uniqueIndex("class_videos_key").on(t.moduleItemId, t.orderIndex),
  videoStatuses.check(t.youtubeStatus),
]);

export const youtubeCache = pgTable("youtube_cache", {
  id: text("id").primaryKey(),
  payload: jsonb("payload").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("youtube_expiry").on(t.expiresAt)]);

export const youtubeUsage = pgTable("youtube_usage", {
  id: text("id").primaryKey(), // Pacific quota date and endpoint
  requests: integer("requests").notNull().default(0),
  exhausted: boolean("exhausted").notNull().default(false),
});

