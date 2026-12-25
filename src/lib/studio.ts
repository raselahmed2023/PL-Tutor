import { z } from "zod";
import { ALLOWED_PLUGINS, MISSION_TRACKS } from "./admin";
import { MAX_CLASS_PARTS } from "./class-parts";
import { difficulties, draftBankSchema, rubricSchema } from "./assessment-quality";

export const lessonTypes = [
  "class", "conceptual_session", "instruction", "assignment", "quiz", "project", "capstone", "mock_interview",
] as const;
const text = z.string().trim().min(1);
const id = text.max(120);
const title = text.max(240);
const duration = z.number().int().min(1).max(600);
export const createCourseSchema = z.strictObject({
  code: text.toUpperCase().max(48).regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/, "Enter a course code like PL-SQL-101."),
  slug: text.max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and hyphens in the slug."),
  title, summary: text.max(3000), category: z.enum(["Science", "Business", "Art"]),
  language: text.max(100), totalHours: z.number().int().min(1).max(5000),
});

export const studioChange = z.discriminatedUnion("action", [
  createCourseSchema.omit({ code: true, slug: true }).extend({
    action: z.literal("course"), hasDualTrack: z.boolean(), difficulty: z.enum(difficulties),
    enabledPlugins: z.array(z.enum(ALLOWED_PLUGINS)).max(ALLOWED_PLUGINS.length),
    maxPlaybackSpeed: z.union([z.literal(2), z.literal(2.5)]),
  }),
  z.strictObject({ action: z.literal("mission"), id: id.optional(), title, trackKey: z.enum(MISSION_TRACKS) }),
  z.strictObject({ action: z.literal("module"), id: id.optional(), title, missionId: id.nullable(),
    learningObjectives: z.array(text.max(600)).max(30), isCareerPrep: z.boolean() }),
  z.strictObject({ action: z.literal("lesson"), id: id.optional(), moduleId: id, title, type: z.enum(lessonTypes),
    minutes: duration, topics: z.array(text.max(500)).max(10), instruction: z.string().max(20000),
    insights: z.object({ whyLearn: z.string().max(3000), outcome: z.string().max(3000),
      practicalConnection: z.string().max(3000), applications: z.array(text.max(500)).max(10) }).nullable(),
  }),
  z.strictObject({ action: z.literal("quiz"), id, questions: draftBankSchema, reviewed: z.boolean() }),
  z.strictObject({ action: z.literal("assignment"), id, prompt: text.min(10).max(16000), rubric: rubricSchema }),
  z.strictObject({ action: z.literal("move"), kind: z.enum(["mission", "module", "lesson", "video"]),
    id, direction: z.enum(["up", "down"]) }),
  z.strictObject({ action: z.literal("video"), id, key: id.optional(), url: text.max(2048),
    start: z.number().int().nonnegative().optional(), end: z.number().int().positive().optional(),
    reuseReason: z.string().trim().max(500).optional(), confirmReplace: z.literal(true).optional() }),
  z.strictObject({ action: z.literal("removeVideo"), id, key: id, confirmRemove: z.literal(true) }),
  z.strictObject({ action: z.literal("approveVideos"), id, languages: z.array(z.enum(["Bangla", "English", "Hindi"])).min(1).max(MAX_CLASS_PARTS),
    coverageConfirmed: z.literal(true) }),
]);

export type StudioChange = z.infer<typeof studioChange>;
export function youtubeId(input: string) {
  const raw = input.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^(www|m)\./, "");
    const match = host === "youtu.be" ? url.pathname.slice(1)
      : ["youtube.com", "youtube-nocookie.com"].includes(host)
        ? url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/)?.[1]
        : null;
    return match && /^[\w-]{11}$/.test(match) ? match : null;
  } catch {
    return null;
  }
}
