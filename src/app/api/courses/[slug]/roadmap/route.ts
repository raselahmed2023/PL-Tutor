import { apiError } from "@/server/api-skeleton";
import { getPublishedRoadmap } from "@/server/public-courses";

export async function GET(_request: Request, context: RouteContext<"/api/courses/[slug]/roadmap">) {
  const { slug } = await context.params;
  try {
    const roadmap = await getPublishedRoadmap(slug);
    if (!roadmap) return apiError(404, "COURSE_NOT_FOUND", "This course could not be found.");
    return Response.json(roadmap);
  } catch {
    return apiError(503, "ROADMAP_UNAVAILABLE", "The course roadmap is temporarily unavailable.");
  }
}
