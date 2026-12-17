export type ItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";

export type AssignmentType = "optional_assignment" | "module_project" | "final_capstone";
export type TrackKey = "shared" | "industry" | "thesis" | "product_management" | "product_design" | "bonus";
export type Category = "Science" | "Business" | "Art";

export interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

export interface RubricCriterion {
  criterion: string;
  points: number;
}

export interface SeedItem {
  itemType: ItemType;
  title: string;
  targetDurationMinutes?: number;
  topicBullets?: string[];
  learningInsights?: LearningInsights;
  instructionMarkdown?: string;
  pluginData?: unknown;
  assignment?: {
    type: AssignmentType;
    prompt: string;
    rubric: RubricCriterion[];
  };
}

export interface SeedModule {
  title: string;
  mission: string;
  isCareerPrep?: boolean;
  learningObjectives: string[];
  items: SeedItem[];
}

export interface SeedMission {
  title: string;
  trackKey: TrackKey;
  isBonusReward?: boolean;
}

export interface SeedCourse {
  code: string;
  slug: string;
  category: Category;
  title: string;
  summary: string;
  language: string;
  totalHours: number;
  hasDualTrack?: boolean;
  maxPlaybackSpeed?: number;
  dripHourLocal?: number;
  enabledPlugins?: string[];
  roadmapMetadata?: Record<string, unknown>;
  missions: SeedMission[];
  modules: SeedModule[];
}

export function defaultMinutes(itemType: ItemType) {
  switch (itemType) {
    case "class": return 120;
    case "conceptual_session": return 60;
    case "assignment": return 30;
    case "quiz": return 20;
    case "project": return 90;
    case "capstone": return 120;
    case "mock_interview": return 30;
    default: return 10;
  }
}

export function makeInsights(
  title: string,
  bullets: string[],
  practicalConnection: string,
  outcome?: string,
): LearningInsights {
  const bangla = /[\u0980-\u09FF]/.test(`${title} ${bullets.join(" ")} ${practicalConnection}`);
  if (bangla) {
    return {
      whyLearn: `${title} কেন গুরুত্বপূর্ণ: ${bullets.slice(0, 2).join(" এবং ")} দৈনন্দিন কথোপকথন, উচ্চারণ ও বাস্তব যোগাযোগে সরাসরি কাজে লাগে।`,
      practicalConnection,
      applications: bullets.slice(0, 3).map((bullet) => `${bullet} — দৈনন্দিন কথোপকথন ও বাস্তব প্রকল্পে প্রয়োগ`),
      outcome: outcome ?? `${bullets[0] ?? title} বাস্তব কাজে প্রয়োগ ও ব্যাখ্যা করতে পারবেন।`,
    };
  }
  return {
    whyLearn: `${title} establishes why ${bullets.slice(0, 2).join(" and ")} matter in real professional work.`,
    practicalConnection,
    applications: bullets.slice(0, 3).map((bullet) => `${bullet} in production or applied projects`),
    outcome: outcome ?? `You can apply ${bullets[0] ?? title} in a real project and defend your trade-offs.`,
  };
}

export function ensureBanglaInsights(item: SeedItem): LearningInsights {
  const existing = item.learningInsights;
  const combined = existing
    ? `${existing.whyLearn} ${existing.practicalConnection} ${existing.applications.join(" ")} ${existing.outcome}`
    : "";
  const hasBangla = /[\u0980-\u09FF]/.test(combined);
  const hasEnglishWrapper = /establishes why|matter in real professional|in production or applied projects|You can apply/.test(combined);
  if (existing && hasBangla && !hasEnglishWrapper) return existing;
  const context = (item.assignment?.prompt ?? item.instructionMarkdown ?? item.title)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return {
    whyLearn: `${item.title} — বাংলা মাধ্যমে ধাপে ধাপে শেখা ও নিয়মিত অনুশীলনের মাধ্যমে এই দক্ষতা দৈনন্দিন কথোপকথন ও মূল্যায়নে সরাসরি কাজে লাগে।`,
    practicalConnection: context || `এই অংশটি ${item.title} এর ব্যবহারিক প্রয়োগ ও দৈনন্দিন অনুশীলনে সহায়তা করে।`,
    applications: [
      "দৈনন্দিন কথোপকথন ও উচ্চারণ অনুশীলন",
      "রেকর্ডেড স্পিকিং ও আত্মমূল্যায়ন",
      "লিখিত ও প্রকল্পভিত্তিক মূল্যায়ন",
    ],
    outcome: `${item.title} সফলভাবে সম্পন্ন করে সঠিক উচ্চারণ, ব্যাকরণ ও স্বাভাবিক প্রবাহে প্রয়োগ করতে পারবেন।`,
  };
}

export function classItem(
  title: string,
  bullets: string[],
  practicalConnection: string,
  outcome?: string,
  targetDurationMinutes = 120,
  pluginData?: unknown,
): SeedItem {
  return {
    itemType: "class",
    title,
    targetDurationMinutes,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection, outcome),
    ...(pluginData !== undefined ? { pluginData } : {}),
  };
}

export function conceptualItem(
  title: string,
  bullets: string[],
  practicalConnection: string,
): SeedItem {
  return {
    itemType: "conceptual_session",
    title,
    targetDurationMinutes: 60,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection),
  };
}

export function rubric(criteria: string[]): RubricCriterion[] {
  const base = Math.floor(100 / criteria.length);
  const remainder = 100 - base * criteria.length;
  return criteria.map((criterion, index) => ({
    criterion,
    points: base + (index < remainder ? 1 : 0),
  }));
}

export function assignmentItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "assignment",
    title,
    targetDurationMinutes: 30,
    instructionMarkdown: prompt,
    assignment: { type: "optional_assignment", prompt, rubric: rubric(criteria) },
  };
}

export function projectItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "project",
    title,
    targetDurationMinutes: 90,
    instructionMarkdown: prompt,
    assignment: { type: "module_project", prompt, rubric: rubric(criteria) },
  };
}

export function capstoneItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "capstone",
    title,
    targetDurationMinutes: 120,
    instructionMarkdown: prompt,
    assignment: { type: "final_capstone", prompt, rubric: rubric(criteria) },
  };
}

export function quizItem(title: string): SeedItem {
  return { itemType: "quiz", title, targetDurationMinutes: 20 };
}

export function mockItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "mock_interview", title, targetDurationMinutes: 30, instructionMarkdown };
}

export function instructionItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "instruction", title, targetDurationMinutes: 10, instructionMarkdown };
}
