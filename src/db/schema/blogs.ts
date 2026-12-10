import { nanoid } from "nanoid";
import { jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { blogCategories } from "./domains";

export const blogPosts = pgTable("blog_posts", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  authorId: text("author_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  slug: text("slug").unique().notNull(),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  contentMd: text("content_md").notNull(),
  category: text("category", blogCategories).notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [blogCategories.check(t.category)]);

export const blogComments = pgTable("blog_comments", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  postId: text("post_id").references(() => blogPosts.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

