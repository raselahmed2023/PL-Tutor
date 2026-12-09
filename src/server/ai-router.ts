export const fallbackOrder = ["gemini", "anthropic", "openai"] as const;
export type AIProvider = (typeof fallbackOrder)[number];
