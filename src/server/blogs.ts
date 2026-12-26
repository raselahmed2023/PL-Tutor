import { and, desc, eq, sql } from "drizzle-orm";
import { PAGE_SIZE } from "@/lib/pagination";
import { nanoid } from "nanoid";
import { blogComments, blogLikes, blogPosts, db, user } from "@/db";
import { isBlogCategory, type BlogCategory } from "@/lib/blog";

const summary = (viewerId = "") => ({
  slug: blogPosts.slug, title: blogPosts.title, excerpt: blogPosts.excerpt,
  category: blogPosts.category, tags: blogPosts.tags, author: user.name, created_at: blogPosts.createdAt,
  like_count: db.$count(blogLikes, eq(blogLikes.postId, blogPosts.id)),
  comment_count: db.$count(blogComments, eq(blogComments.postId, blogPosts.id)),
  liked: sql<boolean>`exists (select 1 from ${blogLikes} where ${blogLikes.postId} = ${blogPosts.id} and ${blogLikes.userId} = ${viewerId})`,
});

export async function listBlogPosts(category: BlogCategory, page = 1, viewerId?: string) {
  const posts = await db.select(summary(viewerId)).from(blogPosts).innerJoin(user, eq(blogPosts.authorId, user.id))
    .where(eq(blogPosts.category, category)).orderBy(desc(blogPosts.createdAt), desc(blogPosts.id))
    .limit(PAGE_SIZE + 1).offset((page - 1) * PAGE_SIZE);
  return { posts: posts.slice(0, PAGE_SIZE), page, has_more: posts.length > PAGE_SIZE };
}

export async function getBlogSummary(slug: string) {
  const [post] = await db.select({ title: blogPosts.title, excerpt: blogPosts.excerpt }).from(blogPosts).where(eq(blogPosts.slug, slug));
  return post ?? null;
}

const COMMENTS_SHOWN = 200;

export async function getBlogPost(slug: string, viewerId?: string) {
  const [post] = await db.select({ ...summary(viewerId), id: blogPosts.id, content_md: blogPosts.contentMd,
    isAuthor: sql<boolean>`${blogPosts.authorId} = ${viewerId ?? ""}`, updated_at: blogPosts.updatedAt })
    .from(blogPosts).innerJoin(user, eq(blogPosts.authorId, user.id)).where(eq(blogPosts.slug, slug));
  if (!post) return null;
  const comments = await db.select({
    id: blogComments.id, body: blogComments.body, author: user.name, created_at: blogComments.createdAt,
  }).from(blogComments).innerJoin(user, eq(blogComments.userId, user.id))
    .where(eq(blogComments.postId, post.id)).orderBy(desc(blogComments.createdAt), desc(blogComments.id)).limit(COMMENTS_SHOWN);
  return { ...post, comments: comments.reverse() };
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
  return db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"blog:" + authorId}))`);
    const [existing] = await tx.select({ slug: blogPosts.slug }).from(blogPosts).where(and(
      eq(blogPosts.authorId, authorId), eq(blogPosts.category, post.category),
      eq(blogPosts.title, post.title), eq(blogPosts.contentMd, post.contentMd),
    )).limit(1);
    if (existing) return existing.slug;
    await tx.insert(blogPosts).values({ ...post, id, slug, authorId });
    return slug;
  });
}

export async function editBlogPost(slug: string, authorId: string, post: NonNullable<ReturnType<typeof readBlogPost>>) {
  const [updated] = await db.update(blogPosts).set({ ...post, updatedAt: new Date() })
    .where(and(eq(blogPosts.slug, slug), eq(blogPosts.authorId, authorId), eq(blogPosts.category, post.category)))
    .returning({ slug: blogPosts.slug });
  return updated;
}

export async function deleteBlogComment(slug: string, id: string) {
  const [deleted] = await db.delete(blogComments).where(and(eq(blogComments.id, id),
    eq(blogComments.postId, db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, slug)))))
    .returning({ id: blogComments.id });
  return deleted;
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

export function setBlogLike(slug: string, userId: string, liked: boolean) {
  return db.transaction(async (tx) => {
    const [post] = await tx.select({ id: blogPosts.id }).from(blogPosts)
      .where(eq(blogPosts.slug, slug)).for("key share");
    if (!post) return null;
    if (liked) await tx.insert(blogLikes).values({ postId: post.id, userId }).onConflictDoNothing();
    else await tx.delete(blogLikes).where(and(eq(blogLikes.postId, post.id), eq(blogLikes.userId, userId)));
    return { liked, like_count: await tx.$count(blogLikes, eq(blogLikes.postId, post.id)) };
  });
}

export async function deleteBlogPost(slug: string) {
  const [deleted] = await db.delete(blogPosts).where(eq(blogPosts.slug, slug)).returning({ category: blogPosts.category });
  return deleted;
}
