import { apiError } from "@/server/api-skeleton";
import { listPublishedCourses, serializePublicCourse } from "@/server/public-courses";

export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get("category") ?? "All";
  if (category !== "All" && category !== "Science" && category !== "Business" && category !== "Art") {
    return apiError(400, "INVALID_CATEGORY", "Choose All, Science, Business or Art.");
  }

  try {
    const courses = await listPublishedCourses(category === "All" ? undefined : category);
    return Response.json({ courses: courses.map(serializePublicCourse) });
  } catch {
    return apiError(503, "CATALOG_UNAVAILABLE", "The course catalog is temporarily unavailable.");
  }
}
