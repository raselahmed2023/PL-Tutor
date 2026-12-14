import { randomInt } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { nanoid } from "nanoid";
import {
  assignments,
  classVideos,
  courseRequests,
  courses,
  db,
  missions,
  moduleItems,
  modules,
  quizzes,
} from "@/db";
import { ALLOWED_PLUGINS } from "@/lib/admin";
import { chatWithFallback, resolveProviders, type ChatMessage } from "./ai-router";
import { fetchDriveDocumentText } from "./drive-link-parser";
import {
  sourceClassVideos,
  type FallbackSuggestion,
  type SourcedClassVideos,
} from "./youtube-sourcer";

const ITEM_TYPE_VALUES = [
  "class",
  "instruction",
  "conceptual_session",
  "assignment",
  "quiz",
  "project",
  "capstone",
  "mock_interview",
] as const;

const TRACK_VALUES = ["shared", "industry", "thesis", "bonus"] as const;

const learningInsightsSchema = z.object({
  whyLearn: z.string().min(1),
  practicalConnection: z.string().min(1),
  applications: z.array(z.string().min(1)).min(1).max(8),
  outcome: z.string().min(1),
});

const missionBlueprintSchema = z.object({
  title: z.string().min(2).max(200),
  track_key: z.enum(TRACK_VALUES),
  is_bonus_reward: z.boolean().optional().default(false),
  order_index: z.number().int().min(1).optional(),
});

const itemBlueprintSchema = z.object({
  item_type: z.enum(ITEM_TYPE_VALUES),
  title: z.string().min(2).max(240),
  target_duration_minutes: z.number().int().min(5).max(300).optional(),
  topic_bullets: z.array(z.string().min(1)).max(12).optional().default([]),
  learning_insights: learningInsightsSchema.nullable().optional(),
  instruction_markdown: z.string().max(20_000).optional(),
  plugin_data: z.unknown().optional(),
});

const moduleBlueprintSchema = z.object({
  title: z.string().min(2).max(220),
  mission_index: z.number().int().min(0).nullable().optional(),
  is_career_prep: z.boolean().optional().default(false),
  learning_objectives: z.array(z.string().min(1)).max(10).optional().default([]),
  items: z.array(itemBlueprintSchema).min(1).max(16),
});

const courseBlueprintSchema = z.object({
  code: z.string().max(32).optional(),
  title: z.string().min(2).max(180),
  summary: z.string().min(10).max(1200),
  language: z.string().min(2).max(80),
  total_hours: z.number().int().min(1).max(600),
  category: z.enum(["Science", "Business", "Art"]),
  has_dual_track: z.boolean().optional().default(false),
  max_playback_speed: z.union([z.literal(2), z.literal(2.5)]).optional().default(2),
  enabled_plugins: z.array(z.enum(ALLOWED_PLUGINS)).optional().default([]),
  roadmap_metadata: z.record(z.string(), z.unknown()).optional().default({}),
  missions: z.array(missionBlueprintSchema).max(12).optional().default([]),
  modules: z.array(moduleBlueprintSchema).min(1).max(24),
});

const quizQuestionSchema = z.object({
  prompt: z.string().min(5),
  options: z.array(z.string().min(1)).min(2).max(6),
  correct_index: z.number().int().min(0),
}).refine((question) => question.correct_index < question.options.length, {
  message: "correct_index must point to an option",
});

const pass2Schema = z.object({
  quizzes: z.array(z.object({
    module_index: z.number().int().min(0),
    questions: z.array(quizQuestionSchema).min(12).max(15),
  })).optional().default([]),
  assignments: z.array(z.object({
    module_index: z.number().int().min(0),
    item_index: z.number().int().min(0),
    prompt: z.string().min(10).max(8000),
    rubric: z.array(z.object({
      criterion: z.string().min(1).max(300),
      points: z.number().min(0).max(100),
    })).min(1).max(10),
  })).optional().default([]),
});

