import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { ALLOWED_PLUGINS, MISSION_TRACKS } from "./admin";
import { MAX_CLASS_PARTS } from "./class-parts";
import { courseVideoHours } from "./course-hours";
import { validQuiz, validRubric, type EditorialQuestion } from "./assessment-quality";
import { isValidReadingUrl } from "./reading-resources";

export const YOUTUBE_ID_REGEX = /^[\w-]{11}$/;
export const COURSE_CODE_REGEX = /^PL-[A-Z0-9]+-\d+$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ItemTypeSchema = z.enum([
  "class",
  "instruction",
  "conceptual_session",
  "assignment",
  "quiz",
  "project",
  "capstone",
  "mock_interview",
]);

const LearningInsightsSchema = z.object({
  whyLearn: z.string().trim().min(1),
  practicalConnection: z.string().trim().min(1),
  applications: z.array(z.string().trim().min(1)).min(1),
  outcome: z.string().trim().min(1),
});

const RubricCriterionSchema = z.object({
  criterion: z.string().trim().min(1),
  points: z.number().int().min(1).max(100),
});

const AssignmentSchema = z.object({
  type: z.enum(["optional_assignment", "module_project", "final_capstone"]),
  prompt: z.string().trim().min(1),
  rubric: z.array(RubricCriterionSchema).min(1),
});

/** Homework and projects without their assignment could never be handed in, and the lessons after a project would stay locked. */
const HOMEWORK: Partial<Record<z.infer<typeof ItemTypeSchema>, z.infer<typeof AssignmentSchema>["type"]>> = {
  assignment: "optional_assignment",
  project: "module_project",
  capstone: "final_capstone",
};

const CourseItemSchema = z.object({
  key: z.string().regex(SLUG_REGEX),
  orderIndex: z.number().int().min(1),
  itemType: ItemTypeSchema,
  title: z.string().trim().min(1),
  targetDurationMinutes: z.number().int().min(1).optional(),
  topicBullets: z.array(z.string().trim().min(1)).optional(),
  learningInsights: LearningInsightsSchema.nullable().optional(),
  instructionMarkdown: z.string().nullable().optional(),
  pluginData: z.unknown().nullable().optional(),
  assignment: AssignmentSchema.nullable().optional(),
});

const CourseModuleSchema = z.object({
  orderIndex: z.number().int().min(1),
  title: z.string().trim().min(1),
  mission: z.string().trim().min(1),
  isCareerPrep: z.boolean().optional().default(false),
  learningObjectives: z.array(z.string().trim().min(1)).min(1),
  items: z.array(CourseItemSchema).min(1),
});

export const CourseJsonSchema = z.object({
  schemaVersion: z.literal(1),
  code: z.string().regex(COURSE_CODE_REGEX),
  slug: z.string().regex(SLUG_REGEX),
  category: z.enum(["Science", "Business", "Art"]),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  language: z.string().trim().min(1),
  totalHours: z.number().int().min(1),
  isPublished: z.boolean().optional().default(false),
  hasDualTrack: z.boolean().optional().default(false),
  maxPlaybackSpeed: z.union([z.literal(2), z.literal(2.5)]).optional().default(2),
  dripHourLocal: z.number().int().min(0).max(23).optional().default(21),
  enabledPlugins: z.array(z.enum(ALLOWED_PLUGINS)).optional().default([]),
  roadmapMetadata: z.record(z.string(), z.unknown()).optional(),
  missions: z.array(z.object({
    title: z.string().trim().min(1),
    trackKey: z.enum(MISSION_TRACKS),
    isBonusReward: z.boolean().optional().default(false),
  })).min(1),
  modules: z.array(CourseModuleSchema).min(1),
});

const VideoEntrySchema = z.object({
  orderIndex: z.number().int().min(1),
  youtubeVideoId: z.string().regex(YOUTUBE_ID_REGEX, "Expected 11-character YouTube video ID"),
  title: z.string().trim().min(1),
  durationSeconds: z.number().int().min(1),
  youtubeStatus: z.enum(["active", "broken"]).optional().default("active"),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
});

