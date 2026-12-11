import { asc, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { blogComments, blogPosts, db, user } from "@/db";
import { isBlogCategory, type BlogCategory } from "@/lib/blog";

const summary = {
  slug: blogPosts.slug, title: blogPosts.title, excerpt: blogPosts.excerpt,
  category: blogPosts.category, tags: blogPosts.tags, author: user.name, created_at: blogPosts.createdAt,
};

export function listBlogPosts(category: BlogCategory) {
  return db.select(summary).from(blogPosts).innerJoin(user, eq(blogPosts.authorId, user.id))
    .where(eq(blogPosts.category, category)).orderBy(desc(blogPosts.createdAt), desc(blogPosts.id));
}

export async function getBlogPost(slug: string) {
  const [post] = await db.select({ ...summary, id: blogPosts.id, content_md: blogPosts.contentMd })
    .from(blogPosts).innerJoin(user, eq(blogPosts.authorId, user.id)).where(eq(blogPosts.slug, slug));
  if (!post) return null;
  const comments = await db.select({
    id: blogComments.id, body: blogComments.body, author: user.name, created_at: blogComments.createdAt,
  }).from(blogComments).innerJoin(user, eq(blogComments.userId, user.id))
    .where(eq(blogComments.postId, post.id)).orderBy(asc(blogComments.createdAt), asc(blogComments.id));
  return { ...post, comments };
}

export function readBlogPost(body: Record<string, unknown>) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const contentMd = typeof body.content_md === "string" ? body.content_md.trim() : "";
  const excerpt = body.excerpt ?? contentMd.slice(0, 240);
  const tags: unknown = body.tags ?? [];
  if (!isBlogCategory(body.category) || !title || title.length > 200 || !contentMd || contentMd.length > 64000
    || typeof excerpt !== "string" || !excerpt.trim() || excerpt.length > 500 || !Array.isArray(tags)
    || tags.length > 10 || !tags.every((tag): tag is string => typeof tag === "string" && !!tag.trim() && tag.length <= 40)) {
    return null;
  }
  return { category: body.category, title, contentMd, excerpt: excerpt.trim(), tags: [...new Set(tags.map((tag) => tag.trim()))] };
}

export async function publishBlogPost(authorId: string, post: NonNullable<ReturnType<typeof readBlogPost>>) {
  const id = nanoid();
  const prefix = post.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").slice(0, 70).replace(/^-+|-+$/g, "");
  const slug = `${prefix || "article"}-${id}`;
  await db.insert(blogPosts).values({ ...post, id, slug, authorId });
  return slug;
}

export function commentOnPost(slug: string, userId: string, body: string) {
  return db.transaction(async (tx) => {
    const [post] = await tx.select({ id: blogPosts.id }).from(blogPosts)
      .where(eq(blogPosts.slug, slug)).for("key share");
    if (!post) return null;
    const [comment] = await tx.insert(blogComments).values({ postId: post.id, userId, body })
      .returning({ id: blogComments.id, body: blogComments.body, created_at: blogComments.createdAt });
    return comment;
  });
}

export async function deleteBlogPost(slug: string) {
  const [deleted] = await db.delete(blogPosts).where(eq(blogPosts.slug, slug)).returning({ category: blogPosts.category });
  return deleted;
}
