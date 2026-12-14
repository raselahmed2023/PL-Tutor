import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { chatWithFallback, resolveProviders, touSystemPrompt, type ChatMessage } from "@/server/ai-router";

const modes = new Set(["doubt", "socratic", "roleplay"]);

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to talk with Professor Tou.");

  const body = await request.json().catch(() => null);
  const mode = typeof body?.mode === "string" && modes.has(body.mode) ? body.mode : "doubt";
  const raw = body?.messages;
  if (!Array.isArray(raw) || raw.length === 0) {
    return apiError(400, "INVALID_MESSAGES", "Send at least one message.");
  }

  const messages: ChatMessage[] = [];
  for (const entry of raw.slice(-20)) {
    if (!entry || typeof entry !== "object") continue;
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") continue;
    const text = typeof content === "string" ? content.trim() : "";
    if (!text) continue;
    if (text.length > 4000) return apiError(400, "MESSAGE_TOO_LONG", "Keep each message under 4000 characters.");
    messages.push({ role, content: text });
  }
  if (!messages.length) return apiError(400, "INVALID_MESSAGES", "Send at least one message.");

  const byokProvider = request.headers.get("x-user-ai-provider") ?? undefined;
  const byokKey = request.headers.get("x-user-ai-key")?.trim() || undefined;
  const attempts = resolveProviders(byokProvider, byokKey);
  if (!attempts.length) {
    return apiError(503, "AI_NOT_CONFIGURED", "Add your own AI key in BYOK settings or try again once the academy key is configured.");
  }

  const context = typeof body?.context === "string" ? body.context.slice(0, 1000) : "";
  const system = context ? `${touSystemPrompt(mode)} Course context: ${context}` : touSystemPrompt(mode);

  try {
    const result = await chatWithFallback([{ role: "system", content: system }, ...messages], attempts);
    return Response.json({ reply: result.reply, provider: result.provider }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(502, "AI_UNAVAILABLE", "Professor Tou could not respond right now. Check your key and try again.");
  }
}
