import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";

export async function POST() {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to start a voice session.");

  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    return apiError(503, "VOICE_NOT_CONFIGURED", "Live voice needs a Gemini key configured on the server.");
  }

  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1alpha/auth_tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ uses: 1, expireTime: expiresAt.toISOString() }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}.`);
    const data = await response.json() as { name?: string };
    if (!data.name) throw new Error("Gemini did not return a token.");

    return Response.json({
      token: data.name,
      model: "gemini-2.0-flash-live-001",
      expires_at: expiresAt.toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(502, "VOICE_UNAVAILABLE", "Live voice is temporarily unavailable. Text chat still works.");
  }
}
