import { revalidatePath } from "next/cache";
import { blogFeeds, isBlogCategory } from "@/lib/blog";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation, readJsonObject } from "@/server/blog-api";
import { listBlogPosts, publishBlogPost, readBlogPost } from "@/server/blogs";

export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get("category");
  if (!isBlogCategory(category)) return apiError(400, "INVALID_CATEGORY", "Choose admin_update or student_blog.");
  try {
    return Response.json({ posts: await listBlogPosts(category) });
  } catch {
    return blogUnavailable();
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to write a post.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const body = await readJsonObject(request);
  const post = body && readBlogPost(body);
  if (!post) return apiError(400, "INVALID_POST", "Supply a category, title, article text and valid tags.");
  if (post.category === "admin_update" && session.user.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Only an administrator may publish in the Admin Blog.");
  }
  try {
    const slug = await publishBlogPost(session.user.id, post);
    revalidatePath(blogFeeds[post.category].path);
    return Response.json({ slug }, { status: 201, headers: { Location: `/api/blogs/${slug}` } });
  } catch {
    return blogUnavailable();
  }
}
