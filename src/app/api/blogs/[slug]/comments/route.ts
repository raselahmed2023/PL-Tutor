import { revalidatePath } from "next/cache";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation, readJsonObject } from "@/server/blog-api";
import { commentOnPost, deleteBlogComment } from "@/server/blogs";
import { checkLimit } from "@/server/api-limit";
import { requireAdminSession } from "@/server/admin-guard";

export async function DELETE(request: Request, { params }: RouteContext<"/api/blogs/[slug]/comments">) {
  const access = await requireAdminSession();
  if (access.error) return access.error;
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const { slug } = await params;
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return apiError(400, "INVALID_COMMENT", "Choose a comment.");
  try {
    const removed = await deleteBlogComment(slug, id);
    if (!removed) return apiError(404, "COMMENT_NOT_FOUND", "Comment unavailable.");
    revalidatePath(`/blog/${slug}`);
    return new Response(null, { status: 204 });
  } catch { return blogUnavailable(); }
}

export async function POST(request: Request, { params }: RouteContext<"/api/blogs/[slug]/comments">) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to comment.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const input = await readJsonObject(request);
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (!body || body.length > 4000) return apiError(400, "INVALID_COMMENT", "Write a comment of up to 4,000 characters.");
  const limited = await checkLimit(session.user.id, "comment");
  if (limited) return limited;
  const { slug } = await params;
  try {
    const comment = await commentOnPost(slug, session.user.id, body);
    if (!comment) return apiError(404, "POST_NOT_FOUND", "This article could not be found.");
    revalidatePath(`/blog/${slug}`);
    return Response.json({ ...comment, author: session.user.name }, { status: 201 });
  } catch {
    return blogUnavailable();
  }
}