type CourseBlueprint = z.infer<typeof courseBlueprintSchema>;
type MissionBlueprint = z.infer<typeof missionBlueprintSchema>;
type ModuleBlueprint = z.infer<typeof moduleBlueprintSchema>;
type ItemBlueprint = z.infer<typeof itemBlueprintSchema>;
type Pass2Blueprint = z.infer<typeof pass2Schema>;

export interface BankQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface GeneratedQuiz {
  moduleIndex: number;
  questions: BankQuestion[];
}

export interface GeneratedAssignment {
  moduleIndex: number;
  itemIndex: number;
  prompt: string;
  rubric: Array<{ criterion: string; points: number }>;
}

interface CourseRequestRecord {
  id: string;
  userId: string;
  title: string;
  category: "Science" | "Business" | "Art";
  inputMode: "drive_link" | "outline" | "auto_research";
  sourceDriveUrl: string | null;
  rawOutline: string | null;
  preferredLanguage: string;
  enableDualTrack: boolean;
  goals: string | null;
}

export type GeneratedCourseSummary = {
  id: string;
  code: string;
  slug: string;
  title: string;
  moduleCount: number;
  itemCount: number;
  videoCount: number;
  quizCount: number;
  assignmentCount: number;
};

export type GenerateCourseResult =
  | { status: "not_found" }
  | { status: "generated"; course: GeneratedCourseSummary; reused: boolean };

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = (fenced?.[1] ?? text).trim();
  try {
    return JSON.parse(source);
  } catch {
    const start = source.indexOf("{");
    const end = source.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(source.slice(start, end + 1));
    }
    throw new Error("The model did not return valid JSON.");
  }
}

async function generateStructured<S extends z.ZodType>(
  schema: S,
  system: string,
  user: string,
  label: string,
): Promise<z.infer<S>> {
  const attempts = resolveProviders();
  if (!attempts.length) throw new Error("No AI provider is configured.");
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const messages: ChatMessage[] = [
      { role: "system", content: system },
      { role: "user", content: user },
    ];
    if (attempt > 0) {
      messages.push({
        role: "user",
        content: `Return ONLY strict JSON that satisfies the schema. Previous failure: ${
          lastError instanceof Error ? lastError.message : String(lastError)
        }`,
      });
    }
    try {
      const { reply } = await chatWithFallback(messages, attempts);
      const parsed = schema.safeParse(extractJson(reply));
      if (parsed.success) return parsed.data;
      lastError = parsed.error;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(`Invalid ${label} JSON.`);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
}

function sanitizeCourseCode(value: string | undefined, category: string) {
  const cleaned = (value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  if (cleaned) return cleaned.startsWith("PL-") ? cleaned : `PL-${cleaned}`;
  const prefix = category === "Business" ? "BUS" : category === "Art" ? "ART" : "SCI";
  return `PL-${prefix}-${randomInt(100, 1000)}`;
}

async function resolveUniqueIdentity(blueprint: CourseBlueprint, request: CourseRequestRecord) {
  let code = sanitizeCourseCode(blueprint.code, request.category);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const [existing] = await db.select({ id: courses.id }).from(courses)
      .where(eq(courses.code, code)).limit(1);
    if (!existing) break;
    const prefix = request.category === "Business" ? "BUS" : request.category === "Art" ? "ART" : "SCI";
    code = `PL-${prefix}-${randomInt(100, 1000)}`;
  }

  const baseSlug = slugify(blueprint.title || request.title) || `course-${nanoid(6).toLowerCase()}`;
  let slug = baseSlug;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const [existing] = await db.select({ id: courses.id }).from(courses)
      .where(eq(courses.slug, slug)).limit(1);
    if (!existing) break;
    slug = `${baseSlug.slice(0, 68)}-${nanoid(4).toLowerCase()}`;
  }
  return { code, slug };
}

function defaultDuration(item: ItemBlueprint) {
  if (item.target_duration_minutes) return item.target_duration_minutes;
  switch (item.item_type) {
    case "class": return 120;
    case "conceptual_session": return 60;
    case "assignment": return 30;
    case "quiz": return 15;
    case "project": return 90;
    case "capstone": return 120;
    case "mock_interview": return 30;
    default: return 10;
  }
}

