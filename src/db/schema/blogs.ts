import { nanoid } from "nanoid";
import { index, primaryKey, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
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
}, (t) => [blogCategories.check(t.category),
  index("blog_posts_feed_idx").on(t.category, t.createdAt, t.id),
  index("blog_posts_author_idx").on(t.authorId)]);

export const blogComments = pgTable("blog_comments", {
  id: text("id").primaryKey().$defaultFn(nanoid),
  postId: text("post_id").references(() => blogPosts.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("blog_comments_thread_idx").on(t.postId, t.createdAt, t.id)]);

// The key allows one like per reader and article.
export const blogLikes = pgTable("blog_likes", {
  postId: text("post_id").references(() => blogPosts.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.postId, t.userId] }), index("blog_likes_user_idx").on(t.userId)]);

