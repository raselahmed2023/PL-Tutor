import { nanoid } from "nanoid";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { courses } from "./courses";
import { noticeTargets } from "./domains";

export const notifications = pgTable("notifications", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  courseId: text("course_id").references(() => courses.id, { onDelete: "cascade" }),
  sentByAdminId: text("sent_by_admin_id").references(() => user.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  targetScope: text("target_scope", noticeTargets).notNull().default("course_all"),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  noticeTargets.check(t.targetScope),
  index("notifications_user_created_idx").on(t.userId, t.createdAt),
]);
