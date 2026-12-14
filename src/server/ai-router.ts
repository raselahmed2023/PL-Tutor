export const fallbackOrder = ["gemini", "anthropic", "openai"] as const;
export type AIProvider = (typeof fallbackOrder)[number];

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ProviderAttempt {
  provider: AIProvider;
  key: string;
}

function envKey(provider: AIProvider) {
  if (provider === "gemini") return process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (provider === "anthropic") return process.env.ANTHROPIC_API_KEY;
  return process.env.OPENAI_API_KEY;
}

/** BYOK credentials are tried first, then server fallback keys in Gemini -> Claude -> OpenAI order. */
export function resolveProviders(byokProvider?: string, byokKey?: string): ProviderAttempt[] {
  const attempts: ProviderAttempt[] = [];
  if (byokProvider && byokKey && fallbackOrder.includes(byokProvider as AIProvider)) {
    attempts.push({ provider: byokProvider as AIProvider, key: byokKey });
  }
  for (const provider of fallbackOrder) {
    const key = envKey(provider);
    if (key && !attempts.some((attempt) => attempt.provider === provider)) {
      attempts.push({ provider, key });
    }
  }
  return attempts;
}

export function touSystemPrompt(mode: string) {
  switch (mode) {
    case "socratic":
      return "You are Professor Tou, a Socratic mentor at PL Academy. Never give the full answer. Ask one focused guiding question at a time.";
    case "roleplay":
      return "You are Professor Tou running a live mock interview or thesis defense at PL Academy. Ask realistic interview questions, probe the learner's reasoning, and give concise feedback after each answer.";
    default:
      return "You are Professor Tou, a patient, rigorous academic mentor at PL Academy. Explain clearly, connect ideas to real production or research practice, and keep answers focused.";
  }
}

async function callGemini(messages: ChatMessage[], key: string) {
  const system = messages.find((message) => message.role === "system")?.content;
  const contents = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] }));
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents,
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(20000),
    },
  );
  if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}.`);
  const data = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  if (!text) throw new Error("Gemini returned an empty reply.");
  return text;
}

async function callAnthropic(messages: ChatMessage[], key: string) {
  const system = messages.find((message) => message.role === "system")?.content;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-sonnet-latest",
      max_tokens: 1024,
      ...(system ? { system } : {}),
      messages: messages
        .filter((message) => message.role !== "system")
        .map((message) => ({ role: message.role, content: message.content })),
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Claude returned HTTP ${response.status}.`);
  const data = await response.json() as { content?: Array<{ text?: string }> };
  const text = data.content?.map((block) => block.text ?? "").join("") ?? "";
  if (!text) throw new Error("Claude returned an empty reply.");
  return text;
}

async function callOpenAI(messages: ChatMessage[], key: string) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: "gpt-4o-mini", messages, temperature: 0.7, max_tokens: 1024 }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`OpenAI returned HTTP ${response.status}.`);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error("OpenAI returned an empty reply.");
  return text;
}

export async function chatWithFallback(messages: ChatMessage[], attempts: ProviderAttempt[]) {
  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const reply = attempt.provider === "gemini"
        ? await callGemini(messages, attempt.key)
        : attempt.provider === "anthropic"
          ? await callAnthropic(messages, attempt.key)
          : await callOpenAI(messages, attempt.key);
      return { provider: attempt.provider, reply };
    } catch (error) {
      errors.push(`${attempt.provider}: ${error instanceof Error ? error.message : "failed"}`);
    }
  }
  throw new Error(errors.join(" | ") || "No AI provider is configured.");
}