function fallbackInsights(item: ItemBlueprint) {
  const bullets = item.topic_bullets?.length ? item.topic_bullets : [item.title];
  return {
    whyLearn: `${item.title} builds the mental model behind ${bullets.slice(0, 2).join(" and ")}.`,
    practicalConnection: `Apply ${item.title} directly inside a real project workflow and defend your decisions.`,
    applications: bullets.slice(0, 3).map((bullet) => `${bullet} in production or research work`),
    outcome: `You can explain and apply ${bullets[0]} without relying on memorized steps.`,
  };
}

function fallbackQuizBank(mod: ModuleBlueprint): BankQuestion[] {
  const collected = mod.items.flatMap((item) => item.topic_bullets ?? []).filter(Boolean);
  const unique = [...new Set(collected)];
  const distractorPool = [
    "Ignoring validation and edge cases",
    "Skipping all testing and review",
    "Hard-coding assumptions for a single dataset",
    "Treating correlation as guaranteed causation",
    "Copying an answer without verifying the result",
  ];
  const pool = unique.length >= 4
    ? unique
    : [...unique, "Core mental model", "Hands-on implementation", "Debugging production failures", "Evaluation and iteration"];

  return Array.from({ length: 12 }, (_, index) => {
    const correct = pool[index % pool.length];
    const distractors: string[] = [];
    for (let offset = 1; offset < pool.length && distractors.length < 3; offset += 1) {
      const option = pool[(index + offset) % pool.length];
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    let distractorIndex = 0;
    while (distractors.length < 3) {
      const option = distractorPool[distractorIndex % distractorPool.length];
      distractorIndex += 1;
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    const correctIndex = index % 4;
    const options = [...distractors];
    options.splice(correctIndex, 0, correct);
    return {
      id: `q${index + 1}`,
      prompt: `Which concept belongs to the core workflow of ${mod.title}?`,
      options,
      correctIndex,
    };
  });
}

function normalizeQuizBank(questions: z.infer<typeof quizQuestionSchema>[]): BankQuestion[] {
  return questions
    .filter((question) => question.correct_index >= 0 && question.correct_index < question.options.length)
    .map((question, index) => ({
      id: `q${index + 1}`,
      prompt: question.prompt,
      options: question.options,
      correctIndex: question.correct_index,
    }));
}

function buildFallbackRubric(item: ItemBlueprint) {
  return [
    { criterion: `Correctness and completeness of ${item.title}`, points: 40 },
    { criterion: "Clear structure, reproducible steps, and verification evidence", points: 35 },
    { criterion: "Production quality, edge-case handling, and documented trade-offs", points: 25 },
  ];
}

function fallbackBlueprint(request: CourseRequestRecord): CourseBlueprint {
  const goals = request.goals?.trim() || `Build practical mastery in ${request.title}.`;
  const bullets = [
    "Core concepts and vocabulary",
    "Hands-on workflow and tooling",
    "Data, architecture, and design patterns",
    "Common failure modes and debugging",
    "Testing, evaluation, and quality gates",
    "Production or research application",
  ];
  const classInsights = fallbackInsights({ item_type: "class", title: `Foundations of ${request.title}`, topic_bullets: bullets });
  const foundationMission: MissionBlueprint = {
    title: `Mission 01: Foundations of ${request.title}`,
    track_key: "shared",
    is_bonus_reward: false,
    order_index: 1,
  };
  const missions: MissionBlueprint[] = [foundationMission];
  const modulesList: ModuleBlueprint[] = [
    {
      title: "Foundations & Core Mental Models",
      mission_index: 0,
      is_career_prep: false,
      learning_objectives: ["Build the core mental model", "Complete a guided hands-on walkthrough"],
      items: [
        {
          item_type: "class",
          title: `Class 01: Foundations of ${request.title}`,
          target_duration_minutes: 120,
          topic_bullets: bullets,
          learning_insights: classInsights,
        },
        {
          item_type: "assignment",
          title: "Foundations Practice",
          target_duration_minutes: 30,
          topic_bullets: [],
          instruction_markdown: `Apply the foundation concepts of ${request.title}.`,
        },
        { item_type: "quiz", title: "Foundations Checkpoint Quiz", target_duration_minutes: 15, topic_bullets: [] },
      ],
    },
  ];

  if (request.enableDualTrack) {
    missions.push({
      title: "Track A: Industry / Production Engineering",
      track_key: "industry",
      is_bonus_reward: false,
      order_index: 2,
    });
    missions.push({
      title: "Track B: Academic / Research & Thesis",
      track_key: "thesis",
      is_bonus_reward: false,
      order_index: 3,
    });
    modulesList.push({
      title: "Industry Track: Production Delivery",
      mission_index: 1,
      is_career_prep: false,
      learning_objectives: ["Ship a production-ready deliverable", "Document operational trade-offs"],
      items: [
        {
          item_type: "class",
          title: "Class 02: Production Implementation & Observability",
          target_duration_minutes: 120,
          topic_bullets: bullets,
          learning_insights: fallbackInsights({ item_type: "class", title: "Production Implementation", topic_bullets: bullets }),
        },
        { item_type: "capstone", title: "Industry Capstone Project", target_duration_minutes: 120, topic_bullets: [] },
        { item_type: "mock_interview", title: "Mock Technical Interview", target_duration_minutes: 30, topic_bullets: [] },
      ],
    });
    modulesList.push({
      title: "Thesis Track: Research & Manuscript",
      mission_index: 2,
      is_career_prep: false,
      learning_objectives: ["Formulate a research question", "Reproduce experiments and defend findings"],
      items: [
        {
          item_type: "class",
          title: "Class 02: Research Methods & Experimental Design",
          target_duration_minutes: 120,
          topic_bullets: bullets,
          learning_insights: fallbackInsights({ item_type: "class", title: "Research Methods", topic_bullets: bullets }),
        },
        { item_type: "capstone", title: "Thesis Manuscript", target_duration_minutes: 120, topic_bullets: [] },
        { item_type: "mock_interview", title: "Mock Thesis Defense", target_duration_minutes: 30, topic_bullets: [] },
      ],
    });
  } else {
    modulesList.push({
      title: "Applied Project & Capstone",
      mission_index: 0,
      is_career_prep: true,
      learning_objectives: ["Synthesize the course into a portfolio-grade capstone"],
      items: [
        {
          item_type: "class",
          title: `Class 02: Applied Workflow for ${request.title}`,
          target_duration_minutes: 120,
          topic_bullets: bullets,
          learning_insights: fallbackInsights({ item_type: "class", title: "Applied Workflow", topic_bullets: bullets }),
        },
        { item_type: "capstone", title: `${request.title} Final Capstone`, target_duration_minutes: 120, topic_bullets: [] },
        { item_type: "mock_interview", title: "Portfolio & Interview Defense", target_duration_minutes: 30, topic_bullets: [] },
      ],
    });
  }

  return {
    title: request.title,
    summary: `A structured draft course for ${request.title} driven by: ${goals}`,
    language: request.preferredLanguage || "English",
    total_hours: request.enableDualTrack ? 40 : 24,
    category: request.category,
    has_dual_track: request.enableDualTrack,
    max_playback_speed: 2,
    enabled_plugins: [],
    roadmap_metadata: { generated_fallback: true, goals },
    missions,
    modules: modulesList,
  };
}

function pass1SystemPrompt() {
  return `You are PL Academy's Curriculum Architect. Design an academically rigorous, outcome-driven course using PL Academy's 6-layer hierarchy.

Return ONLY one strict JSON object with this shape:
{
  "code": "PL-XXX-101",
  "title": string,
  "summary": string,
  "language": string,
  "total_hours": number,
  "category": "Science" | "Business" | "Art",
  "has_dual_track": boolean,
  "max_playback_speed": 2 | 2.5,
  "enabled_plugins": Array<"dsa_visualizer" | "leetcode" | "monaco" | "excalidraw" | "fde_roleplay">,
  "roadmap_metadata": { ... },
  "missions": Array<{
    "title": string,
    "track_key": "shared" | "industry" | "thesis" | "bonus",
    "is_bonus_reward": boolean,
    "order_index": number
  }>,
  "modules": Array<{
    "title": string,
    "mission_index": number | null,
    "is_career_prep": boolean,
    "learning_objectives": string[],
    "items": Array<{
      "item_type": "class" | "instruction" | "conceptual_session" | "assignment" | "quiz" | "project" | "capstone" | "mock_interview",
      "title": string,
      "target_duration_minutes": number,
      "topic_bullets": string[],
      "learning_insights": { "whyLearn": string, "practicalConnection": string, "applications": string[], "outcome": string } | null,
      "instruction_markdown": string
    }>
  }>
}

Rules:
- Group related modules into Missions/Milestones. For dual-track courses include a shared Foundation Mission plus separate industry and thesis track missions and optional bonus electives.
- Every major tool or domain pillar gets its own Module.
- Every core class has 6-10 concrete topic_bullets, target_duration_minutes around 120, and complete learning_insights.
- Include Conceptual Deep-Dive Sessions, interleaved Assignments every 2-3 classes (or mission-end assignments), a 90% Module Quiz after each module's final class, Module/Mission Projects, ONE Final Capstone (or Thesis Manuscript) per track, and a closing Mock Interview / Mock Defense.
- Bonus Elective modules use mission track_key "bonus" and is_bonus_reward true; they never block graduation.
- Use the learner's preferred language for titles and content where practical.
- module.mission_index is the 0-based index into the missions array (or null).
- Return JSON only, no markdown commentary.`;
}

function pass2SystemPrompt() {
  return `You are PL Academy's Assessment Builder. Create rigorous assessments for a generated course.

Return ONLY one strict JSON object with this shape:
{
  "quizzes": Array<{
    "module_index": number,
    "questions": Array<{ "prompt": string, "options": string[], "correct_index": number }>
  }>,
  "assignments": Array<{
    "module_index": number,
    "item_index": number,
    "prompt": string,
    "rubric": Array<{ "criterion": string, "points": number }>
  }>
}

Rules:
- For every module that contains a quiz item, produce 12-15 high-rigor multiple-choice questions in "quizzes" with 4 distinct options and 0-based correct_index.
- For every assignment, project, and capstone item, produce a detailed prompt and a grading rubric whose points total 100.
- module_index and item_index are 0-based indices into the provided course blueprint arrays.
- Return JSON only, no markdown commentary.`;
}

async function generatePass1(
  request: CourseRequestRecord,
  sourceText: string,
): Promise<{ blueprint: CourseBlueprint; source: "ai" | "fallback" }> {
  const truncatedSource = sourceText.slice(0, 60_000);
  const userPrompt = `Create a complete course blueprint for this learner request.

Request:
- Title: ${request.title}
- Discipline: ${request.category}
- Preferred language: ${request.preferredLanguage}
- Goals: ${request.goals ?? "Not specified"}
- Dual-track specialization requested: ${request.enableDualTrack ? "YES — include shared foundation, industry Track A, and thesis Track B missions plus bonus electives" : "No"}
- Input mode: ${request.inputMode}

Source material (ephemeral, zero-storage):
"""
${truncatedSource || "(No extra source text supplied; research the topic from your academic knowledge.)"}
"""

Return the strict JSON blueprint.`;

  try {
    const blueprint = await generateStructured(
      courseBlueprintSchema,
      pass1SystemPrompt(),
      userPrompt,
      "Pass 1 curriculum",
    );
    return { blueprint, source: "ai" };
  } catch (error) {
    console.warn("Pass 1 AI generation failed; falling back to a deterministic blueprint.", error);
    return { blueprint: fallbackBlueprint(request), source: "fallback" };
  }
}

async function generatePass2(blueprint: CourseBlueprint): Promise<Pass2Blueprint> {
  const hasQuiz = blueprint.modules.some((mod) => mod.items.some((item) => item.item_type === "quiz"));
  const hasAssignment = blueprint.modules.some((mod) =>
    mod.items.some((item) => ["assignment", "project", "capstone"].includes(item.item_type)));
  if (!hasQuiz && !hasAssignment) return { quizzes: [], assignments: [] };

  const moduleSummary = blueprint.modules.map((mod, moduleIndex) => ({
    module_index: moduleIndex,
    title: mod.title,
    items: mod.items.map((item, itemIndex) => ({
      item_index: itemIndex,
      item_type: item.item_type,
      title: item.title,
      topic_bullets: item.topic_bullets,
    })),
  }));

  try {
    return await generateStructured(
      pass2Schema,
      pass2SystemPrompt(),
      `Course: ${blueprint.title}\nModules: ${JSON.stringify(moduleSummary)}`,
      "Pass 2 assessments",
    );
  } catch (error) {
    console.warn("Pass 2 AI generation failed; using deterministic quizzes and rubrics.", error);
    return { quizzes: [], assignments: [] };
  }
}

async function mapLimit<T, R>(items: T[], limit: number, task: (item: T, index: number) => Promise<R>) {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) return;
      results[current] = await task(items[current], current);
    }
  });
  await Promise.all(workers);
  return results;
}

