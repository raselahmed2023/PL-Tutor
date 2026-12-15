import { GoogleGenAI, Modality } from "@google/genai";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { resolveProviders } from "@/server/ai-router";
import { authorizeTou, touRequest } from "@/server/tou-access";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to start a voice session.");
  const input = touRequest.safeParse(await request.json().catch(() => null));
  if (!input.success || input.data.provider !== "gemini") return apiError(400, "INVALID_VOICE", "Select Gemini and an unlocked lesson.");
  const access = await authorizeTou(request, session.user.id, input.data, "voice");
  if (access.error) return access.error;
  const key = resolveProviders("gemini", access.key)[0]?.key;
  if (!key) return apiError(503, "VOICE_NOT_CONFIGURED", "Configure a Gemini key to start voice.");

  const expiresAt = new Date(Date.now() + 30 * 60000).toISOString();
  const model = process.env.GEMINI_LIVE_MODEL || "gemini-3.1-flash-live-preview";
  const apiVersion = process.env.GEMINI_LIVE_API_VERSION || "v1beta";
  try {
    const client = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion, timeout: 10000 } });
    const data = await client.authTokens.create({ config: {
      uses: 1, expireTime: expiresAt, newSessionExpireTime: new Date(Date.now() + 60000).toISOString(),
      liveConnectConstraints: { model, config: {
        responseModalities: [Modality.AUDIO], systemInstruction: access.system,
      } },
    } });
    if (!data.name?.startsWith("auth_tokens/")) throw new Error("Invalid token.");
    return Response.json({ token: data.name, model, apiVersion, expires_at: expiresAt }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return apiError(502, "VOICE_UNAVAILABLE", "Live voice is temporarily unavailable. Text chat is still available.");
  }
}