const FallbackVideoSchema = z.object({
  youtubeVideoId: z.string().regex(YOUTUBE_ID_REGEX, "Expected 11-character YouTube backup ID"),
  title: z.string().trim().min(1),
  durationSeconds: z.number().int().min(1).optional(),
  language: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

export const VideosJsonSchema = z.object({
  courseCode: z.string().regex(COURSE_CODE_REGEX),
  items: z.array(z.object({
    itemKey: z.string().min(1),
    moduleOrder: z.number().int().min(1),
    itemOrder: z.number().int().min(1),
    title: z.string().trim().min(1),
    sourcing: z.record(z.string(), z.unknown()).nullable().optional(),
    videos: z.array(VideoEntrySchema),
    fallbackSuggestions: z.array(FallbackVideoSchema).optional().default([]),
  })),
});

const ReadingEntrySchema = z.object({
  title: z.string().trim().min(1),
  url: z.string().refine(isValidReadingUrl, "Must be a valid non-YouTube HTTP(S) reading URL"),
  source: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  type: z.enum(["blog", "docs", "guide"]),
});

export const ReadingsJsonSchema = z.object({
  courseCode: z.string().regex(COURSE_CODE_REGEX),
  items: z.array(z.object({
    itemKey: z.string().min(1),
    moduleOrder: z.number().int().min(1),
    itemOrder: z.number().int().min(1),
    title: z.string().trim().min(1),
    resources: z.array(ReadingEntrySchema).max(2, "Maximum 2 reading links allowed per lesson"),
  })),
});

const QuestionSchema = z.object({
  id: z.string().trim().min(1),
  prompt: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).min(2),
  correctIndex: z.number().int().min(0),
  explanation: z.string().trim().min(1),
  skill: z.enum(["foundation", "concept", "application", "scenario", "advanced"]),
  topic: z.string().trim().min(1),
  objective: z.string().trim().min(1),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  draft: z.boolean().optional(),
});

export const QuizzesJsonSchema = z.object({
  courseCode: z.string().regex(COURSE_CODE_REGEX),
  quizzes: z.array(z.object({
    itemKey: z.string().min(1),
    moduleOrder: z.number().int().min(1),
    itemOrder: z.number().int().min(1),
    title: z.string().trim().min(1),
    passThreshold: z.literal(90).default(90),
    questions: z.array(QuestionSchema).length(20, "Each module quiz needs exactly 20 questions"),
  })),
});

export type CourseBundle = {
  dirName: string;
  course: z.infer<typeof CourseJsonSchema>;
  videos: z.infer<typeof VideosJsonSchema>;
  readings: z.infer<typeof ReadingsJsonSchema>;
  quizzes: z.infer<typeof QuizzesJsonSchema>;
};

export interface ContentValidationIssue {
  course: string;
  file: string;
  message: string;
}

function readJsonFile(path: string, issues: ContentValidationIssue[], course: string, file: string): unknown {
  if (!existsSync(path)) {
    issues.push({ course, file, message: "Missing required file" });
    return null;
  }
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    issues.push({
      course,
      file,
      message: `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    });
    return null;
  }
}

export function getCoursesContentRoot(repoRoot = process.cwd()): string {
  return join(repoRoot, "content", "courses");
}

/** Validate all course bundles under content/courses/ and return parsed bundles + issues. */
export function validateAllCourseBundles(coursesRoot = getCoursesContentRoot()): {
  bundles: CourseBundle[];
  issues: ContentValidationIssue[];
} {
  const issues: ContentValidationIssue[] = [];
  const bundles: CourseBundle[] = [];

  if (!existsSync(coursesRoot)) {
    issues.push({ course: "*", file: "content/courses", message: "content/courses directory does not exist" });
    return { bundles, issues };
  }

  const dirs = readdirSync(coursesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  if (!dirs.length) {
    issues.push({ course: "*", file: "content/courses", message: "No course directories found under content/courses" });
    return { bundles, issues };
  }

  const seenCodes = new Map<string, string>();
  const seenSlugs = new Map<string, string>();

  for (const dirName of dirs) {
    const dir = join(coursesRoot, dirName);
    const rawCourse = readJsonFile(join(dir, "course.json"), issues, dirName, "course.json");
    const rawVideos = readJsonFile(join(dir, "videos.json"), issues, dirName, "videos.json");
    const rawReadings = readJsonFile(join(dir, "readings.json"), issues, dirName, "readings.json");
    const rawQuizzes = readJsonFile(join(dir, "quizzes.json"), issues, dirName, "quizzes.json");

    if (!rawCourse || !rawVideos || !rawReadings || !rawQuizzes) continue;

    const courseParsed = CourseJsonSchema.safeParse(rawCourse);
    const videosParsed = VideosJsonSchema.safeParse(rawVideos);
    const readingsParsed = ReadingsJsonSchema.safeParse(rawReadings);
    const quizzesParsed = QuizzesJsonSchema.safeParse(rawQuizzes);

    for (const [file, res] of [
      ["course.json", courseParsed],
      ["videos.json", videosParsed],
      ["readings.json", readingsParsed],
      ["quizzes.json", quizzesParsed],
    ] as const) {
      if (!res.success) {
        for (const err of res.error.issues) {
          issues.push({
            course: dirName,
            file,
            message: `${err.path.join(".") || "root"}: ${err.message}`,
          });
        }
      }
    }

    if (!courseParsed.success || !videosParsed.success || !readingsParsed.success || !quizzesParsed.success) {
      continue;
    }

    const course = courseParsed.data;
    const videos = videosParsed.data;
    const readings = readingsParsed.data;
    const quizzes = quizzesParsed.data;

    if (course.slug !== dirName) {
      issues.push({
        course: dirName,
        file: "course.json",
        message: `Directory "${dirName}" must match course.slug "${course.slug}"`,
      });
    }

    if (seenCodes.has(course.code)) {
      issues.push({
        course: dirName,
        file: "course.json",
        message: `Duplicate course code "${course.code}" (already in ${seenCodes.get(course.code)})`,
      });
    } else {
      seenCodes.set(course.code, dirName);
    }

    if (seenSlugs.has(course.slug)) {
      issues.push({
        course: dirName,
        file: "course.json",
        message: `Duplicate course slug "${course.slug}" (already in ${seenSlugs.get(course.slug)})`,
      });
    } else {
      seenSlugs.set(course.slug, dirName);
    }

    for (const [file, payloadCode] of [
      ["videos.json", videos.courseCode],
      ["readings.json", readings.courseCode],
      ["quizzes.json", quizzes.courseCode],
    ] as const) {
      if (payloadCode !== course.code) {
        issues.push({
          course: dirName,
          file,
          message: `courseCode "${payloadCode}" does not match "${course.code}"`,
        });
      }
    }

    const missionMap = new Map(course.missions.map((m) => [m.title, m]));
    const allItemKeys = new Set<string>();

    course.modules.forEach((mod, modIdx) => {
      if (mod.orderIndex !== modIdx + 1) {
        issues.push({
          course: dirName,
          file: "course.json",
          message: `Module "${mod.title}" has orderIndex ${mod.orderIndex}, expected ${modIdx + 1}`,
        });
      }
      const mission = missionMap.get(mod.mission);
      if (!mission) {
        issues.push({
          course: dirName,
          file: "course.json",
          message: `Module "${mod.title}" references unknown mission "${mod.mission}"`,
        });
      }

      let seenClassIndex = -1;
      let lastTaughtIndex = -1;
      let quizIndex = -1;

      mod.items.forEach((item, itemIdx) => {
        if (item.orderIndex !== itemIdx + 1) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: `Item "${item.title}" has orderIndex ${item.orderIndex}, expected ${itemIdx + 1}`,
          });
        }
        if (allItemKeys.has(item.key)) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: `Duplicate item key "${item.key}"`,
          });
        }
        allItemKeys.add(item.key);

        if (item.itemType === "class" || item.itemType === "conceptual_session") {
          if (seenClassIndex === -1) seenClassIndex = itemIdx;
          lastTaughtIndex = itemIdx;
        }
        if (item.itemType === "quiz") {
          quizIndex = itemIdx;
        }
        if (item.itemType === "assignment") {
          // Enforce interleaved class -> assignment ordering: an assignment cannot precede the module's first class or trail its quiz/capstone.
          if (seenClassIndex === -1 || itemIdx < seenClassIndex) {
            issues.push({
              course: dirName,
              file: "course.json",
              message: `Assignment "${item.title}" in "${mod.title}" must follow a taught class/conceptual session`,
            });
          }
          if (quizIndex !== -1 && itemIdx > quizIndex) {
            issues.push({
              course: dirName,
              file: "course.json",
              message: `Assignment "${item.title}" in "${mod.title}" must precede the module quiz`,
            });
          }
        }
        const homework = HOMEWORK[item.itemType];
        if (item.assignment?.type !== homework) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: homework ? `"${item.title}" needs an assignment of type "${homework}"` : `"${item.title}" can't have an assignment`,
          });
        }
        if (item.assignment && !validRubric(item.assignment.rubric)) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: `Assignment rubric for "${item.title}" must sum to 100`,
          });
        }
      });

      const taughtCount = mod.items.filter((i) => i.itemType === "class" || i.itemType === "conceptual_session").length;
      const quizCount = mod.items.filter((i) => i.itemType === "quiz").length;
      const isBonus = mission?.trackKey === "bonus" || mission?.isBonusReward;

      if (!isBonus && taughtCount > 0) {
        if (quizCount !== 1) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: `Module "${mod.title}" must have exactly 1 quiz checkpoint (found ${quizCount})`,
          });
        } else if (quizIndex <= lastTaughtIndex) {
          issues.push({
            course: dirName,
            file: "course.json",
            message: `Module quiz in "${mod.title}" must be ordered after all classes/sessions`,
          });
        }
      }
    });

    const report = (file: string, message: string) => issues.push({ course: dirName, file, message });

    // Every lesson of these types needs one entry, and the entry must sit where course.json has the lesson.
    function checkEntries(file: string, entries: { itemKey: string; moduleOrder: number; itemOrder: number; title: string }[], types: string[], optional: string[] = []) {
      const lessons = new Map(course.modules.flatMap((mod) => mod.items.filter((item) => types.includes(item.itemType) || optional.includes(item.itemType))
        .map((item) => [item.key, { type: item.itemType, moduleOrder: mod.orderIndex, itemOrder: item.orderIndex, title: item.title }] as const)));
      const missing = new Set(lessons.keys());
      for (const entry of entries) {
        const lesson = lessons.get(entry.itemKey);
        if (!lesson) report(file, `Unknown itemKey "${entry.itemKey}"`);
        else if (!missing.delete(entry.itemKey)) report(file, `itemKey "${entry.itemKey}" appears more than once`);
        else if (lesson.moduleOrder !== entry.moduleOrder || lesson.itemOrder !== entry.itemOrder || lesson.title !== entry.title) {
          report(file, `"${entry.itemKey}" has another position or title than in course.json`);
        }
      }
      for (const key of missing) if (types.includes(lessons.get(key)!.type)) report(file, `Missing entry for itemKey "${key}"`);
    }
    checkEntries("videos.json", videos.items, ["class", "conceptual_session"]);
    checkEntries("readings.json", readings.items, ["class", "conceptual_session"], ["assignment", "project", "capstone"]);
    checkEntries("quizzes.json", quizzes.quizzes, ["quiz"]);

    for (const entry of videos.items) {
      if (!entry.videos.length || entry.videos.length > MAX_CLASS_PARTS) {
        report("videos.json", `"${entry.title}" needs 1 to ${MAX_CLASS_PARTS} videos (found ${entry.videos.length})`);
      }
      entry.videos.forEach((video, index) => {
        if (video.orderIndex !== index + 1) {
          report("videos.json", `Video ${index + 1} of "${entry.title}" has orderIndex ${video.orderIndex}, expected ${index + 1}`);
        }
        const from = video.metadata?.startSeconds ?? 0;
        const to = video.metadata?.endSeconds ?? video.durationSeconds;
        if (typeof from !== "number" || typeof to !== "number" || from < 0 || from >= to || to > video.durationSeconds) {
          report("videos.json", `The section of video ${index + 1} in "${entry.title}" must lie inside the video`);
        }
      });
    }

    for (const entry of readings.items) {
      const uniqueUrls = new Set(entry.resources.map((r) => r.url.replace(/\/+$/, "").toLowerCase()));
      if (uniqueUrls.size !== entry.resources.length) report("readings.json", `Duplicate reading URL in "${entry.title}"`);
    }

    for (const quiz of quizzes.quizzes) {
      if (!validQuiz(quiz.questions as EditorialQuestion[])) {
        report("quizzes.json", `Quiz "${quiz.title}" needs 20 different questions with distinct options, a correct answer and an explanation`);
      }
    }

    const hours = courseVideoHours(videos.items.flatMap((entry) => entry.videos));
    if (course.totalHours !== hours) {
      issues.push({
        course: dirName,
        file: "course.json",
        message: `totalHours is ${course.totalHours} but the videos add up to ${hours}. Set totalHours to ${hours}`,
      });
    }

    bundles.push({ dirName, course, videos, readings, quizzes });
  }

  return { bundles, issues };
}

/** Deterministic slug key builder for course module items (max 96 chars, lowercase kebab). */
export function buildItemKey(moduleOrder: number, itemOrder: number, title: string): string {
  const cleanTitle = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/c\+\+/g, "cpp")
    .replace(/c#/g, "csharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");
  const modPad = String(moduleOrder).padStart(2, "0");
  const itemPad = String(itemOrder).padStart(2, "0");
  return cleanTitle ? `m${modPad}-i${itemPad}-${cleanTitle}` : `m${modPad}-i${itemPad}`;
}
