import { revalidatePath } from "next/cache";
import { blogFeeds } from "@/lib/blog";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation, readJsonObject } from "@/server/blog-api";
import { deleteBlogPost, editBlogPost, getBlogPost, readBlogPost } from "@/server/blogs";
import { checkLimit } from "@/server/api-limit";

export async function PATCH(request: Request, { params }: RouteContext<"/api/blogs/[slug]">) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to edit your article.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const input = await readJsonObject(request);
  const post = input && readBlogPost(input);
  if (!post) return apiError(400, "INVALID_POST", "Check the title, article text and tags.");
  if (post.category === "admin_update" && session.user.role !== "admin") {
    return apiError(403, "FORBIDDEN", "Only administrators may edit official articles.");
  }
  const limited = await checkLimit(session.user.id, "post");
  if (limited) return limited;
  const { slug } = await params;
  try {
    const updated = await editBlogPost(slug, session.user.id, post);
    if (!updated) return apiError(404, "POST_NOT_FOUND", "This article is unavailable for editing.");
    revalidatePath("/blog");
    revalidatePath(blogFeeds[post.category].path);
    revalidatePath(`/blog/${slug}`);
    return Response.json(updated);
  } catch { return blogUnavailable(); }
}

export async function GET(_request: Request, { params }: RouteContext<"/api/blogs/[slug]">) {
  const { slug } = await params;
  try {
    const post = await getBlogPost(slug);
    return post ? Response.json(post) : apiError(404, "POST_NOT_FOUND", "This article could not be found.");
  } catch {
    return blogUnavailable();
  }
}

export async function DELETE(request: Request, { params }: RouteContext<"/api/blogs/[slug]">) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to continue.");
  if (session.user.role !== "admin") return apiError(403, "FORBIDDEN", "Admin access required.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const { slug } = await params;
  try {
    const deleted = await deleteBlogPost(slug);
    if (!deleted) return apiError(404, "POST_NOT_FOUND", "This article could not be found.");
    revalidatePath("/blog");
    revalidatePath(blogFeeds[deleted.category].path);
    revalidatePath(`/blog/${slug}`);
    return new Response(null, { status: 204 });
  } catch {
    return blogUnavailable();
  }
}
