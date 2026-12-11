import { revalidatePath } from "next/cache";
import { blogFeeds } from "@/lib/blog";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation } from "@/server/blog-api";
import { deleteBlogPost, getBlogPost } from "@/server/blogs";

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
    revalidatePath(blogFeeds[deleted.category].path);
    revalidatePath(`/blog/${slug}`);
    return new Response(null, { status: 204 });
  } catch {
    return blogUnavailable();
  }
}