async function sourceCourseVideos(
  blueprint: CourseBlueprint,
  preferredLanguage: string,
) {
  const tasks: Array<{ key: string; item: ItemBlueprint; moduleTitle: string }> = [];
  blueprint.modules.forEach((mod, moduleIndex) => {
    mod.items.forEach((item, itemIndex) => {
      if (item.item_type !== "class" && item.item_type !== "conceptual_session") return;
      tasks.push({
        key: `${moduleIndex}:${itemIndex}`,
        item,
        moduleTitle: mod.title,
      });
    });
  });

  const sourced = await mapLimit(tasks, 3, async (task) => {
    const result = await sourceClassVideos({
      title: `${task.item.title} — ${task.moduleTitle}`,
      topicBullets: task.item.topic_bullets,
      preferredLanguage,
      targetDurationMinutes: task.item.target_duration_minutes ?? 120,
    }).catch((): SourcedClassVideos => ({
      mode: "fallback",
      videos: [],
      totalDurationSeconds: 0,
      fallbackSuggestions: [] as FallbackSuggestion[],
    }));
    return [task.key, result] as const;
  });

  return new Map<string, SourcedClassVideos>(sourced);
}

async function findExistingGeneratedCourse(requestId: string) {
  const [course] = await db.select({
    id: courses.id,
    code: courses.code,
    slug: courses.slug,
    title: courses.title,
  }).from(courses)
    .where(sql`${courses.roadmapMetadata}->>'generation_request_id' = ${requestId}`)
    .limit(1);
  if (!course) return null;
  const [counts] = await db.select({
    moduleCount: sql<number>`count(distinct ${modules.id})::int`,
    itemCount: sql<number>`count(distinct ${moduleItems.id})::int`,
    videoCount: sql<number>`count(${classVideos.id})::int`,
    quizCount: sql<number>`count(distinct ${quizzes.id})::int`,
    assignmentCount: sql<number>`count(distinct ${assignments.id})::int`,
  }).from(modules)
    .leftJoin(moduleItems, eq(moduleItems.moduleId, modules.id))
    .leftJoin(classVideos, eq(classVideos.moduleItemId, moduleItems.id))
    .leftJoin(quizzes, eq(quizzes.moduleItemId, moduleItems.id))
    .leftJoin(assignments, eq(assignments.moduleItemId, moduleItems.id))
    .where(eq(modules.courseId, course.id));
  return {
    ...course,
    moduleCount: counts?.moduleCount ?? 0,
    itemCount: counts?.itemCount ?? 0,
    videoCount: counts?.videoCount ?? 0,
    quizCount: counts?.quizCount ?? 0,
    assignmentCount: counts?.assignmentCount ?? 0,
  } satisfies GeneratedCourseSummary;
}

