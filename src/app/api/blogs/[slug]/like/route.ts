import { revalidatePath } from "next/cache";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { blogUnavailable, checkBlogMutation } from "@/server/blog-api";
import { setBlogLike } from "@/server/blogs";
import { checkLimit } from "@/server/api-limit";

type Context = RouteContext<"/api/blogs/[slug]/like">;

async function setLike(request: Request, { params }: Context, liked: boolean) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to like articles.");
  const invalid = checkBlogMutation(request);
  if (invalid) return invalid;
  const limited = await checkLimit(session.user.id, "like");
  if (limited) return limited;
  const { slug } = await params;
  try {
    const like = await setBlogLike(slug, session.user.id, liked);
    if (!like) return apiError(404, "POST_NOT_FOUND", "This article could not be found.");
    revalidatePath("/blog");
    revalidatePath(`/blog/${slug}`);
    return Response.json(like);
  } catch {
    return blogUnavailable();
  }
}

export async function POST(request: Request, context: Context) {
  return setLike(request, context, true);
}

export async function DELETE(request: Request, context: Context) {
  return setLike(request, context, false);
}
