// Next may reconstruct request.url with an internal host behind a reverse proxy.
// Prefer the configured public origin and never infer trust from forwarded headers.
export function isAcademyRequest(request: Request, publicUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || request.url) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  try {
    const site = new URL(publicUrl);
    return (site.protocol === "https:" || site.protocol === "http:") && origin === site.origin;
  } catch {
    return false;
  }
}
