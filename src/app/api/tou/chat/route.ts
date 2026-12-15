import { z } from "zod";
import { apiError } from "@/server/api-skeleton";
import { getSession } from "@/server/auth-guards";
import { chatWithFallback, resolveProviders, streamMentorReply, type ChatMessage } from "@/server/ai-router";
import { authorizeTou, touRequest } from "@/server/tou-access";

const chat = touRequest.extend({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000),
  })).min(1).max(20).refine(messages => messages.at(-1)?.role === "user"),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return apiError(401, "UNAUTHORIZED", "Sign in to talk with Professor Tou.");
  const parsed = chat.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "INVALID_MESSAGES", "Select a lesson, provider and mode, then send a message of up to 4,000 characters.");
  const { provider, messages } = parsed.data;
  const access = await authorizeTou(request, session.user.id, parsed.data, "chat");
  if (access.error) return access.error;
  const attempts = resolveProviders(provider === "auto" ? undefined : provider, access.key);
  if (!attempts.length) return apiError(503, "AI_NOT_CONFIGURED", "That provider is not configured. Add a key in your profile settings.");
  const input: ChatMessage[] = [{ role: "system", content: access.system }, ...messages];
  try {
    if (request.headers.get("accept") === "text/plain") return await streamMentorReply(input, attempts, request.signal);
    return Response.json(await chatWithFallback(input, attempts), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return apiError(502, "AI_UNAVAILABLE", "Professor Tou could not respond. Check your key or try again later.");
  }
}
