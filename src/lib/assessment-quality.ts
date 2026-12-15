import { z } from "zod";

export const skills = ["foundation", "concept", "application", "scenario", "advanced"] as const;
export const difficulties = ["beginner", "intermediate", "advanced"] as const;
const text = z.string().trim().min(1);
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[\s?!.,।]+/gu, " ").trim();

// Incomplete decks are editable in Studio. Publishing always requires the full bank.
export const questionSchema = z.object({
  id: text.max(120).regex(/^[\w-]+$/),
  prompt: text.min(5).max(3000),
  options: z.array(text.max(1000)).min(3).max(8),
  correctIndex: z.number().int().nonnegative(),
  explanation: text.max(3000),
  topic: text.max(300),
  objective: text.max(500),
  difficulty: z.enum(difficulties),
  skill: z.enum(skills),
}).refine(q => q.correctIndex < q.options.length, "Choose a correct answer.")
  .refine(q => q.options.every(o => normalize(o)) && new Set(q.options.map(normalize)).size === q.options.length,
    "Every answer option must be distinct.");

export type EditorialQuestion = z.infer<typeof questionSchema>;
export const draftBankSchema = z.array(questionSchema).max(20)
  .refine(bank => new Set(bank.map(q => q.id)).size === bank.length, "Question IDs must be unique.")
  .refine(bank => bank.every(q => normalize(q.prompt)) && new Set(bank.map(q => normalize(q.prompt))).size === bank.length,
    "Remove duplicate question prompts.");

export function validQuiz(value: unknown) {
  return Array.isArray(value) && value.length === 20 && draftBankSchema.safeParse(value).success;
}

export const rubricSchema = z.array(z.object({
  criterion: text.max(500),
  points: z.number().int().positive().max(100),
})).min(1).max(30)
  .refine(rows => rows.reduce((sum, row) => sum + row.points, 0) === 100, "Rubric points must total 100.")
  .refine(rows => new Set(rows.map(row => normalize(row.criterion))).size === rows.length, "Each criterion must be distinct.");

export function validRubric(value: unknown) {
  return rubricSchema.safeParse(value).success;
}
