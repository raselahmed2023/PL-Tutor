import { revalidatePath } from "next/cache";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation, readJsonObject } from "@/server/blog-api";
import { commentOnPost } from "@/server/blogs";

export async function POST(request: Request, { params }: RouteContext<"/api/blogs/[slug]/comments">) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to comment.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const input = await readJsonObject(request);
  const body = typeof input?.body === "string" ? input.body.trim() : "";
  if (!body || body.length > 4000) return apiError(400, "INVALID_COMMENT", "Write a comment of up to 4,000 characters.");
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
