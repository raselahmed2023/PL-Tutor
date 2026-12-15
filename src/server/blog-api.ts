import { apiError } from "./api-skeleton";

export function checkBlogMutation(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    return apiError(403, "FORBIDDEN", "Submit this request from PL Academy.");
  }
  if (["POST", "PATCH"].includes(request.method) && request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return apiError(415, "UNSUPPORTED_MEDIA_TYPE", "Send a JSON object.");
  }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : null;
}

export function blogUnavailable() {
  return apiError(503, "BLOG_UNAVAILABLE", "The blog is temporarily unavailable. Please try again.");
}