export async function generateCourseFromRequest(
  requestId: string,
  adminId?: string,
): Promise<GenerateCourseResult> {
  const [request] = await db.select({
    id: courseRequests.id,
    userId: courseRequests.userId,
    title: courseRequests.title,
    category: courseRequests.category,
    inputMode: courseRequests.inputMode,
    sourceDriveUrl: courseRequests.sourceDriveUrl,
    rawOutline: courseRequests.rawOutline,
    preferredLanguage: courseRequests.preferredLanguage,
    enableDualTrack: courseRequests.enableDualTrack,
    goals: courseRequests.goals,
  }).from(courseRequests).where(eq(courseRequests.id, requestId)).limit(1);
  if (!request) return { status: "not_found" };

  const existingCourse = await findExistingGeneratedCourse(requestId);
  if (existingCourse) {
    await db.update(courseRequests).set({ status: "approved" }).where(eq(courseRequests.id, requestId));
    return { status: "generated", course: existingCourse, reused: true };
  }

  try {
    await db.update(courseRequests).set({ status: "generating" }).where(eq(courseRequests.id, requestId));

    let sourceText = "";
    if (request.inputMode === "drive_link" && request.sourceDriveUrl) {
      sourceText = await fetchDriveDocumentText(request.sourceDriveUrl);
    } else if (request.inputMode === "outline" && request.rawOutline) {
      sourceText = request.rawOutline;
    } else {
      sourceText = [request.title, request.goals].filter(Boolean).join("\n\n");
    }

    const { blueprint } = await generatePass1(request, sourceText);
    const pass2 = await generatePass2(blueprint);
    const preferredLanguage = request.preferredLanguage || blueprint.language;
    const sourcedVideos = await sourceCourseVideos(blueprint, preferredLanguage);

    const quizByModule = new Map<number, BankQuestion[]>();
    for (const quiz of pass2.quizzes) {
      if (quiz.module_index < 0 || quiz.module_index >= blueprint.modules.length) continue;
      const bank = normalizeQuizBank(quiz.questions);
      if (bank.length) quizByModule.set(quiz.module_index, bank);
    }

    const assignmentByItem = new Map<string, { prompt: string; rubric: Array<{ criterion: string; points: number }> }>();
    for (const assignment of pass2.assignments) {
      if (assignment.module_index < 0 || assignment.module_index >= blueprint.modules.length) continue;
      const mod = blueprint.modules[assignment.module_index];
      if (assignment.item_index < 0 || assignment.item_index >= mod.items.length) continue;
      assignmentByItem.set(`${assignment.module_index}:${assignment.item_index}`, {
        prompt: assignment.prompt,
        rubric: assignment.rubric,
      });
    }

    const identity = await resolveUniqueIdentity(blueprint, request);
    const dualTrack = request.enableDualTrack || blueprint.has_dual_track;
    const roadmapMetadata = {
      ...(blueprint.roadmap_metadata && typeof blueprint.roadmap_metadata === "object"
        ? blueprint.roadmap_metadata
        : {}),
      generation_request_id: request.id,
      generated_at: new Date().toISOString(),
      source_mode: request.inputMode,
      preferred_language: preferredLanguage,
    };

    const persisted = await db.transaction(async (tx) => {
      const [course] = await tx.insert(courses).values({
        code: identity.code,
        slug: identity.slug,
        category: request.category,
        title: request.title,
        summary: blueprint.summary,
        language: preferredLanguage,
        totalHours: blueprint.total_hours,
        hasDualTrack: dualTrack,
        maxPlaybackSpeed: blueprint.max_playback_speed ?? 2,
        dripHourLocal: 21,
        enabledPlugins: blueprint.enabled_plugins ?? [],
        roadmapMetadata,
        isPublished: false,
        createdByAdminId: adminId ?? null,
      }).returning({ id: courses.id, code: courses.code, slug: courses.slug, title: courses.title });

      const missionIds: string[] = [];
      const blueprintMissions = blueprint.missions ?? [];
      for (let index = 0; index < blueprintMissions.length; index += 1) {
        const mission = blueprintMissions[index];
        const [missionRow] = await tx.insert(missions).values({
          courseId: course.id,
          orderIndex: index + 1,
          title: mission.title,
          trackKey: mission.track_key,
          isBonusReward: mission.is_bonus_reward ?? false,
        }).returning({ id: missions.id });
        missionIds.push(missionRow.id);
      }

      let moduleCount = 0;
      let itemCount = 0;
      let videoCount = 0;
      let quizCount = 0;
      let assignmentCount = 0;

      for (let moduleIndex = 0; moduleIndex < blueprint.modules.length; moduleIndex += 1) {
        const mod = blueprint.modules[moduleIndex];
        const missionId = mod.mission_index !== null && mod.mission_index !== undefined
          ? missionIds[mod.mission_index] ?? null
          : null;
        moduleCount += 1;
        const [moduleRow] = await tx.insert(modules).values({
          courseId: course.id,
          missionId,
          orderIndex: moduleIndex + 1,
          title: mod.title,
          isCareerPrep: mod.is_career_prep ?? false,
          learningObjectives: mod.learning_objectives ?? [],
        }).returning({ id: modules.id });

        for (let itemIndex = 0; itemIndex < mod.items.length; itemIndex += 1) {
          const item = mod.items[itemIndex];
          itemCount += 1;
          const isSession = item.item_type === "class" || item.item_type === "conceptual_session";
          const [itemRow] = await tx.insert(moduleItems).values({
            moduleId: moduleRow.id,
            orderIndex: itemIndex + 1,
            itemType: item.item_type,
            title: item.title,
            targetDurationMinutes: defaultDuration(item),
            topicBullets: item.topic_bullets ?? [],
            learningInsights: item.learning_insights ?? (isSession ? fallbackInsights(item) : null),
            instructionMarkdown: item.instruction_markdown ?? null,
            pluginData: item.plugin_data ?? null,
          }).returning({ id: moduleItems.id });

          if (isSession) {
            const sourced = sourcedVideos.get(`${moduleIndex}:${itemIndex}`);
            if (sourced?.videos.length) {
              const rows = sourced.videos.map((video, videoIndex) => ({
                moduleItemId: itemRow.id,
                orderIndex: videoIndex + 1,
                title: video.title ?? `${item.title} — Part ${videoIndex + 1}`,
                youtubeVideoId: video.videoId,
                durationSeconds: video.durationSeconds,
                youtubeStatus: "active" as const,
                fallbackSuggestions: sourced.fallbackSuggestions,
              }));
              await tx.insert(classVideos).values(rows);
              videoCount += rows.length;
            }
          } else if (item.item_type === "quiz") {
            const bank = quizByModule.get(moduleIndex) ?? fallbackQuizBank(mod);
            await tx.insert(quizzes).values({
              moduleItemId: itemRow.id,
              questionBank: bank,
              passThreshold: 90,
            });
            quizCount += 1;
          } else if (item.item_type === "assignment" || item.item_type === "project" || item.item_type === "capstone") {
            const assignmentContent = assignmentByItem.get(`${moduleIndex}:${itemIndex}`);
            const type = item.item_type === "assignment"
              ? "optional_assignment"
              : item.item_type === "project"
                ? "module_project"
                : "final_capstone";
            await tx.insert(assignments).values({
              moduleItemId: itemRow.id,
              courseId: course.id,
              type,
              prompt: assignmentContent?.prompt
                ?? item.instruction_markdown
                ?? `Complete "${item.title}" with a clear, reproducible submission and evidence of verification.`,
              rubric: assignmentContent?.rubric ?? buildFallbackRubric(item),
            });
            assignmentCount += 1;
          }
        }
      }

      await tx.update(courseRequests).set({ status: "approved" }).where(eq(courseRequests.id, requestId));

      return {
        id: course.id,
        code: course.code,
        slug: course.slug,
        title: course.title,
        moduleCount,
        itemCount,
        videoCount,
        quizCount,
        assignmentCount,
      } satisfies GeneratedCourseSummary;
    });

    return { status: "generated", course: persisted, reused: false };
  } catch (error) {
    await db.update(courseRequests).set({ status: "rejected" }).where(eq(courseRequests.id, requestId))
      .catch(() => undefined);
    throw error;
  }
}
