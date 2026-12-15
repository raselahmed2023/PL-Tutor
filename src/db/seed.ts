import "./load-env";
import { createHash } from "node:crypto";
import { eq, or, sql } from "drizzle-orm";
import {
  assignments,
  badges,
  certificates,
  classVideos,
  courses,
  db,
  missions,
  moduleItems,
  modules,
  quizzes,
  user,
} from "./index";

type ItemType =
  | "class"
  | "instruction"
  | "conceptual_session"
  | "assignment"
  | "quiz"
  | "project"
  | "capstone"
  | "mock_interview";
type AssignmentType = "optional_assignment" | "module_project" | "final_capstone";
type TrackKey = "shared" | "industry" | "thesis" | "bonus";
type Category = "Science" | "Business" | "Art";

interface LearningInsights {
  whyLearn: string;
  practicalConnection: string;
  applications: string[];
  outcome: string;
}

interface RubricCriterion {
  criterion: string;
  points: number;
}

interface SeedVideo {
  title: string;
  youtubeVideoId: string;
  durationSeconds: number;
}

interface SeedFallbackSuggestion {
  youtube_video_id: string;
  videoId: string;
  title: string;
  channel: string;
  duration_seconds: number;
  language: string;
  url: string;
}

interface SeedItem {
  itemType: ItemType;
  title: string;
  targetDurationMinutes?: number;
  topicBullets?: string[];
  learningInsights?: LearningInsights;
  instructionMarkdown?: string;
  pluginData?: unknown;
  videos?: SeedVideo[];
  assignment?: {
    type: AssignmentType;
    prompt: string;
    rubric: RubricCriterion[];
  };
}

interface SeedModule {
  title: string;
  mission: string;
  isCareerPrep?: boolean;
  learningObjectives: string[];
  items: SeedItem[];
}

interface SeedMission {
  title: string;
  trackKey: TrackKey;
  isBonusReward?: boolean;
}

interface SeedCourse {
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

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const DEMO_STUDENT_CODE = "PLA-2026-0412";
const DEMO_LEARNER_NAME = "Demo Learner";
const DEMO_LEARNER_EMAIL = "demo.learner@pl-academy.example";
const DEMO_TRACKING_NUMBER = "PLA-2026-DEMO-00101";
const DEMO_CAPSTONE_PROOF_URLS = [
  "https://github.com/pl-academy/pl-demo-101-capstone",
  "https://pl-academy-demo.github.io/pl-demo-101-capstone/",
];

const video = {
  sqlRelating: { title: "CS50 SQL — Relating", youtubeVideoId: "_2t18Hy9Z0Y", durationSeconds: 6100 },
  sqlWriting: { title: "CS50 SQL — Writing", youtubeVideoId: "BD08USRd2M8", durationSeconds: 6190 },
  dataLecture: { title: "Data Analytics — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  python: { title: "Python Programming — Full Course", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  pythonAlt: { title: "Python for Data Analysis — Deep Dive", youtubeVideoId: "_uQrJ0TkZlc", durationSeconds: 6240 },
  ml: { title: "Machine Learning for Everybody — Full Course", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  jsAlgorithms: { title: "JavaScript Algorithms & Data Structures", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  algorithms: { title: "MIT 6.006 Algorithms — Lecture 1", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  react: { title: "React & Modern Frontend — Full Course", youtubeVideoId: "Ke90Tje7VS0", durationSeconds: 6060 },
  design: { title: "Visual Design & Composition — Full Lecture", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 6080 },
  finance: { title: "Financial Modelling & Excel — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  valuation: { title: "Corporate Valuation, DCF & WACC — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  fpna: { title: "FP&A, Budgeting & Capex Analysis — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  n8nFoundations: { title: "AI Agents & Automation Foundations — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  n8nOrchestration: { title: "APIs, Webhooks & Reliable Orchestration — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  n8nAgents: { title: "Single-Agent Engineering & Tool Use — Full Lecture", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  n8nRag: { title: "RAG, MCP & Multi-Agent Systems — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  n8nBusiness: { title: "Business Automation & AI Applications — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  n8nProduction: { title: "Deployment, Security, Evals & Career — Full Lecture", youtubeVideoId: "BD08USRd2M8", durationSeconds: 6190 },
  csC: { title: "C Programming Foundations — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  csCpp: { title: "C++ & OOP for DSA — Full Lecture", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  csDsa: { title: "Data Structures — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  csAlgo: { title: "Graphs, Shortest Paths & DP — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  csBonus: { title: "Advanced Algorithms — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  fdeFoundation: { title: "AI-Native Software Engineering — Full Lecture", youtubeVideoId: "Ke90Tje7VS0", durationSeconds: 6060 },
  fdeBackend: { title: "Python, FastAPI & Databases — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  fdeAi: { title: "Applied AI Engineering & Integrations — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  fdeDelivery: { title: "Technical Discovery, Architecture & Delivery — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  cybFundamentals: { title: "Cyber Security & Ethical Hacking Foundations — Full Lecture", youtubeVideoId: "_2t18Hy9Z0Y", durationSeconds: 6100 },
  cybOffense: { title: "Ethical Hacking, Web & VAPT — Full Lecture", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  cybDefense: { title: "SOC, Incident Response & Cloud Security — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  cybAiGrc: { title: "AI Security, GRC & Career — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  aieMl: { title: "Machine Learning & Deep Learning Foundations — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  aieDl: { title: "Neural Networks, CNNs, Sequences & GNNs — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  aieTransformer: { title: "Transformers, Generation & Modern LLM Architectures — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  aiePostTrain: { title: "Fine-Tuning, Alignment & Context Engineering — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  aieRagAgents: { title: "Vector Search, RAG & AI Agents — Full Lecture", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  aieInference: { title: "LLM Inference, Evals, Safety & Multimodal AI — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  aieVoice: { title: "Voice AI Agents, Frontier AI & Interviews — Full Lecture", youtubeVideoId: "Ke90Tje7VS0", durationSeconds: 6060 },
  aisdInfra: { title: "AI Infrastructure, Inference & Scaling — Full Lecture", youtubeVideoId: "HtSuA80QTyo", durationSeconds: 6120 },
  aisdCache: { title: "Caching, Vector Search & Production RAG — Full Lecture", youtubeVideoId: "HXV3zeQKqGY", durationSeconds: 6420 },
  aisdServing: { title: "Serving, Gateways, Agents & Multi-Agent Systems — Full Lecture", youtubeVideoId: "PkZNo7MFNFg", durationSeconds: 6180 },
  aisdSafety: { title: "Multimodal, Voice, Safety & Compliance — Full Lecture", youtubeVideoId: "i_LwzRVP7bg", durationSeconds: 6150 },
  aisdObs: { title: "Observability, Evals, Cost Optimization & Interviews — Full Lecture", youtubeVideoId: "rfscVS0vtbw", durationSeconds: 6380 },
  englishFluency: { title: "Natural Spoken English & All-Round Fluency — Daily Class", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 2700 },
  turkishFluency: { title: "Turkish Fluency — Daily 45-Minute Class", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 2700 },
  mandarinFluency: { title: "Mandarin Chinese Fluency — Daily 45-Minute Class", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 2700 },
  arabicFluency: { title: "Arabic Fluency — Daily 45-Minute Class", youtubeVideoId: "YqQx75OPRa0", durationSeconds: 2700 },
} satisfies Record<string, SeedVideo>;

const seedFallbackLibrary: SeedFallbackSuggestion[] = [
  {
    youtube_video_id: "HtSuA80QTyo", videoId: "HtSuA80QTyo",
    title: "MIT 6.006 Introduction to Algorithms — Lecture 1",
    channel: "MIT OpenCourseWare", duration_seconds: 6120, language: "English",
    url: "https://www.youtube.com/watch?v=HtSuA80QTyo",
  },
  {
    youtube_video_id: "_2t18Hy9Z0Y", videoId: "_2t18Hy9Z0Y",
    title: "CS50 SQL — Relating",
    channel: "Harvard University (CS50)", duration_seconds: 6100, language: "English",
    url: "https://www.youtube.com/watch?v=_2t18Hy9Z0Y",
  },
  {
    youtube_video_id: "PkZNo7MFNFg", videoId: "PkZNo7MFNFg",
    title: "JavaScript Algorithms and Data Structures",
    channel: "freeCodeCamp.org", duration_seconds: 6200, language: "English",
    url: "https://www.youtube.com/watch?v=PkZNo7MFNFg",
  },
  {
    youtube_video_id: "aZb0iu4uGwA", videoId: "aZb0iu4uGwA",
    title: "C Programming Full Course in Hindi",
    channel: "CodeWithHarry", duration_seconds: 36199, language: "Hindi",
    url: "https://www.youtube.com/watch?v=aZb0iu4uGwA",
  },
  {
    youtube_video_id: "a3zrTqUfw0s", videoId: "a3zrTqUfw0s",
    title: "C Programming Full Course for Beginners in Hindi",
    channel: "Neat Roots", duration_seconds: 27896, language: "Hindi",
    url: "https://www.youtube.com/watch?v=a3zrTqUfw0s",
  },
  {
    youtube_video_id: "PjKIDbCd9lw", videoId: "PjKIDbCd9lw",
    title: "C Program Full Course in Bangla Part 1/13: Basic Concept",
    channel: "Anisul Islam", duration_seconds: 4623, language: "Bangla",
    url: "https://www.youtube.com/watch?v=PjKIDbCd9lw",
  },
  {
    youtube_video_id: "mp6H74D8Rew", videoId: "mp6H74D8Rew",
    title: "C Programming শিখুন বাংলায় Complete Course",
    channel: "bugCoder", duration_seconds: 33769, language: "Bangla",
    url: "https://www.youtube.com/watch?v=mp6H74D8Rew",
  },
];

function seedFallbackSuggestions(primaryVideoId: string) {
  const picks: SeedFallbackSuggestion[] = [];
  for (const language of ["Hindi", "English", "Bangla"]) {
    const match = seedFallbackLibrary.find((item) => item.language === language && item.videoId !== primaryVideoId)
      ?? seedFallbackLibrary.find((item) => item.language === language);
    if (match) picks.push(match);
  }
  for (const item of seedFallbackLibrary) {
    if (picks.length >= 3) break;
    if (item.videoId !== primaryVideoId && !picks.some((pick) => pick.videoId === item.videoId)) picks.push(item);
  }
  return picks.slice(0, 3);
}

function question(id: string, prompt: string, options: string[], correctIndex: number) {
  return { id, prompt, options, correctIndex };
}

const demoQuestionBank = [
  question("q1", "Two books have the same title. Which value identifies one edition?", ["Its year", "Its primary key", "Its author"], 1),
  question("q2", "Which table models books with multiple authors?", ["A duplicate books table", "One row for every title", "A book_authors junction table"], 2),
  question("q3", "Which join includes books with no loan records?", ["Books LEFT JOIN loans", "Books INNER JOIN loans", "Loans LEFT JOIN books"], 0),
  question("q4", "Which clause filters groups after counting their books?", ["WHERE", "HAVING", "ORDER BY"], 1),
  question("q5", "A book has two matching loan rows. How many joined rows does it produce?", ["Zero", "One", "Two"], 2),
  question("q6", "Which operator combines lists and removes duplicate rows?", ["UNION", "INTERSECT", "EXCEPT"], 0),
  question("q7", "Which expression counts books only once across repeated loans?", ["COUNT(*)", "SUM(book_id)", "COUNT(DISTINCT book_id)"], 2),
  question("q8", "What does a foreign key constraint validate?", ["Column display order", "A reference to an existing key", "Uniqueness of every child row"], 1),
  question("q9", "Which operator finds readers on both lists?", ["INTERSECT", "UNION ALL", "EXCEPT"], 0),
  question("q10", "How can a query return only readers with no loans?", ["Sort loans by date", "Count all readers", "Use NOT EXISTS with a correlated subquery"], 2),
  question("q11", "How can two copies of a title have separate loan histories?", ["Use the title as the loan key", "Give each copy its own key", "Store just the most recent loan"], 0),
  question("q12", "Which query groups loans for each reader?", ["GROUP BY reader_id", "ORDER BY reader_id", "LIMIT 1"], 0),
  question("q13", "Which SQL clause filters rows before grouping?", ["WHERE", "HAVING", "ORDER BY"], 0),
  question("q14", "Which key uniquely identifies a book copy in a lending library?", ["Book title", "Copy ID", "Author name"], 1),
  question("q15", "What does a LEFT JOIN preserve from the left table?", ["Only matching rows", "All left-table rows with nulls when unmatched", "Only unmatched rows"], 1),
  question("q16", "Why is a chapter-to-author relation often modeled with a junction table?", ["To avoid repeating chapter rows for each author", "To remove primary keys", "To make queries slower deliberately"], 0),
  question("q17", "Which SQL aggregate counts only non-null values?", ["SUM()", "COUNT(column_name)", "COUNT(*)"], 1),
  question("q18", "What should a query return for a reader with zero loans?", ["NULL loan count", "The reader with a 0 count using LEFT JOIN and COUNT", "No reader can be returned"], 1),
  question("q19", "Which constraint prevents a loan from referencing a missing book copy?", ["UNIQUE", "FOREIGN KEY", "DEFAULT"], 1),
  question("q20", "What is the goal of grouping rental records by category before counting?", ["To sort the table permanently", "To compute one aggregate row per category", "To delete duplicate readers"], 1),
];

function defaultMinutes(itemType: ItemType) {
  switch (itemType) {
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

function makeInsights(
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

function ensureBanglaInsights(item: SeedItem): LearningInsights {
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

function classItem(
  title: string,
  bullets: string[],
  lecture: SeedVideo,
  practicalConnection: string,
  outcome?: string,
  targetDurationMinutes = 120,
): SeedItem {
  return {
    itemType: "class",
    title,
    targetDurationMinutes,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection, outcome),
    videos: [lecture],
  };
}

function conceptualItem(
  title: string,
  bullets: string[],
  lecture: SeedVideo,
  practicalConnection: string,
): SeedItem {
  return {
    itemType: "conceptual_session",
    title,
    targetDurationMinutes: 60,
    topicBullets: bullets,
    learningInsights: makeInsights(title, bullets, practicalConnection),
    videos: [lecture],
  };
}

function rubric(criteria: string[]): RubricCriterion[] {
  const base = Math.floor(100 / criteria.length);
  const remainder = 100 - base * criteria.length;
  return criteria.map((criterion, index) => ({
    criterion,
    points: base + (index < remainder ? 1 : 0),
  }));
}

function assignmentItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "assignment",
    title,
    targetDurationMinutes: 30,
    instructionMarkdown: prompt,
    assignment: { type: "optional_assignment", prompt, rubric: rubric(criteria) },
  };
}

function projectItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "project",
    title,
    targetDurationMinutes: 90,
    instructionMarkdown: prompt,
    assignment: { type: "module_project", prompt, rubric: rubric(criteria) },
  };
}

function capstoneItem(title: string, prompt: string, criteria: string[]): SeedItem {
  return {
    itemType: "capstone",
    title,
    targetDurationMinutes: 120,
    instructionMarkdown: prompt,
    assignment: { type: "final_capstone", prompt, rubric: rubric(criteria) },
  };
}

function quizItem(title: string): SeedItem {
  return { itemType: "quiz", title, targetDurationMinutes: 15 };
}

function mockItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "mock_interview", title, targetDurationMinutes: 30, instructionMarkdown };
}

function instructionItem(title: string, instructionMarkdown: string): SeedItem {
  return { itemType: "instruction", title, targetDurationMinutes: 10, instructionMarkdown };
}

function buildQuestionBank(moduleTitle: string, topics: string[], language = "English") {
  const bangla = language.toLowerCase().includes("bangla") || language === "bn";
  const pool = [...new Set(topics.filter(Boolean))];
  const fallback = bangla
    ? [
        "এজ-কেস উপেক্ষা করা",
        "যাচাই ছাড়া কাজ করা",
        "একদিকীয় অনুমান করে ফেলা",
        "পরীক্ষা না করে পরিবর্তন করা",
        "স্পষ্ট ট্রেড-অফ না বোঝা",
      ]
    : [
        "Ignoring edge cases",
        "Skipping validation",
        "Hard-coding assumptions",
        "Untested changes",
        "Unclear trade-offs",
      ];
  let fillIndex = 0;
  while (pool.length < 4) {
    const option = fallback[fillIndex % fallback.length] ?? `Concept ${pool.length + 1}`;
    fillIndex += 1;
    if (!pool.includes(option)) pool.push(option);
  }

  return Array.from({ length: 20 }, (_, index) => {
    const correct = pool[index % pool.length];
    const distractors: string[] = [];
    for (let offset = 1; offset < pool.length && distractors.length < 3; offset += 1) {
      const option = pool[(index + offset) % pool.length];
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    let distractorIndex = 0;
    while (distractors.length < 3) {
      const option = fallback[distractorIndex % fallback.length];
      distractorIndex += 1;
      if (option !== correct && !distractors.includes(option)) distractors.push(option);
    }
    const correctIndex = index % 4;
    const options = [...distractors];
    options.splice(correctIndex, 0, correct);
    return question(
      `q${index + 1}`,
      bangla
        ? `${moduleTitle} এর মূল কার্যপ্রবাহের কোন ধারণাটি সঠিক?`
        : `Which concept is part of the core workflow of ${moduleTitle}?`,
      options,
      correctIndex,
    );
  });
}

const fdeCourse: SeedCourse = {
  code: "PL-FDE-201",
  slug: "forward-deployed-engineering",
  category: "Science",
  title: "Forward Deployed & AI-Native Engineering",
  summary: "An 11-milestone FDE bootcamp from AI-native development foundations to full-stack engineering, applied AI, client discovery, architecture and end-to-end solution delivery.",
  language: "English",
  totalHours: 88,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["monaco", "excalidraw", "fde_roleplay"],
  missions: [
    { title: "Milestone 0 · Foundation — Getting Ready to Build", trackKey: "shared" },
    { title: "Milestone 1 · Foundation — Software Engineering Fundamentals", trackKey: "shared" },
    { title: "Milestone 2 · Foundation — Programming Logic & Problem Solving", trackKey: "shared" },
    { title: "Milestone 3 · Foundation — Interactive Software Engineering", trackKey: "shared" },
    { title: "Milestone 4 · Foundation — AI-Native Engineering: Build Almost Anything", trackKey: "shared" },
    { title: "Milestone 5 · Core Track — Full-Cycle Feature Development", trackKey: "shared" },
    { title: "Milestone 6 · Core Track — Backend Engineering with Python & FastAPI", trackKey: "shared" },
    { title: "Milestone 7 · Core Track — Database Engineering & Security", trackKey: "shared" },
    { title: "Milestone 8 · Core Track — Applied AI Engineering & Integrations", trackKey: "shared" },
    { title: "Milestone 9 · Core Track — Business Discovery & Solution Architecture", trackKey: "shared" },
    { title: "Milestone 10 · Core Track — End-to-End Engineering & Solution Delivery", trackKey: "shared" },
  ],
  modules: [
    {
      title: "Getting Ready to Build",
      mission: "Milestone 0 · Foundation — Getting Ready to Build",
      learningObjectives: [
        "Adopt an engineering and FDE/GTM mindset for AI-native software delivery.",
        "Configure an AI-assisted development environment with Git/GitHub and publish a first live deployment.",
      ],
      items: [
        classItem(
          "Class 01: Engineering Mindset & The New Era of Software Development",
          [
            "Engineering mindset: ownership, curiosity & systems thinking",
            "The new era of AI-native software development",
            "From tutorial learning to shipping real products",
            "How AI changes planning, coding, review & deployment workflows",
            "Problem framing before tool selection",
            "Deliberate practice & debugging habits",
            "Portfolio thinking from week one",
            "Ethical & professional responsibility as an engineer",
          ],
          video.fdeFoundation,
          "AI-native engineers are valued for framing ambiguous problems and shipping verified outcomes instead of memorizing syntax.",
          "Adopt an ownership mindset and map how AI changes the modern software lifecycle.",
        ),
        classItem(
          "Class 02: FDE, GTM Engineering Mindset & AI-Native Development Environment",
          [
            "Forward Deployed Engineer (FDE) role & client-facing responsibilities",
            "GTM engineering mindset: revenue, workflows & customer outcomes",
            "Translating business pain into technical delivery",
            "AI-native development environment setup",
            "VS Code, browser DevTools & workspace organization",
            "AI coding assistant setup & safe context sharing",
            "Project folder structure & environment variables",
            "Documentation habits for client-ready work",
          ],
          video.fdeFoundation,
          "FDEs and GTM engineers sit closest to customers, turning ambiguous business workflows into shipped software.",
          "Configure an AI-native workspace and explain the FDE/GTM delivery mindset.",
        ),
        classItem(
          "Class 03: AI Coding Agent Fundamentals, Developer Tools, Git/GitHub & First Deployment",
          [
            "AI coding agent fundamentals: chat, edit & terminal modes",
            "Developer tools & terminal essentials",
            "Git & GitHub version control fundamentals",
            "Branching, commits, remotes & pull requests",
            "Web & client-server fundamentals",
            "Build week & first live deployment workflow",
            "Environment setup, build checks & troubleshooting",
            "Publishing a first public URL with documentation",
          ],
          video.fdeFoundation,
          "Every feature moves through an AI-assisted editor, terminal, Git history and deployment pipeline.",
          "Use an AI coding agent, Git/GitHub and deployment tooling to publish a first live page.",
        ),
        assignmentItem(
          "Assignment 01: AI-Native Dev Setup, Git/GitHub Branching & First Live Deployment",
          "Configure an AI-native development environment, initialize a Git repository with a feature branch and pull request workflow, and deploy a small landing page to a live URL. Document tools, branch history, screenshots and deployment URL.",
          ["AI-native environment setup and documentation", "Git branching, commit history and pull request hygiene", "Live deployment accessibility and build health", "Clear README and evidence of verification"],
        ),
      ],
    },
    {
      title: "Software Engineering Fundamentals",
      mission: "Milestone 1 · Foundation — Software Engineering Fundamentals",
      learningObjectives: [
        "Build semantic, accessible interfaces with responsive layouts and Tailwind CSS.",
        "Use Git/GitHub workflows and AI as a debugging companion while shipping a design system.",
      ],
      items: [
        classItem(
          "Class 04: Core Software Fundamentals & Software Interface Structure",
          [
            "How the web works: HTML, CSS & JavaScript roles",
            "Semantic HTML & document structure",
            "Core software fundamentals: inputs, state & outputs",
            "Software interface structure & styling basics",
            "Accessibility foundations & semantic landmarks",
            "DevTools inspection & browser debugging",
            "Separating structure, style & behavior",
            "Reading documentation & building from specs",
          ],
          video.fdeFoundation,
          "Clear structure and accessibility make every later UI framework easier to learn and debug.",
          "Structure a semantic, accessible web interface and inspect it in browser DevTools.",
        ),
        classItem(
          "Class 05: Interface Design, Responsive Layouts, Flexbox/Grid & Tailwind CSS",
          [
            "Interface design principles & visual hierarchy",
            "Interface design & responsive layouts",
            "CSS box model, spacing & typography",
            "Flexbox layout patterns",
            "CSS Grid & advanced layouts",
            "Utility-first styling with Tailwind CSS",
            "Design tokens, color systems & component consistency",
            "Testing layouts across breakpoints",
          ],
          video.fdeFoundation,
          "Responsive layout systems and utility-first styling are daily tools for product-facing engineers.",
          "Build responsive Flexbox/Grid layouts and reusable Tailwind component styles.",
        ),
        classItem(
          "Class 06: Git/GitHub Workflow, AI Learning Companion & Practical Project Prep",
          [
            "Git & GitHub workflow: feature branches, reviews & pull requests",
            "Commit hygiene & meaningful change history",
            "AI as a learning & debugging companion",
            "Prompting AI to explain errors instead of copying blindly",
            "Code review checklists for HTML/CSS projects",
            "Practical project planning & acceptance criteria",
            "Static site deployment & custom domain basics",
            "Project documentation & README structure",
          ],
          video.fdeFoundation,
          "Teams ship faster when every change has a clear branch, review trail and learning loop.",
          "Use GitHub flow and AI explanations to debug and deliver a documented landing project.",
        ),
        assignmentItem(
          "Assignment 02: Multi-Breakpoint Flexbox/Grid & Tailwind Component Kit",
          "Build a responsive Tailwind component kit with navigation, hero, feature grid, pricing cards and footer across mobile, tablet and desktop breakpoints. Submit repository, deployed URL and a short responsive audit.",
          ["Responsive behavior across breakpoints", "Flexbox/Grid and Tailwind craftsmanship", "Accessibility and semantic structure", "Documentation and visual evidence"],
        ),
        projectItem(
          "Project 01: Production Landing & Design System",
          "Deliver a production-ready landing page and reusable design-system tokens/components deployed live. Include accessibility checks, performance basics, README and design rationale.",
          ["Visual design system and consistency", "Responsive and accessible implementation", "Production deployment and performance", "Documentation and design rationale"],
        ),
      ],
    },
    {
      title: "Programming Logic & Problem Solving",
      mission: "Milestone 2 · Foundation — Programming Logic & Problem Solving",
      learningObjectives: [
        "Apply JavaScript fundamentals, data structures, closures and async programming.",
        "Integrate REST APIs with DOM interactions and debug independently.",
      ],
      items: [
        classItem(
          "Class 07: JavaScript Fundamentals, Data Types, Variables, Operators, Conditionals & Loops",
          [
            "JavaScript execution model & browser runtime",
            "Data types, variables & operators",
            "Type coercion, equality & truthiness",
            "Conditionals: if/else, switch & ternaries",
            "Loops: for, while, for...of & for...in",
            "Functions, parameters & return values",
            "DevTools console & breakpoint debugging",
            "Small logic exercises & edge-case tests",
          ],
          video.fdeFoundation,
          "Every JavaScript feature is built from control flow, data types and predictable debugging habits.",
          "Write and debug JavaScript logic using conditionals, loops, functions and DevTools.",
        ),
        classItem(
          "Class 08: Arrays, Objects, Functions, String Manipulation, Scope & Closures",
          [
            "Arrays, iteration methods & immutability patterns",
            "Objects, nested data & destructuring",
            "Functions, callbacks & higher-order functions",
            "String manipulation & template literals",
            "Scope, hoisting & lexical environments",
            "Closures & encapsulated state",
            "JSON parsing & data transformation",
            "Error handling with try/catch & validation",
          ],
          video.fdeFoundation,
          "Real app data lives in arrays, objects and transformed strings; closures power reusable stateful logic.",
          "Transform structured data with array/object/string methods and closures.",
        ),
        classItem(
          "Class 09: Modern JS, Asynchronous Programming, DOM Manipulation, API Integration & AI-Assisted Apps",
          [
            "Modern JavaScript: modules, spread/rest & optional chaining",
            "Asynchronous programming: callbacks, promises & async/await",
            "Fetch API, HTTP status handling & error states",
            "DOM manipulation, events & rendering",
            "AI-assisted visual application building",
            "DOM manipulation & API integration",
            "Independent debugging & logical thinking",
            "Problem solving & assignment delivery workflow",
          ],
          video.fdeFoundation,
          "Interactive applications require predictable async state, DOM rendering and API error handling.",
          "Build an async JavaScript application that fetches REST data and renders interactive DOM state.",
        ),
        assignmentItem(
          "Assignment 03: Async JS State Engine, DOM Controller & Live REST API Fetcher",
          "Build a vanilla JavaScript app with a small async state engine, DOM controller, loading/error states and live REST API fetching with filtering. Submit repo, deployed URL and edge-case test notes.",
          ["Async state and race-condition handling", "DOM rendering and event correctness", "REST API integration and error states", "Clean modular structure and tests"],
        ),
        quizItem("Milestone 2 90% Quiz Gate"),
      ],
    },
    {
      title: "Interactive Software Engineering",
      mission: "Milestone 3 · Foundation — Interactive Software Engineering",
      learningObjectives: [
        "Use TypeScript safely with generics, runtime validation and AI-assisted type debugging.",
        "Build and deploy interactive React applications with forms, state and REST data flow.",
      ],
      items: [
        classItem(
          "Class 10: TypeScript Fundamentals, Type Safety, Error Resolution & TypeScript with AI",
          [
            "TypeScript setup, tsconfig & compilation",
            "Primitive, array, object, union & tuple types",
            "Interfaces, type aliases & generics",
            "Type narrowing & strict null checks",
            "Type safety & type error resolution",
            "TypeScript with AI: explaining and fixing type errors",
            "Zod validation at runtime boundaries",
            "Reusable generic utilities",
          ],
          video.fdeFoundation,
          "TypeScript catches integration bugs before runtime and makes AI-assisted refactoring far safer.",
          "Write strict TypeScript utilities and resolve type errors systematically with AI support.",
        ),
        classItem(
          "Class 11: Component-Based Development with React, Event Handling & Interactive Forms",
          [
            "Component-based development with React",
            "JSX, props & component composition",
            "Event handling & controlled forms",
            "Validation, error states & user feedback",
            "State management: useState, useReducer & lifting state",
            "Context & shared application state",
            "Data fetching, loading & error states",
            "AI-assisted component development workflow",
          ],
          video.fdeFoundation,
          "React components map directly to product interfaces, forms and interactive workflows.",
          "Build reusable React components with controlled forms and predictable state.",
        ),
        classItem(
          "Class 12: REST API Integration, Data Flow, AI-Assisted Components, Project & Deployment",
          [
            "REST API integration & typed data flow",
            "Data fetching patterns, caching & retries",
            "API error handling, loading UX & empty states",
            "Interactive software project architecture",
            "AI-assisted component development & refactoring",
            "Frontend testing & manual acceptance checks",
            "Application deployment to Vercel/Netlify",
            "Environment variables, builds & production checks",
          ],
          video.fdeFoundation,
          "Typed data flow from APIs into React components is the backbone of every SaaS frontend.",
          "Integrate REST APIs into a type-safe React app and deploy it with production checks.",
        ),
        assignmentItem(
          "Assignment 04: Strict TypeScript Generic Utilities, Zod Validation & Interactive React Forms",
          "Create strict TypeScript generic utilities, Zod schemas for runtime boundaries and a multi-step React form with validation, error states and submission feedback. Include type tests and component tests.",
          ["Strict TypeScript and generic utility design", "Zod schema validation and error mapping", "Interactive form UX and accessibility", "Tests and typecheck evidence"],
        ),
        projectItem(
          "Project 02: Deployed Type-Safe React App",
          "Build and deploy a type-safe React application with multiple routes/views, REST API integration, interactive forms, error/loading states and responsive UI. Submit repository, deployed URL and architecture notes.",
          ["Type-safe React architecture", "API integration and state handling", "UI quality and responsiveness", "Deployment and documentation"],
        ),
      ],
    },
    {
      title: "AI-Native Engineering: Build Almost Anything",
      mission: "Milestone 4 · Foundation — AI-Native Engineering: Build Almost Anything",
      learningObjectives: [
        "Run agentic development with repository context, specifications and task-sized prompts.",
        "Evaluate AI plans, review changes, recover from mistakes and manage handovers.",
      ],
      items: [
        classItem(
          "Class 13: Agentic Development Environment & Context Management",
          [
            "Agentic development environment & editor workflows",
            "Context management & repository instructions",
            "Writing AGENTS.md / project context packs",
            "Repository maps, conventions & guardrails",
            "Scoped file access & safe agent permissions",
            "Plan mode vs controlled execution mode",
            "Context window budgeting & iterative summaries",
            "Auditing agent changes with git diff",
          ],
          video.fdeAi,
          "AI agents produce reliable work only when repository context, conventions and permission boundaries are explicit.",
          "Create a strong repository context pack and operate an agentic development loop safely.",
        ),
        classItem(
          "Class 14: Specification-Driven Development, Requirements & Task-Sized Prompting",
          [
            "Specification-driven development workflow",
            "Requirements & technical planning",
            "Turning business requirements into testable specs",
            "Task-sized prompting & feature decomposition",
            "Acceptance criteria & verification steps",
            "Prompt templates for planning, coding & review",
            "AI plan evaluation & risk reviews",
            "Controlled execution with checkpoints",
          ],
          video.fdeAi,
          "Spec-driven prompting prevents agents from inventing scope and keeps each task reviewable.",
          "Write a testable specification and break it into task-sized prompts with acceptance criteria.",
        ),
        classItem(
          "Class 15: AI Plan Evaluation, Feature Development, Code Review, Recovery & Handover",
          [
            "AI plan evaluation & risk review",
            "AI-assisted feature development loops",
            "Code review & recovery when agent changes go wrong",
            "Git diff inspection, rollback & bisecting",
            "Engineering judgment & decision-making",
            "Trade-offs: speed, maintainability & cost",
            "Change requests & scope control",
            "Project handover documentation & client communication",
          ],
          video.fdeAi,
          "Senior engineers use AI for speed without giving up review discipline, rollback plans or architectural judgment.",
          "Review AI-generated changes, recover safely from regressions and hand over a project cleanly.",
        ),
        assignmentItem(
          "Assignment 05: Spec-Driven Agentic Build: `AGENTS.md` Context Pack, Task-Sized Prompts & Code Review Recovery Audit",
          "Create an AGENTS.md context pack, a feature specification, a sequence of task-sized prompts and an audit log of AI-assisted changes including one deliberately recovered regression. Submit artifacts, git history and reflection.",
          ["Repository context and guardrail quality", "Specification and task decomposition", "Controlled execution and verification evidence", "Code review recovery and engineering judgment"],
        ),
        quizItem("Foundation 90% Quiz Gate"),
      ],
    },
    {
      title: "Full-Cycle Feature Development",
      mission: "Milestone 5 · Core Track — Full-Cycle Feature Development",
      learningObjectives: [
        "Build full-stack Next.js applications with routing, server/client rendering and data fetching.",
        "Integrate shadcn/ui and BetterAuth OAuth with protected routes and profile management.",
      ],
      items: [
        classItem(
          "Class 16: Next.js Architecture, Routing, Rendering & Data Fetching",
          [
            "Next.js architecture & App Router routing",
            "Layouts, pages, loading & error boundaries",
            "Rendering & data fetching: SSR, SSG, CSR & streaming",
            "Client-side & server-side rendering decisions",
            "Server components vs client components",
            "Route handlers, server actions & caching",
            "Dynamic routes, metadata & SEO",
            "Performance and bundle fundamentals",
          ],
          video.fdeFoundation,
          "Next.js App Router is the default production framework for modern full-stack SaaS products.",
          "Design Next.js routes and choose the right rendering and data-fetching strategy per page.",
        ),
        classItem(
          "Class 17: UI Integration, shadcn/ui, Authentication & BetterAuth OAuth",
          [
            "UI integration with Tailwind & shared components",
            "Component integration with shadcn/ui",
            "Authentication & security fundamentals",
            "BetterAuth/OAuth & session management",
            "Session cookies, middleware & protected layouts",
            "Profile management & account settings",
            "Route protection & role-based access",
            "OAuth environment configuration & troubleshooting",
          ],
          video.fdeFoundation,
          "Product features only ship when UI, identity, sessions and route protection work together.",
          "Integrate shadcn/ui and BetterAuth OAuth with session-aware protected routes.",
        ),
        classItem(
          "Class 18: Specification-to-Deployment Workflow & Full-Cycle Development Project",
          [
            "Specification-to-deployment workflow for SaaS features",
            "End-to-end feature slicing with AI agents",
            "Database, API & UI integration planning",
            "Testing, code review & acceptance evidence",
            "Deployment, environment variables & domains",
            "Monitoring errors & collecting feedback",
            "Full-cycle development project delivery",
            "Demo narrative & technical walkthrough",
          ],
          video.fdeFoundation,
          "FDEs own features from written specification through deployment, verification and demo.",
          "Deliver a complete authenticated feature cycle from specification to live deployment.",
        ),
        assignmentItem(
          "Assignment 06: Next.js App Router, `shadcn/ui` & BetterAuth OAuth Protected Routes",
          "Build a Next.js App Router module using shadcn/ui components and BetterAuth OAuth with session-aware protected routes and a profile page. Include route protection tests, screenshots and deployment notes.",
          ["App Router route and rendering architecture", "shadcn/ui integration and UI quality", "BetterAuth OAuth, sessions and route protection", "Tests, documentation and deployment evidence"],
        ),
        projectItem(
          "Project 03: Full-Cycle Authenticated SaaS Web App",
          "Deliver an authenticated SaaS web application with Next.js App Router, shadcn/ui, BetterAuth OAuth, protected dashboards, CRUD data flow and live deployment. Submit repository, demo URL and architecture notes.",
          ["Authentication, authorization and session handling", "Full-stack Next.js feature architecture", "UI/UX quality and error states", "Deployment, testing and documentation"],
        ),
      ],
    },
    {
      title: "Backend Engineering with Python & FastAPI",
      mission: "Milestone 6 · Core Track — Backend Engineering with Python & FastAPI",
      learningObjectives: [
        "Write maintainable Python with data structures, modules, exceptions and virtual environments.",
        "Build validated FastAPI REST APIs with Pydantic and automated tests.",
      ],
      items: [
        classItem(
          "Class 19: Python Programming, Data Structures, Control Flow & Functions",
          [
            "Python programming fundamentals & execution model",
            "Python data structures: lists, tuples, dicts & sets",
            "Control flow, loops & comprehensions",
            "Functions, arguments, return values & docstrings",
            "Modules, imports & package organization",
            "String processing & file I/O",
            "Exception handling fundamentals",
            "Readable, idiomatic Python style",
          ],
          video.fdeBackend,
          "Python is the fastest path from business logic to production backend services and AI workflows.",
          "Write modular Python programs using core data structures, control flow and functions.",
        ),
        classItem(
          "Class 20: Functions, Modules, Exception Handling, Data Processing & Virtual Environments",
          [
            "Functions & reusable modules",
            "Exception handling & defensive error processing",
            "Data processing with csv, json & datetime",
            "Packages & virtual environments",
            "Dependency pinning and requirements files",
            "Type hints, linting & formatting",
            "Unit testing with pytest",
            "Logging and debugging backend code",
          ],
          video.fdeBackend,
          "Reproducible environments and defensive error handling keep backend services reliable across machines.",
          "Organize Python packages, process data safely and test modules with pytest.",
        ),
        classItem(
          "Class 21: FastAPI, REST API Design, Pydantic Validation & CRUD Testing",
          [
            "FastAPI & REST APIs fundamentals",
            "API endpoint design & HTTP methods/status codes",
            "Path, query & body parameter handling",
            "Pydantic & data validation",
            "Backend configuration & environment variables",
            "CRUD operations & error responses",
            "API testing with pytest & TestClient",
            "OpenAPI docs & deployment readiness",
          ],
          video.fdeBackend,
          "FastAPI plus Pydantic gives typed, documented APIs that frontend and AI agents can integrate with reliably.",
          "Build a validated FastAPI CRUD service with tests and OpenAPI documentation.",
        ),
        assignmentItem(
          "Assignment 07: Validated FastAPI CRUD Microservice, Pydantic v2 Schemas & Pytest Suite",
          "Build a FastAPI CRUD microservice with Pydantic v2 request/response schemas, dependency configuration, structured errors and pytest coverage for success and failure paths. Submit repo, OpenAPI docs and test report.",
          ["Endpoint design and HTTP semantics", "Pydantic v2 validation and error contracts", "CRUD correctness and persistence", "Pytest coverage and documentation"],
        ),
      ],
    },
    {
      title: "Database Engineering & Security",
      mission: "Milestone 7 · Core Track — Database Engineering & Security",
      learningObjectives: [
        "Design normalized relational schemas and write advanced SQL analytics.",
        "Integrate PostgreSQL/Supabase with JWT RBAC and deploy through CI/CD pipelines.",
      ],
      items: [
        classItem(
          "Class 22: SQL, Relational Database Design, Normalization & Advanced Queries",
          [
            "SQL & relational database design",
            "Primary keys, foreign keys & constraints",
            "Database relationships & normalization to 3NF",
            "Advanced SQL queries: joins & aggregations",
            "Subqueries, CTEs & window functions",
            "Indexes & query performance",
            "Migrations & schema evolution",
            "Data integrity and transaction fundamentals",
          ],
          video.fdeBackend,
          "Correct relational modeling prevents duplicated data and slow analytics queries as products grow.",
          "Design a normalized relational schema and query it with joins, CTEs and aggregations.",
        ),
        classItem(
          "Class 23: PostgreSQL, Supabase, API Security, JWT, Auth/RBAC & Transactions",
          [
            "PostgreSQL integration from applications",
            "Cloud database integration with Supabase",
            "API security & JWT authentication",
            "Authentication, authorization & access control",
            "Role-based access control (RBAC) patterns",
            "Secure database operations & parameterized queries",
            "Transactions & rollback fundamentals",
            "Secrets management and audit logging",
          ],
          video.fdeBackend,
          "Production data layers combine PostgreSQL/Supabase, JWT verification and least-privilege access control.",
          "Integrate PostgreSQL/Supabase with JWT authentication, RBAC checks and safe transactions.",
        ),
        classItem(
          "Class 24: CI/CD Pipeline Fundamentals & Backend Deployment",
          [
            "CI/CD pipeline fundamentals",
            "GitHub Actions workflows, secrets & environments",
            "Automated tests, linting & type checks",
            "Build artifacts & deployment gates",
            "Backend deployment & environment configuration",
            "Database migration steps in deployments",
            "Health checks, rollbacks & observability",
            "Release documentation and monitoring",
          ],
          video.fdeBackend,
          "Automated pipelines catch regressions before deployment and make releases repeatable.",
          "Create a GitHub Actions CI/CD pipeline that tests and deploys a backend service safely.",
        ),
        assignmentItem(
          "Assignment 08: Normalized 3NF PostgreSQL/Supabase Schema & Complex SQL Analytics",
          "Design and implement a 3NF PostgreSQL/Supabase schema with relationships, constraints, indexes and seed data. Deliver complex analytics queries using joins, CTEs and aggregations plus query plans.",
          ["3NF schema and relationship correctness", "Constraints, indexes and data integrity", "Analytics query correctness and performance", "Migration and documentation quality"],
        ),
        assignmentItem(
          "Assignment 09: JWT RBAC Security & GitHub Actions CI/CD Pipeline",
          "Secure an API with JWT authentication, RBAC middleware, parameterized database operations and ownership checks, then create a GitHub Actions pipeline running tests/lint/build with deployment gating.",
          ["JWT verification and session security", "RBAC and ownership authorization checks", "Secure database access and secret handling", "CI/CD pipeline quality and reproducibility"],
        ),
        quizItem("Backend 90% Quiz Gate"),
      ],
    },
    {
      title: "Applied AI Engineering & Integrations",
      mission: "Milestone 8 · Core Track — Applied AI Engineering & Integrations",
      learningObjectives: [
        "Build structured LLM features with evaluation, guardrails and cost-aware model selection.",
        "Implement RAG with pgvector, tool calling and n8n webhook automation.",
      ],
      items: [
        classItem(
          "Class 25: LLMs, AI APIs, Model Selection, Context Engineering & Structured Outputs",
          [
            "LLMs & AI APIs fundamentals",
            "AI model selection & cost-performance trade-offs",
            "Context engineering & prompt architecture",
            "Structured AI outputs with schemas",
            "Token budgets, latency & reliability",
            "Streaming UX & fallback handling",
            "Prompt versioning & regression tests",
            "Safety boundaries & refusal behavior",
          ],
          video.fdeAi,
          "AI features are engineered around structured outputs, evaluation and cost/latency constraints—not ad-hoc prompts.",
          "Integrate an LLM API with structured outputs, fallback handling and cost-aware model selection.",
        ),
        classItem(
          "Class 26: AI Feature Engineering, RAG/Embeddings, Semantic Search & Function Calling",
          [
            "AI feature engineering for user workflows",
            "RAG, embeddings & semantic search",
            "Chunking, metadata & ingestion pipelines",
            "Vector storage with pgvector",
            "Retrieval evaluation & grounded citations",
            "AI tool & function calling schemas",
            "Multi-step workflow orchestration",
            "Hallucination checks and source attribution",
          ],
          video.fdeAi,
          "Grounding models in real data with retrieval and tools is what makes AI features trustworthy in production.",
          "Build a grounded RAG pipeline and expose safe tool calling for multi-step AI features.",
        ),
        classItem(
          "Class 27: AI Evaluation, Guardrails, Third-Party APIs, Webhooks & n8n Automation",
          [
            "AI evaluation, golden datasets & LLM-as-a-Judge",
            "AI guardrails, prompt-injection defense & PII handling",
            "Third-party APIs & authentication patterns",
            "Webhook integrations & event-driven workflows",
            "Workflow automation with n8n",
            "Idempotency, retries & queueing",
            "Monitoring AI cost, latency & failures",
            "AI-powered full-stack project integration",
          ],
          video.fdeAi,
          "Reliable AI products combine evals, guardrails, external APIs and automation workflows into one system.",
          "Wrap AI features with evaluation, guardrails and n8n/API integrations ready for production.",
        ),
        assignmentItem(
          "Assignment 10: Structured LLM Extraction, Semantic RAG `pgvector` & Retrieval Eval Suite",
          "Build a structured extraction endpoint plus a pgvector-backed semantic RAG pipeline with citations, refusal behavior and a golden retrieval evaluation suite. Report retrieval and faithfulness metrics.",
          ["Structured output schema and validation", "Embedding, chunking and pgvector retrieval quality", "Grounded citations and refusal handling", "Evaluation dataset, metrics and iteration notes"],
        ),
        assignmentItem(
          "Assignment 11: Multi-Tool Function Calling & n8n Webhook Automation",
          "Implement a multi-tool function-calling flow with strict schemas and validation, wire it to an n8n workflow through authenticated webhooks, and document retries/idempotency and failure paths.",
          ["Tool schema design and argument validation", "Multi-tool orchestration and permissions", "n8n webhook integration and authentication", "Idempotency, retries and failure testing"],
        ),
        projectItem(
          "Project 04: AI-Powered Full-Stack Product",
          "Deliver an AI-powered full-stack product combining Next.js, a backend API, database, structured LLM features, RAG or tool calling, evaluations, guardrails and deployed URL. Submit repo, demo and architecture/eval notes.",
          ["End-to-end AI product architecture", "Structured AI features and grounding", "Evaluation, guardrails and cost handling", "Deployment, UX and documentation"],
        ),
      ],
    },
    {
      title: "Business Discovery & Solution Architecture",
      mission: "Milestone 9 · Core Track — Business Discovery & Solution Architecture",
      learningObjectives: [
        "Understand customer businesses, stakeholders and root-cause process bottlenecks.",
        "Run discovery, write requirements and scope an MVP architecture proposal.",
      ],
      items: [
        classItem(
          "Class 28: Business & Customer Understanding, Business Models & Process Mapping",
          [
            "Business & customer understanding",
            "Business models, revenue drivers & cost structures",
            "Stakeholder analysis & power/interest mapping",
            "Business process mapping & bottleneck discovery",
            "Root-cause analysis with 5 Whys & fishbone",
            "KPIs, metrics & success definition",
            "Customer interviews & pain-point capture",
            "Documenting business context for engineers",
          ],
          video.fdeDelivery,
          "FDEs who understand the business can propose the right technical solution instead of building the wrong app.",
          "Map a customer workflow, stakeholders, business model and root causes before designing software.",
        ),
        classItem(
          "Class 29: Discovery Calls, Requirements Engineering, Scoping & Solution Architecture",
          [
            "Running effective discovery calls",
            "Requirements engineering: functional & non-functional",
            "User stories, acceptance criteria & constraints",
            "Solution scoping & architecture options",
            "Trade-off analysis & technical feasibility",
            "Security, compliance & data-handling requirements",
            "Architecture diagrams with Excalidraw",
            "Effort estimation & communication plan",
          ],
          video.fdeDelivery,
          "Discovery calls and crisp requirements prevent expensive rework during implementation.",
          "Run a discovery call and translate notes into prioritised requirements and an architecture sketch.",
        ),
        classItem(
          "Class 30: MVP Planning, SDLC, Proposals, Prototyping, Demos & Client Communication",
          [
            "MVP planning, feasibility & feature prioritization",
            "Modern SDLC & solution proposal writing",
            "Prototyping & fast feedback loops",
            "Demo storytelling & stakeholder walkthroughs",
            "Client communication & expectation management",
            "Scope changes, risks & change-request handling",
            "Documenting decisions & handover expectations",
            "Presentation & architecture defense skills",
          ],
          video.fdeDelivery,
          "Clear proposals, scoped MVPs and strong client communication keep delivery aligned with business value.",
          "Write a scoped solution proposal and run a strong prototype demo with stakeholders.",
        ),
        assignmentItem(
          "Assignment 12: Customer Discovery Synthesis, Bottleneck Process Map & Scoped MVP Architecture Proposal",
          "Prepare a complete discovery package for a realistic client: interview synthesis, stakeholder map, bottleneck/process map, root-cause analysis, prioritized requirements, MVP scope and an architecture proposal with trade-offs.",
          ["Customer synthesis and stakeholder mapping", "Process map, bottleneck and root-cause analysis", "Requirements and MVP prioritization", "Architecture proposal and feasibility trade-offs"],
        ),
      ],
    },
    {
      title: "End-to-End Engineering & Solution Delivery",
      mission: "Milestone 10 · Core Track — End-to-End Engineering & Solution Delivery",
      learningObjectives: [
        "Plan, build, test and secure a real-world client solution with AI-assisted engineering.",
        "Handle change requests, monitor production readiness and deliver a polished handover.",
      ],
      items: [
        classItem(
          "Class 31: Real-World Project Brief, Technical Architecture & AI Agent Setup",
          [
            "Real-world project brief analysis & constraints",
            "Technical architecture & engineering decision-making",
            "Data model, API contracts & system boundaries",
            "Project planning, milestones & risk register",
            "AI agent setup & AGENTS.md context pack",
            "Task breakdown & agent delegation plan",
            "Environment, secrets & deployment planning",
            "Definition of done & acceptance testing plan",
          ],
          video.fdeDelivery,
          "Strong upfront architecture and agent context setup reduce implementation risk on client engagements.",
          "Turn a client brief into an architecture decision record, project plan and AI task breakdown.",
        ),
        classItem(
          "Class 32: End-to-End Product Development, AI Features, Integrations & Change Requests",
          [
            "End-to-end product development execution",
            "AI features & third-party integrations",
            "Feedback loops & client demos",
            "Feedback & change-request triage",
            "n8n and webhook automation integration",
            "Branching, commits & PR review discipline",
            "Managing scope, timelines & blockers",
            "Iterative delivery with verification evidence",
          ],
          video.fdeDelivery,
          "FDEs ship iteratively while triaging client feedback and keeping every integration verified.",
          "Execute an end-to-end build with AI features, integrations and disciplined change-request handling.",
        ),
        classItem(
          "Class 33: Testing, Code Review, QA, Production Readiness, Monitoring & Client Handover",
          [
            "Software testing: unit, integration & end-to-end",
            "Code review & static analysis checks",
            "Quality assurance & engineering ownership",
            "Production readiness, security & monitoring fundamentals",
            "Logging, alerting & error tracking",
            "Performance and backup review",
            "Deployment, documentation & client handover",
            "Final demo, architecture defense & next steps",
          ],
          video.fdeDelivery,
          "Production readiness, monitoring and clean documentation turn a build into a maintainable client solution.",
          "Harden, document and hand over a production system with monitoring and clear runbooks.",
        ),
        assignmentItem(
          "Assignment 13: Automated Integration Testing, Security Hardening & Monitoring Audit",
          "Add integration/e2e tests, security headers/input hardening, dependency checks, structured logging and monitoring/alerting to a project. Submit test reports, security checklist and monitoring evidence.",
          ["Integration and end-to-end test coverage", "Security hardening and dependency audit", "Logging, monitoring and alerting setup", "Verification reports and documentation"],
        ),
        assignmentItem(
          "Assignment 14: Client Change-Request Iteration & Handover Runbook",
          "Handle a realistic client change request through triage, impact assessment, implementation, regression testing and updated documentation. Deliver a handover runbook covering deployment, incidents and support.",
          ["Change-request triage and impact analysis", "Scoped implementation and regression testing", "Client communication and demo evidence", "Handover runbook completeness"],
        ),
        quizItem("Core 90% Quiz Gate"),
        capstoneItem(
          "Final Capstone: End-to-End Client Solution Delivery",
          "Deliver a complete client solution from discovery to production: requirements and architecture docs, full-stack app with AI features and integrations, tests, security hardening, monitoring, deployment, change-request iteration and a polished handover package. Submit repository, live demo, architecture diagrams and evaluation evidence.",
          ["Discovery, requirements and solution architecture", "End-to-end full-stack and AI implementation", "Testing, security and production readiness", "Deployment, documentation and handover quality", "Client demo and architecture defense"],
        ),
        mockItem(
          "Professor Tou Client Discovery & Technical Architecture Mock Defense",
          "Defend your capstone in a live mock defense with Professor Tou: simulate client discovery questions, explain architecture trade-offs, data/security choices, AI evaluation, deployment readiness and change-request handling.",
        ),
      ],
    },
  ],
};

const cybModulesPart1: SeedModule[] = [
  {
    title: "Cyber Basics, Law and Lab Setup",
    mission: "Milestone 01 — Cyber Basics, Law and Lab Setup",
    learningObjectives: [
      "Understand threat actors, security roles, cyber law and ethical rules of engagement.",
      "Build an isolated virtual security lab and produce a threat-modeling brief.",
    ],
    items: [
      classItem(
        "Class 01: Threats, Roles and Law",
        [
          "Threat actors, attack surfaces & the CIA triad",
          "Security roles: SOC, pentest, GRC, cloud & AppSec",
          "Attack lifecycle and kill-chain fundamentals",
          "Cyber law, privacy obligations & ethical boundaries",
          "Rules of engagement & authorization scope",
          "Responsible disclosure & evidence handling",
          "Security lab safety and isolation principles",
        ],
        video.cybFundamentals,
        "Every authorized security assessment starts with clear legal scope, ethics and understanding of adversaries.",
        "Explain core threat concepts, security roles, cyber law and authorized engagement boundaries.",
      ),
      classItem(
        "Class 02: Lab Setup and AI Basics",
        [
          "Hypervisors, virtual machines & snapshots",
          "Kali Linux, Ubuntu Server and Windows VM setup",
          "Isolated host-only/NAT lab networks",
          "Safe AI assistant use for security learning",
          "Documentation, note-taking & lab inventory",
          "Threat modeling basics for lab targets",
          "Ethical guardrails for offensive tooling",
        ],
        video.cybFundamentals,
        "A reproducible isolated lab lets you practice offensive and defensive techniques safely without touching real systems.",
        "Provision a virtualized security lab and write a scoped rules-of-engagement and threat-modeling brief.",
      ),
      assignmentItem(
        "Assignment 01: Virtualized Security Lab Setup, Rules of Engagement & Threat Modeling Brief",
        "Build an isolated virtual lab with at least two attacker/target VMs and snapshots, then write a rules-of-engagement document and threat-modeling brief for a sample organization. Submit topology diagram, configuration notes and screenshots.",
        ["Isolated lab topology and snapshots", "Rules of engagement and authorization scope", "Threat model assets, actors and attack paths", "Clear documentation and safety controls"],
      ),
    ],
  },
  {
    title: "Linux and Networking",
    mission: "Milestone 02 — Linux and Networking",
    learningObjectives: [
      "Operate Linux and Windows CLIs for security administration and forensics.",
      "Analyze IP, DNS, TCP/UDP and TLS traffic with Wireshark.",
    ],
    items: [
      classItem(
        "Class 03: Linux Basics",
        [
          "Linux filesystem hierarchy & navigation",
          "Users, groups & file permissions (chmod/chown)",
          "Processes, services & systemd basics",
          "Package management & software inventories",
          "SSH configuration and key-based login",
          "Log locations and basic system hardening",
          "Command-line productivity and safe administration",
        ],
        video.cybFundamentals,
        "Linux powers most servers, cloud workloads and security tools; command-line fluency is non-negotiable.",
        "Navigate, secure and administer a Linux system using core CLI tools and permissions.",
      ),
      classItem(
        "Class 04: Text Tools and Windows CLI",
        [
          "grep, cut, sort, uniq & tr pipelines",
          "awk and sed for log extraction",
          "Regular expressions for security patterns",
          "Windows CMD and PowerShell fundamentals",
          "Windows services, users and event logs",
          "PowerShell scripting for inventory checks",
          "Windows CLI hardening and audit basics",
        ],
        video.cybFundamentals,
        "Analysts parse gigabytes of logs with text pipelines and audit Windows hosts via native CLI tooling.",
        "Process security logs with Bash text tools and audit Windows configuration from PowerShell/CMD.",
      ),
      assignmentItem(
        "Assignment 02: Linux Permissions, Bash Text-Processing Forensics & Windows CLI Hardening Lab",
        "Harden a Linux host's permissions and users, extract indicators from sample logs using grep/awk/sed pipelines, and audit a Windows host with PowerShell/CMD. Submit command history, findings and hardening checklist.",
        ["Linux users, permissions and least privilege", "Bash text-processing evidence extraction", "Windows CLI audit and hardening steps", "Clear findings and reproducible commands"],
      ),
      classItem(
        "Class 05: Networking Models, IP and DNS",
        [
          "OSI and TCP/IP networking models",
          "IPv4/IPv6 addressing, subnetting & CIDR",
          "Ports, protocols and common services",
          "Routing, gateways and NAT basics",
          "DNS resolution, record types & zones",
          "ARP, MAC addresses and local network discovery",
          "Network troubleshooting with ping, traceroute & ss",
        ],
        video.cybFundamentals,
        "Accurate subnetting and DNS understanding are required to map networks and spot misconfigurations.",
        "Calculate subnets, trace DNS resolution and explain packet flow across a network.",
      ),
      classItem(
        "Class 06: HTTP, TLS and Packets",
        [
          "HTTP methods, status codes & headers",
          "Cookies, sessions and same-origin policy",
          "TLS handshake, certificates and cipher suites",
          "TCP handshake, flags & connection lifecycle",
          "UDP and common transport-layer protocols",
          "Wireshark capture filters and display filters",
          "PCAP analysis for credentials, DNS and TLS metadata",
        ],
        video.cybFundamentals,
        "Packet-level evidence confirms what really happened on the wire during an incident or assessment.",
        "Capture and analyze traffic in Wireshark while auditing HTTP, DNS and TLS behavior.",
      ),
      assignmentItem(
        "Assignment 03: Wireshark Packet Capture, Subnetting, DNS Enumeration & TLS Handshake Audit",
        "Capture and analyze live lab traffic in Wireshark, solve subnetting exercises, enumerate DNS records for a test domain and audit a TLS handshake/certificate chain. Submit PCAP, filters, answers and findings.",
        ["Subnetting and IP addressing accuracy", "Wireshark filtering and packet interpretation", "DNS enumeration and TLS certificate analysis", "Evidence-backed reporting"],
      ),
    ],
  },
  {
    title: "OS, Databases, Cloud and VPS",
    mission: "Milestone 03 — OS, Databases, Cloud and VPS",
    learningObjectives: [
      "Harden operating systems, database privileges and cloud/VPS infrastructure.",
      "Provision a secure VPS with SSH keys, firewall rules and backups.",
    ],
    items: [
      classItem(
        "Class 07: Operating Systems and Databases",
        [
          "Operating system architecture & hardening basics",
          "Authentication, accounts, sudo and privilege boundaries",
          "Database management systems & relational concepts",
          "Database users, roles and least-privilege grants",
          "Backup, restore and encryption fundamentals",
          "Common OS and database misconfigurations",
          "Audit logging for host and database activity",
        ],
        video.cybFundamentals,
        "Misconfigured OS accounts and over-privileged database users are common entry points in breaches.",
        "Audit OS and database privileges and apply baseline hardening controls.",
      ),
      classItem(
        "Class 08: Cloud and VPS",
        [
          "Cloud service models: IaaS, PaaS, SaaS & shared responsibility",
          "VPS provisioning and initial host hardening",
          "SSH key management and disabling password login",
          "Firewall configuration with UFW/iptables",
          "Reverse proxy, TLS certificates and secure headers",
          "Backups, snapshots and restore testing",
          "Monitoring, patching and least-privilege access",
        ],
        video.cybFundamentals,
        "Self-hosted VPS and cloud workloads must be hardened at provisioning time before exposure to the internet.",
        "Provision and harden a Linux VPS with SSH keys, firewall rules, TLS and database privilege review.",
      ),
      assignmentItem(
        "Assignment 04: Hardened Linux VPS Provisioning, SSH Key/Firewall Rules & Database Privilege Audit",
        "Provision a Linux VPS (or lab VM), configure key-only SSH, firewall/UFW rules, TLS reverse proxy and backups, then audit database users/grants. Submit configuration files, verification commands and remediation notes.",
        ["SSH key and account hardening", "Firewall and exposed-service minimization", "Database privilege audit and remediation", "Backup/TLS configuration evidence"],
      ),
    ],
  },
  {
    title: "Python, Bash and SQL",
    mission: "Milestone 04 — Python, Bash and SQL",
    learningObjectives: [
      "Write Python and Bash tools for network scanning and log analysis.",
      "Investigate security incidents with targeted SQL queries.",
    ],
    items: [
      classItem(
        "Class 09: Python Basics",
        [
          "Python syntax, variables and data types",
          "Control flow, loops and functions",
          "Lists, dictionaries, tuples and sets",
          "Modules, packages and virtual environments",
          "File I/O and exception handling",
          "Working with JSON, CSV and APIs",
          "Writing readable, reusable security scripts",
        ],
        video.cybFundamentals,
        "Python is the default language for automation, exploit tooling and security data processing.",
        "Write reusable Python scripts for file processing, API calls and security automation.",
      ),
      classItem(
        "Class 10: Python for Networks",
        [
          "Sockets, TCP/UDP clients and servers",
          "Port scanning logic and concurrency with threads",
          "Banner grabbing and service fingerprinting",
          "HTTP requests, sessions and headers",
          "Parsing responses and handling timeouts",
          "Rate limiting, logging and safe scanning",
          "Structuring a reusable scanner CLI",
        ],
        video.cybFundamentals,
        "Custom Python tooling lets analysts automate repeatable network discovery and validation checks.",
        "Build a threaded Python network scanner with banner capture, logging and safe timeouts.",
      ),
      assignmentItem(
        "Assignment 05: Multi-Threaded Python Network Port & Banner Scanner",
        "Build a Python CLI scanner using sockets and threading that scans a scoped lab subnet, grabs service banners, handles timeouts and writes structured JSON results. Include usage docs and rate-limit safeguards.",
        ["Socket and threading correctness", "Banner grabbing and timeout handling", "Structured output and logging", "Safe scoped usage and documentation"],
      ),
      classItem(
        "Class 11: Bash and Logs",
        [
          "Bash variables, loops and conditionals",
          "Pipelines for log filtering and aggregation",
          "awk/sed/grep for authentication logs",
          "Timestamp parsing and failed-login detection",
          "Cron jobs and scheduled security checks",
          "Script error handling and safe quoting",
          "Reporting suspicious patterns from text logs",
        ],
        video.cybFundamentals,
        "Most Linux incidents leave evidence in auth and system logs that Bash pipelines can triage quickly.",
        "Automate auth-log anomaly parsing and summary reporting with Bash.",
      ),
      classItem(
        "Class 12: SQL for Analysts",
        [
          "SELECT, WHERE, ORDER BY and LIMIT",
          "Joins across users, events and assets",
          "GROUP BY, HAVING and aggregations",
          "Subqueries and CTEs for investigations",
          "Date/time filtering for incident windows",
          "Identifying anomalies and suspicious sequences",
          "Read-only investigation safety practices",
        ],
        video.cybFundamentals,
        "Security analysts query SIEM and application databases to reconstruct timeline and scope of incidents.",
        "Write read-only SQL investigation queries to trace suspicious activity across related tables.",
      ),
      assignmentItem(
        "Assignment 06: Automated Bash Auth-Log Anomaly Parser & SQL Incident Investigation Queries",
        "Create a Bash parser that summarizes failed logins, source IP frequency and suspicious time windows from sample auth logs, then write SQL queries that investigate a simulated incident across tables. Submit scripts, query outputs and findings.",
        ["Bash parsing accuracy and edge-case handling", "SQL joins, aggregations and timeline reconstruction", "Incident findings supported by evidence", "Readable reproducible scripts and queries"],
      ),
      quizItem("Foundation Quiz (90% Gate)"),
    ],
  },
  {
    title: "Network Security and Vulnerability Assessment",
    mission: "Milestone 05 — Network Security and Vulnerability Assessment",
    learningObjectives: [
      "Harden networks and validate controls through authorized scanning.",
      "Score and prioritize findings using CVSS v3.1 and risk matrices.",
    ],
    items: [
      classItem(
        "Class 13: Network Defences",
        [
          "Network segmentation and zones",
          "Firewalls, ACLs and egress filtering",
          "IDS/IPS placement and signature tuning",
          "VPNs, remote access and MFA",
          "Zero-trust network principles",
          "Network monitoring and flow analysis",
          "Defense-in-depth architecture",
        ],
        video.cybOffense,
        "Segmentation and layered controls limit lateral movement when an endpoint is compromised.",
        "Design and evaluate network defense layers and segmentation controls.",
      ),
      classItem(
        "Class 14: Hardening and Attacks",
        [
          "Host and network hardening baselines",
          "Firewall rule review and default-deny",
          "Common network attacks: MITM, spoofing & DoS",
          "Port/service enumeration and exposure risks",
          "Credential sniffing and insecure protocols",
          "Detection opportunities for network attacks",
          "Hardening verification checklists",
        ],
        video.cybOffense,
        "Most network intrusions exploit weak defaults, flat networks and unpatched exposed services.",
        "Identify common network attacks and verify hardening controls against baseline checklists.",
      ),
      classItem(
        "Class 15: Scanning",
        [
          "Nmap host discovery and port scanning",
          "Service/version detection and OS fingerprinting",
          "NSE scripts for safe enumeration",
          "OpenVAS/Greenbone vulnerability scanning",
          "Authenticated vs unauthenticated scans",
          "False positives and scan verification",
          "Documenting scope, timing and evidence",
        ],
        video.cybOffense,
        "Authorized scanning turns unknown exposure into a verified, prioritised inventory of weaknesses.",
        "Run scoped Nmap/OpenVAS scans and verify findings with clear evidence.",
      ),
      classItem(
        "Class 16: Scoring and Findings",
        [
          "CVSS v3.1 base, temporal & environmental metrics",
          "CWE mapping and vulnerability classification",
          "Risk matrices and business impact",
          "Severity prioritization and exploitability",
          "Evidence capture and reproduction steps",
          "Remediation recommendations",
          "Writing clear vulnerability findings",
        ],
        video.cybOffense,
        "Consistent scoring and clear evidence help clients understand which risks to fix first.",
        "Score findings with CVSS v3.1 and produce a prioritized risk register.",
      ),
      assignmentItem(
        "Assignment 07: Network Hardening, Firewall Audit, Nmap/OpenVAS Scan & CVSS v3.1 Risk Matrix",
        "Harden a lab network host, audit firewall rules, run scoped Nmap and OpenVAS scans, verify findings, score them with CVSS v3.1 and build a risk matrix. Submit scan reports, evidence and remediation plan.",
        ["Firewall baseline and hardening correctness", "Nmap/OpenVAS scan scope and verification", "CVSS v3.1 scoring accuracy", "Prioritized risk matrix and remediation quality"],
      ),
    ],
  },
  {
    title: "Web Application Security (OWASP Top 10)",
    mission: "Milestone 06 — Web Application Security (OWASP Top 10)",
    learningObjectives: [
      "Exploit and remediate OWASP Top 10 web vulnerabilities in a lab.",
      "Test APIs, authentication, access control and client-side security.",
    ],
    items: [
      classItem(
        "Class 17: HTTP Internals",
        [
          "HTTP request/response structure and methods",
          "Headers, cookies, sessions and caching",
          "Same-origin policy, CORS and proxies",
          "URL encoding, parsing and parameter handling",
          "Authentication vs authorization flows",
          "Web server and framework attack surface",
          "Proxy interception fundamentals",
        ],
        video.cybOffense,
        "Web vulnerabilities emerge from how servers and browsers interpret HTTP, headers and user input.",
        "Explain HTTP internals and map web application attack surfaces.",
      ),
      classItem(
        "Class 18: Burp Suite and OWASP",
        [
          "Burp Suite proxy, scope and interception",
          "Repeater, Intruder and decoder workflows",
          "OWASP Top 10 overview and testing methodology",
          "Mapping application functionality and roles",
          "Safe evidence capture during testing",
          "Common web misconfigurations",
          "Reporting web findings",
        ],
        video.cybOffense,
        "Burp Suite is the standard interception workbench for testing and verifying web security issues.",
        "Configure Burp Suite and follow a structured OWASP Top 10 testing workflow.",
      ),
      classItem(
        "Class 19: SQL Injection",
        [
          "SQL injection root cause and data flow",
          "Error-based, UNION-based and blind SQLi",
          "Authentication bypass and data extraction",
          "sqlmap usage against scoped lab targets",
          "Impact assessment and evidence capture",
          "Parameterized queries and prepared statements",
          "Detecting and patching SQLi",
        ],
        video.cybOffense,
        "SQL injection can expose credentials and entire databases when user input reaches queries unsafely.",
        "Detect, exploit, document and patch SQL injection in a controlled lab.",
      ),
      classItem(
        "Class 20: Command Injection and Fixes",
        [
          "OS command injection vectors",
          "Blind and time-based command injection",
          "Shell metacharacters and input handling",
          "Command injection in web and API endpoints",
          "Input validation, allowlists and safe APIs",
          "Secure subprocess execution",
          "Patch verification and regression tests",
        ],
        video.cybOffense,
        "Command injection turns a simple input field into remote code execution on the server.",
        "Exploit command injection in a lab and implement secure execution fixes.",
      ),
      assignmentItem(
        "Assignment 08: Burp Suite HTTP Interception, SQLi & Command Injection Exploitation + Parameterized Patch Lab",
        "Using Burp Suite against authorized lab apps, capture requests, exploit SQL injection and OS command injection, document impact and evidence, then implement parameterized queries/secure execution patches and verify with regression tests.",
        ["Burp interception and request analysis", "SQLi and command injection exploitation accuracy", "Impact assessment and reproducible evidence", "Parameterized/secure patches and verification"],
      ),
      classItem(
        "Class 21: XSS, CSRF, CSP",
        [
          "Reflected, stored and DOM-based XSS",
          "Output encoding and input sanitization",
          "CSRF mechanics, tokens and SameSite cookies",
          "Content Security Policy (CSP) header design",
          "Cookie flags and session protections",
          "XSS exploitation in authorized labs",
          "Defense-in-depth for browser-side attacks",
        ],
        video.cybOffense,
        "XSS and CSRF let attackers act as victims inside the browser, making output encoding and CSP critical.",
        "Demonstrate XSS/CSRF risks in a lab and harden responses with encoding, cookies and CSP.",
      ),
      classItem(
        "Class 22: JavaScript Analysis",
        [
          "Reading minified and bundled JavaScript",
          "Browser DevTools sources and network inspection",
          "Source maps and hardcoded secret discovery",
          "DOM sinks and client-side validation weaknesses",
          "Authentication flow and token storage review",
          "Prototype pollution and unsafe eval patterns",
          "Client-side secure coding recommendations",
        ],
        video.cybOffense,
        "Client-side JavaScript often leaks API keys, endpoints and logic that expose server-side weaknesses.",
        "Analyze client-side JavaScript for secrets, DOM sinks and insecure auth/storage patterns.",
      ),
      assignmentItem(
        "Assignment 09: XSS, CSRF, CSP Header Hardening & Client-Side JS Secret Extraction Lab",
        "Against an authorized lab app, demonstrate XSS and CSRF, inspect bundled JavaScript for secrets/DOM sinks, then add output encoding, CSRF tokens/cookie flags and a restrictive CSP with verification evidence.",
        ["XSS and CSRF reproduction accuracy", "JavaScript secret and sink analysis", "Encoding, cookie and CSP hardening", "Verification evidence and clear recommendations"],
      ),
      classItem(
        "Class 23: Broken Access Control, Auth and IDOR",
        [
          "Access control models and common failures",
          "Insecure Direct Object References (IDOR)",
          "Horizontal and vertical privilege bypass",
          "Authentication flaws and session fixation",
          "JWT claim and signature mistakes",
          "Server-side authorization enforcement",
          "Access control test matrices",
        ],
        video.cybOffense,
        "Broken access control is a top web risk because client-side checks alone never protect another user's data.",
        "Find authorization bypasses like IDOR and design server-side RBAC enforcement.",
      ),
      classItem(
        "Class 24: SSRF, File Upload and Deserialization",
        [
          "Server-Side Request Forgery (SSRF) mechanics",
          "Cloud metadata endpoints and internal services",
          "SSRF defense: allowlists, egress and redirects",
          "File upload bypass and content validation",
          "Stored payloads and uploaded-file execution",
          "Insecure deserialization risks",
          "Secure parsers, sandboxing and upload storage",
        ],
        video.cybOffense,
        "SSRF and unsafe upload/deserialization bugs often bypass perimeter controls and hit internal services.",
        "Test and mitigate SSRF, insecure uploads and deserialization in lab applications.",
      ),
      classItem(
        "Class 25: API Security, JWT and Rate-Limit Attacks",
        [
          "REST and GraphQL API attack surfaces",
          "API authentication: keys, OAuth and JWT",
          "JWT alg confusion, weak secrets and claim abuse",
          "Mass assignment and object exposure",
          "Rate-limit and brute-force bypass techniques",
          "IDOR and enumeration in APIs",
          "API gateway, schema validation and monitoring",
        ],
        video.cybOffense,
        "APIs are the primary data access layer of modern apps, and weak JWT or rate-limit logic exposes them directly.",
        "Audit and exploit common API/JWT/rate-limit weaknesses and recommend hardening controls.",
      ),
      classItem(
        "Class 26: OWASP Patch Verification and Secure Code Review",
        [
          "Patch verification and regression testing",
          "Secure code review workflow",
          "Static analysis (SAST) and dependency scanning",
          "Input validation and output encoding review",
          "Authentication/authorization code review",
          "Secrets scanning and secure configuration",
          "Writing remediation acceptance criteria",
        ],
        video.cybOffense,
        "Finding a vulnerability is incomplete until the patch is reviewed, tested and verified not to regress.",
        "Perform secure code review, validate patches and document remediation evidence.",
      ),
      assignmentItem(
        "Assignment 10: IDOR, SSRF, JWT Forgery & API Rate-Limit Exploitation Lab",
        "Against an authorized lab API, test for IDOR, SSRF, weak JWT verification and rate-limit bypasses, document requests/responses and impact, then implement server-side authorization, allowlists and JWT/rate-limit fixes.",
        ["IDOR/SSRF/JWT exploitation accuracy", "Rate-limit and API enumeration testing", "Server-side authorization and validation fixes", "Evidence, impact and remediation quality"],
      ),
      projectItem(
        "Project 01: Web Application Security Audit Report",
        "Conduct a complete authorized web application security assessment: scope, methodology, Burp evidence, OWASP Top 10 findings with CVSS severity, exploitation proofs on lab targets and prioritized remediation guidance. Submit professional audit report and supporting artifacts.",
        ["Scope, methodology and coverage", "Finding quality and reproducible evidence", "Accurate CVSS severity and impact", "Actionable remediation guidance and report clarity"],
      ),
      quizItem("Web Security Quiz (90% Gate)"),
    ],
  },
  {
    title: "Recon and Bug Bounty",
    mission: "Milestone 07 — Recon and Bug Bounty",
    learningObjectives: [
      "Build a passive and active attack-surface reconnaissance workflow within program scope.",
      "Write reproducible bug bounty triage reports with clear impact.",
    ],
    items: [
      classItem(
        "Class 27: Bug Bounty and Recon",
        [
          "Bug bounty programs, scope and safe-harbor rules",
          "Passive recon: OSINT, DNS, certificates and search engines",
          "Active recon: subdomain enumeration and asset discovery",
          "Technology fingerprinting and screenshotting",
          "Attack surface inventory and prioritization",
          "Responsible testing limits and rate control",
          "Reporting duplicate/known issues responsibly",
        ],
        video.cybOffense,
        "Bug bounty hunters win by systematically mapping assets and finding testable attack surface within scope.",
        "Run a scoped reconnaissance pipeline and build a prioritized attack-surface inventory.",
      ),
      classItem(
        "Class 28: Reports and Checkpoint",
        [
          "Bug bounty report structure",
          "Clear reproduction steps and minimal proof",
          "Impact narration and CVSS scoring",
          "Evidence redaction and responsible handling",
          "Triage communication and duplicate handling",
          "Checkpoint review of offensive skills",
          "Common reasons reports get rejected",
        ],
        video.cybOffense,
        "Well-written reproducible reports get triaged quickly and demonstrate professional communication.",
        "Write a reproducible bug bounty report with clear impact and evidence.",
      ),
      assignmentItem(
        "Assignment 11: Passive/Active Attack Surface Recon Pipeline & Reproducible Bug Bounty Triage Report",
        "Build and document a scoped recon pipeline (passive + active) for an authorized target or lab domain, produce an asset inventory with screenshots/fingerprints and a reproducible bug bounty-style triage report for one finding.",
        ["Scoped passive/active recon coverage", "Asset inventory and evidence quality", "Reproducible finding with clear impact", "Professional report structure and ethics"],
      ),
    ],
  },
];

const cybModulesPart2: SeedModule[] = [
  {
    title: "Penetration Testing and VAPT Reporting",
    mission: "Milestone 08 — Penetration Testing and VAPT Reporting",
    learningObjectives: [
      "Execute a structured penetration test with evidence and privileges escalation checks.",
      "Produce an executive and technical VAPT report with prioritized remediation.",
    ],
    items: [
      classItem(
        "Class 29: Method and Exploits",
        [
          "Penetration testing methodologies (PTES/OSSTMM)",
          "Scoping, pre-engagement and timelines",
          "Kill-chain mapping and exploit selection",
          "Validating vulnerabilities before exploitation",
          "Safe exploitation and cleanup",
          "Evidence capture and chain of custody",
          "Post-exploitation awareness",
        ],
        video.cybOffense,
        "A disciplined methodology keeps exploitation reproducible, safe and aligned with client scope.",
        "Plan and execute a scoped exploitation phase with documented methodology.",
      ),
      classItem(
        "Class 30: Metasploit and Evidence",
        [
          "Metasploit framework, workspaces and modules",
          "Payload selection, listeners and sessions",
          "Auxiliary scanners and exploitation workflow",
          "Capturing loot, screenshots and command output",
          "Evidence hashing and timestamps",
          "Limitations and false-positive risks",
          "Cleanup and post-engagement hygiene",
        ],
        video.cybOffense,
        "Metasploit accelerates controlled validation of vulnerabilities while maintaining professional evidence trails.",
        "Use Metasploit on authorized lab targets and capture verifiable evidence.",
      ),
      classItem(
        "Class 31: Password Cracking",
        [
          "Password storage, hashing and salting",
          "Wordlists, rule-based mutation and masks",
          "Hashcat modes and GPU/CPU basics",
          "John the Ripper usage",
          "Offline cracking vs online lockout risks",
          "Credential hygiene and password policy lessons",
          "Reporting credential exposure impact",
        ],
        video.cybOffense,
        "Weak password hashing and credential reuse turn a single breach into broad account compromise.",
        "Crack lab hashes offline with Hashcat/John and explain password hardening controls.",
      ),
      assignmentItem(
        "Assignment 12: Controlled Service Exploitation with Metasploit, Evidence Capture & Offline Hashcat/John Cracking Lab",
        "Against authorized lab services, validate and exploit a vulnerability using Metasploit, capture professional evidence and crack provided lab hashes offline with Hashcat or John. Submit evidence log, commands and impact/remediation notes.",
        ["Safe scoped exploitation and validation", "Metasploit sessions and evidence integrity", "Offline hash cracking workflow", "Impact analysis and password hardening recommendations"],
      ),
      classItem(
        "Class 32: Privilege Escalation",
        [
          "Linux enumeration and privilege escalation paths",
          "SUID/SGID, sudo misconfigs, capabilities and cron",
          "Kernel and service escalation awareness",
          "Windows token, service and registry escalation",
          "Credential discovery and lateral movement limits",
          "Privilege escalation remediation",
          "Cleanup and audit evidence",
        ],
        video.cybOffense,
        "Privilege escalation converts limited access into administrative control, making it central to VAPT impact.",
        "Enumerate and document local privilege escalation paths with remediation guidance.",
      ),
      classItem(
        "Class 33: The Engagement",
        [
          "Pre-engagement scoping and rules of engagement",
          "Communication plans and status updates",
          "Time management across objectives",
          "Evidence organization and testing logs",
          "Handling blockers and scope questions",
          "Client-safe operational security",
          "Transition from testing to reporting",
        ],
        video.cybOffense,
        "Professional engagement management keeps testing legal, transparent and on schedule.",
        "Run a structured penetration testing engagement from kickoff to evidence handoff.",
      ),
      classItem(
        "Class 34: The Report",
        [
          "Executive summary and business risk",
          "Technical findings and reproduction steps",
          "Severity, CVSS and risk scoring",
          "Prioritized remediation roadmap",
          "Appendices and evidence references",
          "Quality review and consistency",
          "Client debrief and re-test planning",
        ],
        video.cybOffense,
        "The report is the primary deliverable clients use to prioritize remediation and reduce risk.",
        "Write an executive and technical VAPT report with clear risk and remediation.",
      ),
      assignmentItem(
        "Assignment 13: Linux & Windows Local Privilege Escalation & Post-Exploitation Audit",
        "Perform local enumeration and controlled privilege escalation on authorized Linux and Windows lab VMs, document misconfigurations and evidence, then write remediation guidance and a post-exploitation timeline.",
        ["Linux enumeration and escalation accuracy", "Windows privilege escalation analysis", "Evidence and impact documentation", "Remediation and hardening quality"],
      ),
      projectItem(
        "Project 02: Executive & Technical VAPT Report",
        "Deliver a complete VAPT report for an authorized lab environment: scope, methodology, exploitation evidence, privilege escalation findings, CVSS scoring, executive summary and prioritized technical remediation. Include retest criteria.",
        ["Scope, methodology and evidence integrity", "Exploitation and escalation findings", "Executive summary and risk communication", "Technical remediation and retest plan"],
      ),
      quizItem("Offensive Quiz (90% Gate)"),
    ],
  },
  {
    title: "SOC, SIEM and EDR",
    mission: "Milestone 09 — SOC, SIEM and EDR",
    learningObjectives: [
      "Operate SIEM log pipelines and endpoint detection telemetry.",
      "Write detection rules and triage alerts using structured playbooks.",
    ],
    items: [
      classItem(
        "Class 35: SIEM and Endpoints",
        [
          "SOC roles, tiers and escalation paths",
          "SIEM architecture, ingestion and normalization",
          "Common log sources: auth, endpoint, network, cloud",
          "EDR telemetry and endpoint response basics",
          "Correlation rules and alerting thresholds",
          "Log retention, parsing and enrichment",
          "Detection coverage mapping",
        ],
        video.cybDefense,
        "SOC teams rely on centralized logs and endpoint telemetry to spot attacks across the environment.",
        "Map log sources into a SIEM and explain EDR telemetry for detection.",
      ),
      classItem(
        "Class 36: Detection and Triage",
        [
          "Detection engineering and hypothesis-driven rules",
          "MITRE ATT&CK mapping",
          "Sigma rule structure and YARA basics",
          "Alert triage workflow and false positives",
          "Severity, enrichment and escalation",
          "Incident playbooks and documentation",
          "Detection validation and improvement",
        ],
        video.cybDefense,
        "Good detection engineering turns raw telemetry into low-noise, actionable alerts.",
        "Write Sigma/YARA detection logic and triage alerts with a repeatable workflow.",
      ),
      assignmentItem(
        "Assignment 14: SIEM Log Ingestion, Sigma/YARA Detection Rule Writing & EDR Alert Triage Lab",
        "Ingest sample endpoint/auth/network logs into a SIEM or analysis workspace, write Sigma/YARA detection rules, trigger alerts in a lab and triage them with severity, evidence and escalation notes.",
        ["Log ingestion, parsing and normalization", "Sigma/YARA rule quality and coverage", "Alert triage accuracy and investigation", "Playbook documentation and false-positive control"],
      ),
    ],
  },
  {
    title: "Incident Response and Purple Team",
    mission: "Milestone 10 — Incident Response and Purple Team",
    learningObjectives: [
      "Contain, investigate and document a live security incident with forensics.",
      "Run purple team exercises that validate detection and response.",
    ],
    items: [
      classItem(
        "Class 37: IR, Forensics, Crypto",
        [
          "Incident response lifecycle: prepare, detect, contain, eradicate, recover",
          "Memory and disk forensics acquisition",
          "Chain of custody, hashing and evidence integrity",
          "Timeline analysis and artifact triage",
          "Cryptography basics: symmetric, asymmetric and PKI",
          "Encryption, hashing and secure communications",
          "Incident communications and legal escalation",
        ],
        video.cybDefense,
        "Forensics and structured incident response preserve evidence and minimize breach damage.",
        "Contain an incident, acquire forensic evidence and reconstruct an attack timeline.",
      ),
      classItem(
        "Class 38: Purple Team",
        [
          "Purple teaming and adversary emulation",
          "ATT&CK technique mapping to detections",
          "Red/blue collaboration loops",
          "Atomic tests and detection validation",
          "Reporting gaps and tuning controls",
          "Measuring detection improvement",
          "Continuous purple team program",
        ],
        video.cybDefense,
        "Purple teaming directly tests whether defenses catch real attacker behavior and improves both sides.",
        "Design and run a purple team exercise that validates and improves detections.",
      ),
      assignmentItem(
        "Assignment 15: Live Incident Containment, Memory/Disk Forensics & Purple Team Attack-Defense Exercise",
        "Simulate a live incident in the lab: contain the threat, acquire memory/disk evidence, build a timeline and then run a purple team attack-defense exercise validating at least two detections. Submit IR log, forensic artifacts and detection results.",
        ["Containment and incident timeline accuracy", "Forensic acquisition and evidence integrity", "Detection validation and purple team loop", "Clear incident reporting and lessons learned"],
      ),
      projectItem(
        "Project 03: Purple Team Incident Response Playbook & Forensics Report",
        "Deliver a complete incident response playbook and forensic report from a simulated breach, including alert triage, containment, evidence analysis, timeline, gaps found in purple team testing and prioritized detection improvements.",
        ["IR playbook completeness and usability", "Forensic analysis and timeline quality", "Purple team validation evidence", "Detection improvement and executive summary"],
      ),
    ],
  },
  {
    title: "Cloud Security and DevSecOps",
    mission: "Milestone 11 — Cloud Security and DevSecOps",
    learningObjectives: [
      "Audit cloud IAM, storage and architecture for least privilege and exposure.",
      "Integrate SAST/DAST and secret scanning into CI/CD pipelines.",
    ],
    items: [
      classItem(
        "Class 39: IAM",
        [
          "Cloud identity and access management fundamentals",
          "Users, roles, policies and least privilege",
          "Federation, SSO and MFA",
          "Permission boundaries and privilege escalation paths",
          "Access reviews and credential hygiene",
          "Secrets management and rotation",
          "Auditing IAM changes and logs",
        ],
        video.cybDefense,
        "Misconfigured cloud IAM is a leading cause of cloud breaches and data exposure.",
        "Audit cloud IAM policies for least privilege and remediate risky permissions.",
      ),
      classItem(
        "Class 40: Cloud Misconfigurations",
        [
          "Public storage buckets and object ACLs",
          "Security groups, network ACLs and exposed ports",
          "Logging, monitoring and audit trail gaps",
          "Instance metadata and SSRF exposure",
          "Encryption at rest and key management",
          "Infrastructure-as-code scanning and CSPM",
          "Misconfiguration remediation workflow",
        ],
        video.cybDefense,
        "Small cloud configuration mistakes can expose data globally within minutes.",
        "Identify and fix common cloud storage, network and logging misconfigurations.",
      ),
      classItem(
        "Class 41: Design and Review",
        [
          "Cloud landing zones and account structure",
          "VPC/network segmentation and defense in depth",
          "Threat modeling cloud architectures",
          "Secure design review checklists",
          "Resilience, backup and disaster recovery",
          "Compliance mapping for cloud workloads",
          "Architecture review documentation",
        ],
        video.cybDefense,
        "Secure cloud architecture prevents entire classes of exposure before resources are deployed.",
        "Review cloud architecture and document segmentation, IAM and resilience controls.",
      ),
      classItem(
        "Class 42: Security in CI",
        [
          "DevSecOps principles and shift-left security",
          "SAST, DAST and software composition analysis",
          "Secret scanning and dependency review",
          "Pipeline hardening and branch protection",
          "Artifact signing and SBOM basics",
          "Supply-chain security controls",
          "Quality gates that block insecure releases",
        ],
        video.cybDefense,
        "CI/CD pipelines are the control point for catching secrets, vulnerable dependencies and insecure code.",
        "Build a CI/CD security pipeline with SAST/DAST, secret scanning and release gates.",
      ),
      assignmentItem(
        "Assignment 16: Cloud IAM Least-Privilege Audit, Storage Misconfiguration Fix & CI/CD SAST/DAST Pipeline",
        "Audit a lab cloud IAM configuration, identify and fix public storage/network misconfigurations, then create a CI/CD pipeline running SAST, dependency and secret scans with gating. Submit before/after evidence and policy diffs.",
        ["IAM least-privilege analysis and fixes", "Storage/network misconfiguration remediation", "SAST/DAST and secret scanning pipeline", "Verification evidence and documentation"],
      ),
      quizItem("Defensive & Cloud Quiz (90% Gate)"),
    ],
  },
  {
    title: "AI and Agentic AI Security",
    mission: "Milestone 12 — AI and Agentic AI Security",
    learningObjectives: [
      "Threat-model LLM applications, prompt injection and agent tool risks.",
      "Audit AI-written code and build layered defenses for AI systems.",
    ],
    items: [
      classItem(
        "Class 43: How LLM Apps Break",
        [
          "OWASP LLM Top 10 overview",
          "Sensitive data leakage and insecure output handling",
          "Supply-chain and model risks",
          "Excessive agency and over-permissioned tools",
          "Model denial-of-service and cost abuse",
          "Trust boundaries in LLM applications",
          "Threat modeling AI features",
        ],
        video.cybAiGrc,
        "LLM applications introduce new trust boundaries where model output can trigger real actions.",
        "Identify common LLM application failure modes and map their trust boundaries.",
      ),
      classItem(
        "Class 44: Prompt Injection and Defence",
        [
          "Direct prompt injection and jailbreaks",
          "Indirect prompt injection through documents and web content",
          "Data exfiltration via tools and markdown",
          "Input filtering and instruction hierarchy",
          "Output validation and allowlists",
          "Least-privilege tool scopes and human approval",
          "Red-team testing prompt defenses",
        ],
        video.cybAiGrc,
        "Prompt injection can bypass application rules and make agents leak data or misuse tools.",
        "Red-team an LLM application for prompt injection and implement layered defenses.",
      ),
      classItem(
        "Class 45: Agents and MCP",
        [
          "Agent architectures and tool execution loops",
          "Model Context Protocol (MCP) servers/clients",
          "Tool permission boundaries and allowlists",
          "Confused deputy and privilege escalation in agents",
          "Sandboxing and least-privilege credentials",
          "Human-in-the-loop approval gates",
          "Audit logging and agent trace review",
        ],
        video.cybAiGrc,
        "Agentic systems with MCP tools can take real actions, so tool permissions and sandboxing are critical.",
        "Audit and sandbox agent/MCP tool permissions with approval and audit controls.",
      ),
      classItem(
        "Class 46: ARTEX and AI-Written Code",
        [
          "Security risks in AI-written code",
          "ARTEX framework for AI code assurance",
          "Hallucinated packages and dependency confusion",
          "Insecure defaults and secrets in generated code",
          "AI code review checklists",
          "Dependency verification and provenance",
          "Secure prompting and verification loops",
        ],
        video.cybAiGrc,
        "AI-generated code accelerates delivery but can embed insecure patterns and fake dependencies.",
        "Audit AI-written code using ARTEX-style verification and secure review practices.",
      ),
      assignmentItem(
        "Assignment 17: LLM Prompt-Injection Red-Teaming, MCP Tool Permission Sandboxing & AI-Code Security Audit",
        "Red-team a lab LLM app with direct/indirect prompt injection and tool abuse attempts, sandbox MCP tool permissions with least-privilege approvals and audit an AI-generated code sample for vulnerability/dependency risks. Submit attack log, mitigations and findings.",
        ["Prompt injection attack and defense coverage", "MCP tool permission and sandbox design", "AI-code security and dependency audit", "Evidence, impact assessment and remediation"],
      ),
      projectItem(
        "Project 04: Agentic AI Threat Model & Defense Suite",
        "Deliver a threat model and defense suite for an agentic AI application: assets/trust boundaries, attack tree, prompt-injection test suite, tool permission model, guardrails, observability and an executive risk summary. Include lab validation results.",
        ["Threat model and trust boundaries", "Adversarial test suite and findings", "Tool sandbox, guardrails and audit controls", "Risk communication and defense verification"],
      ),
    ],
  },
  {
    title: "GRC, Frameworks and Career Prep",
    mission: "Milestone 13 — GRC, Frameworks and Career Prep",
    learningObjectives: [
      "Map security controls to GRC frameworks and legal obligations.",
      "Build a professional security portfolio and interview-ready career plan.",
    ],
    items: [
      classItem(
        "Class 47: Frameworks",
        [
          "ISO/IEC 27001 controls and management system",
          "NIST Cybersecurity Framework (CSF) functions",
          "SOC 2 trust criteria",
          "GDPR, PCI DSS and regulatory obligations",
          "Risk assessment and treatment methodology",
          "Control evidence and audit readiness",
          "Security policy and gap assessment",
        ],
        video.cybAiGrc,
        "GRC frameworks translate technical security controls into auditable business risk management.",
        "Map security controls to ISO 27001/NIST CSF and conduct a gap assessment.",
      ),
      classItem(
        "Class 48: Law and Communication",
        [
          "Cyber law, privacy and breach notification duties",
          "Legal boundaries and authorization verification",
          "Ethics in offensive security and disclosure",
          "Incident communication and stakeholder updates",
          "Executive reporting and risk translation",
          "Evidence retention and confidentiality",
          "Clear, calm technical writing",
        ],
        video.cybAiGrc,
        "Security professionals must communicate risk and legal obligations accurately to both technical and executive audiences.",
        "Communicate a breach/compliance situation clearly while respecting legal and ethical boundaries.",
      ),
      classItem(
        "Class 49: Portfolio and CV",
        [
          "Security portfolio structure and lab write-ups",
          "GitHub projects, scripts and documentation",
          "Home lab and CTF evidence",
          "Resume and ATS keyword optimization",
          "LinkedIn and professional networking",
          "Certification roadmap and study habits",
          "Ethical showcase of offensive skills",
        ],
        video.cybAiGrc,
        "Hiring managers look for documented, ethical evidence of practical security skills.",
        "Build a security portfolio, polished CV and ethical online presence.",
      ),
      classItem(
        "Class 50: Interview and Path",
        [
          "Security interview formats and scenarios",
          "Technical question practice and thinking aloud",
          "SOC, pentest, cloud, AppSec and GRC career paths",
          "STAR stories from labs and projects",
          "Salary negotiation and role evaluation",
          "Certifications and continuous learning plan",
          "Next-step specialization roadmap",
        ],
        video.cybAiGrc,
        "Clear communication of investigation process and trade-offs matters as much as tool knowledge in interviews.",
        "Prepare interview answers, career goals and a 90-day security learning plan.",
      ),
      assignmentItem(
        "Assignment 18: ISO 27001 / NIST CSF Gap Assessment Matrix, Breach Compliance Brief & Security Portfolio Package",
        "Create an ISO 27001/NIST CSF gap assessment matrix for a sample organization, write a breach compliance/communications brief and assemble a security portfolio package with CV highlights and project links.",
        ["Framework mapping and gap analysis accuracy", "Compliance/breach brief legal and communication quality", "Portfolio and CV evidence strength", "Professional presentation and ethics"],
      ),
      quizItem("Final Mastery Quiz (90% Gate)"),
    ],
  },
  {
    title: "Capstone and Demo Day",
    mission: "Milestone 14 — Capstone and Demo Day",
    learningObjectives: [
      "Deliver an integrated VAPT, SOC detection and AI security defense engagement.",
      "Present findings, demonstrate defenses and defend decisions in a live interview.",
    ],
    items: [
      classItem(
        "Class 51: Demonstrations",
        [
          "Structuring a security capstone demonstration",
          "Live walkthrough and evidence storytelling",
          "Executive summary within time limits",
          "Handling technical Q&A and deep dives",
          "Showcasing detection and defense results",
          "Recording and sharing demo securely",
          "Receiving and incorporating feedback",
        ],
        video.cybDefense,
        "A strong demonstration makes complex security work understandable and credible to stakeholders and hiring teams.",
        "Present a capstone security engagement with clear evidence and confident Q&A.",
      ),
      classItem(
        "Class 52: Review and Next Steps",
        [
          "Capstone review and remediation planning",
          "Continuous learning, labs and CTFs",
          "Community involvement and responsible disclosure",
          "Specialization roadmap: red, blue, cloud, AppSec, AI",
          "Certification and study scheduling",
          "Final professional checklist",
          "Mock interview preparation and feedback loop",
        ],
        video.cybDefense,
        "Security is a continuous practice; a clear next-step plan turns bootcamp skills into career momentum.",
        "Finalize remediation notes, a specialization roadmap and interview preparation.",
      ),
      capstoneItem(
        "Final Capstone: End-to-End VAPT, SOC Detection & AI Security Defense Engagement",
        "Deliver an end-to-end security engagement for a lab organization: authorized VAPT scope and findings, privilege escalation and evidence, SIEM/Sigma detection rules with triage, incident response/forensics timeline, cloud/IAM hardening and an agentic AI threat model with defense validation. Submit report, evidence, rules and demo.",
        ["VAPT methodology, evidence and CVSS scoring", "Detection rules, SIEM triage and IR forensics", "Cloud hardening and misconfiguration remediation", "AI/agentic security threat model and defenses", "Executive communication, demo and ethics"],
      ),
      mockItem(
        "Professor Tou Live Voice Cyber Security Interview",
        "Complete a live voice cyber security interview with Professor Tou: explain your capstone architecture and findings, walk through attack and defense decisions, answer scenario-based SOC/incident questions and defend your remediation trade-offs.",
      ),
    ],
  },
];

const cybCourse: SeedCourse = {
  code: "PL-CYB-201",
  slug: "cyber-security-ethical-hacking",
  category: "Science",
  title: "Cyber Security and Ethical Hacking",
  summary: "A 14-milestone, 52-class security flagship covering lab foundations, Linux/networking, OWASP web security, penetration testing, SOC/IR, cloud/DevSecOps, agentic AI security, GRC and a final defense engagement.",
  language: "English",
  totalHours: 104,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["monaco", "excalidraw"],
  missions: [
    { title: "Milestone 01 — Cyber Basics, Law and Lab Setup", trackKey: "shared" },
    { title: "Milestone 02 — Linux and Networking", trackKey: "shared" },
    { title: "Milestone 03 — OS, Databases, Cloud and VPS", trackKey: "shared" },
    { title: "Milestone 04 — Python, Bash and SQL", trackKey: "shared" },
    { title: "Milestone 05 — Network Security and Vulnerability Assessment", trackKey: "shared" },
    { title: "Milestone 06 — Web Application Security (OWASP Top 10)", trackKey: "shared" },
    { title: "Milestone 07 — Recon and Bug Bounty", trackKey: "shared" },
    { title: "Milestone 08 — Penetration Testing and VAPT Reporting", trackKey: "shared" },
    { title: "Milestone 09 — SOC, SIEM and EDR", trackKey: "shared" },
    { title: "Milestone 10 — Incident Response and Purple Team", trackKey: "shared" },
    { title: "Milestone 11 — Cloud Security and DevSecOps", trackKey: "shared" },
    { title: "Milestone 12 — AI and Agentic AI Security", trackKey: "shared" },
    { title: "Milestone 13 — GRC, Frameworks and Career Prep", trackKey: "shared" },
    { title: "Milestone 14 — Capstone and Demo Day", trackKey: "shared" },
  ],
  modules: [...cybModulesPart1, ...cybModulesPart2],
};

const aieModulesPart1: SeedModule[] = [
  {
    title: "Module 00: Must Know",
    mission: "Mission 01 — Foundations of Machine Learning & Deep Learning",
    learningObjectives: [
      "Build the shared AI engineering vocabulary across LLMs, RAG, MCP, agents, fine-tuning and quantization.",
    ],
    items: [
      classItem(
        "Class 01: Must Know — LLM, RAG, MCP, Agent, Fine-Tuning, Quantization",
        [
          "LLM (Large Language Model) capabilities, architecture & limits",
          "RAG (Retrieval-Augmented Generation) and grounded knowledge access",
          "MCP (Model Context Protocol) for standardized tool integration",
          "AI agents, tool calling & agentic execution loops",
          "Fine-tuning: SFT, LoRA, QLoRA & preference alignment overview",
          "Quantization: FP16, INT8, INT4, GGUF & serving trade-offs",
          "How to choose the right AI engineering approach for a product problem",
        ],
        video.aieMl,
        "The entire AI engineering stack is easier to navigate when these six concepts and their trade-offs are clear.",
        "Explain LLMs, RAG, MCP, agents, fine-tuning and quantization and when each belongs in a system.",
      ),
    ],
  },
  {
    title: "Module 01: Machine Learning Foundations",
    mission: "Mission 01 — Foundations of Machine Learning & Deep Learning",
    learningObjectives: [
      "Master core supervised and unsupervised machine learning methods and evaluation.",
      "Connect contrastive, self-supervised, ranking, time-series, causal and RL methods to real problems.",
    ],
    items: [
      classItem(
        "Class 02: ML Landscape — Supervised, Unsupervised & Learning Workflow",
        [
          "Supervised vs unsupervised vs semi-supervised learning",
          "Classification vs regression problem framing",
          "Train, validation and test splits & data leakage",
          "Bias-variance trade-off, overfitting & underfitting",
          "Feature engineering, encoding & scaling",
          "Cross-validation and hyperparameter tuning",
          "ML project lifecycle from problem to monitoring",
        ],
        video.aieMl,
        "Choosing the right learning paradigm and validation design prevents most ML project failures.",
        "Frame ML problems correctly and build leak-free validation workflows.",
      ),
      classItem(
        "Class 03: Regression & Regularization",
        [
          "Simple and multiple linear regression",
          "Logistic regression & classification probabilities",
          "Gradient descent, learning rate & convergence",
          "L1/L2 regularization, ridge, lasso & elastic net",
          "Polynomial features and non-linear baselines",
          "Regression metrics: MSE, RMSE, MAE & R²",
          "Classification metrics: accuracy, precision, recall, F1 & ROC-AUC",
          "Residual diagnostics and calibration",
        ],
        video.aieMl,
        "Regression and regularized linear models remain strong baselines and interpretable production tools.",
        "Train, regularize and evaluate regression and logistic models with the right metrics.",
      ),
      classItem(
        "Class 04: Tree Models & Classical ML",
        [
          "Decision trees: splits, entropy & Gini impurity",
          "Random forests & bagging",
          "Gradient boosting, XGBoost & LightGBM",
          "Support vector machines & kernels",
          "K-nearest neighbors & distance metrics",
          "Naive Bayes classifiers",
          "Model selection, stacking & feature importance",
          "Handling imbalanced datasets and threshold tuning",
        ],
        video.aieMl,
        "Tree ensembles dominate tabular ML benchmarks and are essential for production baselines.",
        "Train, tune and explain tree ensembles and classical ML classifiers.",
      ),
      classItem(
        "Class 05: Unsupervised Learning & Dimensionality Reduction",
        [
          "K-means, hierarchical and DBSCAN clustering",
          "Gaussian mixture models & EM intuition",
          "PCA and linear dimensionality reduction",
          "t-SNE and UMAP visualization techniques",
          "Anomaly detection and density estimation",
          "Silhouette and clustering evaluation metrics",
          "Representation learning without labels",
          "Failure modes of unsupervised pipelines",
        ],
        video.aieMl,
        "Unsupervised methods discover structure, segments and anomalies when labels are unavailable.",
        "Segment data, reduce dimensions and detect anomalies with unsupervised methods.",
      ),
      classItem(
        "Class 06: Self-Supervised, Contrastive & Representation Learning",
        [
          "Self-supervised learning objectives",
          "Contrastive learning & positive/negative pairs",
          "Metric learning and embedding spaces",
          "Transfer learning & pretrained backbones",
          "Data augmentation strategies",
          "Semi-supervised learning with limited labels",
          "Embedding evaluation and downstream probing",
          "Representation collapse and negative sampling",
        ],
        video.aieMl,
        "Modern models learn powerful representations from unlabeled data through self-supervised and contrastive objectives.",
        "Explain and apply self-supervised, contrastive and transfer learning techniques.",
      ),
      classItem(
        "Class 07: Ranking, ARIMA & Causal Inference",
        [
          "Learning-to-rank fundamentals",
          "Ranking metrics: NDCG, MAP, MRR & precision@k",
          "Time series decomposition and stationarity",
          "ARIMA, SARIMA & forecasting validation",
          "Causal inference, potential outcomes & confounding",
          "Causal graphs, instrumental variables & difference-in-differences",
          "Uplift modeling and treatment effects",
          "Choosing ranking, forecasting or causal methods",
        ],
        video.aieMl,
        "Search, recommendation, forecasting and product experimentation depend on ranking, ARIMA and causal reasoning.",
        "Evaluate ranking systems, build ARIMA forecasts and reason about causal effects.",
      ),
      classItem(
        "Class 08: Reinforcement Learning & Explainable AI",
        [
          "Markov decision processes & reward design",
          "Q-learning, value iteration & temporal differences",
          "Policy gradients and exploration vs exploitation",
          "Explainable AI (XAI) goals and stakeholders",
          "SHAP, LIME and feature attribution methods",
          "Partial dependence and counterfactual explanations",
          "Fairness, interpretability & model documentation",
          "Debugging RL and XAI limitations",
        ],
        video.aieMl,
        "RL powers decision-making agents while XAI makes model behavior accountable to users and regulators.",
        "Apply RL basics and use SHAP/LIME to explain model decisions responsibly.",
      ),
      assignmentItem(
        "Assignment 01: Supervised Learning End-to-End Pipeline",
        "Build a leak-free supervised ML pipeline on a tabular dataset with EDA, preprocessing, at least three model families, cross-validation, hyperparameter tuning and metric analysis. Submit notebook/repo, test report and documented model choice.",
        ["Problem framing and leak-free validation", "Preprocessing and feature pipeline correctness", "Model comparison and metric justification", "Reproducible code and documentation"],
      ),
      assignmentItem(
        "Assignment 02: Unsupervised Segmentation, Dimensionality Reduction & Anomaly Detection",
        "Run clustering, PCA/UMAP visualization and anomaly detection on an unlabeled dataset, compare methods quantitatively and interpret segments. Submit analysis notebook, evaluation metrics and business interpretation.",
        ["Clustering method selection and validation", "Dimensionality reduction and visualization", "Anomaly detection evaluation", "Clear segment interpretation and limitations"],
      ),
      assignmentItem(
        "Assignment 03: Ranking, ARIMA Forecasting & Causal Inference Evaluation",
        "Solve a ranking problem with NDCG evaluation, build and backtest an ARIMA forecast, and write a causal analysis plan for a product experiment including confounders and identification strategy. Submit code, results and causal memo.",
        ["Ranking model and NDCG/MAP evaluation", "ARIMA forecasting and time-based validation", "Causal identification and confounder analysis", "Correct interpretation of results and limitations"],
      ),
      quizItem("Module 01 Quiz: Machine Learning Foundations (90% Gate)"),
    ],
  },
  {
    title: "Module 02: Deep Learning and Neural Networks",
    mission: "Mission 01 — Foundations of Machine Learning & Deep Learning",
    learningObjectives: [
      "Implement neural networks, backpropagation and modern optimization in PyTorch/TensorFlow.",
      "Apply CNNs, sequence models and graph neural networks to real modalities.",
    ],
    items: [
      classItem(
        "Class 09: Neural Network Foundations & MLP",
        [
          "Neurons, perceptrons & multilayer perceptrons (MLP)",
          "Activation functions: ReLU, GELU, sigmoid & tanh",
          "Forward pass, logits & loss functions",
          "Universal approximation intuition",
          "Output layers for classification and regression",
          "Mini-batch training loop fundamentals",
          "Building an MLP in PyTorch",
        ],
        video.aieDl,
        "The MLP is the foundational computation unit behind modern deep learning architectures.",
        "Build and train a multilayer perceptron in PyTorch for a real task.",
      ),
      classItem(
        "Class 10: Backpropagation Math & Optimization",
        [
          "Backpropagation math and the chain rule",
          "Computational graphs and automatic differentiation",
          "Vanishing and exploding gradients",
          "SGD, momentum, RMSProp and Adam",
          "AdamW and decoupled weight decay",
          "Learning rate schedules and warmup",
          "Gradient clipping and debugging training curves",
          "Optimizer comparison experiments",
        ],
        video.aieDl,
        "Understanding backpropagation and optimizer choices is essential to train deep networks reliably.",
        "Derive backpropagation steps and tune AdamW-based training for stable convergence.",
      ),
      classItem(
        "Class 11: Normalization, Regularization & Training Stability",
        [
          "Batch normalization vs layer normalization",
          "RMSNorm, GroupNorm and normalization placement",
          "Dropout, label smoothing & weight decay",
          "Weight initialization and residual scaling",
          "Mixed precision training basics",
          "Batch size, gradient accumulation & LR scaling",
          "Detecting overfitting, underfitting and instability",
          "Reproducibility and experiment tracking",
        ],
        video.aieDl,
        "Normalization and regularization choices make the difference between trainable and unstable deep networks.",
        "Stabilize deep network training with RMSNorm/LayerNorm, dropout and scheduler discipline.",
      ),
      classItem(
        "Class 12: CNNs, Detection & Segmentation",
        [
          "Convolution, padding, stride & receptive fields",
          "Pooling, depthwise separable & residual blocks",
          "CNN architectures: ResNet, EfficientNet & ConvNeXt",
          "Image augmentation and transfer learning",
          "Object detection: anchors, IoU, one-stage & two-stage",
          "Semantic and instance segmentation",
          "Vision metrics: mAP, IoU, Dice & top-k accuracy",
          "Debugging visual model failures",
        ],
        video.aieDl,
        "CNNs remain the workhorse for image classification, detection and segmentation systems.",
        "Train, evaluate and debug CNN models for classification, detection and segmentation.",
      ),
      classItem(
        "Class 13: LSTM, GRU & Sequence Modeling",
        [
          "Recurrent neural networks & sequence data",
          "Vanishing gradients in RNNs",
          "LSTM gates and cell state",
          "GRU architecture and trade-offs",
          "Sequence-to-sequence models & teacher forcing",
          "Attention mechanism as an RNN bridge",
          "Sequence metrics and padding masks",
          "When sequence models still beat transformers",
        ],
        video.aieDl,
        "LSTM and GRU models teach sequence state management and bridge to transformer attention.",
        "Implement and evaluate LSTM/GRU sequence models and explain attention's motivation.",
      ),
      classItem(
        "Class 14: GNNs, PyTorch & TensorFlow",
        [
          "Graph representation, adjacency & node features",
          "Message passing and graph convolution (GCN)",
          "GraphSAGE, GAT and inductive graph learning",
          "Graph pooling, batching and link prediction",
          "PyTorch training, datasets & checkpointing",
          "TensorFlow/Keras model workflows",
          "Model export, inference & profiling basics",
          "Portfolio benchmark design across modalities",
        ],
        video.aieDl,
        "Graph neural networks and production frameworks let you deploy deep learning across tabular, vision, text and graph data.",
        "Implement graph neural networks and benchmark PyTorch/TensorFlow models across modalities.",
      ),
      assignmentItem(
        "Assignment 04: Neural Network & Backpropagation from Scratch",
        "Implement a multilayer perceptron and manual backpropagation with NumPy, train it on a benchmark dataset and compare against a PyTorch autograd implementation. Submit code, gradient checks and training curves.",
        ["Forward/backward math correctness", "Gradient check and numerical stability", "Fair comparison with PyTorch", "Clear training analysis and documentation"],
      ),
      assignmentItem(
        "Assignment 05: CNN Image Classification & Object Detection Benchmark",
        "Fine-tune a CNN for image classification and run an object detection model on a curated dataset; report accuracy, mAP/IoU and error analysis. Submit notebook, metrics and failure-case gallery.",
        ["Classification pipeline and augmentation", "Detection/segmentation metric computation", "Error analysis and failure cases", "Reproducible training and inference code"],
      ),
      assignmentItem(
        "Assignment 06: PyTorch Sequence, Graph & Regularization Lab",
        "Build an LSTM/GRU sequence model and a graph neural network benchmark, compare normalization/regularization configurations and profile training. Submit code, ablations and summary report.",
        ["Sequence model correctness and masking", "Graph message-passing implementation", "Regularization/normalization ablation rigor", "Profiling and experiment documentation"],
      ),
      quizItem("Module 02 Quiz: Deep Learning and Neural Networks (90% Gate)"),
      projectItem(
        "Project 01: PyTorch Multi-Modal Tabular, Vision & Graph Benchmark Suite",
        "Deliver a reproducible PyTorch benchmark suite spanning tabular MLP/trees, vision CNN and graph GNN tasks with shared experiment tracking, metrics, error analysis and a final report recommending model trade-offs.",
        ["Multi-modal benchmark architecture", "Training reproducibility and experiment tracking", "Metric rigor across tabular/vision/graph tasks", "Error analysis and trade-off recommendations"],
      ),
    ],
  },
  {
    title: "Module 03: Generative AI and the Transformer Architecture",
    mission: "Mission 02 — Transformer Internals, Text Generation & Modern LLM Architectures",
    learningObjectives: [
      "Implement tokenization, embeddings, attention math and transformer blocks.",
      "Understand multi-head/cross-attention, positional methods and feed-forward networks.",
    ],
    items: [
      classItem(
        "Class 15: BPE, Embeddings & Tokenization",
        [
          "Byte-Pair Encoding (BPE) and subword tokenization",
          "WordPiece, SentencePiece and vocabulary design",
          "Token embeddings and embedding dimensions",
          "Special tokens, padding and truncation",
          "Tokenization impact on multilingual models",
          "Input embeddings and positional embeddings",
          "Vocabulary size and embedding parameter trade-offs",
        ],
        video.aieTransformer,
        "Tokenizer and embedding choices shape model cost, multilingual behavior and context length.",
        "Implement BPE-style tokenization and explain embedding tables and vocabulary trade-offs.",
      ),
      classItem(
        "Class 16: Q/K/V Math, \u221ad_k & Causal Masking",
        [
          "Query, Key and Value projections",
          "Scaled dot-product attention math",
          "Why attention divides by sqrt(d_k)",
          "Softmax normalization and attention weights",
          "Causal masking for autoregressive decoding",
          "Padding masks and masked attention",
          "Attention complexity O(n²) and memory cost",
          "Numerical stability in attention",
        ],
        video.aieTransformer,
        "Query/key/value attention with sqrt(d_k) scaling and causal masking is the heart of every transformer.",
        "Derive and implement scaled dot-product attention with causal and padding masks.",
      ),
      classItem(
        "Class 17: Multi-Head & Cross-Attention",
        [
          "Multi-head self-attention and head splitting",
          "Cross-attention between encoder and decoder",
          "Residual connections and layer normalization",
          "Output projection and attention head diversity",
          "Attention patterns: local, global and induction heads",
          "KV projections and head dimension math",
          "Dropout and training stability in attention",
          "Debugging attention maps and gradients",
        ],
        video.aieTransformer,
        "Multi-head and cross-attention let transformers model diverse token relationships and condition on external context.",
        "Implement multi-head attention and cross-attention inside a complete transformer block.",
      ),
      classItem(
        "Class 18: RoPE, ALiBi, YaRN & FFN",
        [
          "Absolute vs relative positional encodings",
          "Rotary Position Embeddings (RoPE)",
          "ALiBi linear attention bias",
          "YaRN and context-length extension",
          "Long-context interpolation and extrapolation",
          "Feed-forward networks (FFN) and expansion ratio",
          "SwiGLU and GeGLU activations",
          "Transformer block assembly and initialization",
        ],
        video.aieTransformer,
        "RoPE, ALiBi and YaRN determine how modern LLMs handle positions and extend context windows.",
        "Implement RoPE/ALiBi positional methods and a SwiGLU transformer FFN block.",
      ),
      assignmentItem(
        "Assignment 07: BPE Tokenizer, Embeddings & Attention Math Implementation",
        "Implement a BPE tokenizer, embedding lookup and scaled dot-product attention with sqrt(d_k) scaling, causal masking and softmax from scratch. Verify shapes/gradients and test edge cases.",
        ["BPE training and encoding correctness", "Embedding and attention math accuracy", "Masking and numerical stability", "Tests, diagrams and explanation"],
      ),
      assignmentItem(
        "Assignment 08: Transformer Block with RoPE/ALiBi, Multi-Head Attention & SwiGLU",
        "Assemble a full transformer block with multi-head/cross-attention, RoPE or ALiBi, RMSNorm/LayerNorm and SwiGLU FFN. Train on a tiny language modeling task and compare positional methods.",
        ["Block architecture and attention correctness", "Positional encoding implementation", "FFN/SwiGLU and normalization choices", "Training results and ablation evidence"],
      ),
      quizItem("Module 03 Quiz: Generative AI and the Transformer Architecture (90% Gate)"),
    ],
  },
  {
    title: "Module 04: How LLMs Generate Text",
    mission: "Mission 02 — Transformer Internals, Text Generation & Modern LLM Architectures",
    learningObjectives: [
      "Control generation quality with temperature, top-k/top-p, beam search and logprobs.",
      "Use constrained decoding, streaming and context management to reduce hallucinations.",
    ],
    items: [
      classItem(
        "Class 19: Temperature, Top-k/Top-p, Beam Search & Logprobs",
        [
          "Temperature, top-k and top-p sampling",
          "Greedy decoding and repetition penalties",
          "Beam search and length normalization",
          "Logprobs, likelihood scoring and confidence",
          "Stop tokens and generation limits",
          "Deterministic vs creative decoding presets",
          "Evaluating decoding impact on quality",
        ],
        video.aieTransformer,
        "Decoding parameters directly control determinism, creativity, latency and output reliability.",
        "Choose and tune decoding strategies with logprob-aware evaluation.",
      ),
      classItem(
        "Class 20: Constrained Decoding, Streaming & Hallucinations",
        [
          "Constrained decoding with grammars and JSON schemas",
          "Function-calling schema enforcement",
          "Server-Sent Events (SSE) streaming",
          "Context window budgeting and truncation",
          "\"Lost in the middle\" context placement effects",
          "Hallucination causes and mitigation",
          "Grounded citations and refusal behavior",
          "Reliability testing for structured generation",
        ],
        video.aieTransformer,
        "Constrained decoding and smart context management turn free-form generation into reliable production interfaces.",
        "Enforce structured outputs, stream tokens safely and reduce hallucination in context-heavy tasks.",
      ),
      assignmentItem(
        "Assignment 09: Decoding Strategies, Constrained JSON Generation & Streaming SSE Lab",
        "Build an experiment comparing greedy, temperature, top-k/top-p and beam decoding, implement schema-constrained JSON generation with retries and stream responses over SSE. Submit results table, code and reliability report.",
        ["Decoding comparison and metric analysis", "Schema-constrained output reliability", "SSE streaming and error handling", "Hallucination/edge-case evaluation"],
      ),
      quizItem("Module 04 Quiz: How LLMs Generate Text (90% Gate)"),
    ],
  },
  {
    title: "Module 05: Modern LLM Architecture",
    mission: "Mission 02 — Transformer Internals, Text Generation & Modern LLM Architectures",
    learningObjectives: [
      "Understand efficient attention, MoE, GQA and modern LLM block variants.",
      "Compare Flash Attention, Mamba, SwiGLU, MTP and DeepSeek-V4 design choices.",
    ],
    items: [
      classItem(
        "Class 21: Flash Attention, Sliding Window, Attention Sinks & Mamba",
        [
          "Flash Attention IO-aware exact attention",
          "Sliding window attention and local context",
          "Attention sinks for streaming stability",
          "Linear attention approximations",
          "Mamba & state-space models",
          "Looped transformers and weight sharing",
          "Efficiency vs quality trade-offs",
        ],
        video.aieTransformer,
        "Efficient attention and state-space variants enable longer context, faster inference and lower memory use.",
        "Compare Flash Attention, sliding window, attention sinks, linear attention and Mamba.",
      ),
      classItem(
        "Class 22: MoE, GQA, MLA, SwiGLU & DeepSeek-V4",
        [
          "Mixture-of-Experts (MoE) routing & experts",
          "Grouped-Query Attention (GQA)",
          "Multi-Head Latent Attention (MLA)",
          "SwiGLU feed-forward design",
          "Multi-Token Prediction (MTP)",
          "DeepSeek-V4 architecture innovations",
          "Parameter count vs active compute trade-offs",
          "Architecture selection for serving budgets",
        ],
        video.aieTransformer,
        "Modern frontier LLMs combine MoE, GQA/MLA and MTP to balance quality, memory and throughput.",
        "Explain and evaluate MoE, GQA, MLA, MTP and DeepSeek-V4 architecture choices.",
      ),
      classItem(
        "Class 23: Modern LLM Architecture Synthesis",
        [
          "Dense vs sparse MoE scaling",
          "Long-context architecture design",
          "KV cache and memory implications",
          "Hardware-aware architecture choices",
          "Routing, capacity and load balancing",
          "Scaling laws and compute-optimal sizing",
          "Architecture evaluation benchmarks",
          "Designing a mini-LLM architecture",
        ],
        video.aieTransformer,
        "Architecture decisions must align with context length, hardware, latency and cost constraints.",
        "Synthesize modern LLM architecture choices into a justified model design.",
      ),
      assignmentItem(
        "Assignment 10: Modern LLM Architecture Analysis — MoE, GQA, MLA, Flash Attention & Mamba",
        "Write a technical architecture analysis comparing MoE, GQA, MLA, Flash Attention, linear attention and Mamba on memory, latency, quality and serving complexity; include parameter/KV-cache calculations and a recommended stack.",
        ["Accurate architecture and math analysis", "Memory/KV-cache and latency trade-offs", "Evidence-based comparison", "Clear recommendation for a target workload"],
      ),
      quizItem("Module 05 Quiz: Modern LLM Architecture (90% Gate)"),
    ],
  },
  {
    title: "Module 06: Types of Language Models",
    mission: "Mission 02 — Transformer Internals, Text Generation & Modern LLM Architectures",
    learningObjectives: [
      "Compare SLMs, reasoning models, recursive LMs, diffusion LMs and system-one models.",
      "Build a mini-LLM architecture with modern components and constrained decoding.",
    ],
    items: [
      classItem(
        "Class 24: SLMs & Large Reasoning Models",
        [
          "Small Language Models (SLMs) and edge deployment",
          "Distillation and specialization for SLMs",
          "Large Reasoning Models and reasoning tokens",
          "Inference-time chain-of-thought",
          "Test-time compute scaling",
          "Reasoning benchmarks and cost trade-offs",
          "When smaller or reasoning models win",
        ],
        video.aieTransformer,
        "SLMs reduce cost/latency while reasoning models trade test-time compute for higher accuracy.",
        "Select between SLMs and reasoning models based on task, latency and budget.",
      ),
      classItem(
        "Class 25: Recursive LMs, Diffusion LMs & Jev System One Models",
        [
          "Recursive language models",
          "Diffusion language models",
          "Jev System One models",
          "Parallel vs autoregressive decoding",
          "Architecture and sampling differences",
          "Latency, quality and controllability trade-offs",
          "Emerging model paradigms and use cases",
        ],
        video.aieTransformer,
        "New language model families explore alternative compute patterns beyond standard autoregressive generation.",
        "Compare recursive, diffusion and system-one LMs and their practical trade-offs.",
      ),
      quizItem("Module 06 Quiz: Types of Language Models (90% Gate)"),
      projectItem(
        "Project 02: Mini-LLM Architecture from Scratch with RoPE, GQA, SwiGLU & Constrained Decoding",
        "Build and train a small decoder-only LLM with tokenizer, RoPE, GQA, SwiGLU FFN, causal attention and constrained decoding. Deliver training curves, sample generations, architecture notes and benchmark comparisons.",
        ["Architecture correctness across RoPE/GQA/SwiGLU", "Training stability and loss curves", "Constrained decoding and generation quality", "Documentation and benchmark evidence"],
      ),
    ],
  },
];

const aieModulesPart2: SeedModule[] = [
  {
    title: "Module 07: Training, Fine-Tuning, and Alignment",
    mission: "Mission 03 — Post-Training, Fine-Tuning, Alignment & Context Engineering",
    learningObjectives: [
      "Plan pretraining data, scaling and parameter-efficient fine-tuning.",
      "Apply distillation, model merging and RLHF/DPO/GRPO alignment methods safely.",
    ],
    items: [
      classItem(
        "Class 26: Pretraining, Chinchilla, Model Collapse & Synthetic Data",
        [
          "Pretraining objectives and corpus construction",
          "Chinchilla scaling laws and compute-optimal data",
          "Data quality, deduplication and contamination",
          "Synthetic data generation and filtering",
          "Model collapse and data feedback loops",
          "Continual learning and catastrophic forgetting",
          "Continual pretraining and domain adaptation",
        ],
        video.aiePostTrain,
        "Pretraining data and scaling decisions determine the capability ceiling of every downstream model.",
        "Plan a pretraining/data strategy using Chinchilla scaling and synthetic-data safeguards.",
      ),
      classItem(
        "Class 27: Instruction Tuning, LoRA, QLoRA & Prefix Tuning",
        [
          "Instruction tuning and supervised fine-tuning (SFT)",
          "High-quality instruction dataset design",
          "LoRA: low-rank adapters and rank selection",
          "QLoRA: 4-bit quantization for adapter training",
          "Prefix tuning and soft prompts",
          "Adapter training hyperparameters and evaluation",
          "Overfitting, catastrophic forgetting and data mix",
          "Serving multiple LoRA adapters",
        ],
        video.aiePostTrain,
        "LoRA and QLoRA make domain-specific model alignment affordable on modest GPU budgets.",
        "Fine-tune a model with LoRA/QLoRA instruction data and evaluate domain alignment.",
      ),
      classItem(
        "Class 28: Distillation, SLERP, TIES & DARE Merging",
        [
          "Knowledge distillation and teacher-student training",
          "Logit distillation, task distillation & rationale transfer",
          "Model merging with SLERP",
          "TIES merging and interference resolution",
          "DARE merge and sparsity-aware merging",
          "Model soup and checkpoint averaging",
          "Distillation/merging evaluation and pitfalls",
        ],
        video.aiePostTrain,
        "Distillation and model merging compress capabilities and combine fine-tunes without full retraining.",
        "Distill and merge models using SLERP/TIES/DARE and evaluate capability retention.",
      ),
      classItem(
        "Class 29: RLHF, Reward Models, PPO & Reward Hacking",
        [
          "RLHF pipeline and preference data collection",
          "Reward models and preference optimization",
          "PPO for language models and KL regularization",
          "Reward hacking and over-optimization",
          "Process reward models (PRMs) and step supervision",
          "Policy/ref model infrastructure",
          "Safety alignment and constitutional methods",
          "Evaluating reward model quality",
        ],
        video.aiePostTrain,
        "RLHF and PPO align model behavior to human preferences but require careful reward-model validation.",
        "Build a reward model and PPO/RLHF training plan with reward-hacking defenses.",
      ),
      classItem(
        "Class 30: DPO, GRPO, RLAIF, RLVR & AI Alignment",
        [
          "Direct Preference Optimization (DPO)",
          "Group Relative Policy Optimization (GRPO)",
          "RLAIF and AI-generated feedback",
          "RLVR (Reinforcement Learning with Verifiable Rewards)",
          "Reward-model-free and preference optimization variants",
          "AI alignment goals and failure modes",
          "Alignment evaluation and red-teaming",
          "Choosing SFT, PPO, DPO or GRPO",
        ],
        video.aiePostTrain,
        "DPO, GRPO, RLAIF and RLVR provide efficient alternatives for aligning reasoning and instruction-following models.",
        "Compare and implement alignment objectives from RLHF to DPO/GRPO with evaluation.",
      ),
      assignmentItem(
        "Assignment 11: Pretraining Data Curation, Chinchilla Scaling & Model Collapse Analysis",
        "Curate and deduplicate a small pretraining corpus, compute Chinchilla scaling estimates for a target model, and write an analysis of synthetic-data/model-collapse risks with mitigation plan.",
        ["Data curation, deduplication and contamination checks", "Chinchilla scaling calculations", "Model-collapse and synthetic-data risk analysis", "Clear methodology and mitigations"],
      ),
      assignmentItem(
        "Assignment 12: LoRA / QLoRA Instruction-Tuning & Distillation Pipeline",
        "Create an instruction dataset, fine-tune a small model with LoRA and QLoRA, distill outputs into a smaller student model and compare evaluation metrics. Submit training configs, metrics and sample outputs.",
        ["Instruction data quality and formatting", "LoRA/QLoRA training configuration", "Distillation pipeline and evaluation", "Reproducibility and comparative analysis"],
      ),
      assignmentItem(
        "Assignment 13: Preference Alignment Lab — Reward Model, PPO/DPO/GRPO & Reward-Hacking Audit",
        "Train or simulate a reward model, run a DPO or GRPO alignment experiment, and audit for reward hacking/alignment regressions with before/after evaluations. Submit code, eval tables and safety findings.",
        ["Reward/preference data quality", "DPO/GRPO/PPO objective correctness", "Reward-hacking and alignment audit", "Evaluation evidence and trade-off discussion"],
      ),
      quizItem("Module 07 Quiz: Training, Fine-Tuning, and Alignment (90% Gate)"),
    ],
  },
  {
    title: "Module 08: Prompt Engineering and Context Engineering",
    mission: "Mission 03 — Post-Training, Fine-Tuning, Alignment & Context Engineering",
    learningObjectives: [
      "Apply reasoning-oriented prompting patterns and structured prompt chains.",
      "Engineer, compact and cache context for reliable production prompts.",
    ],
    items: [
      classItem(
        "Class 31: In-Context Learning, CoT, Self-Consistency & ToT",
        [
          "In-context learning and few-shot examples",
          "Chain-of-Thought (CoT) prompting",
          "Self-consistency sampling",
          "Tree of Thoughts (ToT) and search-based reasoning",
          "Prompt chaining and decomposition",
          "System prompts and role framing",
          "Prompt templates, versioning & testing",
          "Reasoning prompt failure modes",
        ],
        video.aiePostTrain,
        "Reasoning prompts and prompt chains unlock much stronger performance without additional training.",
        "Design CoT, self-consistency, ToT and chained prompts with evaluation evidence.",
      ),
      classItem(
        "Class 32: Context Engineering, Compaction, Caching & System Prompts",
        [
          "Context engineering and context budgets",
          "Context compaction and summarization",
          "Prompt caching and cache-friendly prefixes",
          "System prompt architecture and instruction hierarchy",
          "Context ordering and lost-in-the-middle effects",
          "Retrieval context formatting and citations",
          "Context freshness and memory injection",
          "Production prompt/context regression tests",
        ],
        video.aiePostTrain,
        "Context engineering—what enters the window, in what order and cache state—decides production reliability and cost.",
        "Engineer, compact and cache context for reliable production LLM prompts.",
      ),
      assignmentItem(
        "Assignment 14: Prompt Chaining, Context Engineering & Compaction Benchmark",
        "Build a prompt-chain workflow with structured intermediate outputs, implement context compaction and prompt caching strategies, and benchmark quality/cost/latency against a naive baseline. Submit prompts, test results and analysis.",
        ["Prompt chain decomposition and reliability", "Context compaction strategy and fidelity", "Prompt caching and cost/latency analysis", "Evaluation methodology and failure analysis"],
      ),
      quizItem("Module 08 Quiz: Prompt Engineering and Context Engineering (90% Gate)"),
      projectItem(
        "Project 03: Domain-Aligned Reasoning Model with QLoRA + DPO/GRPO & Context Compaction",
        "Fine-tune a small domain reasoning model with QLoRA and preference optimization (DPO or GRPO), pair it with a compaction-aware prompt chain and evaluate reasoning quality, safety and latency. Submit checkpoints, eval report and demo.",
        ["QLoRA/SFT data and training quality", "DPO/GRPO alignment implementation", "Reasoning evaluation and failure analysis", "Context compaction integration and demo"],
      ),
    ],
  },
  {
    title: "Module 09: Vector Search and Retrieval-Augmented Generation (RAG)",
    mission: "Mission 04 — Vector Search, Advanced RAG & Autonomous AI Agents",
    learningObjectives: [
      "Build embeddings, ANN indexes and hybrid lexical/vector retrieval pipelines.",
      "Engineer advanced RAG with reranking, contextual retrieval, GraphRAG and Text-to-SQL.",
    ],
    items: [
      classItem(
        "Class 33: Embeddings, Matryoshka & Similarity",
        [
          "Embeddings and embedding model selection",
          "Matryoshka embeddings and dimension truncation",
          "Cosine similarity, dot product and normalization",
          "Vector dimensions, storage and latency trade-offs",
          "Multilingual and domain embeddings",
          "Embedding evaluation and drift",
          "Query/document embedding alignment",
        ],
        video.aieRagAgents,
        "Embedding quality and similarity metrics determine whether retrieval can find the right evidence.",
        "Choose embedding models and evaluate similarity quality for a retrieval domain.",
      ),
      classItem(
        "Class 34: Vector Databases, ANN, HNSW & PQ",
        [
          "Vector databases and storage architecture",
          "Approximate nearest neighbor (ANN) search",
          "HNSW graph indexing",
          "IVF and cluster-based indexes",
          "Product quantization (PQ) and compression",
          "Metadata filtering and hybrid filtering",
          "Index rebuilds, sharding & scaling",
          "Recall vs latency vs memory trade-offs",
        ],
        video.aieRagAgents,
        "Vector database indexing choices control retrieval latency, memory cost and recall at scale.",
        "Select and tune vector indexes (HNSW/PQ) for latency and recall targets.",
      ),
      classItem(
        "Class 35: Inverted Index, BM25, Hybrid Search, Rerankers & ColBERT",
        [
          "Inverted index fundamentals",
          "BM25 scoring and lexical search",
          "Semantic search vs keyword search",
          "Hybrid search and rank fusion",
          "Cross-encoder rerankers",
          "ColBERT late interaction retrieval",
          "Query expansion and search evaluation",
          "Combining lexical and dense retrieval",
        ],
        video.aieRagAgents,
        "Hybrid search and rerankers recover exact terms while preserving semantic recall.",
        "Build hybrid BM25 + vector retrieval with reranking and evaluate relevance.",
      ),
      classItem(
        "Class 36: Chunking, Contextual Retrieval, HyDE, Multi-Query & Caching",
        [
          "Chunking strategies and overlap",
          "Contextual retrieval and chunk enrichment",
          "Metadata, parent-child chunks & filters",
          "HyDE (Hypothetical Document Embeddings)",
          "Multi-query retrieval and query rewriting",
          "Embedding caching and semantic caching",
          "Context assembly, citations and token budgets",
          "Retrieval failure analysis and tuning",
        ],
        video.aieRagAgents,
        "Chunking, query rewriting and caching turn basic retrieval into fast, context-rich RAG.",
        "Design chunking, query expansion and context assembly for a production RAG pipeline.",
      ),
      classItem(
        "Class 37: Agentic RAG, GraphRAG, Vectorless RAG & Text-to-SQL",
        [
          "Agentic RAG and iterative retrieval loops",
          "GraphRAG and knowledge graph retrieval",
          "Vectorless RAG and structured search alternatives",
          "Text-to-SQL and database grounding",
          "Tool-based retrieval routing",
          "RAG evaluation and faithfulness metrics",
          "Hallucination prevention and citations",
          "RAG architecture selection",
        ],
        video.aieRagAgents,
        "Advanced RAG systems route between vector, lexical, graph and SQL retrieval depending on the question.",
        "Design an advanced RAG architecture using agentic, graph, vectorless or SQL retrieval as appropriate.",
      ),
      assignmentItem(
        "Assignment 15: Embeddings, Vector DB & Hybrid Search Evaluation",
        "Compare multiple embedding models and at least two vector index configurations, implement BM25 + vector hybrid retrieval and evaluate recall/MRR/nDCG on a labeled query set. Submit code, benchmark table and error analysis.",
        ["Embedding and index comparison rigor", "Hybrid retrieval fusion implementation", "Relevance evaluation metrics and dataset", "Error analysis and tuning recommendations"],
      ),
      assignmentItem(
        "Assignment 16: Production RAG Pipeline with Chunking, Reranking, HyDE & GraphRAG/Text-to-SQL",
        "Build a production RAG pipeline with chunking, metadata filters, reranker, HyDE/multi-query and either GraphRAG or Text-to-SQL routing. Include citations, refusal behavior and evaluation report.",
        ["Ingestion, chunking and metadata quality", "Hybrid/reranked retrieval and query expansion", "GraphRAG/Text-to-SQL routing correctness", "Citations, evaluation and production documentation"],
      ),
      quizItem("Module 09 Quiz: Vector Search and RAG (90% Gate)"),
    ],
  },
  {
    title: "Module 10: AI Agents and Agentic Systems",
    mission: "Mission 04 — Vector Search, Advanced RAG & Autonomous AI Agents",
    learningObjectives: [
      "Build tool-calling agents with loops, memory, MCP and multi-agent orchestration.",
      "Design computer-use, browser, HITL and deep research agents responsibly.",
    ],
    items: [
      classItem(
        "Class 38: Function Calling, Agent Loop, ReAct & Plan-and-Execute",
        [
          "Function calling and tool schema design",
          "Agent loop: observe, think, act & verify",
          "ReAct reasoning and acting pattern",
          "Plan-and-execute agents",
          "Reflection and self-critique loops",
          "Stop conditions, loop limits & cost controls",
          "Tool error recovery and validation",
          "Evaluating single-agent reliability",
        ],
        video.aieRagAgents,
        "Tool-calling loops are the core execution model of every AI agent.",
        "Implement a validated function-calling agent with ReAct or plan-and-execute loops.",
      ),
      classItem(
        "Class 39: Agent Memory Stack & ChatGPT Memory",
        [
          "Agent memory stack: working, episodic & semantic",
          "Short-term context vs long-term memory",
          "ChatGPT-style persistent memory patterns",
          "Vector memory and retrieval",
          "Memory write, update, dedupe & expiry rules",
          "User scoping, privacy and consent",
          "Memory evaluation and failure modes",
          "When not to give an agent memory",
        ],
        video.aieRagAgents,
        "Better agent memory improves continuity and personalization when scoped and evaluated carefully.",
        "Design a scoped agent memory stack with retrieval, update and privacy controls.",
      ),
      classItem(
        "Class 40: MCP, Agent Skills, OKF, Multi-Agent & A2A",
        [
          "Model Context Protocol (MCP) tools/resources",
          "Agent Skills and reusable capability packaging",
          "OKF (Open Knowledge Format) and tool interoperability",
          "Multi-agent systems and role specialization",
          "Sub-agents and delegation patterns",
          "A2A (Agent-to-Agent) protocol",
          "Orchestration, routing and shared state",
          "Permission boundaries across agents",
        ],
        video.aieRagAgents,
        "MCP, skills and A2A standardize how agents discover tools and collaborate across systems.",
        "Connect agents through MCP/A2A and orchestrate multi-agent collaboration safely.",
      ),
      classItem(
        "Class 41: Sakana Fugu, Computer-Use, Browser, HITL & Deep Research Agents",
        [
          "Sakana Fugu and adaptive agent systems",
          "Computer-use agents and UI automation",
          "Browser agents and web navigation",
          "Human-in-the-loop (HITL) approvals",
          "Deep research agents and citation workflows",
          "Sandboxing and side-effect controls",
          "Reliability, monitoring and failure recovery",
          "When autonomous agents beat workflows",
        ],
        video.aieRagAgents,
        "Computer-use and deep research agents extend autonomy but require sandboxing and human oversight.",
        "Design a sandboxed computer-use or deep research agent with human approval gates.",
      ),
      assignmentItem(
        "Assignment 17: Tool-Calling Agent with ReAct, Memory & MCP Tools",
        "Build an agent with validated tool schemas, ReAct/reflection loop, scoped memory and at least one MCP tool, including loop/cost limits and error recovery. Submit repo, traces and evaluation report.",
        ["Tool schema design and validation", "Agent loop, reflection and termination", "Memory and MCP integration", "Trace evidence, error handling and evaluation"],
      ),
      assignmentItem(
        "Assignment 18: Multi-Agent Orchestration, A2A & Human-in-the-Loop Deep Research Agent",
        "Design and implement a multi-agent deep research workflow with orchestrator, specialist sub-agents, A2A-style handoff contracts, citations and HITL approval before side effects. Submit architecture, traces and evaluation.",
        ["Multi-agent roles and handoff contracts", "Orchestration/state management correctness", "Citation-grounded deep research quality", "HITL approvals and safety controls"],
      ),
      quizItem("Module 10 Quiz: AI Agents and Agentic Systems (90% Gate)"),
    ],
  },
  {
    title: "Module 11: Agentic Engineering and Agent Frameworks",
    mission: "Mission 04 — Vector Search, Advanced RAG & Autonomous AI Agents",
    learningObjectives: [
      "Engineer agent harnesses, loops and graphs with clear definitions of done.",
      "Use LangChain/LangGraph, Claude Code and Cursor for reliable agentic development.",
    ],
    items: [
      classItem(
        "Class 42: Harness, Loop & Graph Engineering + Definition of Done",
        [
          "Agent harness architecture and guardrails",
          "Loop engineering: iteration, budget, exit conditions",
          "Graph engineering and state-machine agents",
          "Definition of Done (DoD) for agent tasks",
          "Verification, retries and error recovery",
          "Observability, tracing and replay",
          "Evaluating agent harness robustness",
        ],
        video.aieRagAgents,
        "Robust agents are products of harness, loop and graph engineering—not prompts alone.",
        "Design an agent harness with explicit loops, graph state and definitions of done.",
      ),
      classItem(
        "Class 43: LangChain, LangGraph, Claude Code & Cursor",
        [
          "LangChain components and tool abstractions",
          "LangGraph stateful graphs, nodes and edges",
          "Persistence, checkpoints and human interrupts",
          "Claude Code agentic development workflows",
          "Cursor AI editor workflows",
          "Framework trade-offs and vendor lock-in",
          "Testing and deploying agent graphs",
        ],
        video.aieRagAgents,
        "LangGraph, Claude Code and Cursor are core tools for building and operating agentic software.",
        "Implement a stateful LangGraph agent and use AI coding tools with clear workflow conventions.",
      ),
      assignmentItem(
        "Assignment 19: LangGraph Agent Harness with Definition-of-Done & Recovery",
        "Implement a LangGraph agent with typed state, tool nodes, checkpoints, human interrupt, explicit Definition of Done and recovery on tool failure. Submit graph diagram, code, traces and test suite.",
        ["Graph state and node design", "Definition of Done and exit enforcement", "Failure recovery and human interrupts", "Traces, tests and documentation"],
      ),
      quizItem("Module 11 Quiz: Agentic Engineering and Agent Frameworks (90% Gate)"),
      projectItem(
        "Project 04: Multi-Agent Knowledge & Deep Research Platform with Hybrid RAG, MCP & LangGraph",
        "Deliver a multi-agent research platform combining hybrid RAG, MCP tools, LangGraph orchestration, citations, HITL approvals and evaluation. Submit architecture, repo, demo, traces and eval report.",
        ["Multi-agent orchestration and state graph", "Hybrid RAG and MCP tool quality", "Citation grounding and research quality", "Evaluation, observability and deployment"],
      ),
    ],
  },
];

const aieModulesPart3: SeedModule[] = [
  {
    title: "Module 12: LLM Inference Engineering",
    mission: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems",
    learningObjectives: [
      "Optimize prefill/decode, KV cache, batching and GPU memory for LLM serving.",
      "Apply speculative decoding, quantization and serving engines like vLLM, SGLang and TensorRT-LLM.",
    ],
    items: [
      classItem(
        "Class 44: Prefill vs Decode, KV Cache, GPU VRAM & PagedAttention",
        [
          "Prefill vs decode phases of LLM inference",
          "Prefill/decode disaggregation",
          "KV cache structure and memory growth",
          "KV cache compression and quantization",
          "GPU VRAM budgeting and model weights",
          "PagedAttention and memory fragmentation",
          "Memory bandwidth and arithmetic intensity",
          "Inference profiling and bottleneck analysis",
        ],
        video.aieInference,
        "Understanding prefill/decode and KV-cache memory explains most LLM serving latency and cost.",
        "Calculate KV-cache/VRAM budgets and explain paged attention and disaggregation trade-offs.",
      ),
      classItem(
        "Class 45: Continuous Batching, Scheduling & Throughput",
        [
          "Static vs continuous batching",
          "Throughput vs latency trade-offs",
          "Token-level scheduling and queueing",
          "Request prioritization and fairness",
          "Prefix caching and cache reuse",
          "Prefill/decode scheduling policies",
          "Tail latency and SLO management",
          "Benchmarking serving configurations",
        ],
        video.aieInference,
        "Continuous batching raises GPU utilization without sacrificing per-token latency targets.",
        "Tune batching and scheduling policies for throughput and latency SLOs.",
      ),
      classItem(
        "Class 46: Speculative Decoding, N-gram, Medusa & EAGLE",
        [
          "Speculative decoding draft/target models",
          "N-gram speculative decoding",
          "Medusa multi-head drafting",
          "EAGLE predictive drafting",
          "Acceptance rates and speedup math",
          "Speculative decoding with structured output",
          "Benchmarking speculative latency and quality",
          "Choosing draft strategies by workload",
        ],
        video.aieInference,
        "Speculative decoding can dramatically cut decode latency while preserving exact target-model outputs.",
        "Evaluate speculative decoding methods and measure acceptance rates and latency speedups.",
      ),
      classItem(
        "Class 47: Quantization, Pruning, GGUF, llama.cpp, Ollama, vLLM, SGLang & TensorRT-LLM",
        [
          "Quantization: INT8, INT4, GPTQ, AWQ & FP8",
          "Pruning and sparsity for inference",
          "GGUF format and llama.cpp runtime",
          "Ollama local model serving",
          "vLLM high-throughput serving",
          "SGLang structured generation runtime",
          "TensorRT-LLM optimized deployment",
          "Selecting serving stack by hardware and latency",
        ],
        video.aieInference,
        "Quantization and serving engines determine which models can run economically on available GPU or edge hardware.",
        "Compare quantized model runtimes and choose a serving engine for a deployment target.",
      ),
      assignmentItem(
        "Assignment 20: Inference Optimization — Quantization, KV Cache, Speculative Decoding & vLLM Benchmark",
        "Benchmark a model across quantized variants and at least two serving configurations (for example llama.cpp/vLLM), measure latency, throughput, VRAM and quality, and implement or simulate speculative decoding. Submit benchmark harness and analysis.",
        ["VRAM/KV-cache calculation and measurement", "Quantization and serving engine comparison", "Latency/throughput benchmarking methodology", "Quality trade-off analysis and recommendation"],
      ),
      quizItem("Module 12 Quiz: LLM Inference Engineering (90% Gate)"),
    ],
  },
  {
    title: "Module 13: Evaluation and Observability",
    mission: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems",
    learningObjectives: [
      "Design LLM, RAG and agent evaluation suites using human and model-based judges.",
      "Instrument production AI systems with tracing, logging and observability.",
    ],
    items: [
      classItem(
        "Class 48: LLM Eval, Perplexity & LLM-as-a-Judge",
        [
          "LLM evaluation fundamentals and benchmarks",
          "Perplexity and intrinsic metrics",
          "Golden datasets and task-specific rubrics",
          "LLM-as-a-Judge evaluation pipelines",
          "Pairwise comparison and position bias",
          "Human review and inter-rater agreement",
          "Automated regression gates",
        ],
        video.aieInference,
        "A credible LLM eval suite combines task metrics, golden datasets and calibrated LLM-as-a-judge scoring.",
        "Build an LLM evaluation suite with perplexity, rubric scoring and LLM-as-a-judge.",
      ),
      classItem(
        "Class 49: RAG Eval, Agent Eval & Observability",
        [
          "RAG evaluation: recall, faithfulness & context relevance",
          "Answer groundedness and citation checks",
          "Agent evaluation and trajectory scoring",
          "Tool-use success and task completion metrics",
          "Observability, distributed tracing & span logs",
          "Cost, latency & error dashboards",
          "Online evaluation and feedback loops",
        ],
        video.aieInference,
        "RAG and agent systems need end-to-end observability and trajectory-level evals to catch silent failures.",
        "Instrument RAG/agent traces and evaluate retrieval, grounding, tool use and task success.",
      ),
      assignmentItem(
        "Assignment 21: LLM, RAG & Agent Evaluation Harness with LLM-as-a-Judge & Tracing",
        "Create a reusable evaluation harness covering LLM quality, RAG retrieval/faithfulness and agent trajectory success, including golden data, LLM-as-a-judge rubrics, tracing spans and regression thresholds. Submit harness, sample report and analysis.",
        ["Golden dataset and rubric design", "RAG/agent trajectory metric correctness", "LLM-as-a-judge calibration and bias awareness", "Tracing and regression reporting"],
      ),
      quizItem("Module 13 Quiz: Evaluation and Observability (90% Gate)"),
    ],
  },
  {
    title: "Module 14: AI Safety and Security",
    mission: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems",
    learningObjectives: [
      "Defend LLM applications against prompt injection, jailbreaks and data poisoning.",
      "Apply guardrails, red-teaming and model watermarking practices.",
    ],
    items: [
      classItem(
        "Class 50: Guardrails & Prompt Injection",
        [
          "LLM guardrails and layered defense",
          "Input/output filtering and policy enforcement",
          "Direct and indirect prompt injection",
          "Tool sandboxing and least-privilege scopes",
          "Instruction hierarchy and data isolation",
          "PII redaction and content moderation",
          "Evaluation of guardrail coverage",
        ],
        video.aieInference,
        "Guardrails and prompt-injection defenses prevent untrusted content from hijacking model behavior or tools.",
        "Implement layered guardrails against direct and indirect prompt injection.",
      ),
      classItem(
        "Class 51: Jailbreaking, Watermarking & Data Poisoning",
        [
          "Jailbreaking techniques and red-team testing",
          "Adversarial prompt evaluation",
          "LLM watermarking for provenance",
          "Data poisoning attacks and training-data hygiene",
          "Model supply-chain and dependency risk",
          "Defense-in-depth and incident response for AI",
          "Safety evaluation and reporting",
        ],
        video.aieInference,
        "Red-teaming, watermarking and poisoning defenses protect model integrity and provenance.",
        "Red-team an LLM app and design defenses for jailbreaks, poisoning and watermarking.",
      ),
      assignmentItem(
        "Assignment 22: Guardrails, Prompt-Injection Red Team & Data Poisoning Defense Lab",
        "Red-team a lab LLM application with direct/indirect injection and jailbreak attempts, implement input/output guardrails and tool isolation, and audit a dataset for poisoning signals. Submit attack tests, defenses and residual-risk report.",
        ["Attack coverage across injection and jailbreaks", "Guardrail and tool-isolation implementation", "Data hygiene and poisoning audit", "Residual risk analysis and documentation"],
      ),
      quizItem("Module 14 Quiz: AI Safety and Security (90% Gate)"),
    ],
  },
  {
    title: "Module 15: Multimodal AI and Generative Models",
    mission: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems",
    learningObjectives: [
      "Understand vision-language representations, diffusion/flow-matching generative models.",
      "Evaluate text-to-video, 3D/multimodal systems and deepfake detection.",
    ],
    items: [
      classItem(
        "Class 52: Multimodal AI, ViT, Image Embeddings, CLIP, VLM & VLA",
        [
          "Multimodal AI architecture patterns",
          "Vision Transformer (ViT)",
          "Image embeddings and visual encoders",
          "CLIP contrastive vision-language training",
          "Vision-Language Models (VLMs)",
          "Vision-Language-Action (VLA) models",
          "Multimodal alignment and evaluation",
        ],
        video.aieInference,
        "ViT, CLIP and VLM encoders connect visual input to language reasoning and multimodal agents.",
        "Explain ViT, CLIP, VLM and VLA representations and evaluate multimodal alignment.",
      ),
      classItem(
        "Class 53: Diffusion, Flow Matching, GANs, VAEs & Super-Resolution",
        [
          "Diffusion models and denoising process",
          "Flow matching and consistency models",
          "GANs and adversarial training",
          "VAEs and latent spaces",
          "Super-resolution and image restoration",
          "Conditioning, control nets and editing",
          "Generative image evaluation metrics",
        ],
        video.aieInference,
        "Diffusion, flow matching and latent models power modern image, video and 3D generation.",
        "Compare diffusion, flow matching, GAN and VAE approaches for generative image tasks.",
      ),
      classItem(
        "Class 54: Text-to-Video, NeRF & Deepfake Detection",
        [
          "Text-to-video generation architectures",
          "Temporal consistency and video diffusion",
          "NeRF and 3D neural representations",
          "3D Gaussian splatting and scene capture",
          "Deepfake generation and detection",
          "Media watermarking and provenance",
          "Safety, bias and evaluation for generative media",
        ],
        video.aieInference,
        "Video, 3D and deepfake systems require new quality, provenance and detection controls.",
        "Evaluate text-to-video/NeRF systems and design deepfake detection/provenance checks.",
      ),
      quizItem("Module 15 Quiz: Multimodal AI and Generative Models (90% Gate)"),
    ],
  },
  {
    title: "Module 16: AI Infrastructure, Deployment, and System Design",
    mission: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems",
    learningObjectives: [
      "Plan AI hardware, distributed training, deployment topologies and LLMOps.",
      "Design AI systems with gateways, routing, observability and realtime protocols.",
    ],
    items: [
      classItem(
        "Class 55: GPU, CUDA, TPU, LPU, NPU & Distributed Training",
        [
          "GPU architecture, CUDA and kernel fundamentals",
          "TPU, LPU and NPU accelerators",
          "Distributed training: DDP, FSDP & tensor/pipeline parallelism",
          "Mixed precision and bf16/fp8 training",
          "Gradient checkpointing and activation memory",
          "Communication overhead and scaling efficiency",
          "Hardware selection for training vs serving",
        ],
        video.aieInference,
        "Training and serving costs are dominated by accelerator choice, memory and distributed communication.",
        "Map AI training/serving workloads to GPU/TPU/LPU/NPU hardware and parallelism strategies.",
      ),
      classItem(
        "Class 56: Cloud vs On-Device, Federated Learning & Model Ops",
        [
          "Cloud vs on-device inference trade-offs",
          "Federated learning and privacy-preserving training",
          "Model serving architectures",
          "Model registry and versioning",
          "Feature stores and training-serving skew",
          "Data/image/feature drift monitoring",
          "Rollback and model lifecycle management",
        ],
        video.aieInference,
        "Deployment topology and data infrastructure determine latency, privacy and long-term model reliability.",
        "Design model serving, registry, feature store and drift monitoring for an AI product.",
      ),
      classItem(
        "Class 57: Shadow Deployment, LLMOps vs MLOps, TFLite, LLM Routing & Gateway",
        [
          "Shadow deployment and canary releases",
          "LLMOps vs MLOps differences",
          "TFLite and edge/on-device deployment",
          "LLM routing across models and providers",
          "AI gateway: auth, rate limits, caching & observability",
          "Cost controls and fallback providers",
          "Incident response and rollout safety",
        ],
        video.aieInference,
        "LLMOps adds prompt/evals routing and gateway concerns on top of traditional MLOps release discipline.",
        "Design an AI gateway with model routing, fallbacks, caching and safe rollout strategy.",
      ),
      classItem(
        "Class 58: AI System Design, SSE/WebSockets & WebRTC",
        [
          "AI system design and capacity estimation",
          "Queues, workers and async pipelines",
          "Caching layers and token/embedding caches",
          "SSE, WebSockets and WebRTC for realtime AI",
          "Reliability, retries and SLOs",
          "Privacy, tenancy and data isolation",
          "End-to-end system design interview framework",
        ],
        video.aieInference,
        "System design for AI combines classic scalability with model routing, token budgets and realtime streaming.",
        "Design a production AI system with scaling, streaming, reliability and cost controls.",
      ),
      assignmentItem(
        "Assignment 23: Production AI Gateway with Routing, Observability & System Design",
        "Design and prototype an AI gateway with provider routing, rate limits, caching, fallback, structured logging/tracing and an architecture diagram covering scaling, security and SLOs. Submit design doc, code and load-test notes.",
        ["Gateway routing, caching and fallback design", "Observability and SLO instrumentation", "Scalability and capacity estimation", "Security, privacy and architecture trade-offs"],
      ),
      quizItem("Module 16 Quiz: AI Infrastructure, Deployment, and System Design (90% Gate)"),
      projectItem(
        "Project 05: Production vLLM/SGLang Gateway with Guardrails, Routing & Eval Harness",
        "Build a production-ready inference gateway over vLLM or SGLang with model routing, guardrails, caching, structured logs/traces, eval harness hooks and load-test benchmarks. Submit repo, architecture diagram, metrics and runbook.",
        ["Serving engine integration and routing", "Guardrails and safety enforcement", "Observability, eval hooks and cost controls", "Load testing, operational runbook and documentation"],
      ),
    ],
  },
];

const aieModulesPart4: SeedModule[] = [
  {
    title: "Module 17: Voice AI Agents: Architecture, Turn-Taking, and Interruptions",
    mission: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews",
    learningObjectives: [
      "Compare voice agent architectures and design turn-taking with endpointing and VAD.",
      "Handle barge-in, interruptions, overlap and full-duplex voice evaluation.",
    ],
    items: [
      classItem(
        "Class 59: Cascaded vs S2S, Half vs Full-Duplex, Endpointing & VAD",
        [
          "Cascaded ASR → LLM → TTS vs speech-to-speech (S2S) voice agents",
          "Half-duplex vs full-duplex conversation",
          "Voice activity detection (VAD)",
          "Endpointing and turn-taking fundamentals",
          "Turn-taking latency vs accuracy trade-offs",
          "Architecture selection for latency and control",
          "Realtime audio pipeline components",
        ],
        video.aieVoice,
        "Voice agents feel natural only when architecture, VAD and turn-taking are designed together.",
        "Compare cascaded vs S2S and half vs full-duplex architectures and configure VAD/endpointing.",
      ),
      classItem(
        "Class 60: Dynamic Endpointing, Long Pauses & Noise vs Interruption",
        [
          "Dynamic endpointing strategies",
          "Long pauses and hesitation handling",
          "Noise vs genuine interruption classification",
          "False interruptions and recovery",
          "Endpointing thresholds and adaptive timers",
          "Turn-taking with disfluencies",
          "Measuring endpointing quality",
        ],
        video.aieVoice,
        "Fixed endpointing cuts users off or feels sluggish; dynamic endpointing separates pauses from real interruptions.",
        "Design adaptive endpointing that handles pauses, noise and false interruptions reliably.",
      ),
      classItem(
        "Class 61: Barge-In, Buffer Clearing, Backchannels & Overlap",
        [
          "Barge-in detection and interruption policy",
          "Buffer clearing for ASR/TTS and tool calls",
          "Backchannels and acknowledgement sounds",
          "Overlap handling and speaker separation",
          "Echo cancellation and self-talk detection",
          "Interruption-aware context repair",
          "Barge-in evaluation metrics",
        ],
        video.aieVoice,
        "Users interrupt naturally; barge-in and buffer clearing keep conversations responsive and coherent.",
        "Implement barge-in, overlap handling and backchannels in a full-duplex voice agent.",
      ),
      classItem(
        "Class 62: Context Truncation, VAP & Turn Prediction",
        [
          "Context truncation in long voice sessions",
          "Voice Activity Projection (VAP)",
          "Turn prediction and anticipation models",
          "Overlap-aware turn state",
          "Memory and summary compaction for calls",
          "Realtime state updates",
          "Evaluating turn prediction accuracy",
        ],
        video.aieVoice,
        "VAP and turn prediction models let voice agents anticipate turns instead of reacting only after silence.",
        "Apply context truncation and VAP/turn-prediction models to realtime voice conversations.",
      ),
      classItem(
        "Class 63: Full-Duplex GRPO Benchmarks & Voice Failure Modes",
        [
          "Full-duplex dialogue training fundamentals",
          "GRPO benchmarks for full-duplex voice agents",
          "Speech-to-speech training data",
          "Synthetic caller evaluation",
          "Turn-taking metrics and latency scoring",
          "Overlap and interruption failure analysis",
          "Continuous evaluation for voice releases",
        ],
        video.aieVoice,
        "Full-duplex benchmarks expose whether a voice agent can listen, think and speak gracefully under overlap.",
        "Design a full-duplex GRPO/benchmark evaluation plan for voice agents.",
      ),
      quizItem("Module 17 Quiz: Voice AI Agents — Architecture, Turn-Taking, and Interruptions (90% Gate)"),
    ],
  },
  {
    title: "Module 18: Voice AI Agents: Latency, Audio, and Telephony",
    mission: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews",
    learningObjectives: [
      "Engineer voice latency budgets, streaming audio and realtime transport.",
      "Integrate telephony, DTMF/AMD and warm call transfer into production voice agents.",
    ],
    items: [
      classItem(
        "Class 64: Latency Budgets, TTFA, Streaming TTS & Quick Replies",
        [
          "Latency budgets for voice agents",
          "Voice-to-voice latency measurement",
          "TTFA (time to first audio)",
          "Sentence chunking for streaming TTS",
          "Streaming TTS head-start",
          "Speculative replies and prefetching",
          "Fillers and slow tool hiding",
          "Latency instrumentation and SLOs",
        ],
        video.aieVoice,
        "Perceived voice quality is dominated by voice-to-voice latency and time to first audio.",
        "Build a latency budget and implement streaming TTS, chunking and speculative response techniques.",
      ),
      classItem(
        "Class 65: Frames, Sample Rates, WebRTC, WebSocket, Opus & Jitter",
        [
          "Audio frames, PCM and sample rates",
          "WebRTC vs WebSocket transport",
          "Opus codec and bitrate trade-offs",
          "Jitter buffer and packet ordering",
          "Packet loss concealment (PLC)",
          "Noise suppression and echo cancellation",
          "Audio quality measurement",
        ],
        video.aieVoice,
        "Choosing the right realtime transport and audio codec prevents jitter, dropouts and robotic speech.",
        "Configure frames, Opus, jitter buffering and PLC for reliable realtime voice transport.",
      ),
      classItem(
        "Class 66: Phone Calls, SIP/RTP, Phone ASR, DTMF, AMD & Outbound Agents",
        [
          "Phone calls and PSTN integration",
          "SIP/RTP fundamentals",
          "Phone ASR constraints and codecs",
          "DTMF detection and handling",
          "Answering machine detection (AMD)",
          "Outbound agent pacing and compliance",
          "Call routing and telephony providers",
        ],
        video.aieVoice,
        "Telephony adds codecs, signaling and compliance constraints that separate demos from production voice agents.",
        "Integrate a voice agent with SIP/RTP telephony, DTMF and outbound calling controls.",
      ),
      classItem(
        "Class 67: Reliability & Warm Call Transfer",
        [
          "Warm call transfer with context handoff",
          "Transfer failure detection and fallback",
          "Call recording and consent compliance",
          "Retry and redial policies",
          "Telephony latency and quality monitoring",
          "Call state persistence",
          "Production voice incident runbooks",
        ],
        video.aieVoice,
        "Warm transfers and failover keep live customer calls from dropping when automation needs a human.",
        "Design warm-transfer handoff, call state persistence and telephony reliability controls.",
      ),
      assignmentItem(
        "Assignment 24: Full-Duplex Voice Agent with Barge-In, Telephony & Low-Latency Streaming",
        "Build a low-latency voice agent pipeline with VAD/endpointing, streaming ASR/TTS, barge-in handling, warm transfer and a telephony-style interface; measure TTFA and voice-to-voice latency. Submit architecture, demo recording, latency report and tests.",
        ["Realtime architecture and streaming pipeline", "Barge-in, turn-taking and context recovery", "Telephony/warm-transfer integration", "Latency benchmarking and reliability tests"],
      ),
      quizItem("Module 18 Quiz: Voice AI Agents — Latency, Audio, and Telephony (90% Gate)"),
    ],
  },
  {
    title: "Module 19: Voice AI Agents: Conversation Design, Speech Models, and Production",
    mission: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews",
    learningObjectives: [
      "Design voice prompts, tool calling, call state and voice-specific UX.",
      "Tune speech models, codecs, evaluation and production operations for voice agents.",
    ],
    items: [
      classItem(
        "Class 68: Voice System Prompts, Function Calling, Call State & Ending",
        [
          "Voice system prompts and conversational constraints",
          "Voice function calling and tool selection",
          "Structured inputs from speech",
          "Confirm/correct flows and read-back",
          "Call state machines and multi-step flows",
          "Multi-agent voice handoffs",
          "Call ending and follow-up rules",
        ],
        video.aieVoice,
        "Voice conversations need concise prompts, explicit call state and confirmation loops to avoid misunderstandings.",
        "Design voice prompts, call state transitions and safe voice tool calling.",
      ),
      classItem(
        "Class 69: SSML, Pronunciation, Emotion/Style TTS, Voice Fine-Tuning & DPO",
        [
          "SSML markup and prosody control",
          "Pronunciation dictionaries and phonetic control",
          "Emotion and style TTS",
          "Voice fine-tuning for brand/persona",
          "DPO for TTS preference alignment",
          "TTS quality evaluation and listening tests",
          "Multilingual voice design",
        ],
        video.aieVoice,
        "SSML, pronunciation control and voice fine-tuning make synthetic speech understandable and trustworthy.",
        "Tune TTS with SSML, pronunciation dictionaries and fine-tuning/DPO evaluation.",
      ),
      classItem(
        "Class 70: Streaming ASR, Keyword Boosting, Contextual Biasing, Conformer & TDT",
        [
          "Streaming ASR and partial transcripts",
          "Keyword boosting and contextual biasing",
          "Accent fine-tuning for ASR",
          "Chunked Conformer architectures",
          "TDT (Transducer-based decoding) ASR",
          "Spoken language models",
          "ASR evaluation and WER analysis",
        ],
        video.aieVoice,
        "Domain-specific ASR accuracy depends on streaming decoders, biasing and accent-aware models.",
        "Configure streaming ASR with keyword boosting, contextual biasing and accent adaptation.",
      ),
      classItem(
        "Class 71: Audio Adapters, Speech Reasoning Gap, Codecs, S2S Data & Language Switching",
        [
          "Audio adapters for speech-language models",
          "Speech reasoning gap and audio understanding",
          "Low frame-rate codecs",
          "FSQ (finite scalar quantization) audio tokens",
          "Streaming codecs",
          "S2S (speech-to-speech) training data",
          "Language switching in multilingual calls",
        ],
        video.aieVoice,
        "Speech-native models require compressed audio representations and careful handling of reasoning and language switches.",
        "Explain audio adapters/codecs and evaluate speech reasoning and multilingual switching.",
      ),
      classItem(
        "Class 72: Simulated Callers, Voice Metrics, Call Debugging & Live Guardrails",
        [
          "Simulated callers for evaluation",
          "Voice agent metrics and task success",
          "Call debugging with full transcripts and timings",
          "Live guardrails during calls",
          "Sensitive-intent and compliance detection",
          "Interruption and recovery testing",
          "Feedback loops for conversation improvement",
        ],
        video.aieVoice,
        "Simulated callers and structured debugging expose turn-taking, guardrail and task failures before customers do.",
        "Build simulated caller tests, voice metrics and live guardrail checks.",
      ),
      classItem(
        "Class 73: Scaling Voice Agents — Concurrency, Cost/Min, Load & Escalation",
        [
          "Concurrent call scaling and capacity planning",
          "Cost per minute modeling and optimization",
          "Load testing realtime audio pipelines",
          "Fallback and human escalation policies",
          "Observability for live calls",
          "Compliance and retention for call data",
          "Incident response for voice outages",
        ],
        video.aieVoice,
        "Voice operations succeed when concurrency, per-minute cost and human escalation are engineered explicitly.",
        "Capacity-plan and cost-model a production voice deployment with escalation and observability.",
      ),
      classItem(
        "Class 74: Voice Production Synthesis & Architecture Review",
        [
          "End-to-end voice architecture review",
          "Realtime pipeline integration and versioning",
          "Telephony compliance and consent",
          "Audio/prompt/model rollout strategies",
          "End-to-end QA and regression testing",
          "Latency and cost optimization synthesis",
          "Production readiness checklist",
        ],
        video.aieVoice,
        "Production voice systems require coherent versioning, compliance and QA across audio, prompts and models.",
        "Lead an architecture review and production-readiness audit for a voice AI agent.",
      ),
      quizItem("Module 19 Quiz: Voice AI Agents — Conversation Design, Speech Models, and Production (90% Gate)"),
      projectItem(
        "Project 06: Sub-500ms Full-Duplex Voice AI Agent with Barge-In & Telephony",
        "Build a production-oriented full-duplex voice agent with streaming ASR/TTS, VAD/endpointing, barge-in, tool calling, live guardrails, telephony/SIP-style integration and sub-500ms target TTFA. Deliver architecture, code, demo recordings, latency/cost report and evaluation results.",
        ["Sub-500ms latency engineering and measurement", "Full-duplex barge-in and turn-taking correctness", "Voices, tools and conversational quality", "Telephony integration and production readiness"],
      ),
    ],
  },
  {
    title: "Module 20: Frontier Ideas in AI",
    mission: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews",
    learningObjectives: [
      "Understand frontier directions: JEPA, world models, recursive self-improvement, mechanistic interpretability and sparse autoencoders.",
    ],
    items: [
      classItem(
        "Class 75: JEPA, World Models, Recursive Self-Improvement, Mechanistic Interpretability & Sparse Autoencoders",
        [
          "JEPA (Joint Embedding Predictive Architectures)",
          "World models and predictive representation learning",
          "Recursive self-improvement and AI feedback loops",
          "Mechanistic interpretability of neural circuits",
          "Sparse autoencoders (SAEs) and feature discovery",
          "Frontier safety and governance implications",
        ],
        video.aieVoice,
        "Frontier research directions shape the next generation of AI systems, safety tools and engineering roles.",
        "Explain JEPA, world models, recursive self-improvement, mechanistic interpretability and SAEs.",
      ),
      quizItem("Module 20 Quiz: Frontier Ideas in AI (90% Gate)"),
    ],
  },
  {
    title: "Module 21: Prepare for AI Engineering Interviews",
    mission: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews",
    learningObjectives: [
      "Prepare for AI engineering and system design interviews and defend the capstone.",
      "Deliver an end-to-end production agentic and voice AI platform.",
    ],
    items: [
      classItem(
        "Class 76: AI Engineering Interview Questions & Architecture Trade-offs",
        [
          "Transformer/LLM architecture interview questions",
          "RAG and vector search trade-off questions",
          "Agent design, tool calling and MCP interviews",
          "Fine-tuning/alignment interview scenarios",
          "Inference, GPU/VRAM and serving trade-offs",
          "Voice AI systems and latency budget questions",
          "System design and production reliability interviews",
          "Project storytelling, metrics and behavioral prep",
        ],
        video.aieVoice,
        "AI engineering interviews test architecture judgment, trade-offs, debugging and clear communication.",
        "Answer AI engineering, system design and project-defense questions confidently.",
      ),
      quizItem("Module 21 Final Mastery Quiz (90% Gate)"),
      capstoneItem(
        "Project 07: End-to-End Production Agentic & Voice AI Platform",
        "Deliver a complete production AI platform combining an LLM/RAG application, agentic tool use with MCP, evaluation/observability, safety guardrails, inference optimization and a realtime voice interface. Include architecture, code, eval results, deployment, latency/cost report and demo. Submit repository, demo and technical defense materials.",
        ["End-to-end architecture and production deployment", "RAG, agentic orchestration and MCP integration", "Evaluation, observability and safety guardrails", "Inference/voice latency and cost optimization", "Demo, documentation and architecture defense"],
      ),
      mockItem(
        "Professor Tou Live Voice AI Engineering & System Design Mock Interview",
        "Complete a live voice mock interview with Professor Tou covering AI engineering fundamentals, transformer/RAG/agent trade-offs, inference and voice latency budgets, system design and defense of your capstone architecture and evaluation results.",
      ),
    ],
  },
];

const aieCourse: SeedCourse = {
  code: "PL-AIE-401",
  slug: "complete-ai-engineering-course",
  category: "Science",
  title: "Complete AI Engineering Course",
  summary: "A six-mission, 22-module AI engineering flagship covering ML/DL foundations, transformer internals, fine-tuning and alignment, advanced RAG and agents, inference/evals/safety/multimodal infrastructure, realtime voice agents, frontier AI and interview preparation.",
  language: "English",
  totalHours: 152,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["monaco", "excalidraw"],
  missions: [
    { title: "Mission 01 — Foundations of Machine Learning & Deep Learning", trackKey: "shared" },
    { title: "Mission 02 — Transformer Internals, Text Generation & Modern LLM Architectures", trackKey: "shared" },
    { title: "Mission 03 — Post-Training, Fine-Tuning, Alignment & Context Engineering", trackKey: "shared" },
    { title: "Mission 04 — Vector Search, Advanced RAG & Autonomous AI Agents", trackKey: "shared" },
    { title: "Mission 05 — Production LLM Inference, Evals, AI Safety & Multimodal Systems", trackKey: "shared" },
    { title: "Mission 06 — Real-Time Voice AI Agents, Frontier AI & Career Interviews", trackKey: "shared" },
  ],
  modules: [...aieModulesPart1, ...aieModulesPart2, ...aieModulesPart3, ...aieModulesPart4],
};

const aisdModulesPart1: SeedModule[] = [
  {
    title: "Module 01: AI System Design Foundations & LLM Inference Mechanics",
    mission: "Mission 01 — AI Infrastructure Foundations, Inference Engines & Hardware",
    learningObjectives: [
      "Compare AI system design with regular distributed system design and review LLM token/inference mechanics.",
      "Select inference engines and hardware accelerators using latency, throughput and billing metrics.",
    ],
    items: [
      classItem(
        "Class 01: AI vs. Regular System Design, Tokens, BPE & QKV Recap",
        [
          "AI system design vs regular system design",
          "Tokens, BPE tokenization & token budgets",
          "Autoregressive generation loop",
          "QKV attention recap and KV cache implications",
          "Model context window and sequence length constraints",
          "Request lifecycle from prompt to streamed tokens",
          "Key system design bottlenecks in LLM applications",
        ],
        video.aisdInfra,
        "AI system design shares distributed-systems fundamentals but adds model-specific state, token economics and GPU constraints.",
        "Frame AI system design problems around tokens, model inference and distributed infrastructure.",
      ),
      classItem(
        "Class 02: Inference Engines — vLLM, SGLang, TensorRT-LLM, TGI, llama.cpp, GGUF & Ollama",
        [
          "Inference engines: vLLM, SGLang, TensorRT-LLM & TGI",
          "llama.cpp, GGUF and Ollama local runtimes",
          "Continuous batching and paged attention in serving engines",
          "Structured generation support and prefix caching",
          "Hosted vs self-hosted inference trade-offs",
          "Engine benchmarks: throughput, latency and hardware fit",
          "Serving stack selection criteria",
        ],
        video.aisdInfra,
        "The serving engine determines throughput, latency, memory efficiency and feature support for every LLM request.",
        "Compare vLLM, SGLang, TensorRT-LLM, TGI, llama.cpp/GGUF and Ollama for a target workload.",
      ),
      classItem(
        "Class 03: AI Hardware & Inference Metrics — GPU HBM, TPU, LPU SRAM, TTFT, TPS, TPOT & Token Billing",
        [
          "GPU architecture and HBM memory bandwidth",
          "TPU vs LPU SRAM vs NPU accelerators",
          "TTFT (time to first token) and TPS/TPOT metrics",
          "Throughput, concurrency and goodput trade-offs",
          "Input, output and reasoning token billing",
          "VRAM sizing for weights and KV cache",
          "Hardware cost-performance trade-offs",
        ],
        video.aisdInfra,
        "Hardware memory type and inference metric definitions drive every capacity and cost decision.",
        "Estimate TTFT/throughput/VRAM and map workloads to GPU, TPU, LPU or NPU hardware.",
      ),
      assignmentItem(
        "Assignment 01: AI System Design Foundations, Token Math & Inference Engine Selection",
        "Model a realistic LLM feature: calculate token volumes, TTFT/TPOT targets, VRAM needs and input/output/reasoning billing, then compare at least three inference engines and hardware choices with a justified recommendation.",
        ["Token, latency and billing math accuracy", "VRAM and throughput estimation", "Inference engine and hardware comparison", "Clear architecture recommendation and trade-offs"],
      ),
      quizItem("Module 01 Quiz: AI System Design Foundations & LLM Inference Mechanics (90% Gate)"),
    ],
  },
  {
    title: "Module 02: Prefill & Decode Phases, Scaling & Auto-Scaling",
    mission: "Mission 01 — AI Infrastructure Foundations, Inference Engines & Hardware",
    learningObjectives: [
      "Analyze prefill/decode phases, disaggregation and parallelism strategies.",
      "Design auto-scaling and warm-pool strategies for unpredictable LLM demand.",
    ],
    items: [
      classItem(
        "Class 04: Compute-Bound Prefill vs. Memory-Bound Decode & Chunked Prefill",
        [
          "Compute-bound prefill phase",
          "Memory-bound decode phase",
          "Chunked prefill and scheduling effects",
          "KV cache growth during decode",
          "Time-to-first-token vs inter-token latency",
          "Batching interaction with prefill/decode",
          "Profiling prefill/decode bottlenecks",
        ],
        video.aisdInfra,
        "Prefill and decode have opposite hardware bottlenecks, so scheduling them together requires careful design.",
        "Explain and profile prefill vs decode bottlenecks and apply chunked prefill.",
      ),
      classItem(
        "Class 05: Prefill-Decode Disaggregation, NVLink/InfiniBand/RDMA & Parallelism",
        [
          "Prefill-Decode disaggregation architecture",
          "NVLink, InfiniBand and RDMA transport",
          "Vertical vs horizontal scaling",
          "Tensor parallelism vs pipeline parallelism",
          "Data parallelism and expert parallelism basics",
          "KV cache transfer overhead across nodes",
          "Fault tolerance in distributed inference",
        ],
        video.aisdInfra,
        "Disaggregation and interconnect choice determine how efficiently large models scale across GPUs and nodes.",
        "Design a disaggregated/parallel inference topology with appropriate interconnects.",
      ),
      classItem(
        "Class 06: Auto-Scaling, Warm Pools & Capacity Planning",
        [
          "Auto-scaling for LLM serving",
          "Warm pools and cold-start mitigation",
          "Scaling signals: queue depth, TTFT, GPU utilization",
          "Scale-up/scale-down hysteresis and cooldowns",
          "Burst capacity and provider fallback",
          "Cost-aware auto-scaling policies",
          "Load forecast and capacity buffers",
        ],
        video.aisdInfra,
        "GPU cold starts break latency SLOs; warm pools and queue-aware auto-scaling keep capacity ready.",
        "Design an auto-scaling policy with warm pools, metrics and cost safeguards.",
      ),
      assignmentItem(
        "Assignment 02: Prefill/Decode Bottleneck Analysis & Auto-Scaling Plan",
        "Given a workload profile, analyze prefill vs decode bottlenecks, evaluate chunked prefill and disaggregation, choose parallelism, and design an auto-scaling plan with warm pools and scaling metrics. Submit calculations, diagrams and runbook.",
        ["Prefill/decode bottleneck diagnosis", "Disaggregation and parallelism design", "Warm pool and auto-scaling policy", "Capacity/cost trade-off analysis"],
      ),
      quizItem("Module 02 Quiz: Prefill & Decode Phases, Scaling & Auto-Scaling (90% Gate)"),
    ],
  },
  {
    title: "Module 03: Back-of-the-Envelope Estimation & LLM Load Balancing",
    mission: "Mission 01 — AI Infrastructure Foundations, Inference Engines & Hardware",
    learningObjectives: [
      "Perform back-of-the-envelope token, GPU, memory and cost estimation.",
      "Design LLM-aware load balancing with outstanding-token and prefix-aware routing.",
    ],
    items: [
      classItem(
        "Class 07: Back-of-the-Envelope Token, GPU & Cost Estimation",
        [
          "Token/request estimation per user journey",
          "GPU count and VRAM estimation math",
          "Latency and throughput capacity calculations",
          "Input/output/reasoning cost estimation",
          "Storage and vector DB sizing",
          "Peak vs average load estimation",
          "Sensitivity analysis and assumptions",
        ],
        video.aisdInfra,
        "Interviewers and architects judge estimates by clear assumptions and defensible order-of-magnitude math.",
        "Estimate tokens, GPUs, VRAM, latency and cost for a production LLM system.",
      ),
      classItem(
        "Class 08: LLM Load Balancing — Least Outstanding Tokens, Prefix-Aware Routing & Sticky Sessions",
        [
          "Why round-robin load balancing fails for LLMs",
          "Least Outstanding Tokens scheduling",
          "Prefix-aware routing and cache locality",
          "Sticky sessions and session-affinity trade-offs",
          "Queue-aware and capacity-aware routing",
          "Health checks and slow-worker ejection",
          "Routing observability and fairness",
        ],
        video.aisdInfra,
        "Token-level LLM scheduling and prefix locality dramatically improve cache hit rate and tail latency.",
        "Design a load balancer using outstanding-token, prefix-aware and sticky-session strategies.",
      ),
      assignmentItem(
        "Assignment 03: Back-of-the-Envelope GPU, Token & Cost Estimation Pack",
        "Produce a complete estimation pack for a multi-tenant AI product: request/token volumes, GPU/VRAM sizing, latency/throughput capacity, monthly cost and load-balancing strategy with sensitivity ranges.",
        ["Assumption clarity and token estimation", "GPU/VRAM and throughput math", "Cost modeling and sensitivity analysis", "Load balancing strategy justification"],
      ),
      quizItem("Module 03 Quiz: Back-of-the-Envelope Estimation & LLM Load Balancing (90% Gate)"),
      projectItem(
        "Project 01: High-Throughput Self-Hosted LLM Inference Cluster Design",
        "Design a high-throughput self-hosted LLM inference cluster covering hardware selection, serving engines, prefill/decode strategy, parallelism, caching, load balancing, auto-scaling and cost model. Deliver architecture diagrams, calculations, failure analysis and rollout plan.",
        ["Hardware and serving engine selection", "Prefill/decode, parallelism and caching architecture", "Load balancing and auto-scaling design", "Cost model, reliability and rollout plan"],
      ),
    ],
  },
  {
    title: "Module 04: Caching in AI & Model Routing",
    mission: "Mission 02 — Multi-Layer Caching, LLM Routing, Vector Search & Production RAG",
    learningObjectives: [
      "Design multi-layer KV, prompt, semantic and embedding caching.",
      "Route requests across models using rule, classifier, embedding and cascade strategies.",
    ],
    items: [
      classItem(
        "Class 09: KV Cache, PagedAttention & KV Cache Compression",
        [
          "KV Cache lifecycle and memory cost",
          "PagedAttention memory management",
          "KV Cache Compression: quantization",
          "Token eviction from KV cache",
          "GQA/MQA and MLA compression",
          "KV cache hit rate and prefix sharing",
          "Memory/latency/quality trade-offs",
        ],
        video.aisdCache,
        "KV cache is the largest memory consumer in LLM serving; compression and reuse determine scale and cost.",
        "Design KV cache sizing, paged attention and compression strategies for a serving cluster.",
      ),
      classItem(
        "Class 10: Prompt Cache, Semantic Cache & Embedding Cache",
        [
          "Prompt cache vs KV cache reuse",
          "Semantic cache with similarity thresholds",
          "Semantic cache tenant isolation",
          "Cache invalidation and freshness",
          "Embedding cache for retrieval pipelines",
          "False-positive similarity risks",
          "Cache hit-rate and cost observability",
        ],
        video.aisdCache,
        "Well-designed caching layers cut latency and spend without leaking data across tenants or serving stale answers.",
        "Design prompt, semantic and embedding caches with safe thresholds and tenant isolation.",
      ),
      classItem(
        "Class 11: LLM Routing — Rule, Classifier, Embedding, LLM-as-Router & Cascade",
        [
          "Rule-based model routing",
          "Classifier-based routing",
          "Embedding-based routing",
          "LLM-as-Router patterns",
          "Cascade routing from small to large models",
          "Quality, latency and cost routing objectives",
          "Routing evaluation and fallback",
        ],
        video.aisdCache,
        "Model routing matches each request to the cheapest model that meets quality and latency needs.",
        "Choose and evaluate rule, classifier, embedding, LLM-as-router and cascade routing strategies.",
      ),
      assignmentItem(
        "Assignment 04: Multi-Layer Caching & LLM Routing Design",
        "Design a caching and routing architecture for a production AI assistant: KV/prompt/semantic/embedding caches, tenant isolation, thresholds, routing policies, fallbacks and cost/quality evaluation plan.",
        ["Cache layer design and invalidation", "Semantic cache threshold and isolation safety", "Routing policy quality/cost trade-offs", "Metrics, fallbacks and evaluation plan"],
      ),
      quizItem("Module 04 Quiz: Caching in AI & Model Routing (90% Gate)"),
    ],
  },
  {
    title: "Module 05: Vector Databases & Embeddings Pipelines",
    mission: "Mission 02 — Multi-Layer Caching, LLM Routing, Vector Search & Production RAG",
    learningObjectives: [
      "Select ANN indexes and vector databases for scale, recall and cost.",
      "Build embedding pipelines with model selection and Matryoshka compression.",
    ],
    items: [
      classItem(
        "Class 12: Vector Databases, Cosine/Dot Product, ANN, HNSW, IVF+PQ, DiskANN & ScaNN",
        [
          "Cosine similarity vs dot product",
          "ANN indexes: HNSW",
          "IVF+PQ indexing and quantization",
          "DiskANN and ScaNN trade-offs",
          "Incremental/batch indexing pipelines",
          "Metadata filtering and hybrid vector filters",
          "Recall vs latency vs memory benchmarking",
        ],
        video.aisdCache,
        "ANN index choice and memory layout determine vector search latency and recall at production scale.",
        "Benchmark and select HNSW, IVF+PQ, DiskANN or ScaNN for a retrieval workload.",
      ),
      classItem(
        "Class 13: Embedding Pipelines, Model Selection & Matryoshka Embeddings",
        [
          "Embedding model selection: Voyage 4, OpenAI, Cohere embed-v4, Gemini Embedding 2, BGE-M3",
          "Multilingual and domain embedding evaluation",
          "Matryoshka embeddings and dimension truncation",
          "Batch embedding jobs and cost controls",
          "Embedding versioning and reindexing",
          "Normalization, chunking and metadata alignment",
          "Embedding drift and quality monitoring",
        ],
        video.aisdCache,
        "Embedding model and dimension choices affect retrieval quality, storage and reindexing cost.",
        "Build an embedding pipeline and evaluate Voyage 4, OpenAI, Cohere, Gemini and BGE-M3 options.",
      ),
      assignmentItem(
        "Assignment 05: Vector Database Benchmark, ANN Index & Embedding Pipeline",
        "Build an embedding pipeline, benchmark at least two ANN indexes and two embedding models (including Matryoshka truncation), and report recall, latency, memory and cost trade-offs. Submit code, benchmark tables and index recommendation.",
        ["Embedding pipeline reproducibility", "ANN index benchmark methodology", "Recall/latency/memory trade-off analysis", "Model selection and reindexing plan"],
      ),
      quizItem("Module 05 Quiz: Vector Databases & Embeddings Pipelines (90% Gate)"),
    ],
  },
  {
    title: "Module 06: Production & Next-Gen RAG Systems",
    mission: "Mission 02 — Multi-Layer Caching, LLM Routing, Vector Search & Production RAG",
    learningObjectives: [
      "Design parsing, chunking, hybrid search and reranking for production RAG.",
      "Apply agentic, graph, vectorless RAG and context-window management techniques.",
    ],
    items: [
      classItem(
        "Class 14: Document Parsing, OCR, Tables, Chunking & Contextual Retrieval",
        [
          "Document parsing, OCR and layout extraction",
          "Table extraction and structured metadata",
          "Chunking strategies and overlap",
          "Contextual retrieval and chunk enrichment",
          "Parent-child chunks and metadata filters",
          "Ingestion queues and document versioning",
          "Parsing quality evaluation",
        ],
        video.aisdCache,
        "RAG accuracy is capped by document parsing, chunk quality and metadata enrichment.",
        "Design a parsing and chunking pipeline with contextual retrieval and table handling.",
      ),
      classItem(
        "Class 15: Hybrid Search (BM25 + Vector/RRF), HyDE, Query Rewriting, Rerankers & ColBERT",
        [
          "BM25 + vector hybrid search",
          "Reciprocal Rank Fusion (RRF)",
          "HyDE and query rewriting",
          "Multi-query retrieval",
          "Cross-encoder rerankers",
          "ColBERT late interaction",
          "Retrieval evaluation and fusion tuning",
        ],
        video.aisdCache,
        "Hybrid retrieval, query transformation and reranking consistently outperform naive vector search.",
        "Design hybrid BM25+vector retrieval with RRF, HyDE, rewriting and rerankers.",
      ),
      classItem(
        "Class 16: Agentic RAG, GraphRAG, Vectorless RAG & Retrieval Routing",
        [
          "Agentic RAG and iterative retrieval",
          "GraphRAG and knowledge graphs",
          "Vectorless RAG and structured search",
          "Text-to-SQL and database grounding",
          "Retrieval routing across indexes/tools",
          "RAG evaluation and citations",
          "Failure analysis and fallback retrieval",
        ],
        video.aisdCache,
        "Advanced RAG architectures choose between vector, graph, structured and agentic retrieval per query.",
        "Design agentic, GraphRAG and vectorless RAG paths with routing and evaluation.",
      ),
      classItem(
        "Class 17: Context Window Management — Context Rot, Lost in the Middle, RoPE Decay & Compaction",
        [
          "Context Rot and attention degradation",
          "Lost in the Middle positioning effects",
          "RoPE Decay in long contexts",
          "Truncation and summarization",
          "Sliding window context",
          "Context Compaction",
          "Hierarchical memory for long sessions",
          "Context budget monitoring and evaluation",
        ],
        video.aisdCache,
        "Managing the context window with compaction and positioning prevents degradation and surprise token costs.",
        "Design context-window management with compaction, summary memory and positioning strategies.",
      ),
      assignmentItem(
        "Assignment 06: Parsing, Chunking & Hybrid Search with BM25, RRF, HyDE & Rerankers",
        "Build a RAG ingestion and hybrid retrieval pipeline with parsing/OCR handling, chunking, BM25+vector RRF, HyDE/query rewriting and rerankers; evaluate on a labeled retrieval set. Submit code, metrics and failure analysis.",
        ["Parsing and chunking quality", "Hybrid search, RRF and query transformation", "Reranking and ColBERT evaluation", "Retrieval metrics and failure analysis"],
      ),
      assignmentItem(
        "Assignment 07: Context Window, GraphRAG & Agentic/Vectorless RAG Design",
        "Design an advanced RAG architecture including context compaction, hierarchical memory, GraphRAG or vectorless/Text-to-SQL routing and an agentic retrieval loop. Include context budget calculations, eval plan and failure safeguards.",
        ["Context window and memory management design", "GraphRAG/vectorless routing architecture", "Agentic retrieval loop and safeguards", "Evaluation and capacity/cost plan"],
      ),
      quizItem("Module 06 Quiz: Production & Next-Gen RAG Systems (90% Gate)"),
      projectItem(
        "Project 02: Enterprise Multi-Source Knowledge Engine with Hybrid, Graph & Vectorless RAG",
        "Deliver an enterprise knowledge engine design combining multi-source ingestion, hybrid search, reranking, GraphRAG/vectorless routing, context compaction and evaluation. Submit architecture diagrams, retrieval eval results, capacity/cost model and implementation plan.",
        ["Multi-source ingestion and hybrid retrieval", "Graph/vectorless RAG routing and evaluation", "Context management and grounding quality", "Architecture, scaling and cost documentation"],
      ),
    ],
  },
];

const aisdModulesPart2: SeedModule[] = [
  {
    title: "Module 07: Streaming, Async Queues, Rate Limiting & The AI Gateway",
    mission: "Mission 03 — Serving Infrastructure, AI Gateway, AI Agents & Multi-Agent Protocols",
    learningObjectives: [
      "Design realtime streaming, async queues and multi-dimensional rate limits.",
      "Architect AI gateway layers for auth, routing, observability and governance.",
    ],
    items: [
      classItem(
        "Class 18: Streaming — SSE [DONE] vs WebSockets & Long LB Timeouts",
        [
          "SSE streaming and [DONE] event semantics",
          "WebSockets vs SSE for AI applications",
          "Long load balancer timeouts and idle connections",
          "Proxy buffering and response flushing",
          "Reconnect, resume and partial-response handling",
          "Backpressure and client disconnect handling",
          "Streaming observability and error envelopes",
        ],
        video.aisdServing,
        "Token streaming requires transport, proxy and timeout configuration that differs from regular request/response APIs.",
        "Design SSE vs WebSocket streaming with safe timeouts, resume and backpressure handling.",
      ),
      classItem(
        "Class 19: Async Job Queues — Kafka vs SQS/RabbitMQ",
        [
          "Async job_id request/response pattern",
          "Queue selection: Kafka vs SQS vs RabbitMQ",
          "Worker pools and concurrency limits",
          "Idempotency keys and retry semantics",
          "Dead-letter queues and poison messages",
          "Job status APIs and webhook callbacks",
          "Long-running document/embedding jobs",
        ],
        video.aisdServing,
        "Long AI tasks should run asynchronously with job IDs, durable queues and observable worker pools.",
        "Design an async job queue architecture using job IDs, idempotency and dead-letter handling.",
      ),
      classItem(
        "Class 20: Multi-Dimensional Rate Limiting & AI Gateway Architecture",
        [
          "Rate limiting dimensions: TPM, RPM, concurrent & cost-based",
          "Token-aware rate limiting and quotas",
          "AI Gateway architecture: Portkey, LiteLLM, Kong, Envoy, Bedrock",
          "Gateway auth, routing, caching & guardrails",
          "Provider failover and budget controls",
          "Gateway observability and audit logs",
          "Multi-tenant quota isolation",
        ],
        video.aisdServing,
        "AI gateways centralize model routing, quotas, safety and observability across providers and tenants.",
        "Design an AI gateway with TPM/RPM/concurrency/cost limits, routing and provider failover.",
      ),
      assignmentItem(
        "Assignment 08: Streaming, Async Queue & Multi-Dimensional Rate-Limit Architecture",
        "Design the request plane for an AI product: SSE/WebSocket streaming, async job-ID queue choice, multi-dimensional rate limits (TPM/RPM/concurrency/cost) and an AI Gateway architecture with routing, failover and observability. Submit diagrams, schemas and failure-mode analysis.",
        ["Streaming transport and timeout design", "Queue selection and job lifecycle correctness", "Multi-dimensional rate-limit and quota design", "AI gateway architecture and observability"],
      ),
      quizItem("Module 07 Quiz: Streaming, Async Queues, Rate Limiting & The AI Gateway (90% Gate)"),
    ],
  },
  {
    title: "Module 08: AI Agents, Tool Calling, MCP, Skills & Memory",
    mission: "Mission 03 — Serving Infrastructure, AI Gateway, AI Agents & Multi-Agent Protocols",
    learningObjectives: [
      "Design agent loops, graphs, tool calling, MCP integrations and skills.",
      "Build structured outputs and a four-layer agent memory stack.",
    ],
    items: [
      classItem(
        "Class 21: Agent Foundations, AI Orchestration vs Agents, Loop & Graph Engineering",
        [
          "Five core parts of an AI agent",
          "AI orchestration vs AI agents",
          "Loop Engineering and stop conditions",
          "Graph Engineering with LangGraph & LangChain",
          "State, checkpoints and recovery",
          "Agent harness, budgets and guardrails",
          "Observability and failure isolation",
        ],
        video.aisdServing,
        "Reliable agents come from explicit loop/graph engineering and orchestration rather than open-ended prompting.",
        "Design an agent harness with loop/graph engineering, state and stop conditions.",
      ),
      classItem(
        "Class 22: ReAct, Plan-and-Execute, Reflection, Deep Research & Computer-Use Agents",
        [
          "ReAct reasoning-and-acting loop",
          "Plan-and-Execute agents",
          "Reflection and self-critique patterns",
          "Deep Research agents and citation chains",
          "Computer-Use & Browser Agents",
          "Sandboxing, permissions and side-effect limits",
          "Evaluating reasoning and tool trajectories",
        ],
        video.aisdServing,
        "Different agent patterns fit different task structures; computer-use and deep research require strict sandboxing.",
        "Select and design ReAct, plan-and-execute, reflection, deep research or computer-use agent patterns.",
      ),
      classItem(
        "Class 23: Tool Calling, MCP, Agent Skills & Structured Output",
        [
          "Tool Calling schemas and validation",
          "Model Context Protocol (MCP) servers/tools",
          "Agent Skills and SKILL.md Progressive Disclosure",
          "OKF (Open Knowledge Format) interoperability",
          "Structured Output and schema enforcement",
          "Tool permissions and side-effect approval",
          "Tool observability and error recovery",
        ],
        video.aisdServing,
        "Standardized tools, MCP and skills let agents reuse capabilities safely across products.",
        "Design tool schemas, MCP integration, agent skills and structured output validation.",
      ),
      classItem(
        "Class 24: 4-Layer Agent Memory Stack — Write, Read, Update & Forget",
        [
          "4-layer Agent Memory Stack",
          "Memory Write policies and validation",
          "Memory Read and retrieval relevance",
          "Memory Update and conflict resolution",
          "Memory Forget, expiry and privacy",
          "Scoped memory and tenant boundaries",
          "Memory evaluation and quality control",
        ],
        video.aisdServing,
        "Agent memory must explicitly define write/read/update/forget policies to avoid stale or leaking context.",
        "Design a scoped agent memory stack with write, read, update and forget governance.",
      ),
      assignmentItem(
        "Assignment 09: Tool-Calling Agent with MCP, Skills & Memory Stack",
        "Design a production tool-calling agent with MCP integration, skill packaging (SKILL.md progressive disclosure), structured output validation and a 4-layer memory stack with write/read/update/forget policies. Include guardrails, traces and evaluation plan.",
        ["Tool/MCP schema and permission design", "Agent loop, skills and structured output", "Memory stack lifecycle and scoping", "Reliability, observability and eval plan"],
      ),
      quizItem("Module 08 Quiz: AI Agents, Tool Calling, MCP, Skills & Memory (90% Gate)"),
    ],
  },
  {
    title: "Module 09: Multi-Agent Systems, SubAgents & A2A Protocol",
    mission: "Mission 03 — Serving Infrastructure, AI Gateway, AI Agents & Multi-Agent Protocols",
    learningObjectives: [
      "Design multi-agent roles, communication and orchestration patterns.",
      "Integrate sub-agents, A2A agent cards/JSON-RPC and MCP together.",
    ],
    items: [
      classItem(
        "Class 25: Multi-Agent Principles, Roles & Orchestration Patterns",
        [
          "Specialization, communication & coordination",
          "Roles: orchestrator, worker, router, planner, critic, tool specialist",
          "Sequential, parallel, router, hierarchical & graph patterns",
          "Shared state vs isolated context",
          "Task handoff contracts and failure propagation",
          "Cost/latency control in multi-agent systems",
          "Evaluating multi-agent trajectories",
        ],
        video.aisdServing,
        "Multi-agent decomposition helps only when roles, coordination patterns and handoffs are explicit.",
        "Design multi-agent roles and orchestration patterns with clear handoff contracts.",
      ),
      classItem(
        "Class 26: AI SubAgents & A2A Agent2Agent Protocol",
        [
          "AI SubAgents and delegation boundaries",
          "A2A Agent2Agent Protocol architecture",
          "Agent Cards and capability discovery",
          "JSON-RPC message transport in A2A",
          "MCP + A2A combined architecture",
          "Authentication, authorization and trust boundaries",
          "A2A failure handling and observability",
        ],
        video.aisdServing,
        "Sub-agents and A2A standardize cross-agent delegation and discovery across tools and organizations.",
        "Design sub-agent delegation and an A2A protocol integration with MCP and trust controls.",
      ),
      assignmentItem(
        "Assignment 10: Multi-Agent Orchestration & A2A Protocol Design",
        "Design a multi-agent enterprise workflow with role definitions, orchestration pattern, sub-agent delegation, A2A Agent Cards/JSON-RPC flows and combined MCP+A2A trust boundaries. Include sequence diagrams, failure handling and evaluation plan.",
        ["Role and orchestration pattern choice", "A2A Agent Card/JSON-RPC design", "MCP+A2A security and trust boundaries", "Failure handling, observability and eval plan"],
      ),
      quizItem("Module 09 Quiz: Multi-Agent Systems, SubAgents & A2A Protocol (90% Gate)"),
      projectItem(
        "Project 03: Multi-Agent Enterprise Operations Platform with AI Gateway, MCP & A2A",
        "Design a multi-agent enterprise operations platform combining AI gateway, MCP tools, A2A agent discovery, orchestration graph, human approvals, observability and governance. Deliver architecture diagrams, protocols, failure analysis, capacity/cost model and implementation roadmap.",
        ["AI gateway and MCP/A2A protocol architecture", "Multi-agent orchestration and handoffs", "Security, approvals and observability", "Scaling, cost and implementation roadmap"],
      ),
    ],
  },
  {
    title: "Module 10: Multimodal Systems, Real-Time Voice AI & Edge Inference",
    mission: "Mission 04 — Multimodal AI, Real-Time Voice Agents, Edge AI, Safety & Compliance",
    learningObjectives: [
      "Design multimodal storage, token-cost and edge inference architectures.",
      "Architect realtime voice AI including latency budgets, barge-in and telephony.",
    ],
    items: [
      classItem(
        "Class 27: Multimodal Systems & Token Costs",
        [
          "Blob storage and signed access for media",
          "Image/audio/video preprocessing pipelines",
          "Multimodal token costs and billing",
          "Vision-language model input sizing",
          "Multimodal embedding & retrieval",
          "Media caching and CDN integration",
          "Privacy and retention for multimodal blobs",
        ],
        video.aisdSafety,
        "Multimodal systems have unique blob-storage, preprocessing and token-cost characteristics.",
        "Design multimodal ingestion, storage, caching and token-cost budgeting.",
      ),
      classItem(
        "Class 28: Edge AI & On-Device Inference",
        [
          "Edge AI & on-device inference architecture",
          "SLMs and on-device model sizing",
          "Quantization and distillation for edge",
          "NPUs and mobile accelerators",
          "Hybrid routing between device and cloud",
          "Federated learning and privacy",
          "OTA model updates and telemetry",
        ],
        video.aisdSafety,
        "Edge inference reduces latency and privacy risk while requiring aggressive model compression and hybrid fallback.",
        "Design an edge inference architecture with SLM compression, NPU deployment and hybrid cloud routing.",
      ),
      classItem(
        "Class 29: Real-Time Voice AI Architecture, Latency & Turn-Taking",
        [
          "Cascaded vs Speech-to-Speech voice agents",
          "Sub-800ms latency budget",
          "TTFA and sentence chunking",
          "Streaming TTS and speculative replies",
          "Fillers and slow tool hiding",
          "Turn detection, VAD and VAP",
          "Instant barge-in and context truncation",
          "Voice pipeline observability",
        ],
        video.aisdSafety,
        "Voice agents must hit sub-800ms turn latency while handling interruptions and streaming output naturally.",
        "Design a sub-800ms realtime voice pipeline with turn detection, barge-in and streaming TTS.",
      ),
      classItem(
        "Class 30: Voice Telephony, Spoken Prompts, SSML & Voice Scaling",
        [
          "WebRTC, Opus, SIP, RTP, DTMF and AMD",
          "Warm transfer and human escalation",
          "Spoken prompts and voice prompt design",
          "SSML and pronunciation control",
          "Simulated callers and voice evaluation",
          "Voice scaling, concurrency and cost per minute",
          "Call compliance, recording and retention",
        ],
        video.aisdSafety,
        "Telephony integration, clear spoken prompts and cost/scaling models turn voice demos into reliable phone agents.",
        "Design telephony integration, spoken prompting/SSML and voice scaling/cost controls.",
      ),
      assignmentItem(
        "Assignment 11: Multimodal, Edge & Real-Time Voice AI System Design",
        "Design a multimodal and realtime voice platform with blob storage, token-cost model, edge fallback strategy, sub-800ms voice pipeline, barge-in, telephony/warm transfer and scaling/cost plan. Submit architecture diagrams and capacity calculations.",
        ["Multimodal storage and token-cost budgeting", "Edge inference and hybrid routing design", "Realtime voice latency/turn-taking/barge-in", "Telephony, scaling and cost analysis"],
      ),
      quizItem("Module 10 Quiz: Multimodal Systems, Real-Time Voice AI & Edge Inference (90% Gate)"),
    ],
  },
  {
    title: "Module 11: Guardrails, Prompt Injection Defense, Red Teaming & Watermarking",
    mission: "Mission 04 — Multimodal AI, Real-Time Voice Agents, Edge AI, Safety & Compliance",
    learningObjectives: [
      "Design layered input/output guardrails and dual-LLM prompt-injection defenses.",
      "Run AI red-team toolchains and apply watermarking/provenance defenses.",
    ],
    items: [
      classItem(
        "Class 31: Guardrails, Prompt Injection & Dual-LLM Pattern",
        [
          "Input and Output Guardrails",
          "Direct & Indirect Prompt Injection",
          "Code Gates and schema validation",
          "Dual LLM Pattern: privileged vs quarantined model",
          "Tool sandboxing and least privilege",
          "Instruction hierarchy and data isolation",
          "Guardrail observability and tuning",
        ],
        video.aisdSafety,
        "Layered guardrails and dual-LLM isolation contain untrusted content before it can trigger privileged actions.",
        "Design layered guardrails and a dual-LLM architecture for prompt-injection defense.",
      ),
      classItem(
        "Class 32: Data Poisoning, AI Red Teaming & LLM Watermarking",
        [
          "Data poisoning threats and training-data hygiene",
          "AI Red Teaming with Garak, PyRIT, Promptfoo & DeepTeam",
          "Adversarial test suites and regression gates",
          "LLM Watermarking and provenance",
          "Indirect injection and exfiltration tests",
          "Incident response and safety reporting",
          "Defense-in-depth evaluation",
        ],
        video.aisdSafety,
        "Red-team tooling and watermarking quantify exposure and protect model provenance and trust.",
        "Build an AI red-team suite using Garak, PyRIT, Promptfoo or DeepTeam and define watermarking defenses.",
      ),
      assignmentItem(
        "Assignment 12: Guardrails, Dual-LLM Prompt Defense & AI Red Team Lab",
        "Design and test layered guardrails with a dual-LLM privileged/quarantined architecture, run prompt-injection/jailbreak/poisoning tests with an AI red-team toolchain and document watermarking/provenance controls. Submit test results, defense design and residual risk report.",
        ["Guardrail and dual-LLM architecture design", "Prompt-injection/jailbreak/poisoning tests", "Red-team tool coverage and evidence", "Watermarking, risk assessment and mitigations"],
      ),
      quizItem("Module 11 Quiz: Guardrails, Prompt Injection Defense, Red Teaming & Watermarking (90% Gate)"),
    ],
  },
  {
    title: "Module 12: Data Privacy, Compliance & Multi-Tenancy",
    mission: "Mission 04 — Multimodal AI, Real-Time Voice Agents, Edge AI, Safety & Compliance",
    learningObjectives: [
      "Map AI privacy/compliance obligations across GDPR, HIPAA, EU AI Act and DPDP.",
      "Design multi-tenant isolation, audit logging and PII protection.",
    ],
    items: [
      classItem(
        "Class 33: Privacy & Compliance — GDPR, HIPAA, EU AI Act, DPDP, PII Redaction & Data Residency",
        [
          "GDPR, HIPAA, EU AI Act and DPDP obligations",
          "PII detection and redaction with Presidio",
          "Data residency and regional processing",
          "No-train clauses and BAA contracts",
          "Data minimization and retention policies",
          "Consent, deletion and subject access requests",
          "Vendor/model data-handling assessment",
        ],
        video.aisdSafety,
        "AI systems handling personal or health data must align model/vendor choices with legal and residency obligations.",
        "Map GDPR/HIPAA/EU AI Act/DPDP requirements and design PII redaction and data residency controls.",
      ),
      classItem(
        "Class 34: Audit Logs & Multi-Tenant Isolation",
        [
          "Audit logging for prompts, tools and data access",
          "Multi-tenant isolation architecture",
          "Tenant-scoped caching and vector indexes",
          "RBAC and per-tenant policy enforcement",
          "Encryption at rest/in transit and key management",
          "Data lifecycle, export and deletion",
          "Compliance evidence and incident audit trails",
        ],
        video.aisdSafety,
        "Multi-tenant AI platforms need strict tenant boundaries, auditability and cryptographic isolation.",
        "Design multi-tenant isolation, audit logging and RBAC for a regulated AI platform.",
      ),
      assignmentItem(
        "Assignment 13: GDPR/HIPAA Multi-Tenant Privacy & Compliance Architecture",
        "Design a multi-tenant AI architecture with PII redaction pipeline, data-residency routing, no-train/BAA controls, tenant isolation, RBAC, audit logs and deletion workflow. Submit architecture, data-flow diagram, compliance matrix and threat model.",
        ["Privacy/compliance mapping and controls", "PII redaction and residency architecture", "Multi-tenant isolation and RBAC", "Audit, deletion and compliance evidence"],
      ),
      quizItem("Module 12 Quiz: Data Privacy, Compliance & Multi-Tenancy (90% Gate)"),
      projectItem(
        "Project 04: HIPAA/GDPR-Compliant Multi-Tenant Voice & Chat Platform with Dual-LLM Guardrails",
        "Design a regulated multi-tenant voice/chat platform combining tenant isolation, PII redaction, data residency, audit logs, dual-LLM guardrails, prompt-injection defense and voice latency/cost targets. Submit architecture diagrams, compliance matrix, threat model and operational runbook.",
        ["Multi-tenant privacy and compliance architecture", "Dual-LLM guardrails and injection defense", "Voice/chat latency and scaling design", "Audit, incident response and compliance evidence"],
      ),
    ],
  },
];

const aisdModulesPart3: SeedModule[] = [
  {
    title: "Module 13: AI Observability, Evaluation Pipelines & Prompt Management",
    mission: "Mission 05 — Observability, Evals, Cost/Inference Optimization & Interview Mastery",
    learningObjectives: [
      "Instrument AI systems with OpenTelemetry traces and observability platforms.",
      "Build rigorous LLM/RAG/agent evaluation and resilient prompt/fault management.",
    ],
    items: [
      classItem(
        "Class 35: AI Observability — OpenTelemetry Traces, Spans & Platforms",
        [
          "OpenTelemetry Traces & Spans for AI",
          "Langfuse, Helicone, Arize Phoenix & LangSmith",
          "Span hierarchy across retrieval, prompts and tools",
          "Latency, token and cost metrics",
          "Sensitive data redaction in traces",
          "Alerting, dashboards and SLOs",
          "Distributed tracing across services and queues",
        ],
        video.aisdObs,
        "Full-fidelity traces across LLM calls, retrieval and tools make production failures diagnosable.",
        "Instrument an AI system with OpenTelemetry spans and an observability platform dashboard.",
      ),
      classItem(
        "Class 36: Evals — LLM-as-a-Judge, Bias Mitigation, RAG Triad & Agent Evaluation",
        [
          "LLM-as-a-Judge and bias mitigation",
          "Golden datasets and rubric design",
          "RAG Triad evaluation metrics",
          "AI Agent Evaluation: outcome & trajectory",
          "Tool use and planning evaluation",
          "Human review and inter-rater agreement",
          "Regression gates and eval drift",
        ],
        video.aisdObs,
        "Systematic evals with bias-aware judges, RAG metrics and trajectory scoring prevent silent quality regressions.",
        "Build LLM, RAG Triad and agent trajectory evaluation pipelines with bias checks and gates.",
      ),
      classItem(
        "Class 37: Prompt Management, DSPy & Fault Tolerance",
        [
          "Git Prompt Management and versioning",
          "DSPy programmatic prompting",
          "Timeouts and backoff retries",
          "Provider/model fallbacks",
          "Graceful degradation strategies",
          "Output Validation and repair loops",
          "Incident playbooks for AI failures",
        ],
        video.aisdObs,
        "Versioned prompts, programmatic optimization and layered fault tolerance keep AI systems reliable under failure.",
        "Design prompt versioning, DSPy/PromptOps and fault-tolerance controls for an AI platform.",
      ),
      assignmentItem(
        "Assignment 14: OpenTelemetry Observability, Eval Pipeline & Prompt Management Design",
        "Design an end-to-end observability, evaluation and prompt-management architecture: OpenTelemetry span schema, observability platform choice, LLM-as-a-judge with bias controls, RAG Triad/agent evals, Git/DSPy prompt workflow and fault-tolerance policy. Submit diagrams, metric definitions and rollout plan.",
        ["Trace/span and observability schema", "LLM/RAG/agent evaluation design", "Prompt management and DSPy workflow", "Fault tolerance, SLOs and incident plan"],
      ),
      quizItem("Module 13 Quiz: AI Observability, Evaluation Pipelines & Prompt Management (90% Gate)"),
    ],
  },
  {
    title: "Module 14: Cost Optimization, Fine-Tuning Infrastructure & Inference Optimization",
    mission: "Mission 05 — Observability, Evals, Cost/Inference Optimization & Interview Mastery",
    learningObjectives: [
      "Apply cost-optimization levers and choose between RAG, fine-tuning and optimization methods.",
      "Model training, quantization, speculative decoding and architecture-level inference gains.",
    ],
    items: [
      classItem(
        "Class 38: Cost Optimization Levers, RAG vs. Fine-Tuning, LoRA/QLoRA & Registry",
        [
          "The 7 Levers of Cost Optimization",
          "RAG vs Fine-Tuning decision framework",
          "LoRA and QLoRA training economics",
          "Training clusters and GPU scheduling",
          "Model Collapse risks in training loops",
          "Model Registry and experiment lineage",
          "Training evaluation and rollback",
        ],
        video.aisdObs,
        "Cost optimization begins with model/training strategy choices across caching, routing, RAG and fine-tuning.",
        "Evaluate RAG vs fine-tuning and plan LoRA/QLoRA training infrastructure with registry controls.",
      ),
      classItem(
        "Class 39: Inference Optimization — Quantization, Batching, Speculative Decoding & LRMs",
        [
          "Quantization strategies for serving",
          "Continuous Batching",
          "Speculative Decoding: N-Gram, Medusa, EAGLE & MTP",
          "Acceptance rates and speedup trade-offs",
          "Test-Time Compute / LRMs",
          "Reasoning token cost management",
          "Inference benchmark methodology",
        ],
        video.aisdObs,
        "Inference optimization combines quantization, batching and speculative decoding while balancing reasoning-token cost.",
        "Design an inference optimization plan across quantization, batching and speculative decoding.",
      ),
      classItem(
        "Class 40: Architecture-Level Optimization — Flash Attention, MoE, Distillation & GQA",
        [
          "Flash Attention memory/latency gains",
          "Mixture of Experts (MoE) economics",
          "Distillation for smaller serving models",
          "Grouped Query Attention (GQA)",
          "Model routing vs model compression",
          "Unit economics and cost per successful task",
          "Cost dashboards and budget alerts",
        ],
        video.aisdObs,
        "Architecture choices like Flash Attention, MoE, distillation and GQA shift the cost-performance frontier.",
        "Apply Flash Attention, MoE, distillation and GQA trade-offs to reduce unit AI cost.",
      ),
      assignmentItem(
        "Assignment 15: Cost Optimization & Fine-Tuning/Inference Optimization Analysis",
        "Analyze a production AI workload and propose cost reductions across the 7 levers: caching/routing, RAG vs fine-tuning, LoRA/QLoRA training, quantization, batching, speculative decoding, distillation/MoE/GQA. Include cost model, quality risks and staged rollout.",
        ["Cost baseline and lever quantification", "Fine-tuning/inference optimization choices", "Quality/latency trade-off analysis", "Staged rollout and savings forecast"],
      ),
      quizItem("Module 14 Quiz: Cost Optimization, Fine-Tuning Infrastructure & Inference Optimization (90% Gate)"),
      projectItem(
        "Project 05: End-to-End Observability, Eval Gate & Cost-Optimized Inference Pipeline",
        "Design and prototype an AI platform pipeline combining OpenTelemetry observability, automated eval/regression gates, prompt versioning, router/caching and cost-optimized inference (quantization/batching/speculative or architecture choices). Deliver architecture, metrics dashboard plan, cost model and implementation evidence.",
        ["Observability and eval-gate integration", "Prompt/model lifecycle and rollback", "Inference cost/latency optimization", "Metrics, cost model and operational runbook"],
      ),
    ],
  },
  {
    title: "Module 15: The 8-Step AI System Design Interview Framework & Real-World Case Studies",
    mission: "Mission 05 — Observability, Evals, Cost/Inference Optimization & Interview Mastery",
    learningObjectives: [
      "Apply the 8-step AI system design framework to interview and architecture questions.",
      "Analyze real-world AI systems and defend a full production platform design.",
    ],
    items: [
      classItem(
        "Class 41: The 8-Step AI System Design Interview Framework",
        [
          "Step 1: Requirements and constraints",
          "Step 2: AI objective and success metrics",
          "Step 3: Data preparation and retrieval",
          "Step 4: High-level architecture",
          "Step 5: Model selection and prompting",
          "Step 6: Evaluation strategy",
          "Step 7: Deployment and serving",
          "Step 8: Monitoring, cost and iterations",
        ],
        video.aisdObs,
        "A repeatable 8-step framework keeps whiteboard interviews and architecture reviews structured under pressure.",
        "Drive an AI system design problem through all eight framework steps with clear trade-offs.",
      ),
      classItem(
        "Class 42: Real-World Case Studies — Claude Code, Cursor & 10k-Call Voice Agent + Top 12 Scenarios",
        [
          "Case study: Claude Code architecture",
          "Case study: Cursor architecture",
          "Case study: 10k-call real-time voice agent",
          "Top 12 AI system design interview scenarios",
          "Whiteboard communication and assumption setting",
          "Bottleneck diagnosis and trade-off defense",
          "Closing questions and next-step architecture review",
        ],
        video.aisdObs,
        "Studying production systems and rehearsing common scenarios builds pattern recognition for AI system design interviews.",
        "Analyze real-world AI architectures and defend system designs across top interview scenarios.",
      ),
      assignmentItem(
        "Assignment 16: 8-Step AI System Design Mock Interview Blueprint & Case Study",
        "Pick an AI system design scenario and produce a complete 8-step blueprint: requirements, AI objective, data pipeline, architecture diagram, model/prompting choices, eval plan, deployment/serving topology, monitoring/cost model and failure analysis. Include a 10-minute whiteboard script.",
        ["Framework completeness across all 8 steps", "Architecture and serving trade-off depth", "Eval, monitoring and cost rigor", "Whiteboard narrative and defense readiness"],
      ),
      quizItem("Module 15 Final Mastery Quiz (90% Gate)"),
      capstoneItem(
        "Project 06: Full-Scale Production AI Platform Architecture & Reference Implementation",
        "Deliver a complete production AI platform architecture and reference implementation blueprint combining inference cluster design, multi-layer caching/routing, hybrid RAG, multi-agent MCP/A2A, multimodal/voice support, guardrails/compliance, observability/evals and cost optimization. Include architecture diagrams, capacity/cost model, threat model, SLOs, reference code and defense materials.",
        ["End-to-end architecture across serving, RAG, agents and voice", "Security, privacy and guardrail design", "Observability, evals and SLO strategy", "Capacity, cost and scaling calculations", "Reference implementation, demo and architecture defense"],
      ),
      mockItem(
        "Professor Tou Live AI System Design Whiteboard & Architecture Mock Interview",
        "Complete a live whiteboard and architecture mock interview with Professor Tou: clarify requirements, set assumptions, design inference/caching/RAG/agent/voice components, estimate capacity and cost, define evals/observability and defend trade-offs under follow-up questions.",
      ),
    ],
  },
];

const aisdCourse: SeedCourse = {
  code: "PL-AISD-402",
  slug: "ai-system-design",
  category: "Science",
  title: "AI System Design Mastery",
  summary: "A five-mission, 15-module AI system design mastery course covering inference infrastructure and scaling, caching/routing, vector search and production RAG, gateways and agents, multimodal/voice systems, safety/compliance, observability/evals, cost optimization and interview case studies.",
  language: "English",
  totalHours: 84,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["excalidraw", "monaco"],
  missions: [
    { title: "Mission 01 — AI Infrastructure Foundations, Inference Engines & Hardware", trackKey: "shared" },
    { title: "Mission 02 — Multi-Layer Caching, LLM Routing, Vector Search & Production RAG", trackKey: "shared" },
    { title: "Mission 03 — Serving Infrastructure, AI Gateway, AI Agents & Multi-Agent Protocols", trackKey: "shared" },
    { title: "Mission 04 — Multimodal AI, Real-Time Voice Agents, Edge AI, Safety & Compliance", trackKey: "shared" },
    { title: "Mission 05 — Observability, Evals, Cost/Inference Optimization & Interview Mastery", trackKey: "shared" },
  ],
  modules: [...aisdModulesPart1, ...aisdModulesPart2, ...aisdModulesPart3],
};

interface EnglishDaySeed {
  title: string;
  bullets: string[];
  practical: string;
  outcome: string;
  homework: string;
}

const englishDays: EnglishDaySeed[] = [
  {
    title: "Why Fluency Is a Habit, Not Perfection",
    bullets: ["Daily speaking ritual & consistency", "Thinking in English vs translating", "Shadowing introduction", "Baseline recording & confidence", "Reducing fear of mistakes", "Setting 60-day fluency goals"],
    practical: "Speaking fluently grows from daily low-pressure repetition, not waiting until grammar is perfect.",
    outcome: "Record a baseline speaking sample and commit to a repeatable daily English habit.",
    homework: "Record a 60-second baseline introduction and list your top three fluency goals.",
  },
  {
    title: "Sound Map: Vowels & Consonant Clarity",
    bullets: ["English vowel sounds & length", "Common consonant pairs", "Minimal pair listening", "Mouth position & articulation", "Word clarity basics", "Self-recording feedback"],
    practical: "Clear vowel and consonant sounds make your speech easier to understand without changing your accent completely.",
    outcome: "Identify and practice your most confusing English sounds with minimal pairs.",
    homework: "Record ten minimal-pair sentences and mark two sounds to improve.",
  },
  {
    title: "Word Stress, Sentence Stress & Rhythm",
    bullets: ["Stress in multisyllable words", "Content words vs function words", "Sentence stress patterns", "Linkage & thought groups", "Intonation basics", "Shadowing a short clip"],
    practical: "Natural English rhythm comes from stressing key words and compressing weaker words.",
    outcome: "Speak short sentences with clear word and sentence stress.",
    homework: "Shadow a 45-second clip and record your own version with stress marking.",
  },
  {
    title: "Thinking in English Without Translating",
    bullets: ["Inner monologue practice", "Naming objects around you", "Simple-definition thinking", "Paraphrasing when stuck", "Translation traps", "Speed description drills"],
    practical: "Thinking directly in English removes the lag caused by translating from your first language.",
    outcome: "Describe familiar objects, actions and plans directly in simple English.",
    homework: "Record a one-minute room tour without mentally translating from your native language.",
  },
  {
    title: "Daily Fluency Habits & Shadowing Loop",
    bullets: ["15-minute daily speaking routine", "Shadowing technique", "Self-talk prompts", "Vocabulary journaling", "Feedback loop with recordings", "Weekly progress tracking"],
    practical: "A short structured routine beats occasional marathon study for spoken fluency.",
    outcome: "Run a repeatable shadowing and self-talk session that improves rhythm and recall.",
    homework: "Complete a 15-minute shadowing session and submit a short recording plus reflection.",
  },
  {
    title: "Chunking & Collocations for Natural Speech",
    bullets: ["Lexical chunks & formulaic phrases", "High-frequency collocations", "Phrase banks for daily life", "Hedging & filler management", "Retrieval practice", "Using chunks in conversation"],
    practical: "Fluent speakers retrieve ready-made chunks instead of assembling every sentence word by word.",
    outcome: "Use common collocations and chunks to speak with fewer pauses.",
    homework: "Write and record ten everyday collocations used in short personal sentences.",
  },
  {
    title: "Pronunciation Polish, Fluency Baseline & Week Review",
    bullets: ["Connected speech overview", "Question intonation", "60-second fluency test", "Reviewing Day 01 baseline", "Common pronunciation fixes", "Next-week speaking plan"],
    practical: "Comparing a fresh recording with your baseline shows measurable progress and focuses practice.",
    outcome: "Deliver a smoother 60-second speech and choose two priorities for next week.",
    homework: "Re-record your 60-second introduction and compare it with Day 01.",
  },
  {
    title: "Greetings, Small Talk & Warm Openers",
    bullets: ["Natural greetings by context", "Small-talk topics", "Follow-up questions", "Warm tone & body language", "Turn-taking basics", "Polite conversation exits"],
    practical: "Strong small talk opens doors in social and professional settings without feeling forced.",
    outcome: "Start, sustain and politely end a short small-talk exchange.",
    homework: "Record a two-minute small-talk roleplay with greetings and follow-up questions.",
  },
  {
    title: "Asking & Answering Everyday Questions",
    bullets: ["Wh-questions & auxiliary order", "Short natural answers", "Extending answers with detail", "Clarifying questions", "Question intonation", "Active listening cues"],
    practical: "Because most daily conversation is question-and-answer, clear questions and answers create immediate flow.",
    outcome: "Ask clear everyday questions and answer with natural follow-up detail.",
    homework: "Record a 90-second Q&A about your day using at least five question types.",
  },
  {
    title: "Describing Your Day & Routines Naturally",
    bullets: ["Present simple for routines", "Time sequencers", "Daily action verbs", "Connectors & linking words", "Adding small details", "Fluency pacing"],
    practical: "Routine descriptions are a common fluency test and a foundation for longer conversations.",
    outcome: "Describe a typical day in connected, natural English.",
    homework: "Record a one-minute description of your daily routine with time sequencers.",
  },
  {
    title: "Opinions, Preferences & Polite Disagreement",
    bullets: ["Giving opinions diplomatically", "Likes and preferences", "Hedging language", "Soft disagreement phrases", "Supporting with examples", "Keeping conversation open"],
    practical: "Polite opinion language lets you share views without sounding abrupt or confrontational.",
    outcome: "Express preferences and disagree politely in everyday conversation.",
    homework: "Record a 90-second response agreeing and disagreeing with two everyday opinions.",
  },
  {
    title: "Making Plans, Invitations & Responding",
    bullets: ["Suggesting plans", "Inviting someone", "Accepting and declining politely", "Confirming time and place", "Rescheduling phrases", "Natural intonation"],
    practical: "Plan-making exchanges are frequent in friendships, travel and workplace coordination.",
    outcome: "Make, change and respond to invitations smoothly.",
    homework: "Record a two-minute roleplay making weekend plans and rescheduling one detail.",
  },
  {
    title: "Social Confidence, Turn-Taking & Repair",
    bullets: ["Interrupting politely", "Showing interest", "Requesting repetition", "Repairing misunderstandings", "Managing silence", "Encouraging others to speak"],
    practical: "Conversational repair keeps conversations moving when you mishear or lose a word.",
    outcome: "Manage turns, interruptions and misunderstandings with confidence.",
    homework: "Record a roleplay where you ask for repetition and repair two misunderstandings.",
  },
  {
    title: "Story Snippets: Sharing Experiences in Conversation",
    bullets: ["Past tense quick stories", "Sequencing events", "Reactions & listener engagement", "Choosing the key detail", "Short story closings", "Natural conversational pace"],
    practical: "Everyday conversation depends on short anecdotes that connect you with listeners.",
    outcome: "Share a brief experience with clear beginning, detail and ending.",
    homework: "Record a 90-second story about last week using clear event sequencing.",
  },
  {
    title: "Everyday Conversation Simulation & Milestone 01 Recording",
    bullets: ["Mixed social roleplays", "Warm-up pronunciation review", "Fluency self-assessment", "Recording a 2-minute showcase", "Rubric-based feedback", "Reviewing week growth"],
    practical: "Simulating real social situations builds transfer from drills to spontaneous speech.",
    outcome: "Deliver a 2-minute natural self-introduction and everyday conversation showcase.",
    homework: "Submit your 2-minute self-introduction recording and complete the self-assessment rubric.",
  },
  {
    title: "Story Structure: Hook, Context, Build-Up & Punchline",
    bullets: ["Story arc overview", "Strong opening hooks", "Setting context quickly", "Building suspense", "Punchline delivery", "Story length control"],
    practical: "A clean story arc keeps listeners engaged and makes your English sound organized.",
    outcome: "Structure a personal story with a hook, build-up and satisfying ending.",
    homework: "Record a 2-minute personal story with a clear hook and punchline.",
  },
  {
    title: "Past Tenses for Vivid Storytelling",
    bullets: ["Past simple vs past continuous", "Past perfect for background", "Time markers", "Action verbs", "Irregular verbs in speech", "Dramatic pacing"],
    practical: "Accurate past-tense control lets listeners follow the timeline without confusion.",
    outcome: "Tell a past story using simple, continuous and perfect tenses purposefully.",
    homework: "Record a story using at least five past continuous and three past perfect phrases.",
  },
  {
    title: "Adding Detail, Emotion & Sensory Language",
    bullets: ["Sensory adjectives", "Describing feelings", "Dialogue snippets", "Show-don't-tell examples", "Emphasis words", "Avoiding over-description"],
    practical: "Vivid detail turns a plain report into a memorable story.",
    outcome: "Enrich a story with concrete sensory detail and emotional language.",
    homework: "Re-record one story adding sensory details and a short dialogue line.",
  },
  {
    title: "Pacing, Pauses & Dramatic Delivery",
    bullets: ["Strategic pauses", "Emphasis & stress", "Voice modulation", "Pacing for suspense", "Punchline timing", "Recording self-review"],
    practical: "Pauses and stress do much of the emotional work in spoken English.",
    outcome: "Use pauses, stress and pacing to make storytelling engaging.",
    homework: "Submit a recording showing at least three intentional pauses and varied emphasis.",
  },
  {
    title: "Funny, Inspiring & Personal Stories",
    bullets: ["Humor timing basics", "Self-deprecating stories", "Lessons-learned arcs", "Vulnerability & audience awareness", "Wordplay in stories", "Cultural appropriateness"],
    practical: "Humor and personal lesson stories build connection in interviews, networking and presentations.",
    outcome: "Tell a short funny or inspiring personal story with natural timing.",
    homework: "Record a 2-minute funny or inspiring personal story and note audience reaction.",
  },
  {
    title: "Active Listening & Follow-Up Story Questions",
    bullets: ["Listener cues", "Echo questions", "Clarifying details", "Showing empathy", "Follow-up prompts", "Collaborative storytelling"],
    practical: "Great storytellers are also active listeners who ask questions that deepen conversation.",
    outcome: "Respond to stories with engaging follow-up questions and empathy.",
    homework: "Record a paired-style story conversation with at least six follow-up questions.",
  },
  {
    title: "Storytelling Showcase & Peer Feedback",
    bullets: ["Feedback vocabulary", "Rubric-based listening", "Performance improvement", "Retelling with changes", "Confidence under observation", "Celebrating progress"],
    practical: "Giving and receiving structured feedback accelerates fluency and delivery improvement.",
    outcome: "Present a polished 3-minute story and apply feedback in a retelling.",
    homework: "Submit a 3-minute story recording plus one improvement from feedback.",
  },
  {
    title: "Signposting Opinions Clearly",
    bullets: ["Opinion frames", "Reasons and examples", "Signposting transitions", "Hedging claims", "Concluding an opinion", "Clarity over complexity"],
    practical: "Clear signposting makes opinions easy to follow in meetings, interviews and debates.",
    outcome: "State and support an opinion using clear signposting and examples.",
    homework: "Record a 2-minute opinion on a familiar topic with signposted reasons.",
  },
  {
    title: "Compare, Contrast & Evaluate Ideas",
    bullets: ["Comparatives & superlatives", "However/although/whereas", "Trade-off language", "Evaluation criteria", "Nuanced conclusions", "Balanced tone"],
    practical: "Evaluation language helps you sound analytical in discussions and professional decisions.",
    outcome: "Compare two options clearly and explain trade-offs with nuanced language.",
    homework: "Record a 2-minute comparison of two choices and justify your preference.",
  },
  {
    title: "Persuasion, Evidence & Counterarguments",
    bullets: ["Claim-evidence-reasoning", "Structuring persuasion", "Conceding and refuting", "Handling objections", "Rhetorical questions", "Confident tone"],
    practical: "Persuasive structure lets you influence decisions while respecting other viewpoints.",
    outcome: "Deliver a short persuasive argument with evidence and a counterargument response.",
    homework: "Record a 2-minute persuasive speech with one conceded and refuted counterargument.",
  },
  {
    title: "Debate Practice & Handling Pushback",
    bullets: ["Agree/disagree frames", "Rebutting politely", "Polite interruption", "Staying calm under challenge", "Summarizing opposing views", "Closing statements"],
    practical: "Debate skills build quick thinking and polite confidence in high-pressure discussions.",
    outcome: "Participate in a short debate with clear rebuttals and a calm closing.",
    homework: "Record a 2-minute rebuttal to a controversial statement and summarize both sides.",
  },
  {
    title: "Global Accents: American, British & Indian English",
    bullets: ["Accent awareness not imitation", "Key vowel and rhythm differences", "Intelligibility focus", "Listening flexibility", "Common vocabulary differences", "Finding your clear accent"],
    practical: "You do not need to erase your accent, but you should understand major global accents and stay intelligible.",
    outcome: "Identify accent differences and adjust listening and clarity for global listeners.",
    homework: "Listen to two accents and record your summary plus two intelligibility goals.",
  },
  {
    title: "Understanding Fast Speech & Connected Speech",
    bullets: ["Reductions & contractions", "Weak forms", "Assimilation & elision", "Linking words in speech", "Listening prediction", "Dictation drills"],
    practical: "Fast speech becomes understandable when you recognize common reductions and links.",
    outcome: "Decode connected speech using reductions, weak forms and prediction.",
    homework: "Transcribe a 30-second fast clip and highlight three reduced phrases.",
  },
  {
    title: "Listening for Gist, Detail & Inference",
    bullets: ["Gist vs detail", "Note-taking while listening", "Speaker tone & intention", "Inference clues", "Signpost words", "Checking comprehension"],
    practical: "Strong listeners grasp main ideas quickly and then verify important details.",
    outcome: "Take structured notes and infer speaker intent from a talk or interview.",
    homework: "Listen to a 2-minute clip and submit a gist summary plus three inferred details.",
  },
  {
    title: "Opinion Debate Showcase & Milestone 02 Recording",
    bullets: ["Persuasive speech delivery", "Story plus opinion fluency", "Q&A resilience", "Rubric self-check", "Pronunciation checklist", "Feedback integration"],
    practical: "Combining story and opinion formats reflects real-world speaking demands.",
    outcome: "Deliver a 3-minute story-plus-opinion recording with clear persuasion.",
    homework: "Submit your 3-minute Milestone Portfolio recording and reflection.",
  },
  {
    title: "Phone Calls: Openers, Spelling & Numbers",
    bullets: ["Telephone openers", "Spelling names clearly", "Numbers, dates & prices", "Confirming information", "Voicemail basics", "Polite tone on calls"],
    practical: "Numbers, spelling and confirmation phrases prevent costly misunderstandings on calls.",
    outcome: "Handle call openings, spell names and confirm numbers clearly.",
    homework: "Record a simulated call booking an appointment and confirming dates.",
  },
  {
    title: "Clarity on Bad Connections & Rephrasing",
    bullets: ["Asking for repetition", "Clarifying questions", "Phonetic alphabet", "Slowing pace", "Summarizing to confirm", "Recovery phrases"],
    practical: "Professional communication depends on repairing unclear audio quickly and politely.",
    outcome: "Recover smoothly from audio problems and confirm key details.",
    homework: "Record a call roleplay with two clarification and two confirmation moments.",
  },
  {
    title: "Video Meetings: Agenda, Updates & Interruptions",
    bullets: ["Meeting opening phrases", "Status updates", "Polite interruption", "Turn-taking online", "Action items & owners", "Closing a meeting"],
    practical: "Clear meeting language signals confidence and keeps remote teams aligned.",
    outcome: "Give a concise status update and manage turns in a video meeting.",
    homework: "Record a 2-minute meeting update with an action item and polite interruption.",
  },
  {
    title: "Presenting Numbers, Data & Updates Concisely",
    bullets: ["Trend language", "Comparisons & percentages", "Signposting data", "Concise summaries", "So-what recommendations", "Checking understanding"],
    practical: "Communicating numbers clearly earns trust in business and technical settings.",
    outcome: "Explain a data trend concisely and draw a clear conclusion.",
    homework: "Record a 90-second data update describing three trends and one recommendation.",
  },
  {
    title: "High-Stakes Clarity: Requests, Deadlines & Follow-Ups",
    bullets: ["Polite requests", "Deadline language", "Escalation with tact", "Confirmation & recap", "Follow-up structure", "Tone control"],
    practical: "Precise, polite requests and follow-ups reduce friction and delays.",
    outcome: "Make requests and confirm deadlines clearly without sounding abrupt.",
    homework: "Record a request-and-follow-up call and write a short confirmation email.",
  },
  {
    title: "Handling Problems, Complaints & Solutions",
    bullets: ["Empathy phrases", "Problem framing", "Solution options", "Apology without overpromising", "De-escalation tone", "Closing resolution"],
    practical: "Calm problem-solving language turns complaints into constructive conversations.",
    outcome: "Respond to a complaint with empathy, options and a clear resolution.",
    homework: "Record a 2-minute complaint-resolution roleplay and submit a summary.",
  },
  {
    title: "Mock Phone Call & Meeting Simulation",
    bullets: ["Telephone checklist", "Meeting checklist", "Roleplay fluency", "Self-review", "Clarity under pressure", "Next-step practice"],
    practical: "End-to-end simulations reveal whether phone and meeting language is ready for real use.",
    outcome: "Complete a simulated phone call and meeting with clear, professional English.",
    homework: "Submit a 3-minute combined call/meeting recording with self-review notes.",
  },
  {
    title: "Everyday Idioms & Natural Expressions",
    bullets: ["High-frequency idioms", "When idioms are appropriate", "Tone and register", "Avoiding overuse", "Idiom stories", "Common mistakes"],
    practical: "A few natural idioms make speech sound more fluent and culturally aware.",
    outcome: "Use common idioms naturally in everyday and workplace contexts.",
    homework: "Record ten sentence examples using five new idioms correctly.",
  },
  {
    title: "Phrasal Verbs for Daily & Professional Life",
    bullets: ["Common phrasal verbs", "Separable vs inseparable", "Formal alternatives", "Contextual meaning", "Phrasal verbs at work", "Practice patterns"],
    practical: "Phrasal verbs are everywhere in native conversation and informal workplace English.",
    outcome: "Understand and use common phrasal verbs accurately in context.",
    homework: "Record a 90-second story using at least eight phrasal verbs.",
  },
  {
    title: "Cultural Nuance, Politeness & Register",
    bullets: ["Formal vs informal register", "Indirect politeness", "Titles and honorifics", "Cultural context", "Email tone awareness", "Respecting boundaries"],
    practical: "Register and politeness signals prevent misunderstandings across cultures and workplaces.",
    outcome: "Adjust language for formal, neutral and informal situations appropriately.",
    homework: "Rewrite five blunt sentences into polite versions and record two in speech.",
  },
  {
    title: "Persuasive Email & Message Writing",
    bullets: ["Subject-line clarity", "Email structure", "Requests & follow-ups", "Tone and concision", "Formatting for readability", "Proofreading checklist"],
    practical: "Clear written communication reinforces the credibility you build in speech.",
    outcome: "Write concise persuasive emails with clear ask and next steps.",
    homework: "Write a persuasive email and record a 60-second spoken summary of it.",
  },
  {
    title: "Storytelling in Writing & Personal Brand Posts",
    bullets: ["Hooks in writing", "Paragraph structure", "Transitions & flow", "Audience awareness", "Editing for impact", "Personal-brand storytelling"],
    practical: "Narrative writing builds your professional brand and strengthens structured thinking.",
    outcome: "Write a short personal-brand story with a hook, flow and takeaway.",
    homework: "Write a 150-word personal story and record a 60-second reading.",
  },
  {
    title: "Editing for Clarity, Conciseness & Flow",
    bullets: ["Removing redundancy", "Active voice", "Sentence variety", "Transition words", "Proofreading checklist", "Feedback revision"],
    practical: "Editing sharpens clarity and teaches patterns you can also apply in spontaneous speech.",
    outcome: "Edit a draft for clarity, flow and concise expression.",
    homework: "Edit an older writing sample and submit before/after versions with notes.",
  },
  {
    title: "Humor, Metaphors & Wordplay",
    bullets: ["Playful comparisons", "Metaphor basics", "Light humor in conversation", "Cultural references", "Appropriateness checks", "Delivery timing"],
    practical: "Appropriate humor adds warmth and personality when used carefully.",
    outcome: "Use simple metaphors and light humor appropriately in conversation.",
    homework: "Record a short story with one metaphor and a light humorous line.",
  },
  {
    title: "Idiomatic Fluency & Writing Showcase",
    bullets: ["Idiomatic speaking review", "Written pack assembly", "Recording polish", "Rubric self-assessment", "Peer feedback", "Final editing pass"],
    practical: "Combining idiomatic speech and polished writing demonstrates all-round fluency.",
    outcome: "Deliver a recording and written pack with idiomatic, culturally appropriate English.",
    homework: "Submit your Milestone Portfolio 03 recording and persuasive writing pack.",
  },
  {
    title: "Presentation Openers & Executive Presence",
    bullets: ["Attention-grabbing openers", "Agenda framing", "Credibility statements", "Posture & vocal presence", "Thesis clarity", "Audience connection"],
    practical: "Strong openings and calm presence shape how audiences judge the rest of a presentation.",
    outcome: "Open a presentation with a clear hook, agenda and confident presence.",
    homework: "Record a 60-second presentation opener with a clear thesis.",
  },
  {
    title: "Structuring Talks with Signposts & Transitions",
    bullets: ["Signposting sections", "Transitions between ideas", "Emphasis techniques", "Recapping key points", "Call to action", "Handling time limits"],
    practical: "Structure helps audiences follow complex ideas and remember your main point.",
    outcome: "Structure a short talk with clear signposts, transitions and a conclusion.",
    homework: "Record a 2-minute structured talk outline delivered aloud.",
  },
  {
    title: "Slide Speak & Data Storytelling",
    bullets: ["Talking around visuals", "Presenting numbers simply", "Frameworks & diagrams", "Minimal text on slides", "Story behind the data", "Audience questions"],
    practical: "Slides support a spoken narrative; they should not be read aloud word for word.",
    outcome: "Explain a slide or chart with a clear data story and minimal jargon.",
    homework: "Record a 2-minute slide walkthrough describing one chart and recommendation.",
  },
  {
    title: "Interview Introductions & STAR Stories",
    bullets: ["Tell me about yourself", "STAR method", "Choosing achievements", "Quantifying results", "Concise answers", "Tone & confidence"],
    practical: "Structured self-introductions and STAR stories are the core of most interviews.",
    outcome: "Deliver a concise interview introduction and two STAR stories.",
    homework: "Record a 90-second introduction and one STAR story for an interview.",
  },
  {
    title: "Behavioral & Situational Interview Answers",
    bullets: ["Competency question types", "Conflict & teamwork answers", "Failure & learning stories", "Leadership examples", "Structured responses", "Follow-up handling"],
    practical: "Behavioral answers show how you think and work with others under real constraints.",
    outcome: "Answer common behavioral and situational questions with structured examples.",
    homework: "Record two behavioral answers using clear situation-action-result structure.",
  },
  {
    title: "Spontaneous Q&A & Thinking on Your Feet",
    bullets: ["Buying-time phrases", "Clarifying questions", "Structured impromptu answers", "Pivoting gracefully", "Admitting uncertainty", "Recovering from mistakes"],
    practical: "Interviewers and audiences test how clearly you think when questions are unexpected.",
    outcome: "Answer unexpected questions with calm structure and useful detail.",
    homework: "Record answers to three unseen questions with structured openings.",
  },
  {
    title: "Presentation + Interview Simulation",
    bullets: ["Short talk delivery", "Q&A under pressure", "Interview follow-ups", "Rubric review", "Nerves management", "Feedback incorporation"],
    practical: "Simulated presentations and interviews build confidence and reveal language gaps before the real event.",
    outcome: "Complete a 5-minute presentation and interview Q&A simulation.",
    homework: "Submit a 5-minute presentation plus Q&A recording and reflection.",
  },
  {
    title: "Advanced Vocabulary & Precision",
    bullets: ["Precise word choice", "Synonyms & connotation", "Register control", "Academic vocabulary", "Workplace expressions", "Avoiding vague words"],
    practical: "Precision in vocabulary makes your ideas clearer and more credible.",
    outcome: "Replace vague words with precise vocabulary suited to audience and context.",
    homework: "Record a 90-second explanation using eight precise advanced words.",
  },
  {
    title: "Speed, Flow & Reducing Fillers",
    bullets: ["Power of pauses", "Replacing um/uh fillers", "Faster thought-to-speech", "Chunking for speed", "Fluency drills", "Self-monitoring"],
    practical: "Reducing fillers and using pauses makes speech sound more fluent than simply speaking faster.",
    outcome: "Speak more smoothly using pauses and fewer filler words.",
    homework: "Record a 2-minute answer and count/reduce filler words from baseline.",
  },
  {
    title: "Natural Pronunciation in Long Speech",
    bullets: ["Prosody across sentences", "Chunking long ideas", "Emphasis patterns", "Connected speech in context", "Rehearsed vs spontaneous", "Recording playback review"],
    practical: "Long turns require sustained rhythm and clear emphasis to keep listeners engaged.",
    outcome: "Deliver a longer spoken answer with natural prosody and clear chunking.",
    homework: "Record a 3-minute monologue and highlight chunking and emphasis decisions.",
  },
  {
    title: "Social & Professional Roleplay Marathon",
    bullets: ["Networking introductions", "Negotiation phrases", "Conflict conversations", "Small talk variety", "Rapid roleplays", "Adaptive tone"],
    practical: "Rapid roleplays rehearse switching register and purpose without freezing.",
    outcome: "Handle several short social and professional roleplays smoothly.",
    homework: "Record three 45-second roleplays (networking, negotiation, conflict).",
  },
  {
    title: "Thinking in English Under Pressure",
    bullets: ["Time-pressure drills", "Paraphrasing strategies", "Unknown-topic frameworks", "Debate pressure", "Self-correction", "Calm recovery"],
    practical: "Paraphrasing and structure let you keep talking even when exact words escape you.",
    outcome: "Respond under time pressure using paraphrase and structure instead of silence.",
    homework: "Record three 30-second answers to surprise prompts with no preparation notes.",
  },
  {
    title: "Global Communication & Accent Flexibility",
    bullets: ["Clear articulation habits", "Accent tolerance", "Multilingual listener awareness", "Rephrasing for clarity", "Cross-cultural politeness", "International pronunciation"],
    practical: "Global communicators prioritize clarity and flexibility over accent imitation.",
    outcome: "Communicate clearly with listeners from diverse language backgrounds.",
    homework: "Record a 90-second explanation then rephrase it for an international audience.",
  },
  {
    title: "Final Fluency Audit & Showcase Rehearsal",
    bullets: ["Full rubric self-assessment", "Recording rehearsal", "Weak-area polish", "Story/opinion/interview balance", "Time management", "Confidence ritual"],
    practical: "A final rehearsal identifies small fixes that make the graduation showcase unforgettable.",
    outcome: "Rehearse and refine your 10-minute all-round fluency showcase.",
    homework: "Submit a full rehearsal recording and a prioritized improvement checklist.",
  },
  {
    title: "Graduation: 10-Minute All-Round Fluency Showcase",
    bullets: ["Final presentation & story", "Opinion & persuasive segment", "Interview-style Q&A", "Pronunciation & rhythm polish", "Reflection & next steps", "Celebrating 60-day growth"],
    practical: "The final showcase proves integrated fluency across real-world speaking tasks.",
    outcome: "Deliver a confident 10-minute all-round natural English fluency showcase.",
    homework: "Submit your final showcase recording and 60-day fluency reflection.",
  },
];

function englishDayItems(startDay: number, endDay: number): SeedItem[] {
  const items: SeedItem[] = [];
  for (let day = startDay; day <= endDay; day += 1) {
    const data = englishDays[day - 1];
    if (!data) throw new Error(`Missing English day seed ${day}`);
    const dayLabel = `Day ${String(day).padStart(2, "0")}`;
    const homeworkLabel = `Homework ${String(day).padStart(2, "0")}`;
    items.push(
      classItem(
        `${dayLabel}: ${data.title}`,
        data.bullets,
        video.englishFluency,
        data.practical,
        data.outcome,
        45,
      ),
      assignmentItem(
        `${homeworkLabel}: ${data.homework}`,
        `Complete today's ${dayLabel} speaking task: ${data.homework} Submit a 60–120 second audio/video recording link or written transcript plus a two-line reflection on fluency, pronunciation and one improvement goal.`,
        [
          `Natural fluency and delivery for ${dayLabel}: ${data.title} (audio)`,
          "Pronunciation, clarity, word stress and rhythm (audio)",
          "Grammar, vocabulary and coherent idea development (written or audio)",
          "Homework completion, recording evidence and self-reflection",
        ],
      ),
    );
  }
  return items;
}

function englishModuleItems(startDay: number, endDay: number, extras: SeedItem[] = []) {
  return [...englishDayItems(startDay, endDay), ...extras];
}

const englishCourse: SeedCourse = {
  code: "PL-ENG-101",
  slug: "60-day-natural-english-fluency",
  category: "Art",
  title: "60-Day Natural Spoken English & All-Round Fluency Bootcamp",
  summary: "A 60-day, 45-minute daily speaking bootcamp with 60 mandatory homework recordings, eight 90% module quizzes, four milestone fluency portfolios, and a 10-minute all-round natural English capstone.",
  language: "English",
  totalHours: 45,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["fde_roleplay"],
  missions: [
    { title: "Mission 01 (Days 1–15): Sound Natural, Stop Translating & Master Core Rhythm", trackKey: "shared" },
    { title: "Mission 02 (Days 16–30): Storytelling, Expressing Opinions & Sharp Listening", trackKey: "shared" },
    { title: "Mission 03 (Days 31–45): Real-World Situations, Phone Calls & Confident Writing", trackKey: "shared" },
    { title: "Mission 04 (Days 46–60): Executive Presence, Spontaneous Mastery & Final Graduation", trackKey: "shared" },
  ],
  modules: [
    {
      title: "Module 01 (Days 1–7): Thinking in English, Pronunciation & Daily Fluency Habits",
      mission: "Mission 01 (Days 1–15): Sound Natural, Stop Translating & Master Core Rhythm",
      learningObjectives: [
        "Build a daily English speaking and shadowing habit.",
        "Improve pronunciation, stress and natural rhythm while thinking in English.",
      ],
      items: englishModuleItems(1, 7, [
        quizItem("Module 01 Quiz: Thinking in English, Pronunciation & Daily Fluency Habits (90% Gate)"),
      ]),
    },
    {
      title: "Module 02 (Days 8–15): Spontaneous Everyday Conversations & Social Ease",
      mission: "Mission 01 (Days 1–15): Sound Natural, Stop Translating & Master Core Rhythm",
      learningObjectives: [
        "Hold spontaneous everyday conversations with natural follow-up questions.",
        "Handle turn-taking, repair and social confidence in daily exchanges.",
      ],
      items: englishModuleItems(8, 15, [
        quizItem("Module 02 Quiz: Spontaneous Everyday Conversations & Social Ease (90% Gate)"),
        projectItem(
          "Milestone Portfolio 01: Natural Self-Introduction & Everyday Fluency Recording",
          "Record a 2-minute natural self-introduction plus a 2-minute everyday conversation roleplay. Submit audio/video links, a written transcript and a rubric self-assessment.",
          ["Natural fluency and rhythm (audio)", "Pronunciation and intelligibility (audio)", "Grammar, vocabulary and coherence (written transcript)", "Structure, confidence and reflective self-assessment"],
        ),
      ]),
    },
    {
      title: "Module 03 (Days 16–22): Engaging Storytelling & Narrative Fluency",
      mission: "Mission 02 (Days 16–30): Storytelling, Expressing Opinions & Sharp Listening",
      learningObjectives: [
        "Tell well-structured stories with vivid detail, pacing and emotional connection.",
        "Ask follow-up questions and listen actively to sustain conversations.",
      ],
      items: englishModuleItems(16, 22, [
        quizItem("Module 03 Quiz: Engaging Storytelling & Narrative Fluency (90% Gate)"),
      ]),
    },
    {
      title: "Module 04 (Days 23–30): Opinions, Debates, Persuasion & Global Accents",
      mission: "Mission 02 (Days 16–30): Storytelling, Expressing Opinions & Sharp Listening",
      learningObjectives: [
        "Express and defend opinions with signposting, evidence and polite disagreement.",
        "Understand global accents and fast connected speech in real conversations.",
      ],
      items: englishModuleItems(23, 30, [
        quizItem("Module 04 Quiz: Opinions, Debates, Persuasion & Global Accents (90% Gate)"),
        projectItem(
          "Milestone Portfolio 02: Personal Story & Persuasive Opinion Speech",
          "Record a 2-minute personal story and a 2-minute persuasive opinion speech with counterargument handling. Submit audio/video links, transcript and a reflection on accent/listening improvements.",
          ["Story structure, detail and delivery (audio)", "Persuasive structure and evidence (audio)", "Pronunciation, stress and connected speech (audio)", "Transcript accuracy and self-reflection"],
        ),
      ]),
    },
    {
      title: "Module 05 (Days 31–37): Phone Calls, Video Meetings & High-Stakes Clarity",
      mission: "Mission 03 (Days 31–45): Real-World Situations, Phone Calls & Confident Writing",
      learningObjectives: [
        "Handle phone calls, meetings and high-stakes requests with clarity and confirmation.",
        "Resolve problems and complaints professionally under pressure.",
      ],
      items: englishModuleItems(31, 37, [
        quizItem("Module 05 Quiz: Phone Calls, Video Meetings & High-Stakes Clarity (90% Gate)"),
      ]),
    },
    {
      title: "Module 06 (Days 38–45): Idiomatic Fluency, Cultural Nuance & Persuasive Writing",
      mission: "Mission 03 (Days 31–45): Real-World Situations, Phone Calls & Confident Writing",
      learningObjectives: [
        "Use idioms, phrasal verbs and culturally appropriate register naturally.",
        "Write persuasive, clear emails and personal-brand stories.",
      ],
      items: englishModuleItems(38, 45, [
        quizItem("Module 06 Quiz: Idiomatic Fluency, Cultural Nuance & Persuasive Writing (90% Gate)"),
        projectItem(
          "Milestone Portfolio 03: Professional Phone Call, Meeting & Persuasive Email Pack",
          "Submit a recorded 2-minute professional phone call, a 2-minute meeting update with Q&A, and a persuasive email plus 150-word personal story. Include transcripts and revision notes.",
          ["Professional phone/meeting clarity and tone (audio)", "Persuasive email structure and concision (written)", "Idiomatic and culturally appropriate language", "Integrated reflection and editing evidence"],
        ),
      ]),
    },
    {
      title: "Module 07 (Days 46–52): Presentations, Interviews & Spontaneous Q&A",
      mission: "Mission 04 (Days 46–60): Executive Presence, Spontaneous Mastery & Final Graduation",
      learningObjectives: [
        "Present with executive presence, signposting and clear data storytelling.",
        "Answer interview and spontaneous Q&A questions with structured confidence.",
      ],
      items: englishModuleItems(46, 52, [
        quizItem("Module 07 Quiz: Presentations, Interviews & Spontaneous Q&A (90% Gate)"),
      ]),
    },
    {
      title: "Module 08 (Days 53–60): All-Round Natural Fluency Mastery & Graduation Capstone",
      mission: "Mission 04 (Days 46–60): Executive Presence, Spontaneous Mastery & Final Graduation",
      learningObjectives: [
        "Refine advanced vocabulary, speed, flow, pronunciation and pressure speaking.",
        "Deliver a polished 10-minute all-round natural English fluency showcase.",
      ],
      items: englishModuleItems(53, 60, [
        quizItem("Module 08 Final Mastery Quiz (90% Gate)"),
        projectItem(
          "Milestone Portfolio 04: 5-Minute Presentation, Interview Q&A & Idiomatic Fluency Showcase",
          "Deliver a 5-minute presentation with slide talk, a two-question interview Q&A and idiomatic expression segment. Submit recording, slides/notes and rubric-based self-assessment.",
          ["Presentation structure, presence and data storytelling", "Interview Q&A structure and spontaneous answers", "Pronunciation, prosody and idiomatic fluency", "Visual notes, evidence and self-assessment"],
        ),
        capstoneItem(
          "Final Capstone: 10-Minute All-Round Natural English Fluency Showcase",
          "Record and submit a 10-minute all-round English showcase combining a personal story, persuasive opinion, professional presentation/interview Q&A and reflective closing. Include transcript and final fluency self-assessment.",
          ["Storytelling, structure and emotional connection (audio)", "Persuasive opinion and reasoning clarity (audio)", "Executive presentation and interview Q&A fluency (audio)", "Pronunciation, rhythm, grammar and vocabulary range", "Capstone completeness, transcript and reflective self-assessment"],
        ),
        mockItem(
          "Professor Tou Live Voice Natural Fluency Assessment",
          "Complete a live voice fluency assessment with Professor Tou: deliver an introduction, answer spontaneous questions, tell a short story, defend an opinion and respond to pronunciation/fluency feedback.",
        ),
      ]),
    },
  ],
};

interface FluencyModuleSpec {
  title: string;
  mission: string;
  credits?: string;
  learningObjectives: string[];
  coreBullets: string[];
  dayTopics: string[];
  practical: string;
  outcome: string;
  portfolio?: { title: string; prompt: string; criteria: string[] };
  capstone?: { title: string; prompt: string; criteria: string[] };
  mockTitle?: string;
  mockPrompt?: string;
}

interface FluencyCourseSpec {
  languageName: string;
  pronunciationLabel: string;
  video: SeedVideo;
  modules: FluencyModuleSpec[];
}

function buildFluencyModules(spec: FluencyCourseSpec): SeedModule[] {
  const totalDays = spec.modules.reduce((sum, mod) => sum + mod.dayTopics.length, 0);
  if (totalDays !== 90) {
    throw new Error(`Fluency course ${spec.languageName} must have 90 day topics, found ${totalDays}.`);
  }
  let dayCounter = 0;
  return spec.modules.map((mod, moduleIndex) => {
    const moduleNumber = moduleIndex + 1;
    const items: SeedItem[] = [];
    for (const topic of mod.dayTopics) {
      dayCounter += 1;
      const dayLabel = `Day ${String(dayCounter).padStart(2, "0")}`;
      const homeworkLabel = `Homework ${String(dayCounter).padStart(2, "0")}`;
      const bullets = [
        `${topic} — সক্রিয় ${spec.languageName} উচ্চারণ ও ব্যবহার অনুশীলন`,
        ...mod.coreBullets,
      ].slice(0, 8);
      items.push(
        classItem(
          `${dayLabel}: ${topic}`,
          bullets,
          spec.video,
          mod.practical,
          `${mod.outcome} আজকের ফোকাস: ${topic}।`,
          45,
        ),
        assignmentItem(
          `${homeworkLabel}: ${topic} — রেকর্ডেড স্পিকিং টাস্ক`,
          `আজকের ${dayLabel} হোমওয়ার্ক: "${topic}" বিষয়টি প্রয়োগ করে ৬০–৯০ সেকেন্ডের ${spec.languageName} কথোপকথন রেকর্ড করুন অথবা লিখিত ট্রান্সক্রিপ্ট জমা দিন। ${spec.pronunciationLabel} এবং ব্যাকরণ/শব্দভাণ্ডার নিয়ে একটি আত্মমূল্যায়ন নোট যোগ করুন।`,
          [
            `"${topic}"-এ ${spec.languageName} স্বাভাবিক প্রবাহ ও উচ্চারণ (অডিও)`,
            `${spec.pronunciationLabel} ও স্পষ্টতা (অডিও)`,
            `ব্যাকরণ, শব্দভাণ্ডার ও বাক্য গঠনের নির্ভুলতা (লিখিত/অডিও)`,
            `হোমওয়ার্ক সম্পন্নতা, রেকর্ডিং প্রমাণ ও আত্মপ্রতিফলন`,
          ],
        ),
      );
    }

    const shortTitle = mod.title.includes(": ") ? mod.title.split(": ").slice(1).join(": ") : mod.title;
    items.push(quizItem(`Quiz ${String(moduleNumber).padStart(2, "0")}: ${shortTitle} (৯০% গেট)`));

    if (mod.portfolio) {
      items.push(projectItem(mod.portfolio.title, mod.portfolio.prompt, mod.portfolio.criteria));
    }
    if (mod.capstone) {
      items.push(capstoneItem(mod.capstone.title, mod.capstone.prompt, mod.capstone.criteria));
    }
    if (mod.mockTitle) {
      items.push(mockItem(mod.mockTitle, mod.mockPrompt ?? "Complete a live voice fluency assessment with Professor Tou."));
    }

    return {
      title: mod.title,
      mission: mod.mission,
      learningObjectives: mod.learningObjectives,
      items,
    };
  });
}

const turkishMissionTitles = {
  m1: "Mission 01 (Days 1–15): Turkish Alphabet, Vowel Harmony & Survival Speech",
  m2: "Mission 02 (Days 16–30): Present Continuous (-iyor) & Everyday Routines",
  m3: "Mission 03 (Days 31–45): Past Tenses (-di & -miş) & Storytelling",
  m4: "Mission 04 (Days 46–60): Future (-ecek), Aorist (-ir) & Opinions",
  m5: "Mission 05 (Days 61–75): Complex Clauses, Participles & Workplace Turkish",
  m6: "Mission 06 (Days 76–90): Mid-Level (B1+) Natural Fluency & Capstone",
};

const turkishModules: FluencyModuleSpec[] = [
  {
    title: "M01 (Days 1–7): Turkish Alphabet, Phonetics & Vowel Harmony",
    mission: turkishMissionTitles.m1,
    learningObjectives: ["Pronounce the 29-letter Turkish alphabet accurately.", "Apply 2-way and 4-way vowel harmony in basic words."],
    coreBullets: [
      "29-letter phonetic Turkish alphabet: ç, ğ, ı, İ, ö, ş, ü",
      "2-way and 4-way vowel harmony rules",
      "Greetings, introductions and courtesy phrases",
      "Numbers 0–100, counting and prices",
      "Listening discrimination and pronunciation correction",
    ],
    dayTopics: [
      "Turkish alphabet overview: 29 letters & phonetic sounds",
      "Special letters ç, ğ, ı, İ, ö, ş, ü pronunciation",
      "2-way vowel harmony a/e & ı/i/u/ü basics",
      "4-way vowel harmony and suffix attachment",
      "Greetings, introductions & courtesy phrases",
      "Numbers 0–100, counting & price basics",
      "Week 1 pronunciation clinic & survival dialogue",
    ],
    practical: "Clear Turkish pronunciation and vowel harmony make every later suffix and sentence easier to produce.",
    outcome: "Read basic Turkish words accurately and handle greetings, numbers and survival introductions.",
  },
  {
    title: "M02 (Days 8–15): Nominal Sentences, Cases & Survival Speech",
    mission: turkishMissionTitles.m1,
    learningObjectives: ["Build nominal sentences with personal endings and Var/Yok.", "Use locative, ablative, dative and accusative cases in survival contexts."],
    coreBullets: [
      "Nominal sentences with -im/-sin/-dir and Var/Yok",
      "Cases -de, -den, -e, -i with vowel harmony",
      "Cafe, market and ordering survival phrases",
      "Polite requests, prices and clarification",
      "Listening practice with everyday Turkish speech",
    ],
    dayTopics: [
      "Nominal sentences -im/-sin/-dir",
      "Var/Yok: possession and existence",
      "Locative case -de/-da & asking where",
      "Ablative -den/-dan: from/than",
      "Dative -e/-a: to/for directions",
      "Accusative -i/-ı definite objects",
      "Cafe ordering: kahve, çay, hesap",
      "Market & bargaining survival roleplay",
    ],
    practical: "Case suffixes and Var/Yok let you navigate cafes, markets and basic social interactions.",
    outcome: "Order, ask prices and form simple location and possession sentences.",
    portfolio: {
      title: "Portfolio 01: Turkish Survival Conversation Recording",
      prompt: "Record a 2-minute survival Turkish conversation covering greetings, ordering at a cafe, asking prices and a short introduction. Submit audio/video link, transcript and self-assessment.",
      criteria: ["Alphabet pronunciation and vowel harmony (audio)", "Nominal sentence and case accuracy", "Survival task completion and fluency", "Transcript, evidence and reflection"],
    },
  },
  {
    title: "M03 (Days 16–22): Present Continuous -iyor & Daily Schedules",
    mission: turkishMissionTitles.m2,
    learningObjectives: ["Conjugate present continuous -iyor with harmony.", "Ask and answer questions about daily routines."],
    coreBullets: [
      "Present continuous -iyor/-yor formation with vowel harmony",
      "Personal endings, negation -mıyor and question mi",
      "Daily schedule verbs and time expressions",
      "Work/school routine vocabulary",
      "Natural spoken rhythm and connected speech",
    ],
    dayTopics: [
      "Present continuous -iyor formation & harmony",
      "Personal endings with -iyor",
      "Negation -mıyor/-miyor",
      "Question particle mi & word order",
      "Daily routine verbs & time expressions",
      "Work/school schedule conversations",
      "Week 3 -iyor fluency roleplay",
    ],
    practical: "The -iyor tense appears constantly in real Turkish conversation about what is happening now.",
    outcome: "Describe daily routines and ask present-continuous questions with correct endings.",
  },
  {
    title: "M04 (Days 23–30): Possessives, Compounds, Family, Home & Directions",
    mission: turkishMissionTitles.m2,
    learningObjectives: ["Form possessive and genitive compounds.", "Describe family, home and give directions."],
    coreBullets: [
      "Possessive suffixes and genitive compounds",
      "Family vocabulary and relationships",
      "Home, rooms and furniture descriptions",
      "Directions sağ, sol, düz, yakın, uzak",
      "Asking for and giving directions",
    ],
    dayTopics: [
      "Possessive suffixes benim/senin/onun",
      "Genitive & compound nouns (belirtili tamlama)",
      "Family vocabulary & relationships",
      "Home, rooms & furniture descriptions",
      "There is / exists structures in space",
      "Directions: sağ, sol, düz, yakın, uzak",
      "Asking for & giving directions",
      "Family & home speaking showcase",
    ],
    practical: "Possessive compounds and direction phrases are essential for describing people, places and navigating a city.",
    outcome: "Describe family and home layout and give clear Turkish directions.",
    portfolio: {
      title: "Portfolio 02: Turkish Family, Home & Directions Audio Pack",
      prompt: "Record a 3-minute audio pack describing your family, home and directions to a nearby place, plus a short real-time dialogue. Submit audio/video link, transcript and self-assessment.",
      criteria: ["Possessive/compound accuracy (audio)", "Pronunciation, rhythm and vowel harmony", "Family, home and direction task completion", "Transcript and reflection"],
    },
  },
  {
    title: "M05 (Days 31–37): Definite Past -di & Event Narration",
    mission: turkishMissionTitles.m3,
    learningObjectives: ["Conjugate definite past -di and narrate past events.", "Use time expressions and story connectors."],
    coreBullets: [
      "Definite past tense -di formation with vowel harmony",
      "Past person endings, negation -medi and questions",
      "Time expressions: dün, geçen hafta, önce",
      "Event narration and story connectors",
      "Listening to past-tense anecdotes",
    ],
    dayTopics: [
      "Definite past tense -di formation",
      "Past tense person endings & harmony",
      "Past negation -medi & questions",
      "Time expressions: dün, geçen hafta, önce",
      "Narrating a past day & events",
      "Story connectors: sonra, önce, bu yüzden",
      "Week 5 past-tense storytelling",
    ],
    practical: "The -di past lets you share experiences, answer interview questions and tell stories clearly.",
    outcome: "Narrate a past event with accurate -di conjugation and time markers.",
  },
  {
    title: "M06 (Days 38–45): Evidential Past -miş, Idioms & Cultural Expressions",
    mission: turkishMissionTitles.m3,
    learningObjectives: ["Use evidential past -miş and contrast it with -di.", "Use everyday idioms and cultural expressions naturally."],
    coreBullets: [
      "Evidential past -miş formation and hearsay/inference use",
      "Contrasting -di vs -miş in storytelling",
      "Everyday Turkish idioms and cultural expressions",
      "Tea culture, hospitality and polite phrases",
      "Prof. Tou voice sparring on past stories",
    ],
    dayTopics: [
      "Evidential past -miş formation & usage",
      "Telling stories you heard or inferred",
      "Past -di vs -miş contrast",
      "Everyday Turkish idioms & cultural expressions",
      "Tea culture, hospitality & polite phrases",
      "Prof. Tou voice sparring on past stories",
      "Retelling a memory in two past tenses",
      "Past & evidential speech showcase",
    ],
    practical: "Turkish speakers mark witnessed vs heard events; -miş and idioms make speech sound natural.",
    outcome: "Use -miş correctly and deliver a culturally natural past-tense story.",
    portfolio: {
      title: "Portfolio 03: Turkish Past-Tense Storytelling Showcase",
      prompt: "Submit a 3-minute recorded story using both -di and -miş, three time expressions and two cultural idioms, plus a transcript and reflection.",
      criteria: ["-di/-miş tense control (audio)", "Story structure and connectors", "Idioms and cultural naturalness", "Transcript and self-correction"],
    },
  },
  {
    title: "M07 (Days 46–52): Future -ecek & Travel Plans",
    mission: turkishMissionTitles.m4,
    learningObjectives: ["Conjugate future -ecek/-acak for plans and predictions.", "Handle travel bookings and formal requests."],
    coreBullets: [
      "Future tense -ecek/-acak formation and endings",
      "Plans, invitations and itinerary language",
      "Travel booking: tickets, hotels and reservations",
      "Formal requests and polite phrases",
      "Future time expressions and roleplays",
    ],
    dayTopics: [
      "Future tense -ecek/-acak formation",
      "Future person endings & time markers",
      "Making plans & invitations",
      "Travel booking: ticket & reservation phrases",
      "Formal requests: rica ederim, lütfen",
      "Hotel & airport dialogue practice",
      "Future plans roleplay & itinerary",
    ],
    practical: "Future forms and booking language let you plan trips, appointments and projects in Turkish.",
    outcome: "Discuss future plans and handle a travel reservation conversation.",
  },
  {
    title: "M08 (Days 53–60): Aorist -ir, Polite Requests & Advice",
    mission: turkishMissionTitles.m4,
    learningObjectives: ["Use aorist -ir/-ar for habits and general truths.", "Make polite requests and give advice with -ebilir and -meli."],
    coreBullets: [
      "Aorist -ir/-ar/-r formation and general truths",
      "Polite requests -ebilir misiniz?",
      "Ability and possibility -ebilir/-abilir",
      "Advice and obligation -meli/-malı",
      "Opinion phrases bence, katılıyorum, katılmıyorum",
    ],
    dayTopics: [
      "Aorist -ir/-ar/-r formation",
      "Habits, general truths & proverbs",
      "Polite requests -ebilir misiniz?",
      "Ability/possibility -ebilir/-abilir",
      "Advice & obligation -meli/-malı",
      "Suggestions -sek/-sak & let's",
      "Opinions: bence, katılıyorum, katılmıyorum",
      "Aorist & polite speech debate practice",
    ],
    practical: "Aorist, -ebilir and -meli cover most everyday requests, advice and opinions.",
    outcome: "Make polite requests, give advice and state opinions with appropriate modality.",
    portfolio: {
      title: "Portfolio 04: Turkish Polite Requests, Advice & Opinion Speech",
      prompt: "Record a 3-minute performance with polite requests, advice, and a short opinion on a familiar topic; submit transcript and rubric self-check.",
      criteria: ["Aorist and modal accuracy (audio)", "Polite register and pronunciation", "Opinion structure and fluency", "Transcript and reflection"],
    },
  },
  {
    title: "M09 (Days 61–67): Verbal Nouns -mek/-me & Participles",
    mission: turkishMissionTitles.m5,
    learningObjectives: ["Nominalize verbs with -mek/-me.", "Use -en and -diği participles in complex sentences."],
    coreBullets: [
      "Verbal nouns -mek/-mak and -me/-ma",
      "Relative participles -en/-an and -diği/-dığı",
      "Complex sentence combining and subordination",
      "Reading short Turkish paragraphs aloud",
      "Clause complexity speaking drills",
    ],
    dayTopics: [
      "Verbal nouns -mek/-mak infinitives",
      "Verbal noun -me/-ma & wishes",
      "Relative participles -en/-an",
      "Participle -diği/-dığı structures",
      "Complex sentence combining practice",
      "Reading short Turkish paragraphs aloud",
      "Clause complexity speaking drill",
    ],
    practical: "Verbal nouns and participles unlock intermediate Turkish reading and natural complex speech.",
    outcome: "Build complex Turkish clauses with verbal nouns and participles.",
  },
  {
    title: "M10 (Days 68–75): Conditionals, Cause-Effect & Workplace Turkish",
    mission: turkishMissionTitles.m5,
    learningObjectives: ["Use -se/-sa conditionals and cause-effect connectors.", "Handle formal emails, meetings and appointments."],
    coreBullets: [
      "Conditionals -se/-sa and real/hypothetical meaning",
      "Cause-effect connectors çünkü, bu yüzden, için",
      "Formal Turkish email greetings and closings",
      "Workplace meetings, updates and phone calls",
      "Problem-solving and polite escalation",
    ],
    dayTopics: [
      "Conditionals -se/-sa formation",
      "Real & hypothetical conditionals",
      "Cause-effect: çünkü, bu yüzden, için",
      "Formal email greetings & closings",
      "Workplace meeting phrases & updates",
      "Phone & appointment Turkish",
      "Problem-solving & request escalation",
      "Workplace roleplay & email review",
    ],
    practical: "Conditionals and formal workplace phrasing are required for B1 professional communication.",
    outcome: "Write a formal Turkish email and participate in a workplace meeting roleplay.",
    portfolio: {
      title: "Portfolio 05: Turkish Workplace Email & Meeting Roleplay",
      prompt: "Submit a formal Turkish email requesting a meeting and a 3-minute recorded meeting update with a conditional and cause-effect explanation.",
      criteria: ["Conditional and cause-effect accuracy", "Formal register and email structure", "Meeting fluency and clarity (audio)", "Transcript, evidence and reflection"],
    },
  },
  {
    title: "M11 (Days 76–82): Turkish News, Podcasts, Drama & Debate",
    mission: turkishMissionTitles.m6,
    learningObjectives: ["Understand Turkish news, podcasts and drama at natural speed.", "Switch registers and debate opinions."],
    coreBullets: [
      "Turkish news headlines and listening comprehension",
      "Podcast note-taking and main-idea extraction",
      "Turkish drama dialogue and colloquial slang",
      "Formal vs colloquial register switching",
      "Debate phrases: agree, disagree, challenge",
    ],
    dayTopics: [
      "Turkish news headlines & listening",
      "Podcast comprehension & note-taking",
      "Turkish drama dialogue & slang",
      "Formal vs colloquial register switching",
      "Debate phrases: agree, disagree, challenge",
      "Impromptu opinion roundtable",
      "News summary & debate showcase",
    ],
    practical: "Real-world Turkish listening and debate skills prepare you for spontaneous B1+ conversations.",
    outcome: "Summarize a Turkish news clip and debate an opinion with register control.",
  },
  {
    title: "M12 (Days 83–90): Spontaneous Q&A, Fossil-Error Audit & Capstone",
    mission: turkishMissionTitles.m6,
    learningObjectives: ["Answer unexpected questions fluently and reduce fossil errors.", "Deliver a 10-minute unscripted Turkish talk."],
    coreBullets: [
      "Spontaneous Q&A agility and paraphrasing",
      "Personal fossil-error audit and correction strategies",
      "Pronunciation and vowel harmony polish",
      "Capstone structure, rehearsal and feedback",
      "Mock conversation speed rounds",
    ],
    dayTopics: [
      "Spontaneous Q&A agility drills",
      "Paraphrasing & buying time naturally",
      "Personal fossil-error audit (grammar)",
      "Pronunciation & vowel harmony polish",
      "Capstone structure & topic selection",
      "Capstone rehearsal with feedback",
      "Mock conversation speed round",
      "Graduation: unscripted Turkish talk",
    ],
    practical: "Unscripted speaking and error awareness turn intermediate Turkish into confident fluency.",
    outcome: "Deliver a confident 10-minute unscripted Turkish talk and live conversation.",
    portfolio: {
      title: "Portfolio 06: Turkish Fluency Mastery Rehearsal Pack",
      prompt: "Submit a 5-minute rehearsal recording combining storytelling, opinion, conditionals and workplace language, plus a fossil-error correction list.",
      criteria: ["Fluency and natural rhythm (audio)", "Grammar, vocabulary and register range", "Pronunciation and vowel harmony", "Rehearsal evidence and error-audit quality"],
    },
    capstone: {
      title: "Final Capstone: 10-Min Unscripted Turkish Talk & Live Conversation",
      prompt: "Deliver a 10-minute unscripted Turkish talk and live conversation covering personal story, opinion debate, workplace scenario and Q&A. Submit recording/link, transcript and final reflection.",
      criteria: ["Unscripted fluency and coherence (audio)", "Grammar, vocabulary and tense range", "Pronunciation, vowel harmony and clarity", "Interactive Q&A and live conversation", "Capstone completeness, transcript and reflection"],
    },
    mockTitle: "Professor Tou Live Voice Turkish Fluency Assessment",
    mockPrompt: "Complete a live voice Turkish fluency assessment with Professor Tou: storytelling, opinion debate, workplace roleplay and spontaneous Q&A with pronunciation feedback.",
  },
];

const turkishMissionTitlesBn = {
  m1: "Mission 01 (দিন ১–১৫): তুর্কি বর্ণমালা, স্বরসঙ্গতি ও টিকে থাকার কথাবার্তা",
  m2: "Mission 02 (দিন ১৬–৩০): বর্তমান অসমাপ্ত কাল (-iyor) ও দৈনন্দিন রুটিন",
  m3: "Mission 03 (দিন ৩১–৪৫): অতীত কাল (-di ও -miş) ও গল্প বলা",
  m4: "Mission 04 (দিন ৪৬–৬০): ভবিষ্যৎ (-ecek), সাধারণ বর্তমান (-ir) ও মতামত",
  m5: "Mission 05 (দিন ৬১–৭৫): জটিল বাক্য, কৃদন্ত ও কর্মক্ষেত্রের তুর্কি",
  m6: "Mission 06 (দিন ৭৬–৯০): মধ্য-স্তর (B1+) স্বাভাবিক সাবলীলতা ও ক্যাপস্টোন",
};

const turkishModulesBn: FluencyModuleSpec[] = [
  {
    title: "M01 (দিন ১–৭): তুর্কি বর্ণমালা, ধ্বনি ও স্বরসঙ্গতি",
    mission: turkishMissionTitlesBn.m1,
    learningObjectives: ["২৯ অক্ষরের তুর্কি বর্ণমালা সঠিক উচ্চারণে পড়া।", "২-মুখী ও ৪-মুখী স্বরসঙ্গতি প্রয়োগ করা।"],
    coreBullets: [
      "২৯ অক্ষরের ধ্বনিমূলক তুর্কি বর্ণমালা: ç, ğ, ı, İ, ö, ş, ü",
      "২-মুখী ও ৪-মুখী স্বরসঙ্গতি নিয়ম",
      "অভিবাদন, পরিচয় ও ভদ্র কথাবার্তা",
      "০–১০০ সংখ্যা, গণনা ও দাম জিজ্ঞাসা",
      "শ্রবণ-পার্থক্য ও উচ্চারণ সংশোধন অনুশীলন",
    ],
    dayTopics: [
      "তুর্কি বর্ণমালা পরিচিতি: ২৯ অক্ষর ও ধ্বনি",
      "বিশেষ অক্ষর ç, ğ, ı, İ, ö, ş, ü-এর উচ্চারণ",
      "২-মুখী স্বরসঙ্গতি: a/e ও মৌলিক নিয়ম",
      "৪-মুখী স্বরসঙ্গতি ও প্রত্যয় সংযোজন",
      "অভিবাদন, পরিচয় ও ভদ্র বাক্য",
      "০–১০০ সংখ্যা, গণনা ও দাম",
      "প্রথম সপ্তাহের উচ্চারণ ক্লিনিক ও টিকে থাকার সংলাপ",
    ],
    practical: "স্পষ্ট তুর্কি উচ্চারণ ও স্বরসঙ্গতি আয়ত্ত করলে পরের সব প্রত্যয় ও বাক্য সহজ হয়।",
    outcome: "সঠিক উচ্চারণে তুর্কি শব্দ পড়া এবং অভিবাদন, সংখ্যা ও পরিচয় দিতে পারা।",
  },
  {
    title: "M02 (দিন ৮–১৫): নামবাচক বাক্য, কারক ও টিকে থাকার কথাবার্তা",
    mission: turkishMissionTitlesBn.m1,
    learningObjectives: ["ব্যক্তিগত প্রত্যয় ও Var/Yok দিয়ে নামবাচক বাক্য গঠন।", "অধিকরণ, অপাদান, সম্প্রদান ও কর্ম কারক ব্যবহার।"],
    coreBullets: [
      "নামবাচক বাক্যে -im/-sin/-dir এবং Var/Yok",
      "কারক প্রত্যয় -de, -den, -e, -i ও স্বরসঙ্গতি",
      "ক্যাফে, বাজার ও অর্ডারের টিকে থাকার বাক্য",
      "ভদ্র অনুরোধ, দাম ও পরিষ্কারকরণ",
      "দৈনন্দিন তুর্কি কথোপকথনের শ্রবণ অনুশীলন",
    ],
    dayTopics: [
      "নামবাচক বাক্য -im/-sin/-dir",
      "Var/Yok: অধিকার ও অস্তিত্ব",
      "অধিকরণ কারক -de/-da ও কোথায় জিজ্ঞাসা",
      "অপাদান কারক -den/-dan: থেকে/চেয়ে",
      "সম্প্রদান কারক -e/-a: দিকে/জন্য",
      "কর্ম কারক -i/-ı নির্দিষ্ট বস্তু",
      "ক্যাফে অর্ডার: kahve, çay, hesap",
      "বাজার ও দাম-দর নিয়ে টিকে থাকার রোলপ্লে",
    ],
    practical: "কারক প্রত্যয় ও Var/Yok জানলে ক্যাফে, বাজার ও সাধারণ কথাবার্তা সহজে সামলানো যায়।",
    outcome: "ক্যাফে অর্ডার, দাম জিজ্ঞাসা ও অবস্থান-অধিকার বাক্য গঠন করতে পারা।",
    portfolio: {
      title: "Portfolio 01: তুর্কি টিকে থাকার কথোপকথনের রেকর্ডিং",
      prompt: "অভিবাদন, পরিচয়, ক্যাফে অর্ডার ও দাম জিজ্ঞাসা নিয়ে ২ মিনিটের তুর্কি কথোপকথন রেকর্ড করুন। অডিও/ভিডিও লিংক, ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন জমা দিন।",
      criteria: ["বর্ণমালা উচ্চারণ ও স্বরসঙ্গতি (অডিও)", "নামবাচক বাক্য ও কারকের নির্ভুলতা", "টিকে থাকার কাজ সম্পন্নতা ও সাবলীলতা", "ট্রান্সক্রিপ্ট, প্রমাণ ও প্রতিফলন"],
    },
  },
  {
    title: "M03 (দিন ১৬–২২): বর্তমান অসমাপ্ত কাল -iyor ও দৈনন্দিন রুটিন",
    mission: turkishMissionTitlesBn.m2,
    learningObjectives: ["স্বরসঙ্গতিসহ -iyor বর্তমান অসমাপ্ত কাল প্রয়োগ।", "দৈনন্দিন রুটিন নিয়ে প্রশ্ন ও উত্তর তৈরি।"],
    coreBullets: [
      "বর্তমান অসমাপ্ত কাল -iyor/-yor ও স্বরসঙ্গতি",
      "ব্যক্তিগত প্রত্যয়, নেতিবাচক -mıyor ও প্রশ্ন mi",
      "দৈনন্দিন কাজের ক্রিয়া ও সময়ের অভিব্যক্তি",
      "কাজ/পড়াশোনার রুটিনের শব্দভাণ্ডার",
      "স্বাভাবিক কথ্য ছন্দ ও সংযুক্ত উচ্চারণ",
    ],
    dayTopics: [
      "-iyor বর্তমান অসমাপ্ত কাল গঠন ও স্বরসঙ্গতি",
      "-iyor-এর সাথে ব্যক্তিগত প্রত্যয়",
      "নেতিবাচক রূপ -mıyor/-miyor",
      "প্রশ্নবোধক mi ও বাক্যের শব্দক্রম",
      "দৈনন্দিন কাজের ক্রিয়া ও সময়ের শব্দ",
      "কাজ ও ক্লাসের রুটিন নিয়ে কথোপকথন",
      "তৃতীয় সপ্তাহের -iyor সাবলীলতা রোলপ্লে",
    ],
    practical: "বর্তমানে কী ঘটছে তা বোঝাতে দৈনন্দিন তুর্কি কথোপকথনে -iyor বারবার লাগে।",
    outcome: "সঠিক প্রত্যয়ে দৈনন্দিন রুটিন বর্ণনা ও বর্তমান অসমাপ্ত প্রশ্ন করতে পারা।",
  },
  {
    title: "M04 (দিন ২৩–৩০): অধিকারসূচক প্রত্যয়, পরিবার, বাসা ও দিকনির্দেশনা",
    mission: turkishMissionTitlesBn.m2,
    learningObjectives: ["অধিকারসূচক ও সম্বন্ধ পদ গঠন।", "পরিবার, বাসা বর্ণনা ও দিকনির্দেশ দেওয়া।"],
    coreBullets: [
      "অধিকারসূচক প্রত্যয় ও সম্বন্ধ পদ",
      "পরিবারের সদস্য ও সম্পর্কের শব্দ",
      "বাসা, ঘর ও আসবাবের বর্ণনা",
      "দিকনির্দেশ: sağ, sol, düz, yakın, uzak",
      "দিক জিজ্ঞাসা ও দিকনির্দেশ দেওয়ার অনুশীলন",
    ],
    dayTopics: [
      "অধিকারসূচক প্রত্যয় benim/senin/onun",
      "সম্বন্ধ পদ ও belirtili tamlama",
      "পরিবারের শব্দ ও সম্পর্ক",
      "বাসা, ঘর ও আসবাবের বর্ণনা",
      "কোথাও আছে বোঝানোর গঠন",
      "দিকনির্দেশ: sağ, sol, düz, yakın, uzak",
      "দিক জিজ্ঞাসা ও দিকনির্দেশ দেওয়া",
      "পরিবার ও বাসা নিয়ে স্পিকিং শোকেস",
    ],
    practical: "অধিকারসূচক পদ ও দিকনির্দেশের বাক্য মানুষ, জায়গা ও শহরের পথ বোঝাতে অপরিহার্য।",
    outcome: "পরিবার ও বাসা বর্ণনা এবং স্পষ্ট তুর্কি দিকনির্দেশ দিতে পারা।",
    portfolio: {
      title: "Portfolio 02: তুর্কি পরিবার, বাসা ও দিকনির্দেশ অডিও প্যাক",
      prompt: "পরিবার, বাসা ও কাছের কোনো জায়গার দিকনির্দেশ নিয়ে ৩ মিনিটের অডিও প্যাক রেকর্ড করুন। লিংক, ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন দিন।",
      criteria: ["অধিকার ও সম্বন্ধ পদের নির্ভুলতা (অডিও)", "উচ্চারণ, ছন্দ ও স্বরসঙ্গতি", "পরিবার, বাসা ও দিক কাজ সম্পন্নতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M05 (দিন ৩১–৩৭): নির্দিষ্ট অতীত কাল -di ও ঘটনা বর্ণনা",
    mission: turkishMissionTitlesBn.m3,
    learningObjectives: ["নির্দিষ্ট অতীত -di দিয়ে ঘটনা বর্ণনা।", "সময়ের অভিব্যক্তি ও গল্পের সংযোগ শব্দ ব্যবহার।"],
    coreBullets: [
      "নির্দিষ্ট অতীত কাল -di ও স্বরসঙ্গতি",
      "অতীতের ব্যক্তিগত প্রত্যয়, নেতিবাচক -medi ও প্রশ্ন",
      "সময়ের শব্দ: dün, geçen hafta, önce",
      "ঘটনা বর্ণনা ও গল্পের সংযোগ শব্দ",
      "অতীতকালের গল্প শুনে বোঝা",
    ],
    dayTopics: [
      "নির্দিষ্ট অতীত কাল -di গঠন",
      "অতীতকালের ব্যক্তিগত প্রত্যয় ও স্বরসঙ্গতি",
      "অতীত নেতিবাচক -medi ও প্রশ্ন",
      "সময়ের শব্দ: dün, geçen hafta, önce",
      "গত দিন ও ঘটনা বর্ণনা",
      "গল্পের সংযোগ: sonra, önce, bu yüzden",
      "পঞ্চম সপ্তাহের অতীতকাল গল্প বলা",
    ],
    practical: "অতীতের অভিজ্ঞতা শেয়ার করা, সাক্ষাৎকারের উত্তর ও স্পষ্ট গল্প বলার জন্য -di অপরিহার্য।",
    outcome: "সঠিক -di রূপ ও সময়সূচক দিয়ে অতীতের ঘটনা বর্ণনা করতে পারা।",
  },
  {
    title: "M06 (দিন ৩৮–৪৫): অপ্রত্যক্ষ অতীত -miş, বাগধারা ও সাংস্কৃতিক প্রকাশ",
    mission: turkishMissionTitlesBn.m3,
    learningObjectives: ["অপ্রত্যক্ষ অতীত -miş ব্যবহার ও -di-এর সাথে পার্থক্য।", "দৈনন্দিন বাগধারা ও সাংস্কৃতিক বাক্য স্বাভাবিকভাবে ব্যবহার।"],
    coreBullets: [
      "অপ্রত্যক্ষ অতীত -miş ও শোনা/অনুমান বোঝানো",
      "-di বনাম -miş পার্থক্য ও গল্প বলা",
      "দৈনন্দিন তুর্কি বাগধারা ও সাংস্কৃতিক প্রকাশ",
      "চা সংস্কৃতি, আতিথেয়তা ও ভদ্র বাক্য",
      "Professor Tou-এর সাথে অতীত গল্পের ভয়েস স্পারিং",
    ],
    dayTopics: [
      "অপ্রত্যক্ষ অতীত -miş গঠন ও ব্যবহার",
      "শোনা বা অনুমান করা গল্প বলা",
      "অতীত -di বনাম -miş পার্থক্য",
      "দৈনন্দিন তুর্কি বাগধারা ও সাংস্কৃতিক বাক্য",
      "চা সংস্কৃতি, আতিথেয়তা ও ভদ্র phrase",
      "Professor Tou-এর সাথে অতীত গল্পের স্পারিং",
      "একই স্মৃতি দুই অতীত কালে বলা",
      "অতীত ও অপ্রত্যক্ষ কালের স্পিচ শোকেস",
    ],
    practical: "তুর্কি ভাষায় দেখা ও শোনা ঘটনার পার্থক্য বোঝাতে -miş এবং বাগধারা স্বাভাবিক ভাব তৈরি করে।",
    outcome: "-miş সঠিক ব্যবহার করে সাংস্কৃতিকভাবে স্বাভাবিক অতীত গল্প বলতে পারা।",
    portfolio: {
      title: "Portfolio 03: তুর্কি অতীতকাল গল্প বলার শোকেস",
      prompt: "-di ও -miş উভয় কাল, তিনটি সময়ের শব্দ ও দুটি সাংস্কৃতিক বাগধারা ব্যবহার করে ৩ মিনিটের গল্প জমা দিন; ট্রান্সক্রিপ্ট ও প্রতিফলন দিন।",
      criteria: ["-di/-miş কালের নিয়ন্ত্রণ (অডিও)", "গল্পের গঠন ও সংযোগ শব্দ", "বাগধারা ও সাংস্কৃতিক স্বাভাবিকতা", "ট্রান্সক্রিপ্ট ও আত্মসংশোধন"],
    },
  },
  {
    title: "M07 (দিন ৪৬–৫২): ভবিষ্যৎ -ecek ও ভ্রমণ পরিকল্পনা",
    mission: turkishMissionTitlesBn.m4,
    learningObjectives: ["পরিকল্পনা ও পূর্বাভাসে ভবিষ্যৎ -ecek/-acak ব্যবহার।", "ভ্রমণ বুকিং ও আনুষ্ঠানিক অনুরোধ সামলানো।"],
    coreBullets: [
      "ভবিষ্যৎ কাল -ecek/-acak ও ব্যক্তিগত প্রত্যয়",
      "পরিকল্পনা, আমন্ত্রণ ও ভ্রমণসূচি",
      "ভ্রমণ বুকিং: টিকিট, হোটেল ও রিজার্ভেশন",
      "আনুষ্ঠানিক অনুরোধ ও ভদ্র বাক্য",
      "ভবিষ্যৎ সময়ের শব্দ ও রোলপ্লে",
    ],
    dayTopics: [
      "ভবিষ্যৎ কাল -ecek/-acak গঠন",
      "ভবিষ্যৎ ব্যক্তিগত প্রত্যয় ও সময়সূচক",
      "পরিকল্পনা ও আমন্ত্রণ করা",
      "টিকিট ও রিজার্ভেশনের বাক্য",
      "আনুষ্ঠানিক অনুরোধ: rica ederim, lütfen",
      "হোটেল ও বিমানবন্দরের সংলাপ",
      "ভবিষ্যৎ পরিকল্পনার রোলপ্লে ও ভ্রমণসূচি",
    ],
    practical: "ভবিষ্যৎ রূপ ও বুকিং ভাষা ভ্রমণ, অ্যাপয়েন্টমেন্ট ও প্রকল্প পরিকল্পনা করতে সাহায্য করে।",
    outcome: "ভবিষ্যৎ পরিকল্পনা নিয়ে কথা বলা ও ভ্রমণ রিজার্ভেশন সংলাপ সামলানো।",
  },
  {
    title: "M08 (দিন ৫৩–৬০): সাধারণ বর্তমান -ir, ভদ্র অনুরোধ ও পরামর্শ",
    mission: turkishMissionTitlesBn.m4,
    learningObjectives: ["অভ্যাস ও সাধারণ সত্যে -ir/-ar সাধারণ বর্তমান ব্যবহার।", "-ebilir ও -meli দিয়ে ভদ্র অনুরোধ ও পরামর্শ দেওয়া।"],
    coreBullets: [
      "সাধারণ বর্তমান -ir/-ar/-r ও অভ্যাস বোঝানো",
      "ভদ্র অনুরোধ -ebilir misiniz?",
      "সামর্থ্য ও সম্ভাবনা -ebilir/-abilir",
      "পরামর্শ ও কর্তব্য -meli/-malı",
      "মতামত প্রকাশ: bence, katılıyorum, katılmıyorum",
    ],
    dayTopics: [
      "সাধারণ বর্তমান -ir/-ar/-r গঠন",
      "অভ্যাস, সাধারণ সত্য ও প্রবাদ",
      "ভদ্র অনুরোধ -ebilir misiniz?",
      "সামর্থ্য/সম্ভাবনা -ebilir/-abilir",
      "পরামর্শ ও কর্তব্য -meli/-malı",
      "প্রস্তাব -sek/-sak ও চলো",
      "মতামত: bence, katılıyorum, katılmıyorum",
      "সাধারণ বর্তমান ও ভদ্র কথার বিতর্ক অনুশীলন",
    ],
    practical: "সাধারণ বর্তমান, -ebilir ও -meli দৈনন্দিন অনুরোধ, পরামর্শ ও মতামতে সবচেয়ে বেশি লাগে।",
    outcome: "ভদ্র অনুরোধ, পরামর্শ ও উপযুক্ত ভঙ্গিতে মতামত দিতে পারা।",
    portfolio: {
      title: "Portfolio 04: তুর্কি ভদ্র অনুরোধ, পরামর্শ ও মতামতের বক্তব্য",
      prompt: "ভদ্র অনুরোধ, পরামর্শ ও পরিচিত বিষয়ে মতামত নিয়ে ৩ মিনিটের পারফরম্যান্স রেকর্ড করুন; ট্রান্সক্রিপ্ট ও রুব্রিক যাচাই দিন।",
      criteria: ["সাধারণ বর্তমান ও মোডালের নির্ভুলতা (অডিও)", "ভদ্র ভাষা ও উচ্চারণ", "মতামতের গঠন ও সাবলীলতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M09 (দিন ৬১–৬৭): ক্রিয়াবাচক বিশেষ্য -mek/-me ও কৃদন্ত",
    mission: turkishMissionTitlesBn.m5,
    learningObjectives: ["-mek/-me দিয়ে ক্রিয়াকে বিশেষ্যে রূপান্তর।", "জটিল বাক্যে -en ও -diği কৃদন্ত ব্যবহার।"],
    coreBullets: [
      "ক্রিয়াবাচক বিশেষ্য -mek/-mak ও -me/-ma",
      "সম্পর্কবাচক কৃদন্ত -en/-an ও -diği/-dığı",
      "জটিল বাক্য জোড়া ও উপবাক্য গঠন",
      "ছোট তুর্কি অনুচ্ছেদ জোরে পড়া",
      "বাক্য-জটিলতা স্পিকিং ড্রিল",
    ],
    dayTopics: [
      "ক্রিয়াবাচক বিশেষ্য -mek/-mak",
      "ক্রিয়াবাচক বিশেষ্য -me/-ma ও ইচ্ছা",
      "সম্পর্কবাচক কৃদন্ত -en/-an",
      "কৃদন্ত -diği/-dığı গঠন",
      "জটিল বাক্য জোড়া দেওয়ার অনুশীলন",
      "ছোট তুর্কি অনুচ্ছেদ জোরে পড়া",
      "বাক্য-জটিলতা স্পিকিং ড্রিল",
    ],
    practical: "ক্রিয়াবাচক বিশেষ্য ও কৃদন্ত মধ্যম স্তরের তুর্কি পড়া ও স্বাভাবিক জটিল কথার দ্বার খোলে।",
    outcome: "ক্রিয়াবাচক বিশেষ্য ও কৃদন্ত দিয়ে জটিল তুর্কি বাক্য তৈরি করতে পারা।",
  },
  {
    title: "M10 (দিন ৬৮–৭৫): শর্তবাচক -se/-sa, কারণ-ফল ও কর্মক্ষেত্রের তুর্কি",
    mission: turkishMissionTitlesBn.m5,
    learningObjectives: ["-se/-sa শর্ত ও কারণ-ফল সংযোগ ব্যবহার।", "আনুষ্ঠানিক ইমেইল, মিটিং ও অ্যাপয়েন্টমেন্ট সামলানো।"],
    coreBullets: [
      "শর্তবাচক -se/-sa ও বাস্তব/কল্পিত অর্থ",
      "কারণ-ফল সংযোগ: çünkü, bu yüzden, için",
      "আনুষ্ঠানিক তুর্কি ইমেইলের শুরু ও শেষ",
      "কর্মক্ষেত্রের মিটিং, আপডেট ও ফোন কল",
      "সমস্যা সমাধান ও ভদ্রভাবে অনুরোধ/escalation",
    ],
    dayTopics: [
      "শর্তবাচক -se/-sa গঠন",
      "বাস্তব ও কল্পিত শর্তবাক্য",
      "কারণ-ফল: çünkü, bu yüzden, için",
      "আনুষ্ঠানিক ইমেইলের অভিবাদন ও সমাপ্তি",
      "কর্মক্ষেত্রের মিটিং phrase ও আপডেট",
      "ফোন ও অ্যাপয়েন্টমেন্টের তুর্কি",
      "সমস্যা সমাধান ও অনুরোধের escalation",
      "কর্মক্ষেত্রের রোলপ্লে ও ইমেইল রিভিউ",
    ],
    practical: "শর্তবাচক ও আনুষ্ঠানিক কর্মক্ষেত্রের ভাষা B1 পেশাদার যোগাযোগের জন্য জরুরি।",
    outcome: "আনুষ্ঠানিক তুর্কি ইমেইল লেখা ও কর্মক্ষেত্রের মিটিং রোলপ্লে অংশ নেওয়া।",
    portfolio: {
      title: "Portfolio 05: তুর্কি কর্মক্ষেত্রের ইমেইল ও মিটিং রোলপ্লে",
      prompt: "মিটিং চেয়ে আনুষ্ঠানিক তুর্কি ইমেইল এবং শর্ত ও কারণ-ফল ব্যাখ্যাসহ ৩ মিনিটের মিটিং আপডেট জমা দিন।",
      criteria: ["শর্ত ও কারণ-ফলের নির্ভুলতা", "আনুষ্ঠানিক ভাষা ও ইমেইল গঠন", "মিটিংয়ে সাবলীলতা ও স্পষ্টতা (অডিও)", "ট্রান্সক্রিপ্ট, প্রমাণ ও প্রতিফলন"],
    },
  },
  {
    title: "M11 (দিন ৭৬–৮২): সংবাদ, পডকাস্ট, ভাষার ধারা ও বিতর্ক",
    mission: turkishMissionTitlesBn.m6,
    learningObjectives: ["স্বাভাবিক গতিতে তুর্কি সংবাদ, পডকাস্ট ও নাটক বোঝা।", "ভাষার ধারা বদল ও মতামত বিতর্ক করা।"],
    coreBullets: [
      "তুর্কি সংবাদের শিরোনাম ও শ্রবণ বোঝাপড়া",
      "পডকাস্ট নোট নেওয়া ও মূল ভাব বের করা",
      "তুর্কি নাটকের সংলাপ ও কথ্য ভাষা",
      "আনুষ্ঠানিক বনাম কথ্য ভাষার ধারা বদল",
      "বিতর্কের phrase: একমত, ভিন্নমত, চ্যালেঞ্জ",
    ],
    dayTopics: [
      "তুর্কি সংবাদের শিরোনাম ও শ্রবণ",
      "পডকাস্ট বোঝাপড়া ও নোট নেওয়া",
      "তুর্কি নাটকের সংলাপ ও কথ্য ভাষা",
      "আনুষ্ঠানিক বনাম কথ্য ধারা বদল",
      "বিতর্কের বাক্য: একমত, ভিন্নমত, প্রশ্ন",
      "স্বতঃস্ফূর্ত মতামত রাউন্ডটেবিল",
      "সংবাদের সারসংক্ষেপ ও বিতর্ক শোকেস",
    ],
    practical: "বাস্তব তুর্কি শোনা ও বিতর্ক দক্ষতা স্বতঃস্ফূর্ত B1+ কথোপকথনের জন্য প্রস্তুত করে।",
    outcome: "তুর্কি সংবাদের সারাংশ বলা ও ভাষার ধারা নিয়ন্ত্রণ করে বিতর্ক করা।",
  },
  {
    title: "M12 (দিন ৮৩–৯০): স্বতঃস্ফূর্ত প্রশ্নোত্তর, ভুল বিশ্লেষণ ও ক্যাপস্টোন",
    mission: turkishMissionTitlesBn.m6,
    learningObjectives: ["অপ্রত্যাশিত প্রশ্নে সাবলীল উত্তর দেওয়া ও ভুল কমানো।", "১০ মিনিটের স্বতঃস্ফূর্ত তুর্কি বক্তৃতা দেওয়া।"],
    coreBullets: [
      "স্বতঃস্ফূর্ত প্রশ্নোত্তর ও ভিন্নভাবে বলা",
      "ব্যক্তিগত ভুল বিশ্লেষণ ও সংশোধনের কৌশল",
      "উচ্চারণ ও স্বরসঙ্গতির পরিমার্জন",
      "ক্যাপস্টোনের গঠন, মহড়া ও ফিডব্যাক",
      "মক কথোপকথনের স্পিড রাউন্ড",
    ],
    dayTopics: [
      "স্বতঃস্ফূর্ত প্রশ্নোত্তর ড্রিল",
      "ভিন্নভাবে বলা ও সময় নেওয়ার কৌশল",
      "ব্যক্তিগত ভুল বিশ্লেষণ (ব্যাকরণ)",
      "উচ্চারণ ও স্বরসঙ্গতির পরিমার্জন",
      "ক্যাপস্টোনের গঠন ও বিষয় নির্বাচন",
      "ফিডব্যাকসহ ক্যাপস্টোন মহড়া",
      "মক কথোপকথনের স্পিড রাউন্ড",
      "Graduation: স্বতঃস্ফূর্ত তুর্কি আলাপ",
    ],
    practical: "স্বতঃস্ফূর্ত কথা ও ভুল সচেতনতা মধ্যম স্তরের তুর্কিকে আত্মবিশ্বাসী সাবলীলতায় রূপ দেয়।",
    outcome: "আত্মবিশ্বাসের সাথে ১০ মিনিটের স্বতঃস্ফূর্ত তুর্কি বক্তৃতা ও লাইভ কথোপকথন করা।",
    portfolio: {
      title: "Portfolio 06: তুর্কি সাবলীলতা মহড়ার প্যাক",
      prompt: "গল্প, মতামত, শর্তবাচক ও কর্মক্ষেত্রের ভাষা মিলিয়ে ৫ মিনিটের মহড়া রেকর্ডিং এবং ভুল সংশোধনের তালিকা জমা দিন।",
      criteria: ["সাবলীলতা ও স্বাভাবিক ছন্দ (অডিও)", "ব্যাকরণ, শব্দভাণ্ডার ও ভাষার ধারা", "উচ্চারণ ও স্বরসঙ্গতি", "মহড়ার প্রমাণ ও ভুল বিশ্লেষণ"],
    },
    capstone: {
      title: "Final Capstone: ১০ মিনিটের স্বতঃস্ফূর্ত তুর্কি বক্তৃতা ও লাইভ কথোপকথন",
      prompt: "ব্যক্তিগত গল্প, মতামত বিতর্ক, কর্মক্ষেত্রের দৃশ্য ও প্রশ্নোত্তরসহ ১০ মিনিটের স্বতঃস্ফূর্ত তুর্কি বক্তৃতা ও লাইভ কথোপকথন দিন। রেকর্ডিং, ট্রান্সক্রিপ্ট ও চূড়ান্ত প্রতিফলন জমা দিন।",
      criteria: ["স্বতঃস্ফূর্ত সাবলীলতা ও সংগতি (অডিও)", "ব্যাকরণ, শব্দভাণ্ডার ও কালের বৈচিত্র্য", "উচ্চারণ, স্বরসঙ্গতি ও স্পষ্টতা", "ইন্টারঅ্যাক্টিভ প্রশ্নোত্তর ও লাইভ কথোপকথন", "ক্যাপস্টোন সম্পন্নতা, ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
    mockTitle: "Professor Tou লাইভ ভয়েস তুর্কি সাবলীলতা মূল্যায়ন",
    mockPrompt: "Professor Tou-এর সাথে লাইভ ভয়েস তুর্কি সাবলীলতা মূল্যায়নে গল্প বলা, মতামত বিতর্ক, কর্মক্ষেত্রের রোলপ্লে ও স্বতঃস্ফূর্ত প্রশ্নোত্তর দিন।",
  },
];

const turkishCourse: SeedCourse = {
  code: "PL-TUR-101",
  slug: "3-month-turkish-fluency-bangla",
  category: "Art",
  title: "৩ মাসে তুর্কি (Turkish) ভাষা শিক্ষা — বাংলা মাধ্যম (Primary to Mid-Level B1+)",
  summary: "৯০ দিনের, প্রতিদিন ৪৫ মিনিটের সম্পূর্ণ বাংলা মাধ্যম তুর্কি ভাষা বুটক্যাম্প: বর্ণমালা ও স্বরসঙ্গতি থেকে B1+ স্বতঃস্ফূর্ত কথোপকথন, ৯০টি বাধ্যতামূলক হোমওয়ার্ক, ১২টি কুইজ, ৬টি মাইলস্টোন পোর্টফোলিও ও লাইভ ক্যাপস্টোন।",
  language: "Bangla",
  totalHours: 68,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["fde_roleplay"],
  missions: [
    { title: turkishMissionTitlesBn.m1, trackKey: "shared" },
    { title: turkishMissionTitlesBn.m2, trackKey: "shared" },
    { title: turkishMissionTitlesBn.m3, trackKey: "shared" },
    { title: turkishMissionTitlesBn.m4, trackKey: "shared" },
    { title: turkishMissionTitlesBn.m5, trackKey: "shared" },
    { title: turkishMissionTitlesBn.m6, trackKey: "shared" },
  ],
  modules: buildFluencyModules({
    languageName: "তুর্কি",
    pronunciationLabel: "তুর্কি স্বরসঙ্গতি ও উচ্চারণ",
    video: video.turkishFluency,
    modules: turkishModulesBn,
  }),
};

const chineseMissionTitles = {
  m1: "Mission 01 (Days 1–15): Pinyin, 4 Tones, Radicals & Survival Mandarin",
  m2: "Mission 02 (Days 16–30): Daily Life, Measure Words & Shopping/Transit",
  m3: "Mission 03 (Days 31–45): Aspect Particles (了, 过, 着) & Past Experiences",
  m4: "Mission 04 (Days 46–60): Complements, Comparisons & Expressing Opinions",
  m5: "Mission 05 (Days 61–75): 把 / 被 Structures & Business/Academic Mandarin",
  m6: "Mission 06 (Days 76–90): Mid-Level (HSK 3–4 / B1+) Fluency & Capstone",
};

const chineseModules: FluencyModuleSpec[] = [
  {
    title: "M01 (Days 1–7): Pinyin, 4 Tones & Stroke Order",
    mission: chineseMissionTitles.m1,
    learningObjectives: ["Pronounce Pinyin initials, finals and tones accurately.", "Recognize radicals and write core strokes in correct order."],
    coreBullets: [
      "Pinyin initials and finals with accurate articulation",
      "4 tones + neutral tone and tone sandhi",
      "Core radicals and character structure",
      "Stroke order principles and handwriting",
      "Tone/pronunciation self-recording correction",
    ],
    dayTopics: [
      "Pinyin initials & finals overview",
      "Four tones + neutral tone drills",
      "Tone pairs & tone sandhi",
      "Tricky initials: zh/ch/sh, z/c/s, j/q/x",
      "Chinese radicals & character structure",
      "Stroke order & handwriting basics",
      "Pinyin/tone survival pronunciation drill",
    ],
    practical: "Strong Pinyin and tones make Mandarin intelligible from day one and prevent fossil pronunciation errors.",
    outcome: "Pronounce Pinyin syllables and tones accurately and analyze basic Hanzi structure.",
  },
  {
    title: "M02 (Days 8–15): Core Hanzi, Numbers, Time & Survival Mandarin",
    mission: chineseMissionTitles.m1,
    learningObjectives: ["Read and write core 120 Hanzi and handle numbers/dates/time.", "Use 是/有/在 and order food and tea."],
    coreBullets: [
      "Core 120 high-frequency Hanzi recognition",
      "Numbers, dates, days and telling time",
      "Basic sentence patterns 是/有/在",
      "Ordering food and tea in everyday Mandarin",
      "Listening and tone accuracy in survival dialogues",
    ],
    dayTopics: [
      "Core Hanzi set 1: people, numbers, time",
      "Core Hanzi set 2: places, food, verbs",
      "Numbers 0–100 & phone numbers",
      "Dates, days & calendar expressions",
      "Telling time & scheduling",
      "是/有/在 basic sentence patterns",
      "Ordering food & tea survival Mandarin",
      "Survival Mandarin cafe roleplay",
    ],
    practical: "These core characters and sentence patterns cover most first-week survival situations in China.",
    outcome: "Introduce yourself, give numbers/dates/time and order food using 是/有/在.",
    portfolio: {
      title: "Portfolio 01: Mandarin Survival Conversation Recording",
      prompt: "Record a 2-minute Mandarin survival dialogue with greetings, self-introduction, numbers/time and ordering food. Submit audio/video link, transcript and tone self-assessment.",
      criteria: ["Pinyin, tones and pronunciation (audio)", "Core Hanzi and 是/有/在 accuracy", "Survival task completion and fluency", "Transcript and self-assessment"],
    },
  },
  {
    title: "M03 (Days 16–22): Measure Words, Questions & Family",
    mission: chineseMissionTitles.m2,
    learningObjectives: ["Use common measure words with nouns.", "Ask questions and talk about family and friends."],
    coreBullets: [
      "Measure words 个, 本, 杯, 件, 张 and more classifiers",
      "Question words 什么, 谁, 哪, 怎么, 为什么",
      "Yes/no questions with 吗 and 呢",
      "Family members and relationship terms",
      "Describing family and friends naturally",
    ],
    dayTopics: [
      "Measure words 个, 本, 杯, 件, 张",
      "More measure words & classifiers",
      "Question words 什么, 谁, 哪, 怎么, 为什么",
      "Yes/no questions & 吗/呢",
      "Family members & relationships",
      "Describing family & friends",
      "Measure word & family conversation drill",
    ],
    practical: "Measure words and question forms are required in almost every practical Mandarin exchange.",
    outcome: "Ask and answer questions about objects and family using correct measure words.",
  },
  {
    title: "M04 (Days 23–30): Directions, Transit, Shopping & Mobile Pay",
    mission: chineseMissionTitles.m2,
    learningObjectives: ["Ask for and give directions and navigate transit.", "Shop, negotiate and use mobile payment language."],
    coreBullets: [
      "Locations 上/下/里/外/前/后/旁边",
      "Asking directions and metro/bus/taxi navigation",
      "Shopping vocabulary, prices and mobile pay",
      "Bargaining and polite requests",
      "Lost-and-found and asking for help",
    ],
    dayTopics: [
      "Locations: 上/下/里/外/前/后/旁边",
      "Asking & giving directions",
      "Metro, bus & taxi navigation",
      "Shopping vocabulary & prices",
      "Mobile pay & digital wallets",
      "Bargaining & polite requests",
      "Lost & found / asking for help",
      "Transit & shopping roleplay",
    ],
    practical: "Direction, transit and mobile-payment Mandarin lets you move around and shop independently.",
    outcome: "Navigate transit, ask directions and complete shopping/payment conversations.",
    portfolio: {
      title: "Portfolio 02: Mandarin Transit & Shopping Roleplay Pack",
      prompt: "Record a 3-minute roleplay covering directions, metro/taxi navigation and a shopping/mobile-pay interaction. Submit transcript and self-assessment.",
      criteria: ["Location and direction accuracy (audio)", "Tones, pronunciation and clarity", "Shopping/transit task completion", "Transcript and reflection"],
    },
  },
  {
    title: "M05 (Days 31–37): Aspect 了, 过 & Duration",
    mission: chineseMissionTitles.m3,
    learningObjectives: ["Use completed/change-of-state 了 and experiential 过.", "Express duration and talk about past experiences."],
    coreBullets: [
      "Completed-action 了 and change-of-state 了",
      "Experiential 过 and duration expressions",
      "Past experience vocabulary and time frames",
      "了 vs 过 contrast and common errors",
      "Listening and retelling past events",
    ],
    dayTopics: [
      "Completed action 了",
      "Change-of-state 了 & sentence-final 了",
      "Experiential 过",
      "了 vs 过 contrast",
      "Duration expressions & 多久",
      "Talking about past experiences",
      "Aspect particle fluency drill",
    ],
    practical: "Aspect particles are the key to expressing what happened and what you have experienced in Mandarin.",
    outcome: "Describe completed actions and personal experiences using 了 and 过 accurately.",
  },
  {
    title: "M06 (Days 38–45): 的 Modifiers, Descriptions & Doctor Visits",
    mission: chineseMissionTitles.m3,
    learningObjectives: ["Use 的 modifiers to describe people and places.", "Handle doctor/pharmacy and health conversations."],
    coreBullets: [
      "的 modifiers and possession",
      "Describing appearance, personality and places",
      "Doctor and pharmacy visit phrases",
      "Health symptoms and advice expressions",
      "Prof. Tou sparring on descriptions",
    ],
    dayTopics: [
      "的 modifiers & possession",
      "Describing people: appearance & personality",
      "Describing places & objects",
      "Doctor & pharmacy visit phrases",
      "Health symptoms & advice",
      "Prof. Tou sparring on descriptions",
      "Retelling a past health visit",
      "Description & health roleplay",
    ],
    practical: "Modifiers and health vocabulary are essential for daily descriptions and handling medical situations.",
    outcome: "Describe people/places and handle a basic doctor or pharmacy visit in Mandarin.",
    portfolio: {
      title: "Portfolio 03: Mandarin Description & Health Roleplay Showcase",
      prompt: "Record a 3-minute showcase describing a person and place, plus a doctor/pharmacy roleplay using 了/过 and 的. Submit transcript and reflection.",
      criteria: ["了/过 and 的 modifier accuracy", "Tones, pronunciation and listening clarity", "Description and health task naturalness", "Transcript and self-correction"],
    },
  },
  {
    title: "M07 (Days 46–52): Complements & Modal Verbs",
    mission: chineseMissionTitles.m4,
    learningObjectives: ["Use resultative, directional and potential complements.", "Use modal verbs 会, 能, 可以 appropriately."],
    coreBullets: [
      "Resultative complements 完/到/好/见",
      "Directional complements 来/去/上/下",
      "Potential complements 得/不",
      "Modal verbs 会, 能, 可以 and permission",
      "Making requests and discussing ability",
    ],
    dayTopics: [
      "Resultative complements 完/到/好/见",
      "Directional complements 来/去/上/下",
      "Potential complements 得/不",
      "Modal verbs 会, 能, 可以",
      "Asking permission & making requests",
      "Ability & possibility conversation",
      "Complement & modal roleplay",
    ],
    practical: "Complements express result and direction precisely, while modals manage ability, permission and possibility.",
    outcome: "Use complements and modal verbs accurately in everyday Mandarin.",
  },
  {
    title: "M08 (Days 53–60): Comparisons, Connectors & Opinions",
    mission: chineseMissionTitles.m4,
    learningObjectives: ["Make comparisons with 比, 没有 and 一样.", "Express opinions with logical connectors and polite disagreement."],
    coreBullets: [
      "Comparisons 比, 没有, 一样 and 不如",
      "Logical connectors 因为/所以/但是",
      "Reasons, consequences and supporting examples",
      "Polite disagreement phrases",
      "Expressing and supporting opinions",
    ],
    dayTopics: [
      "Comparisons 比",
      "Negative comparison 没有",
      "Equality 一样 & 不如",
      "Logical connectors 因为/所以/但是",
      "Adding reasons & consequences",
      "Polite disagreement phrases",
      "Expressing & supporting opinions",
      "Comparison & opinion debate",
    ],
    practical: "Comparisons and connectors let you sound analytical and persuasive in daily Mandarin discussions.",
    outcome: "Compare choices and express supported opinions with natural connectors.",
    portfolio: {
      title: "Portfolio 04: Mandarin Comparison & Opinion Speech",
      prompt: "Record a 3-minute Mandarin speech comparing two choices and defending an opinion with connectors and polite disagreement. Submit transcript and self-assessment.",
      criteria: ["Comparison structures 比/没有/一样", "Connector logic and opinion clarity", "Tones, fluency and delivery (audio)", "Transcript and reflection"],
    },
  },
  {
    title: "M09 (Days 61–67): 把, 被 & Sequential Connectors",
    mission: chineseMissionTitles.m5,
    learningObjectives: ["Use 把 disposal and 被 passive constructions.", "Sequence events with 先/然后/再/最后."],
    coreBullets: [
      "把 disposal construction with resultative complements",
      "Passive 被 structures and narrative use",
      "Sequential connectors 先/然后/再/最后",
      "Story sequencing and object manipulation",
      "把/被 transformation drills",
    ],
    dayTopics: [
      "把 disposal construction",
      "把 with resultative complements",
      "Passive 被 structures",
      "被 in narrative contexts",
      "Sequential connectors 先/然后/再/最后",
      "Story sequencing practice",
      "把/被 transformation drill",
    ],
    practical: "把 and 被 constructions are essential for natural object-focused and passive Mandarin expression.",
    outcome: "Use 把 and 被 correctly and narrate sequences with clear connectors.",
  },
  {
    title: "M10 (Days 68–75): Workplace/University Pitch & Formal Messages",
    mission: chineseMissionTitles.m5,
    learningObjectives: ["Present yourself professionally in Mandarin.", "Write formal messages/emails and solve problems at work or university."],
    coreBullets: [
      "Workplace and university self-pitch",
      "Formal messages, WeChat etiquette and emails",
      "Meeting phrases, updates and requests",
      "Presenting numbers and projects",
      "Problem solving and polite negotiation",
    ],
    dayTopics: [
      "Workplace self-pitch in Mandarin",
      "University introduction & goals",
      "Formal messages & WeChat etiquette",
      "Formal email structure",
      "Meeting phrases & updates",
      "Presenting numbers & projects",
      "Problem solving & requests",
      "Workplace & academic roleplay",
    ],
    practical: "Formal Mandarin communication unlocks university, internship and business opportunities.",
    outcome: "Deliver a professional Mandarin self-pitch and handle formal workplace communication.",
    portfolio: {
      title: "Portfolio 05: Mandarin Workplace Pitch & Formal Email Pack",
      prompt: "Submit a 3-minute recorded self-pitch for work/university and a formal Mandarin email requesting a meeting or solving a problem, with transcript and reflection.",
      criteria: ["Self-pitch structure and fluency (audio)", "Formal register and email accuracy", "Tones, pronunciation and vocabulary range", "Transcript, evidence and reflection"],
    },
  },
  {
    title: "M11 (Days 76–82): Vlogs, News, Chengyu & Fillers",
    mission: chineseMissionTitles.m6,
    learningObjectives: ["Understand Chinese vlogs, news and interviews at natural speed.", "Use Chengyu idioms and conversational fillers naturally."],
    coreBullets: [
      "Chinese vlogs, news and interview listening",
      "Chengyu idioms and contextual usage",
      "Conversational fillers and natural flow",
      "Summarizing and paraphrasing listening content",
      "Mandarin listening showcase",
    ],
    dayTopics: [
      "Chinese vlogs listening comprehension",
      "News headlines & short reports",
      "Interviews & street conversations",
      "Chengyu idioms (set 1)",
      "Chengyu idioms (set 2) & usage",
      "Conversational fillers & natural flow",
      "Listening & idiom summary showcase",
    ],
    practical: "Authentic listening and idioms bring Mandarin from textbook speech to real-world comprehension.",
    outcome: "Summarize authentic Mandarin content and use Chengyu idioms appropriately.",
  },
  {
    title: "M12 (Days 83–90): Character Synthesis, Impromptu Q&A & Capstone",
    mission: chineseMissionTitles.m6,
    learningObjectives: ["Synthesize 800+ active characters and read fluently.", "Answer impromptu questions and deliver a 10-minute Mandarin talk."],
    coreBullets: [
      "800+ active character synthesis and word formation",
      "Reading fluency and inference",
      "Impromptu Q&A, paraphrasing and repair",
      "Personal error audit and tone polish",
      "Capstone structure, rehearsal and graduation",
    ],
    dayTopics: [
      "800+ active character synthesis",
      "Word formation & reading fluency",
      "Impromptu Q&A agility drills",
      "Paraphrasing & repair strategies",
      "Personal error audit (tones/grammar)",
      "Capstone structure & rehearsal",
      "Mock conversation speed round",
      "Graduation: unscripted Mandarin talk",
    ],
    practical: "Impromptu speaking and active character synthesis complete the transition to HSK 3–4 / B1+ fluency.",
    outcome: "Deliver a 10-minute unscripted Mandarin talk and live conversation.",
    portfolio: {
      title: "Portfolio 06: Mandarin Fluency Mastery Rehearsal Pack",
      prompt: "Submit a 5-minute rehearsal recording combining a story, opinion and formal self-pitch, plus a tone/grammar error-correction list.",
      criteria: ["Fluency, tones and natural rhythm (audio)", "Character/word usage and grammar range", "Register and task richness", "Rehearsal evidence and error-audit quality"],
    },
    capstone: {
      title: "Final Capstone: 10-Min Unscripted Mandarin Talk & Live Conversation",
      prompt: "Deliver a 10-minute unscripted Mandarin talk and live conversation covering personal story, opinion, professional scenario and Q&A. Submit recording/link, transcript and final reflection.",
      criteria: ["Unscripted fluency and coherence (audio)", "Tones, pronunciation and clarity", "Grammar, vocabulary and aspect accuracy", "Interactive Q&A and live conversation", "Capstone completeness, transcript and reflection"],
    },
    mockTitle: "Professor Tou Live Voice Mandarin Fluency Assessment",
    mockPrompt: "Complete a live voice Mandarin fluency assessment with Professor Tou: self-introduction, story, opinion debate, workplace roleplay and impromptu Q&A with tone feedback.",
  },
];

const chineseMissionTitlesBn = {
  m1: "Mission 01 (দিন ১–১৫): পিনয়িন, ৪ টোন, র‍্যাডিক্যাল ও টিকে থাকার মান্দারিন",
  m2: "Mission 02 (দিন ১৬–৩০): দৈনন্দিন জীবন, মেজার ওয়ার্ড, কেনাকাটা ও যাতায়াত",
  m3: "Mission 03 (দিন ৩১–৪৫): অ্যাসপেক্ট পার্টিকেল (了, 过, 着) ও অতীত অভিজ্ঞতা",
  m4: "Mission 04 (দিন ৪৬–৬০): কমপ্লিমেন্ট, তুলনা ও মতামত প্রকাশ",
  m5: "Mission 05 (দিন ৬১–৭৫): 把 / 被 গঠন ও ব্যবসায়িক/একাডেমিক মান্দারিন",
  m6: "Mission 06 (দিন ৭৬–৯০): HSK 3–4 / B1+ সাবলীলতা ও ক্যাপস্টোন",
};

const chineseModulesBn: FluencyModuleSpec[] = [
  {
    title: "M01 (দিন ১–৭): পিনয়িন, ৪ টোন ও স্ট্রোক অর্ডার",
    mission: chineseMissionTitlesBn.m1,
    learningObjectives: ["পিনয়িন ইনিশিয়াল, ফাইনাল ও টোন নির্ভুলভাবে উচ্চারণ।", "র‍্যাডিক্যাল চেনা ও সঠিক স্ট্রোক অর্ডারে লেখা।"],
    coreBullets: [
      "পিনয়িন ইনিশিয়াল ও ফাইনালের সঠিক উচ্চারণ",
      "৪ টোন, নিউট্রাল টোন ও টোন সান্ধি",
      "মূল র‍্যাডিক্যাল ও হানজি গঠন",
      "স্ট্রোক অর্ডারের নিয়ম ও হাতের লেখা",
      "টোন/উচ্চারণ রেকর্ডিং করে সংশোধন",
    ],
    dayTopics: [
      "পিনয়িন ইনিশিয়াল ও ফাইনাল পরিচিতি",
      "চার টোন ও নিউট্রাল টোন ড্রিল",
      "টোন জোড়া ও টোন সান্ধি",
      "কঠিন ইনিশিয়াল: zh/ch/sh, z/c/s, j/q/x",
      "চীনা র‍্যাডিক্যাল ও অক্ষর গঠন",
      "স্ট্রোক অর্ডার ও হাতের লেখার বেসিক",
      "পিনয়িন ও টোন উচ্চারণ ড্রিল",
    ],
    practical: "শক্ত পিনয়িন ও টোন প্রথম দিন থেকেই মান্দারিন বোধগম্য করে এবং ভুল উচ্চারণ প্রতিরোধ করে।",
    outcome: "পিনয়িন ও টোন সঠিকভাবে উচ্চারণ এবং মৌলিক হানজি গঠন বিশ্লেষণ করতে পারা।",
  },
  {
    title: "M02 (দিন ৮–১৫): কোর হানজি, সংখ্যা, সময় ও টিকে থাকার মান্দারিন",
    mission: chineseMissionTitlesBn.m1,
    learningObjectives: ["কোর ১২০ হানজি পড়া এবং সংখ্যা/তারিখ/সময় বলা।", "是/有/在 ব্যবহার করে খাবার ও চা অর্ডার করা।"],
    coreBullets: [
      "কোর ১২০ উচ্চ-ব্যবহৃত হানজি চেনা",
      "সংখ্যা, তারিখ, দিন ও সময় বলা",
      "মৌলিক বাক্যগঠন 是/有/在",
      "খাবার ও চা অর্ডারের দৈনন্দিন মান্দারিন",
      "টিকে থাকার সংলাপে টোন ও শ্রবণ নির্ভুলতা",
    ],
    dayTopics: [
      "কোর হানজি ১: মানুষ, সংখ্যা, সময়",
      "কোর হানজি ২: স্থান, খাবার, ক্রিয়া",
      "০–১০০ সংখ্যা ও ফোন নম্বর",
      "তারিখ, দিন ও ক্যালেন্ডারের প্রকাশ",
      "সময় বলা ও শিডিউল",
      "是/有/在 মৌলিক বাক্যগঠন",
      "খাবার ও চা অর্ডারের মান্দারিন",
      "মান্দারিন ক্যাফে রোলপ্লে",
    ],
    practical: "এই কোর অক্ষর ও বাক্যগঠন চীনে প্রথম সপ্তাহের অধিকাংশ দৈনন্দিন পরিস্থিতি সামলায়।",
    outcome: "পরিচয়, সংখ্যা/তারিখ/সময় বলা এবং 是/有/在 দিয়ে খাবার অর্ডার করতে পারা।",
    portfolio: {
      title: "Portfolio 01: মান্দারিন টিকে থাকার কথোপকথনের রেকর্ডিং",
      prompt: "অভিবাদন, পরিচয়, সংখ্যা/সময় ও খাবার অর্ডার নিয়ে ২ মিনিটের মান্দারিন সংলাপ রেকর্ড করুন। লিংক, ট্রান্সক্রিপ্ট ও টোন আত্মমূল্যায়ন জমা দিন।",
      criteria: ["পিনয়িন, টোন ও উচ্চারণ (অডিও)", "কোর হানজি ও 是/有/在 নির্ভুলতা", "টিকে থাকার কাজ সম্পন্নতা ও সাবলীলতা", "ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন"],
    },
  },
  {
    title: "M03 (দিন ১৬–২২): মেজার ওয়ার্ড, প্রশ্ন ও পরিবার",
    mission: chineseMissionTitlesBn.m2,
    learningObjectives: ["সাধারণ মেজার ওয়ার্ড সঠিকভাবে ব্যবহার।", "প্রশ্ন করতে এবং পরিবার/বন্ধু নিয়ে কথা বলতে পারা।"],
    coreBullets: [
      "মেজার ওয়ার্ড 个, 本, 杯, 件, 张 ও অন্যান্য",
      "প্রশ্নবোধক শব্দ 什么, 谁, 哪, 怎么, 为什么",
      "吗 ও 呢 দিয়ে হ্যাঁ/না প্রশ্ন",
      "পরিবারের সদস্য ও সম্পর্কের শব্দ",
      "পরিবার ও বন্ধুদের স্বাভাবিক বর্ণনা",
    ],
    dayTopics: [
      "মেজার ওয়ার্ড 个, 本, 杯, 件, 张",
      "আরও মেজার ওয়ার্ড ও ক্লাসিফায়ার",
      "প্রশ্নশব্দ 什么, 谁, 哪, 怎么, 为什么",
      "হ্যাঁ/না প্রশ্ন ও 吗/呢",
      "পরিবারের সদস্য ও সম্পর্ক",
      "পরিবার ও বন্ধুদের বর্ণনা",
      "মেজার ওয়ার্ড ও পরিবার কথোপকথন ড্রিল",
    ],
    practical: "মেজার ওয়ার্ড ও প্রশ্নগঠন প্রায় প্রতিটি ব্যবহারিক মান্দারিন কথোপকথনে দরকার।",
    outcome: "সঠিক মেজার ওয়ার্ড দিয়ে বস্তু ও পরিবার সম্পর্কে প্রশ্ন-উত্তর করতে পারা।",
  },
  {
    title: "M04 (দিন ২৩–৩০): দিকনির্দেশনা, যাতায়াত, কেনাকাটা ও মোবাইল পেমেন্ট",
    mission: chineseMissionTitlesBn.m2,
    learningObjectives: ["দিকনির্দেশ জিজ্ঞাসা ও যাতায়াত সামলানো।", "কেনাকাটা, দাম-দর ও মোবাইল পেমেন্টের ভাষা শেখা।"],
    coreBullets: [
      "স্থান: 上/下/里/外/前/后/旁边",
      "দিক জিজ্ঞাসা ও মেট্রো/বাস/ট্যাক্সি যাতায়াত",
      "কেনাকাটার শব্দ, দাম ও মোবাইল পেমেন্ট",
      "দাম-দর ও ভদ্র অনুরোধ",
      "হারানো জিনিস ও সাহায্য চাওয়া",
    ],
    dayTopics: [
      "স্থান: 上/下/里/外/前/后/旁边",
      "দিক জিজ্ঞাসা ও দিকনির্দেশ দেওয়া",
      "মেট্রো, বাস ও ট্যাক্সি যাতায়াত",
      "কেনাকাটার শব্দ ও দাম",
      "মোবাইল পেমেন্ট ও ডিজিটাল ওয়ালেট",
      "দাম-দর ও ভদ্র অনুরোধ",
      "হারানো জিনিস ও সাহায্য চাওয়া",
      "যাতায়াত ও কেনাকাটার রোলপ্লে",
    ],
    practical: "দিক, যাতায়াত ও মোবাইল পেমেন্টের মান্দারিন জানলে স্বাধীনভাবে চলাফেরা ও কেনাকাটা করা যায়।",
    outcome: "যাতায়াত, দিক জিজ্ঞাসা ও কেনাকাটা/পেমেন্ট কথোপকথন সম্পন্ন করতে পারা।",
    portfolio: {
      title: "Portfolio 02: মান্দারিন যাতায়াত ও কেনাকাটার রোলপ্লে প্যাক",
      prompt: "দিকনির্দেশ, মেট্রো/ট্যাক্সি যাতায়াত ও কেনাকাটা/মোবাইল পেমেন্ট নিয়ে ৩ মিনিটের রোলপ্লে রেকর্ড করুন। ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন দিন।",
      criteria: ["স্থান ও দিকের নির্ভুলতা (অডিও)", "টোন, উচ্চারণ ও স্পষ্টতা", "কেনাকাটা/যাতায়াত কাজ সম্পন্নতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M05 (দিন ৩১–৩৭): অ্যাসপেক্ট 了, 过 ও সময়কাল",
    mission: chineseMissionTitlesBn.m3,
    learningObjectives: ["সম্পন্ন/অবস্থা-পরিবর্তন 了 ও অভিজ্ঞতাসূচক 过 ব্যবহার।", "সময়কাল প্রকাশ ও অতীত অভিজ্ঞতা নিয়ে কথা বলা।"],
    coreBullets: [
      "সম্পন্ন ক্রিয়া 了 ও অবস্থা-পরিবর্তন 了",
      "অভিজ্ঞতাসূচক 过 ও সময়কাল প্রকাশ",
      "অতীত অভিজ্ঞতার শব্দ ও সময়সীমা",
      "了 বনাম 过 পার্থক্য ও সাধারণ ভুল",
      "অতীত ঘটনা শুনে আবার বলা",
    ],
    dayTopics: [
      "সম্পন্ন ক্রিয়া 了",
      "অবস্থা-পরিবর্তন 了 ও বাক্যশেষ 了",
      "অভিজ্ঞতাসূচক 过",
      "了 বনাম 过 পার্থক্য",
      "সময়কাল প্রকাশ ও 多久",
      "অতীত অভিজ্ঞতা নিয়ে কথা বলা",
      "অ্যাসপেক্ট পার্টিকেল সাবলীলতা ড্রিল",
    ],
    practical: "কী ঘটেছে ও কী অভিজ্ঞতা হয়েছে তা বলার মূল চাবিকাঠি অ্যাসপেক্ট পার্টিকেল।",
    outcome: "了 ও 过 সঠিকভাবে ব্যবহার করে সম্পন্ন কাজ ও ব্যক্তিগত অভিজ্ঞতা বর্ণনা করতে পারা।",
  },
  {
    title: "M06 (দিন ৩৮–৪৫): 的 মডিফায়ার, বর্ণনা ও ডাক্তার দেখানো",
    mission: chineseMissionTitlesBn.m3,
    learningObjectives: ["的 মডিফায়ার দিয়ে মানুষ ও স্থান বর্ণনা।", "ডাক্তার/ফার্মেসি ও স্বাস্থ্য কথোপকথন সামলানো।"],
    coreBullets: [
      "的 মডিফায়ার ও অধিকার",
      "চেহারা, ব্যক্তিত্ব ও স্থান বর্ণনা",
      "ডাক্তার ও ফার্মেসি ভিজিটের phrase",
      "স্বাস্থ্য উপসর্গ ও পরামর্শের প্রকাশ",
      "Professor Tou-এর সাথে বর্ণনার স্পারিং",
    ],
    dayTopics: [
      "的 মডিফায়ার ও অধিকার",
      "মানুষের চেহারা ও ব্যক্তিত্ব বর্ণনা",
      "স্থান ও বস্তুর বর্ণনা",
      "ডাক্তার ও ফার্মেসি ভিজিটের বাক্য",
      "স্বাস্থ্য উপসর্গ ও পরামর্শ",
      "Professor Tou-এর সাথে বর্ণনার স্পারিং",
      "অতীত স্বাস্থ্য ভিজিট আবার বলা",
      "বর্ণনা ও স্বাস্থ্য রোলপ্লে",
    ],
    practical: "মডিফায়ার ও স্বাস্থ্য শব্দভাণ্ডার দৈনন্দিন বর্ণনা ও চিকিৎসা পরিস্থিতি সামলাতে জরুরি।",
    outcome: "মানুষ/স্থান বর্ণনা এবং মান্দারিনে ডাক্তার/ফার্মেসি ভিজিট সামলাতে পারা।",
    portfolio: {
      title: "Portfolio 03: মান্দারিন বর্ণনা ও স্বাস্থ্য রোলপ্লে শোকেস",
      prompt: "একজন মানুষ ও একটি স্থানের বর্ণনা এবং 了/过 ও 的 ব্যবহার করে ডাক্তার/ফার্মেসি রোলপ্লে ৩ মিনিটের শোকেস রেকর্ড করুন। ট্রান্সক্রিপ্ট ও প্রতিফলন দিন।",
      criteria: ["了/过 ও 的 মডিফায়ার নির্ভুলতা", "টোন, উচ্চারণ ও শ্রবণ স্পষ্টতা", "বর্ণনা ও স্বাস্থ্য কাজের স্বাভাবিকতা", "ট্রান্সক্রিপ্ট ও আত্মসংশোধন"],
    },
  },
  {
    title: "M07 (দিন ৪৬–৫২): কমপ্লিমেন্ট ও মোডাল ক্রিয়া",
    mission: chineseMissionTitlesBn.m4,
    learningObjectives: ["রেজাল্টেটিভ, ডিরেকশনাল ও পটেনশিয়াল কমপ্লিমেন্ট ব্যবহার।", "会, 能, 可以 সঠিকভাবে প্রয়োগ।"],
    coreBullets: [
      "রেজাল্টেটিভ কমপ্লিমেন্ট 完/到/好/见",
      "ডিরেকশনাল কমপ্লিমেন্ট 来/去/上/下",
      "পটেনশিয়াল কমপ্লিমেন্ট 得/不",
      "মোডাল ক্রিয়া 会, 能, 可以 ও অনুমতি",
      "অনুরোধ ও সামর্থ্য নিয়ে কথা বলা",
    ],
    dayTopics: [
      "রেজাল্টেটিভ কমপ্লিমেন্ট 完/到/好/见",
      "ডিরেকশনাল কমপ্লিমেন্ট 来/去/上/下",
      "পটেনশিয়াল কমপ্লিমেন্ট 得/不",
      "মোডাল ক্রিয়া 会, 能, 可以",
      "অনুমতি চাওয়া ও অনুরোধ করা",
      "সামর্থ্য ও সম্ভাবনার কথোপকথন",
      "কমপ্লিমেন্ট ও মোডাল রোলপ্লে",
    ],
    practical: "কমপ্লিমেন্ট ফলাফল ও দিক নির্ভুলভাবে বোঝায়, আর মোডাল ক্রিয়া সামর্থ্য-অনুমতি নিয়ন্ত্রণ করে।",
    outcome: "দৈনন্দিন মান্দারিনে কমপ্লিমেন্ট ও মোডাল ক্রিয়া নির্ভুলভাবে ব্যবহার করতে পারা।",
  },
  {
    title: "M08 (দিন ৫৩–৬০): তুলনা, সংযোগ শব্দ ও মতামত",
    mission: chineseMissionTitlesBn.m4,
    learningObjectives: ["比, 没有, 一样 দিয়ে তুলনা করা।", "সংযোগ শব্দ ও ভদ্র ভিন্নমত দিয়ে মতামত প্রকাশ।"],
    coreBullets: [
      "তুলনা 比, 没有, 一样 ও 不如",
      "সংযোগ শব্দ 因为/所以/但是",
      "কারণ, ফল ও উদাহরণ দিয়ে সমর্থন",
      "ভদ্র ভিন্নমত প্রকাশের phrase",
      "মতামত প্রকাশ ও সমর্থন",
    ],
    dayTopics: [
      "তুলনা 比",
      "নেতিবাচক তুলনা 没有",
      "সমানতা 一样 ও 不如",
      "সংযোগ শব্দ 因为/所以/但是",
      "কারণ ও ফল যোগ করা",
      "ভদ্র ভিন্নমতের phrase",
      "মতামত প্রকাশ ও সমর্থন",
      "তুলনা ও মতামত বিতর্ক",
    ],
    practical: "তুলনা ও সংযোগ শব্দ মান্দারিন আলোচনায় বিশ্লেষণধর্মী ও প্রভাবশালী শোনায়।",
    outcome: "বিকল্প তুলনা এবং সংযোগ শব্দসহ যুক্তিসহ মতামত দিতে পারা।",
    portfolio: {
      title: "Portfolio 04: মান্দারিন তুলনা ও মতামতের বক্তব্য",
      prompt: "দুটি বিকল্প তুলনা ও সংযোগ শব্দ/ভদ্র ভিন্নমতসহ মতামত রক্ষা করে ৩ মিনিটের মান্দারিন বক্তব্য রেকর্ড করুন। ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন দিন।",
      criteria: ["তুলনার গঠন 比/没有/一样", "সংযোগের যুক্তি ও মতামতের স্পষ্টতা", "টোন, সাবলীলতা ও উপস্থাপন (অডিও)", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M09 (দিন ৬১–৬৭): 把, 被 ও ধারাবাহিক সংযোগ শব্দ",
    mission: chineseMissionTitlesBn.m5,
    learningObjectives: ["把 ডিসপোজাল ও 被 প্যাসিভ গঠন ব্যবহার।", "先/然后/再/最后 দিয়ে ঘটনা সাজানো।"],
    coreBullets: [
      "把 ডিসপোজাল গঠন ও রেজাল্টেটিভ কমপ্লিমেন্ট",
      "প্যাসিভ 被 গঠন ও বর্ণনায় ব্যবহার",
      "ধারাবাহিক সংযোগ 先/然后/再/最后",
      "গল্পের ধারাক্রম ও বস্তু নিয়ে কাজ",
      "把/被 রূপান্তর ড্রিল",
    ],
    dayTopics: [
      "把 ডিসপোজাল গঠন",
      "রেজাল্টেটিভ কমপ্লিমেন্টসহ 把",
      "প্যাসিভ 被 গঠন",
      "বর্ণনায় 被-এর ব্যবহার",
      "ধারাবাহিক সংযোগ 先/然后/再/最后",
      "গল্পের ধারাক্রম অনুশীলন",
      "把/被 রূপান্তর ড্রিল",
    ],
    practical: "বস্তু-কেন্দ্রিক ও প্যাসিভ মান্দারিনে স্বাভাবিক প্রকাশের জন্য 把 ও 被 অপরিহার্য।",
    outcome: "把 ও 被 সঠিকভাবে ব্যবহার এবং স্পষ্ট সংযোগ শব্দে ঘটনাক্রম বলা।",
  },
  {
    title: "M10 (দিন ৬৮–৭৫): কর্মক্ষেত্র/বিশ্ববিদ্যালয়ের পিচ ও আনুষ্ঠানিক বার্তা",
    mission: chineseMissionTitlesBn.m5,
    learningObjectives: ["মান্দারিনে পেশাদারভাবে নিজেকে উপস্থাপন।", "আনুষ্ঠানিক বার্তা/ইমেইল লেখা ও সমস্যা সমাধান।"],
    coreBullets: [
      "কর্মক্ষেত্র ও বিশ্ববিদ্যালয়ের সেলফ-পিচ",
      "আনুষ্ঠানিক বার্তা, WeChat শিষ্টাচার ও ইমেইল",
      "মিটিং phrase, আপডেট ও অনুরোধ",
      "সংখ্যা ও প্রকল্প উপস্থাপন",
      "সমস্যা সমাধান ও ভদ্র দরকষাকষি",
    ],
    dayTopics: [
      "কর্মক্ষেত্রে মান্দারিন সেলফ-পিচ",
      "বিশ্ববিদ্যালয় পরিচিতি ও লক্ষ্য",
      "আনুষ্ঠানিক বার্তা ও WeChat শিষ্টাচার",
      "আনুষ্ঠানিক ইমেইলের গঠন",
      "মিটিং phrase ও আপডেট",
      "সংখ্যা ও প্রকল্প উপস্থাপন",
      "সমস্যা সমাধান ও অনুরোধ",
      "কর্মক্ষেত্র ও একাডেমিক রোলপ্লে",
    ],
    practical: "আনুষ্ঠানিক মান্দারিন যোগাযোগ বিশ্ববিদ্যালয়, ইন্টার্নশিপ ও ব্যবসার সুযোগ খোলে।",
    outcome: "পেশাদার মান্দারিন সেলফ-পিচ দেওয়া ও আনুষ্ঠানিক কর্মক্ষেত্রের যোগাযোগ সামলানো।",
    portfolio: {
      title: "Portfolio 05: মান্দারিন কর্মক্ষেত্রের পিচ ও আনুষ্ঠানিক ইমেইল প্যাক",
      prompt: "কর্মক্ষেত্র/বিশ্ববিদ্যালয়ের ৩ মিনিটের রেকর্ডেড সেলফ-পিচ এবং মিটিং চেয়ে বা সমস্যা সমাধানের আনুষ্ঠানিক মান্দারিন ইমেইল জমা দিন; ট্রান্সক্রিপ্ট ও প্রতিফলন দিন।",
      criteria: ["সেলফ-পিচের গঠন ও সাবলীলতা (অডিও)", "আনুষ্ঠানিক ভাষা ও ইমেইলের নির্ভুলতা", "টোন, উচ্চারণ ও শব্দভাণ্ডারের বৈচিত্র্য", "ট্রান্সক্রিপ্ট, প্রমাণ ও প্রতিফলন"],
    },
  },
  {
    title: "M11 (দিন ৭৬–৮২): ভ্লগ, সংবাদ, চেংইউ ও কথ্য ফিলার",
    mission: chineseMissionTitlesBn.m6,
    learningObjectives: ["স্বাভাবিক গতিতে চীনা ভ্লগ, সংবাদ ও সাক্ষাৎকার বোঝা।", "চেংইউ বাগধারা ও কথ্য ফিলার স্বাভাবিকভাবে ব্যবহার।"],
    coreBullets: [
      "চীনা ভ্লগ, সংবাদ ও সাক্ষাৎকারের শ্রবণ",
      "চেংইউ বাগধারা ও প্রসঙ্গভিত্তিক ব্যবহার",
      "কথ্য ফিলার ও স্বাভাবিক প্রবাহ",
      "শোনা বিষয়ের সারসংক্ষেপ ও ভিন্নভাবে বলা",
      "মান্দারিন শ্রবণ শোকেস",
    ],
    dayTopics: [
      "চীনা ভ্লগের শ্রবণ বোঝাপড়া",
      "সংবাদের শিরোনাম ও ছোট প্রতিবেদন",
      "সাক্ষাৎকার ও পথের কথোপকথন",
      "চেংইউ বাগধারা (সেট ১)",
      "চেংইউ বাগধারা (সেট ২) ও ব্যবহার",
      "কথ্য ফিলার ও স্বাভাবিক প্রবাহ",
      "শ্রবণ ও বাগধারার সারসংক্ষেপ শোকেস",
    ],
    practical: "প্রামাণ্য শ্রবণ ও বাগধারা মান্দারিনকে পাঠ্যবই থেকে বাস্তব বোঝাপড়ায় নিয়ে যায়।",
    outcome: "প্রামাণ্য মান্দারিন কনটেন্টের সারাংশ বলা ও চেংইউ যথাযথভাবে ব্যবহার করতে পারা।",
  },
  {
    title: "M12 (দিন ৮৩–৯০): অক্ষর সমন্বয়, তাৎক্ষণিক প্রশ্নোত্তর ও ক্যাপস্টোন",
    mission: chineseMissionTitlesBn.m6,
    learningObjectives: ["৮০০+ সক্রিয় অক্ষর সমন্বয় ও সাবলীল পড়া।", "তাৎক্ষণিক প্রশ্নের উত্তর ও ১০ মিনিটের মান্দারিন বক্তৃতা দেওয়া।"],
    coreBullets: [
      "৮০০+ সক্রিয় অক্ষর সমন্বয় ও শব্দ গঠন",
      "পড়ার সাবলীলতা ও প্রসঙ্গ থেকে অর্থ অনুমান",
      "তাৎক্ষণিক প্রশ্নোত্তর, ভিন্নভাবে বলা ও সংশোধন",
      "ব্যক্তিগত ভুল বিশ্লেষণ ও টোন পরিমার্জন",
      "ক্যাপস্টোনের গঠন, মহড়া ও গ্র্যাজুয়েশন",
    ],
    dayTopics: [
      "৮০০+ সক্রিয় অক্ষর সমন্বয়",
      "শব্দ গঠন ও পড়ার সাবলীলতা",
      "তাৎক্ষণিক প্রশ্নোত্তর ড্রিল",
      "ভিন্নভাবে বলা ও মেরামতের কৌশল",
      "ব্যক্তিগত ভুল বিশ্লেষণ (টোন/ব্যাকরণ)",
      "ক্যাপস্টোনের গঠন ও মহড়া",
      "মক কথোপকথনের স্পিড রাউন্ড",
      "Graduation: স্বতঃস্ফূর্ত মান্দারিন আলাপ",
    ],
    practical: "তাৎক্ষণিক কথা ও সক্রিয় অক্ষর সমন্বয় HSK 3–4 / B1+ সাবলীলতায় রূপান্তর সম্পন্ন করে।",
    outcome: "১০ মিনিটের স্বতঃস্ফূর্ত মান্দারিন বক্তৃতা ও লাইভ কথোপকথন করতে পারা।",
    portfolio: {
      title: "Portfolio 06: মান্দারিন সাবলীলতা মহড়ার প্যাক",
      prompt: "গল্প, মতামত ও আনুষ্ঠানিক সেলফ-পিচ মিলিয়ে ৫ মিনিটের মহড়া রেকর্ডিং এবং টোন/ব্যাকরণ সংশোধনের তালিকা জমা দিন।",
      criteria: ["সাবলীলতা, টোন ও স্বাভাবিক ছন্দ (অডিও)", "অক্ষর/শব্দ ব্যবহার ও ব্যাকরণের বৈচিত্র্য", "ভাষার ধারা ও কাজের সমৃদ্ধি", "মহড়ার প্রমাণ ও ভুল বিশ্লেষণ"],
    },
    capstone: {
      title: "Final Capstone: ১০ মিনিটের স্বতঃস্ফূর্ত মান্দারিন বক্তৃতা ও লাইভ কথোপকথন",
      prompt: "ব্যক্তিগত গল্প, মতামত, পেশাদার দৃশ্য ও প্রশ্নোত্তরসহ ১০ মিনিটের স্বতঃস্ফূর্ত মান্দারিন বক্তৃতা ও লাইভ কথোপকথন দিন। রেকর্ডিং, ট্রান্সক্রিপ্ট ও চূড়ান্ত প্রতিফলন জমা দিন।",
      criteria: ["স্বতঃস্ফূর্ত সাবলীলতা ও সংগতি (অডিও)", "টোন, উচ্চারণ ও স্পষ্টতা", "ব্যাকরণ, শব্দভাণ্ডার ও অ্যাসপেক্টের নির্ভুলতা", "ইন্টারঅ্যাক্টিভ প্রশ্নোত্তর ও লাইভ কথোপকথন", "ক্যাপস্টোন সম্পন্নতা, ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
    mockTitle: "Professor Tou লাইভ ভয়েস মান্দারিন সাবলীলতা মূল্যায়ন",
    mockPrompt: "Professor Tou-এর সাথে লাইভ ভয়েস মান্দারিন মূল্যায়নে আত্মপরিচয়, গল্প, মতামত বিতর্ক, কর্মক্ষেত্রের রোলপ্লে ও তাৎক্ষণিক প্রশ্নোত্তর দিন।",
  },
];

const chineseCourse: SeedCourse = {
  code: "PL-CHN-101",
  slug: "3-month-mandarin-chinese-bangla",
  category: "Art",
  title: "৩ মাসে চাইনিজ (মান্দারিন) ভাষা শিক্ষা — বাংলা মাধ্যম (Primary to HSK 3–4 / B1+)",
  summary: "৯০ দিনের, প্রতিদিন ৪৫ মিনিটের সম্পূর্ণ বাংলা মাধ্যম মান্দারিন চীনা ভাষা বুটক্যাম্প: পিনয়িন ও টোন থেকে HSK 3–4 / B1+ স্বতঃস্ফূর্ত কথোপকথন, ৯০টি বাধ্যতামূলক হোমওয়ার্ক, ১২টি কুইজ, ৬টি মাইলস্টোন পোর্টফোলিও ও লাইভ ক্যাপস্টোন।",
  language: "Bangla",
  totalHours: 68,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["fde_roleplay"],
  missions: [
    { title: chineseMissionTitlesBn.m1, trackKey: "shared" },
    { title: chineseMissionTitlesBn.m2, trackKey: "shared" },
    { title: chineseMissionTitlesBn.m3, trackKey: "shared" },
    { title: chineseMissionTitlesBn.m4, trackKey: "shared" },
    { title: chineseMissionTitlesBn.m5, trackKey: "shared" },
    { title: chineseMissionTitlesBn.m6, trackKey: "shared" },
  ],
  modules: buildFluencyModules({
    languageName: "মান্দারিন চীনা",
    pronunciationLabel: "মান্দারিন টোন ও উচ্চারণ",
    video: video.mandarinFluency,
    modules: chineseModulesBn,
  }),
};

const arabicMissionTitles = {
  m1: "Mission 01 (Days 1–15): Arabic Script, Makharij Pronunciation & Greetings",
  m2: "Mission 02 (Days 16–30): Nominal Sentences, Pronouns & Daily Survival",
  m3: "Mission 03 (Days 31–45): Root-Pattern System & Past/Present Verbs",
  m4: "Mission 04 (Days 46–60): Future, Imperative & MSA vs. Spoken Dialect Bridge",
  m5: "Mission 05 (Days 61–75): Derived Verb Forms (I–X), Opinions & Reading Fluency",
  m6: "Mission 06 (Days 76–90): Mid-Level (B1+) Natural Fluency & Capstone",
};

const arabicModules: FluencyModuleSpec[] = [
  {
    title: "M01 (Days 1–7): Arabic Letters, Harakat, Tanween, Sukoon & Shadda",
    mission: arabicMissionTitles.m1,
    learningObjectives: ["Recognize the 28 Arabic letters in all four forms.", "Read Harakat, Tanween, Sukoon and Shadda accurately."],
    coreBullets: [
      "28 Arabic letters in isolated, initial, medial and final forms",
      "Harakat short vowels, Tanween, Sukoon and Shadda",
      "Connecting and non-connecting letters",
      "Reading short vowelled words aloud",
      "Script recognition and handwriting practice",
    ],
    dayTopics: [
      "Arabic alphabet overview: 28 letters",
      "Letter forms: isolated, initial, medial, final",
      "Harakat short vowels: fatha, kasra, damma",
      "Tanween, Sukoon & Shadda",
      "Connecting letters & non-connectors",
      "Reading short voweled words aloud",
      "Script & Harakat reading drill",
    ],
    practical: "Accurate letter recognition and Harakat reading are the foundation of every Arabic word.",
    outcome: "Read and pronounce short vowelled Arabic words in all letter forms.",
  },
  {
    title: "M02 (Days 8–15): Sun/Moon Letters, Makharij, Greetings & Introductions",
    mission: arabicMissionTitles.m1,
    learningObjectives: ["Apply Sun and Moon letter rules and Makharij articulation.", "Greet and introduce yourself naturally in Arabic."],
    coreBullets: [
      "Sun letters and Moon letters (الشمسية والقمرية)",
      "Makharij articulation and emphatic consonants",
      "Throat letters and pronunciation clarity",
      "Greetings, introductions and polite cultural phrases",
      "Listening practice with native greetings",
    ],
    dayTopics: [
      "Sun letters & Moon letters (الشمسية والقمرية)",
      "Emphatic consonants & Makharij articulation",
      "Throat letters & pronunciation clarity",
      "Greetings & introductions",
      "Politeness & cultural greetings",
      "Introducing yourself & asking names",
      "Listening to native greetings",
      "Greetings & introductions roleplay",
    ],
    practical: "Makharij accuracy and cultural greeting phrases make your Arabic immediately clearer and warmer.",
    outcome: "Use Sun/Moon letters and introduce yourself with natural Arabic greetings.",
    portfolio: {
      title: "Portfolio 01: Arabic Script & Greeting Conversation Recording",
      prompt: "Record a 2-minute Arabic greeting and self-introduction while reading a short vowelled passage aloud. Submit audio/video link, transcript and pronunciation self-assessment.",
      criteria: ["Letter/Makharij pronunciation (audio)", "Harakat and Sun/Moon letter accuracy", "Greeting and introduction naturalness", "Transcript and reflection"],
    },
  },
  {
    title: "M03 (Days 16–22): Gender, Dual/Plural, Pronouns & Idafa",
    mission: arabicMissionTitles.m2,
    learningObjectives: ["Use gender, dual/plural and attached possessive pronouns.", "Form Idafa possessive constructions."],
    coreBullets: [
      "Grammatical gender and singular/dual/plural nouns",
      "Attached possessive pronouns",
      "Idafa possessive construct (الإضافة)",
      "Demonstratives and personal pronouns",
      "Describing family and possessions",
    ],
    dayTopics: [
      "Grammatical gender: masculine & feminine",
      "Singular, dual & plural nouns",
      "Attached possessive pronouns",
      "Idafa construct (الإضافة)",
      "Demonstratives & pronouns",
      "Describing family with pronouns",
      "Family & possession speaking drill",
    ],
    practical: "Gender, plurals, pronouns and Idafa are the core noun grammar of everyday Arabic.",
    outcome: "Describe family and possessions with correct gender, plural and Idafa structures.",
  },
  {
    title: "M04 (Days 23–30): Numbers, Time, Prepositions & Daily Survival",
    mission: arabicMissionTitles.m2,
    learningObjectives: ["Handle numbers, time and prepositions.", "Navigate souq, cafe and taxi survival conversations."],
    coreBullets: [
      "Numbers 1–100, prices and counting",
      "Telling time and days of the week",
      "Prepositions في, من, إلى, على",
      "Souq, cafe and taxi survival phrases",
      "Daily requests and polite clarification",
    ],
    dayTopics: [
      "Numbers 1–20 & counting",
      "Tens, hundreds & prices",
      "Telling time & days of the week",
      "Prepositions في, من, إلى, على",
      "Souq & cafe conversations",
      "Taxi & asking for directions",
      "Daily survival requests",
      "Souq, cafe & taxi roleplay",
    ],
    practical: "Numbers, time and prepositions let you shop, move around and make appointments in Arabic.",
    outcome: "Complete souq, cafe and taxi survival conversations with numbers and prepositions.",
    portfolio: {
      title: "Portfolio 02: Arabic Daily Survival Roleplay Pack",
      prompt: "Record a 3-minute roleplay covering greetings, numbers/prices, cafe ordering and taxi directions. Submit transcript and self-assessment.",
      criteria: ["Numbers/time/preposition accuracy (audio)", "Makharij and pronunciation clarity", "Survival task completion and fluency", "Transcript and reflection"],
    },
  },
  {
    title: "M05 (Days 31–37): Root-Pattern System & Past Tense",
    mission: arabicMissionTitles.m3,
    learningObjectives: ["Analyze Arabic roots and patterns.", "Conjugate past tense الماضي with pronouns."],
    coreBullets: [
      "3-letter root ف-ع-ل morphology and pattern families",
      "Past tense الماضي conjugation",
      "Past tense pronoun endings and negation",
      "Narrating yesterday and past events",
      "Reading short past-tense sentences",
    ],
    dayTopics: [
      "3-letter root ف-ع-ل morphology",
      "Root families & word patterns",
      "Past tense الماضي conjugation",
      "Past tense with pronouns",
      "Past negation & questions",
      "Narrating yesterday",
      "Past tense storytelling drill",
    ],
    practical: "The root-pattern system lets you unlock new Arabic vocabulary and conjugate past tense systematically.",
    outcome: "Identify roots and narrate past events using الماضي conjugation.",
  },
  {
    title: "M06 (Days 38–45): Present Tense, Negation & Routines",
    mission: arabicMissionTitles.m3,
    learningObjectives: ["Conjugate present tense المضارع and negate it.", "Describe daily routines and respond to Prof. Tou sparring."],
    coreBullets: [
      "Present tense المضارع conjugation and prefixes",
      "Negation لا, ما, لم, لن",
      "Daily routine vocabulary and time expressions",
      "Frequency expressions and routines",
      "Prof. Tou sparring on daily routines",
    ],
    dayTopics: [
      "Present tense المضارع conjugation",
      "Present tense person prefixes",
      "Negation لا, ما, لم, لن",
      "Daily routines in present tense",
      "Time & frequency expressions",
      "Prof. Tou sparring on routines",
      "Retelling a daily routine",
      "Present tense fluency drill",
    ],
    practical: "Present tense and negation are the core of daily conversation and schedule descriptions.",
    outcome: "Describe daily routines and negate verbs accurately in present tense.",
    portfolio: {
      title: "Portfolio 03: Arabic Routine & Past/Present Story Showcase",
      prompt: "Record a 3-minute Arab story combining past and present tense routines with negation and time expressions. Submit transcript and self-correction notes.",
      criteria: ["Past/present conjugation accuracy (audio)", "Negation and pronoun correctness", "Makharij, fluency and clarity", "Transcript and reflection"],
    },
  },
  {
    title: "M07 (Days 46–52): Future, Imperative & Travel Bookings",
    mission: arabicMissionTitles.m4,
    learningObjectives: ["Use future سـ / سوف and imperative الأمر.", "Handle directions, travel and hotel bookings."],
    coreBullets: [
      "Future tense سـ / سوف",
      "Imperative الأمر formation and polite commands",
      "Directions and travel navigation",
      "Hotel and booking conversations",
      "Future plans and polite requests",
    ],
    dayTopics: [
      "Future سـ / سوف",
      "Future plans & intentions",
      "Imperative الأمر formation",
      "Polite commands & requests",
      "Directions & navigation",
      "Travel & hotel bookings",
      "Future, imperative & travel roleplay",
    ],
    practical: "Future and imperative forms let you plan trips, give instructions and book services in Arabic.",
    outcome: "Talk about future plans and use commands/requests in travel scenarios.",
  },
  {
    title: "M08 (Days 53–60): MSA vs. Spoken Dialect Bridge",
    mission: arabicMissionTitles.m4,
    learningObjectives: ["Recognize high-frequency dialect forms across Levantine, Egyptian and Gulf Arabic.", "Bridge MSA knowledge with spoken comprehension."],
    coreBullets: [
      "MSA vs spoken Arabic overview",
      "High-frequency Levantine, Egyptian and Gulf phrases",
      "Listening across dialects and register awareness",
      "Code-switching and politeness",
      "Dialect comprehension roleplays",
    ],
    dayTopics: [
      "MSA vs spoken Arabic overview",
      "Levantine high-frequency phrases",
      "Egyptian high-frequency phrases",
      "Gulf high-frequency phrases",
      "Listening across dialects",
      "Code-switching & register awareness",
      "Dialect comprehension practice",
      "Dialect bridge roleplay",
    ],
    practical: "Most native conversation uses dialect; bridging MSA and dialect dramatically improves real-world listening.",
    outcome: "Understand common Levantine, Egyptian and Gulf phrases and bridge them with MSA.",
    portfolio: {
      title: "Portfolio 04: MSA & Dialect Bridge Conversation Pack",
      prompt: "Record a 3-minute package with a formal MSA segment and a dialect-style dialogue, plus a comparison of five MSA/dialect equivalents.",
      criteria: ["MSA and dialect register control (audio)", "Listening comprehension and phrase accuracy", "Makharij and natural pronunciation", "Comparison notes and reflection"],
    },
  },
  {
    title: "M09 (Days 61–67): Derived Verb Forms II–X & Reading",
    mission: arabicMissionTitles.m5,
    learningObjectives: ["Identify derived verb forms II–X.", "Read unvowelled Arabic texts with inference."],
    coreBullets: [
      "Derived verb forms أوزان الفعل II–X",
      "Common pattern meanings and examples",
      "Reading unvowelled texts and vocabulary inference",
      "Reading aloud and comprehension strategies",
      "Derived-form transformation drills",
    ],
    dayTopics: [
      "Derived verb forms II–IV",
      "Derived verb forms V–VII",
      "Derived verb forms VIII–X",
      "Common derived verb patterns",
      "Reading unvowelled texts",
      "Reading aloud & vocabulary inference",
      "Derived forms drill",
    ],
    practical: "Derived verb forms multiply vocabulary and unlock newspaper and book Arabic.",
    outcome: "Recognize Forms II–X and read short unvowelled Arabic passages.",
  },
  {
    title: "M10 (Days 68–75): Opinions, Debate & Professional Arabic",
    mission: arabicMissionTitles.m5,
    learningObjectives: ["Express and debate opinions politely in Arabic.", "Write formal emails and handle professional meetings."],
    coreBullets: [
      "Expressing opinions and reasoning in Arabic",
      "Agreeing and disagreeing politely",
      "Formal email structure and professional vocabulary",
      "Meetings, workplace requests and negotiation",
      "Opinion and professional roleplays",
    ],
    dayTopics: [
      "Expressing opinions in Arabic",
      "Agreeing & disagreeing politely",
      "Debate connectors & reasoning",
      "Formal email structure",
      "Professional Arabic vocabulary",
      "Meetings & workplace requests",
      "Problem solving & negotiation",
      "Opinion & professional roleplay",
    ],
    practical: "Professional Arabic and debate language enable academic, business and cross-cultural communication.",
    outcome: "Write a formal Arabic email and debate an opinion with polite connectors.",
    portfolio: {
      title: "Portfolio 05: Arabic Opinion Debate & Professional Email Pack",
      prompt: "Submit a 3-minute recorded opinion/debate speech in Arabic and a formal professional email with request and follow-up.",
      criteria: ["Opinion structure and debate connectors", "Formal register and email accuracy", "Pronunciation, fluency and clarity (audio)", "Transcript, evidence and reflection"],
    },
  },
  {
    title: "M11 (Days 76–82): News, Podcasts, Idioms & Cultural Nuance",
    mission: arabicMissionTitles.m6,
    learningObjectives: ["Understand Arabic news and podcasts at natural speed.", "Use common idioms, proverbs and cultural nuance."],
    coreBullets: [
      "Arabic news headlines and listening",
      "Podcast summaries and paraphrasing",
      "High-frequency idioms and proverbs",
      "Cultural nuance and politeness",
      "News discussion and summary showcase",
    ],
    dayTopics: [
      "Arabic news headlines",
      "Podcast listening & summaries",
      "Idioms & proverbs (1)",
      "Idioms & proverbs (2)",
      "Cultural nuance & politeness",
      "News discussion & paraphrasing",
      "News & idiom summary showcase",
    ],
    practical: "Authentic listening plus idioms brings intermediate Arabic alive in media and everyday culture.",
    outcome: "Summarize Arabic news and use proverbs/idioms appropriately.",
  },
  {
    title: "M12 (Days 83–90): Spontaneous Q&A, Error Elimination & Capstone",
    mission: arabicMissionTitles.m6,
    learningObjectives: ["Answer impromptu questions with confidence.", "Eliminate personal errors and deliver a 10-minute Arabic talk."],
    coreBullets: [
      "Spontaneous Q&A agility and paraphrasing",
      "Personal error elimination audit",
      "Makharij and pronunciation polish",
      "Capstone structure, rehearsal and feedback",
      "Mock conversation speed rounds",
    ],
    dayTopics: [
      "Spontaneous Q&A agility drills",
      "Buying time & paraphrasing",
      "Personal error elimination audit",
      "Makharij & pronunciation polish",
      "Capstone structure & rehearsal",
      "Mock conversation speed round",
      "Final fluency drill & feedback",
      "Graduation: unscripted Arabic talk",
    ],
    practical: "Unscripted speaking and personal error awareness turn solid Arabic knowledge into natural B1+ fluency.",
    outcome: "Deliver a 10-minute unscripted Arabic talk and live conversation.",
    portfolio: {
      title: "Portfolio 06: Arabic Fluency Mastery Rehearsal Pack",
      prompt: "Submit a 5-minute rehearsal recording combining story, opinion, dialect bridge and professional Arabic, plus your error-elimination checklist.",
      criteria: ["Fluency and natural rhythm (audio)", "Grammar, derived forms and vocabulary range", "Makharij, Sun/Moon letters and clarity", "Rehearsal evidence and error audit"],
    },
    capstone: {
      title: "Final Capstone: 10-Min Unscripted Arabic Talk & Live Conversation",
      prompt: "Deliver a 10-minute unscripted Arabic talk and live conversation covering personal story, opinion debate, dialect bridge, professional scenario and Q&A. Submit recording/link, transcript and reflection.",
      criteria: ["Unscripted fluency and coherence (audio)", "Grammar, verb forms and vocabulary range", "Makharij and pronunciation clarity", "Dialect bridge and interactive Q&A", "Capstone completeness, transcript and reflection"],
    },
    mockTitle: "Professor Tou Live Voice Arabic Fluency Assessment",
    mockPrompt: "Complete a live voice Arabic fluency assessment with Professor Tou: greeting, story, opinion debate, dialect-bridge exchange and impromptu Q&A with pronunciation feedback.",
  },
];

const arabicMissionTitlesBn = {
  m1: "Mission 01 (দিন ১–১৫): আরবি লিপি, মাখারিজ উচ্চারণ ও অভিবাদন",
  m2: "Mission 02 (দিন ১৬–৩০): নামবাচক বাক্য, সর্বনাম ও দৈনন্দিন টিকে থাকা",
  m3: "Mission 03 (দিন ৩১–৪৫): মূল-ছাঁদ পদ্ধতি ও অতীত/বর্তমান ক্রিয়া",
  m4: "Mission 04 (দিন ৪৬–৬০): ভবিষ্যৎ, অনুজ্ঞা ও MSA বনাম কথ্য উপভাষা সেতু",
  m5: "Mission 05 (দিন ৬১–৭৫): উদ্ভূত ক্রিয়ার রূপ (I–X), মতামত ও পড়ার সাবলীলতা",
  m6: "Mission 06 (দিন ৭৬–৯০): মধ্য-স্তর (B1+) স্বাভাবিক সাবলীলতা ও ক্যাপস্টোন",
};

const arabicModulesBn: FluencyModuleSpec[] = [
  {
    title: "M01 (দিন ১–৭): আরবি অক্ষর, হরকত, তানوين, সুকুন ও শাদ্দাহ",
    mission: arabicMissionTitlesBn.m1,
    learningObjectives: ["২৮টি আরবি অক্ষরের চারটি রূপ চেনা।", "হরকত, তানوين, সুকুন ও শাদ্দাহ সঠিকভাবে পড়া।"],
    coreBullets: [
      "২৮টি আরবি অক্ষরের আলাদা, শুরু, মধ্য ও শেষ রূপ",
      "হরকত, তানوين, সুকুন ও শাদ্দাহ",
      "সংযুক্ত ও অ-সংযুক্ত অক্ষর",
      "ছোট হরকতযুক্ত শব্দ জোরে পড়া",
      "লিপি চেনা ও হাতের লেখার অনুশীলন",
    ],
    dayTopics: [
      "আরবি বর্ণমালা পরিচিতি: ২৮টি অক্ষর",
      "অক্ষরের রূপ: আলাদা, শুরু, মধ্য, শেষ",
      "হরকত: ফাতহা, কাসরা, দাম্মা",
      "তানوين, সুকুন ও শাদ্দাহ",
      "সংযুক্ত অক্ষর ও অ-সংযোগকারী",
      "ছোট হরকতযুক্ত শব্দ জোরে পড়া",
      "লিপি ও হরকত পাঠ ড্রিল",
    ],
    practical: "নির্ভুল অক্ষর চেনা ও হরকত পাঠ প্রতিটি আরবি শব্দের ভিত্তি।",
    outcome: "সব অক্ষরের রূপে ছোট হরকতযুক্ত আরবি শব্দ পড়া ও উচ্চারণ করতে পারা।",
  },
  {
    title: "M02 (দিন ৮–১৫): সূর্য/চন্দ্র অক্ষর, মাখারিজ, অভিবাদন ও পরিচয়",
    mission: arabicMissionTitlesBn.m1,
    learningObjectives: ["সূর্য ও চন্দ্র অক্ষরের নিয়ম এবং মাখারিজ উচ্চারণ প্রয়োগ।", "স্বাভাবিকভাবে আরবিতে অভিবাদন ও পরিচয় দেওয়া।"],
    coreBullets: [
      "সূর্য অক্ষর ও চন্দ্র অক্ষর (الشمسية والقمرية)",
      "মাখারিজ উচ্চারণ ও জোরালো ব্যঞ্জন",
      "গলার অক্ষর ও উচ্চারণের স্পষ্টতা",
      "অভিবাদন, পরিচয় ও সাংস্কৃতিক ভদ্র বাক্য",
      "স্থানীয় অভিবাদন শোনার অনুশীলন",
    ],
    dayTopics: [
      "সূর্য ও চন্দ্র অক্ষর (الشمسية والقمرية)",
      "জোরালো ব্যঞ্জন ও মাখারিজ উচ্চারণ",
      "গলার অক্ষর ও উচ্চারণের স্পষ্টতা",
      "অভিবাদন ও পরিচয়",
      "ভদ্রতা ও সাংস্কৃতিক অভিবাদন",
      "নিজের পরিচয় ও নাম জিজ্ঞাসা",
      "স্থানীয় অভিবাদন শোনা",
      "অভিবাদন ও পরিচয় রোলপ্লে",
    ],
    practical: "মাখারিজের নির্ভুলতা ও সাংস্কৃতিক অভিবাদন আরবি কথাকে তাৎক্ষণিকভাবে স্পষ্ট ও আন্তরিক করে।",
    outcome: "সূর্য/চন্দ্র অক্ষরের নিয়ম ও স্বাভাবিক আরবি অভিবাদন ব্যবহার করতে পারা।",
    portfolio: {
      title: "Portfolio 01: আরবি লিপি ও অভিবাদন কথোপকথনের রেকর্ডিং",
      prompt: "ছোট হরকতযুক্ত অনুচ্ছেদ জোরে পড়া এবং ২ মিনিটের আরবি অভিবাদন ও আত্মপরিচয় রেকর্ড করুন। লিংক, ট্রান্সক্রিপ্ট ও উচ্চারণ আত্মমূল্যায়ন দিন।",
      criteria: ["অক্ষর ও মাখারিজ উচ্চারণ (অডিও)", "হরকত ও সূর্য/চন্দ্র অক্ষরের নির্ভুলতা", "অভিবাদন ও পরিচয়ের স্বাভাবিকতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M03 (দিন ১৬–২২): লিঙ্গ, একবচন/দ্বিবচন/বহুবচন, সর্বনাম ও ইদাফা",
    mission: arabicMissionTitlesBn.m2,
    learningObjectives: ["লিঙ্গ, দ্বিবচন/বহুবচন ও সংযুক্ত অধিকারসূচক সর্বনাম ব্যবহার।", "ইদাফা সম্বন্ধ পদ গঠন।"],
    coreBullets: [
      "ব্যাকরণিক লিঙ্গ এবং একবচন/দ্বিবচন/বহুবচন",
      "সংযুক্ত অধিকারসূচক সর্বনাম",
      "ইদাফা সম্বন্ধ পদ (الإضافة)",
      "নির্দেশক ও ব্যক্তিগত সর্বনাম",
      "পরিবার ও মালিকানা বর্ণনা",
    ],
    dayTopics: [
      "ব্যাকরণিক লিঙ্গ: পুংলিঙ্গ ও স্ত্রীলিঙ্গ",
      "একবচন, দ্বিবচন ও বহুবচন",
      "সংযুক্ত অধিকারসূচক সর্বনাম",
      "ইদাফা গঠন (الإضافة)",
      "নির্দেশক ও সর্বনাম",
      "সর্বনাম দিয়ে পরিবার বর্ণনা",
      "পরিবার ও মালিকানা স্পিকিং ড্রিল",
    ],
    practical: "লিঙ্গ, বহুবচন, সর্বনাম ও ইদাফা দৈনন্দিন আরবি বিশেষ্যের মূল ব্যাকরণ।",
    outcome: "সঠিক লিঙ্গ, বহুবচন ও ইদাফা গঠন দিয়ে পরিবার ও মালিকানা বর্ণনা করতে পারা।",
  },
  {
    title: "M04 (দিন ২৩–৩০): সংখ্যা, সময়, অব্যয় ও দৈনন্দিন টিকে থাকা",
    mission: arabicMissionTitlesBn.m2,
    learningObjectives: ["সংখ্যা, সময় ও অব্যয় সামলানো।", "সুক, ক্যাফে ও ট্যাক্সির টিকে থাকার কথোপকথন করা।"],
    coreBullets: [
      "সংখ্যা ১–১০০, দাম ও গণনা",
      "সময় বলা ও সপ্তাহের দিন",
      "অব্যয় في, من, إلى, على",
      "সুক, ক্যাফে ও ট্যাক্সির টিকে থাকার বাক্য",
      "দৈনন্দিন অনুরোধ ও ভদ্র পরিষ্কারকরণ",
    ],
    dayTopics: [
      "সংখ্যা ১–২০ ও গণনা",
      "দশক, শতক ও দাম",
      "সময় বলা ও সপ্তাহের দিন",
      "অব্যয় في, من, إلى, على",
      "সুক ও ক্যাফের কথোপকথন",
      "ট্যাক্সি ও দিক জিজ্ঞাসা",
      "দৈনন্দিন টিকে থাকার অনুরোধ",
      "সুক, ক্যাফে ও ট্যাক্সি রোলপ্লে",
    ],
    practical: "সংখ্যা, সময় ও অব্যয় জানলে আরবিতে কেনাকাটা, চলাফেরা ও অ্যাপয়েন্টমেন্ট করা যায়।",
    outcome: "সংখ্যা ও অব্যয়সহ সুক, ক্যাফে ও ট্যাক্সির দৈনন্দিন কথোপকথন সম্পন্ন করতে পারা।",
    portfolio: {
      title: "Portfolio 02: আরবি দৈনন্দিন টিকে থাকার রোলপ্লে প্যাক",
      prompt: "অভিবাদন, সংখ্যা/দাম, ক্যাফে অর্ডার ও ট্যাক্সির দিকনির্দেশ নিয়ে ৩ মিনিটের রোলপ্লে রেকর্ড করুন। ট্রান্সক্রিপ্ট ও আত্মমূল্যায়ন দিন।",
      criteria: ["সংখ্যা/সময়/অব্যয়ের নির্ভুলতা (অডিও)", "মাখারিজ ও উচ্চারণের স্পষ্টতা", "টিকে থাকার কাজ সম্পন্নতা ও সাবলীলতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M05 (দিন ৩১–৩৭): মূল-ছাঁদ পদ্ধতি ও অতীত কাল",
    mission: arabicMissionTitlesBn.m3,
    learningObjectives: ["আরবি মূল ও ছাঁদ বিশ্লেষণ।", "সর্বনামসহ অতীত কাল الماضي প্রয়োগ।"],
    coreBullets: [
      "তিন-অক্ষর মূল ف-ع-ل ও ছাঁদ পরিবার",
      "অতীত কাল الماضي প্রয়োগ",
      "অতীতের সর্বনাম প্রত্যয় ও নেতিবাচকতা",
      "গতকাল ও অতীত ঘটনা বর্ণনা",
      "অতীতকালের ছোট বাক্য পড়া",
    ],
    dayTopics: [
      "তিন-অক্ষর মূল ف-ع-ل গঠন",
      "মূল পরিবার ও শব্দের ছাঁদ",
      "অতীত কাল الماضي প্রয়োগ",
      "সর্বনামসহ অতীত কাল",
      "অতীত নেতিবাচকতা ও প্রশ্ন",
      "গতকালের ঘটনা বর্ণনা",
      "অতীত কাল গল্প বলার ড্রিল",
    ],
    practical: "মূল-ছাঁদ পদ্ধতি নতুন আরবি শব্দ খুলে দেয় এবং অতীত কাল নিয়মমাফিক প্রয়োগ শেখায়।",
    outcome: "মূল শনাক্ত করে الماضي রূপ ব্যবহারে অতীত ঘটনা বর্ণনা করতে পারা।",
  },
  {
    title: "M06 (দিন ৩৮–৪৫): বর্তমান কাল, নেতিবাচকতা ও দৈনন্দিন রুটিন",
    mission: arabicMissionTitlesBn.m3,
    learningObjectives: ["বর্তমান কাল المضارع প্রয়োগ ও নেতিবাচক করা।", "দৈনন্দিন রুটিন বর্ণনা ও Professor Tou-এর স্পারিং সামলানো।"],
    coreBullets: [
      "বর্তমান কাল المضارع ও ব্যক্তিগত উপসর্গ",
      "নেতিবাচকতা لا, ما, لم, لن",
      "দৈনন্দিন রুটিনের শব্দ ও সময়ের অভিব্যক্তি",
      "কম্পাঙ্ক ও রুটিনের বাক্য",
      "Professor Tou-এর সাথে রুটিনের স্পারিং",
    ],
    dayTopics: [
      "বর্তমান কাল المضارع প্রয়োগ",
      "বর্তমান কালের ব্যক্তিগত উপসর্গ",
      "নেতিবাচকতা لا, ما, لم, لن",
      "বর্তমান কালে দৈনন্দিন রুটিন",
      "সময় ও কম্পাঙ্কের প্রকাশ",
      "Professor Tou-এর সাথে রুটিনের স্পারিং",
      "দৈনন্দিন রুটিন আবার বলা",
      "বর্তমান কাল সাবলীলতা ড্রিল",
    ],
    practical: "বর্তমান কাল ও নেতিবাচকতা দৈনন্দিন কথোপকথন ও সময়সূচির মূল ভিত্তি।",
    outcome: "বর্তমান কালে দৈনন্দিন রুটিন বর্ণনা ও ক্রিয়া নেতিবাচক করতে পারা।",
    portfolio: {
      title: "Portfolio 03: আরবি রুটিন ও অতীত/বর্তমান গল্পের শোকেস",
      prompt: "অতীত ও বর্তমান কালের রুটিন, নেতিবাচকতা ও সময়ের শব্দ মিলিয়ে ৩ মিনিটের আরবি গল্প রেকর্ড করুন। ট্রান্সক্রিপ্ট ও আত্মসংশোধন নোট জমা দিন।",
      criteria: ["অতীত/বর্তমান রূপের নির্ভুলতা (অডিও)", "নেতিবাচকতা ও সর্বনামের নির্ভুলতা", "মাখারিজ, সাবলীলতা ও স্পষ্টতা", "ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
  },
  {
    title: "M07 (দিন ৪৬–৫২): ভবিষ্যৎ, অনুজ্ঞা ও ভ্রমণ বুকিং",
    mission: arabicMissionTitlesBn.m4,
    learningObjectives: ["ভবিষ্যৎ سـ / سوف ও অনুজ্ঞা الأمر ব্যবহার।", "দিকনির্দেশ, ভ্রমণ ও হোটেল বুকিং সামলানো।"],
    coreBullets: [
      "ভবিষ্যৎ কাল سـ / سوف",
      "অনুজ্ঞা الأمر ও ভদ্র আদেশ",
      "দিকনির্দেশ ও ভ্রমণে চলাচল",
      "হোটেল ও বুকিং কথোপকথন",
      "ভবিষ্যৎ পরিকল্পনা ও ভদ্র অনুরোধ",
    ],
    dayTopics: [
      "ভবিষ্যৎ سـ / سوف",
      "ভবিষ্যৎ পরিকল্পনা ও ইচ্ছা",
      "অনুজ্ঞা الأمر গঠন",
      "ভদ্র আদেশ ও অনুরোধ",
      "দিকনির্দেশ ও চলাচল",
      "ভ্রমণ ও হোটেল বুকিং",
      "ভবিষ্যৎ, অনুজ্ঞা ও ভ্রমণ রোলপ্লে",
    ],
    practical: "ভবিষ্যৎ ও অনুজ্ঞা রূপ ভ্রমণ পরিকল্পনা, নির্দেশ দেওয়া ও সেবা বুকিং করতে সাহায্য করে।",
    outcome: "ভবিষ্যৎ পরিকল্পনা বলা এবং ভ্রমণ পরিস্থিতিতে আদেশ/অনুরোধ ব্যবহার করতে পারা।",
  },
  {
    title: "M08 (দিন ৫৩–৬০): MSA বনাম কথ্য উপভাষা সেতু",
    mission: arabicMissionTitlesBn.m4,
    learningObjectives: ["লেভান্তিন, মিশরীয় ও উপসাগরীয় আরবির উচ্চ-ব্যবহৃত রূপ চেনা।", "MSA জ্ঞান ও কথ্য বোঝাপড়ার সেতু তৈরি।"],
    coreBullets: [
      "MSA বনাম কথ্য আরবি পরিচিতি",
      "লেভান্তিন, মিশরীয় ও উপসাগরীয় উচ্চ-ব্যবহৃত phrase",
      "বিভিন্ন উপভাষার শ্রবণ ও ভাষার ধারা সচেতনতা",
      "কোড-সুইচিং ও ভদ্রতা",
      "উপভাষা বোঝাপড়ার রোলপ্লে",
    ],
    dayTopics: [
      "MSA বনাম কথ্য আরবি পরিচিতি",
      "লেভান্তিন উচ্চ-ব্যবহৃত phrase",
      "মিশরীয় উচ্চ-ব্যবহৃত phrase",
      "উপসাগরীয় উচ্চ-ব্যবহৃত phrase",
      "বিভিন্ন উপভাষার শ্রবণ",
      "কোড-সুইচিং ও ভাষার ধারা",
      "উপভাষা বোঝাপড়ার অনুশীলন",
      "উপভাষা সেতু রোলপ্লে",
    ],
    practical: "অধিকাংশ স্থানীয় কথোপকথন উপভাষায় হয়; MSA ও উপভাষার সেতু বাস্তব শ্রবণক্ষমতা বাড়ায়।",
    outcome: "সাধারণ লেভান্তিন, মিশরীয় ও উপসাগরীয় phrase বোঝা এবং MSA-এর সাথে মেলাতে পারা।",
    portfolio: {
      title: "Portfolio 04: MSA ও উপভাষা সেতুর কথোপকথন প্যাক",
      prompt: "একটি আনুষ্ঠানিক MSA অংশ ও একটি কথ্য উপভাষার সংলাপসহ ৩ মিনিটের প্যাক এবং পাঁচটি MSA/উপভাষা সমতুল্য তালিকা জমা দিন।",
      criteria: ["MSA ও উপভাষার ধারা নিয়ন্ত্রণ (অডিও)", "শ্রবণ বোঝাপড়া ও phrase-এর নির্ভুলতা", "মাখারিজ ও স্বাভাবিক উচ্চারণ", "তুলনামূলক নোট ও প্রতিফলন"],
    },
  },
  {
    title: "M09 (দিন ৬১–৬৭): উদ্ভূত ক্রিয়ার রূপ II–X ও পড়া",
    mission: arabicMissionTitlesBn.m5,
    learningObjectives: ["উদ্ভূত ক্রিয়ার রূপ II–X চেনা।", "হরকতবিহীন আরবি লেখা প্রসঙ্গ থেকে বুঝে পড়া।"],
    coreBullets: [
      "উদ্ভূত ক্রিয়ার রূপ أوزان الفعل II–X",
      "সাধারণ ছাঁদের অর্থ ও উদাহরণ",
      "হরকতবিহীন লেখা পড়া ও শব্দ অর্থ অনুমান",
      "জোরে পড়া ও বোঝাপড়ার কৌশল",
      "রূপ রূপান্তর ড্রিল",
    ],
    dayTopics: [
      "উদ্ভূত ক্রিয়ার রূপ II–IV",
      "উদ্ভূত ক্রিয়ার রূপ V–VII",
      "উদ্ভূত ক্রিয়ার রূপ VIII–X",
      "সাধারণ উদ্ভূত ক্রিয়ার ছাঁদ",
      "হরকতবিহীন লেখা পড়া",
      "জোরে পড়া ও শব্দ অর্থ অনুমান",
      "উদ্ভূত রূপ ড্রিল",
    ],
    practical: "উদ্ভূত রূপ শব্দভাণ্ডার বহুগুণ বাড়ায় এবং সংবাদ/বইয়ের আরবি খুলে দেয়।",
    outcome: "Forms II–X চেনা এবং ছোট হরকতবিহীন আরবি অনুচ্ছেদ পড়তে পারা।",
  },
  {
    title: "M10 (দিন ৬৮–৭৫): মতামত, বিতর্ক ও পেশাদার আরবি",
    mission: arabicMissionTitlesBn.m5,
    learningObjectives: ["আরবিতে ভদ্রভাবে মতামত ও বিতর্ক করা।", "আনুষ্ঠানিক ইমেইল লেখা ও পেশাদার মিটিং সামলানো।"],
    coreBullets: [
      "আরবিতে মতামত ও যুক্তি প্রকাশ",
      "ভদ্র একমত ও ভিন্নমত",
      "আনুষ্ঠানিক ইমেইল গঠন ও পেশাদার শব্দভাণ্ডার",
      "মিটিং, কর্মক্ষেত্রের অনুরোধ ও দরকষাকষি",
      "মতামত ও পেশাদার রোলপ্লে",
    ],
    dayTopics: [
      "আরবিতে মতামত প্রকাশ",
      "ভদ্র একমত ও ভিন্নমত",
      "বিতর্কের সংযোগ ও যুক্তি",
      "আনুষ্ঠানিক ইমেইলের গঠন",
      "পেশাদার আরবি শব্দভাণ্ডার",
      "মিটিং ও কর্মক্ষেত্রের অনুরোধ",
      "সমস্যা সমাধান ও দরকষাকষি",
      "মতামত ও পেশাদার রোলপ্লে",
    ],
    practical: "পেশাদার আরবি ও বিতর্কের ভাষা একাডেমিক, ব্যবসা ও আন্তঃসাংস্কৃতিক যোগাযোগে কাজে দেয়।",
    outcome: "আনুষ্ঠানিক আরবি ইমেইল লেখা ও ভদ্র সংযোগ শব্দে মতামত বিতর্ক করতে পারা।",
    portfolio: {
      title: "Portfolio 05: আরবি মতামত বিতর্ক ও পেশাদার ইমেইল প্যাক",
      prompt: "৩ মিনিটের রেকর্ডেড আরবি মতামত/বিতর্ক বক্তব্য এবং অনুরোধ ও ফলো-আপসহ আনুষ্ঠানিক পেশাদার ইমেইল জমা দিন।",
      criteria: ["মতামতের গঠন ও বিতর্ক সংযোগ", "আনুষ্ঠানিক ভাষা ও ইমেইলের নির্ভুলতা", "উচ্চারণ, সাবলীলতা ও স্পষ্টতা (অডিও)", "ট্রান্সক্রিপ্ট, প্রমাণ ও প্রতিফলন"],
    },
  },
  {
    title: "M11 (দিন ৭৬–৮২): সংবাদ, পডকাস্ট, বাগধারা ও সাংস্কৃতিক সূক্ষ্মতা",
    mission: arabicMissionTitlesBn.m6,
    learningObjectives: ["স্বাভাবিক গতিতে আরবি সংবাদ ও পডকাস্ট বোঝা।", "সাধারণ বাগধারা, প্রবাদ ও সাংস্কৃতিক সূক্ষ্মতা ব্যবহার।"],
    coreBullets: [
      "আরবি সংবাদের শিরোনাম ও শ্রবণ",
      "পডকাস্টের সারাংশ ও ভিন্নভাবে বলা",
      "উচ্চ-ব্যবহৃত বাগধারা ও প্রবাদ",
      "সাংস্কৃতিক সূক্ষ্মতা ও ভদ্রতা",
      "সংবাদ আলোচনা ও সারাংশ শোকেস",
    ],
    dayTopics: [
      "আরবি সংবাদের শিরোনাম",
      "পডকাস্ট শোনা ও সারাংশ",
      "বাগধারা ও প্রবাদ (১)",
      "বাগধারা ও প্রবাদ (২)",
      "সাংস্কৃতিক সূক্ষ্মতা ও ভদ্রতা",
      "সংবাদ আলোচনা ও ভিন্নভাবে বলা",
      "সংবাদ ও বাগধারার সারাংশ শোকেস",
    ],
    practical: "প্রামাণ্য শ্রবণ ও বাগধারা মধ্যম স্তরের আরবিকে গণমাধ্যম ও দৈনন্দিন সংস্কৃতিতে জীবন্ত করে।",
    outcome: "আরবি সংবাদের সারাংশ বলা এবং প্রবাদ/বাগধারা যথাযথভাবে ব্যবহার করতে পারা।",
  },
  {
    title: "M12 (দিন ৮৩–৯০): স্বতঃস্ফূর্ত প্রশ্নোত্তর, ভুল দূরীকরণ ও ক্যাপস্টোন",
    mission: arabicMissionTitlesBn.m6,
    learningObjectives: ["আত্মবিশ্বাসের সাথে তাৎক্ষণিক প্রশ্নের উত্তর দেওয়া।", "ব্যক্তিগত ভুল দূর করে ১০ মিনিটের আরবি বক্তৃতা দেওয়া।"],
    coreBullets: [
      "স্বতঃস্ফূর্ত প্রশ্নোত্তর ও ভিন্নভাবে বলা",
      "ব্যক্তিগত ভুল দূরীকরণ বিশ্লেষণ",
      "মাখারিজ ও উচ্চারণ পরিমার্জন",
      "ক্যাপস্টোনের গঠন, মহড়া ও ফিডব্যাক",
      "মক কথোপকথনের স্পিড রাউন্ড",
    ],
    dayTopics: [
      "স্বতঃস্ফূর্ত প্রশ্নোত্তর ড্রিল",
      "সময় নেওয়া ও ভিন্নভাবে বলা",
      "ব্যক্তিগত ভুল দূরীকরণ বিশ্লেষণ",
      "মাখারিজ ও উচ্চারণ পরিমার্জন",
      "ক্যাপস্টোনের গঠন ও মহড়া",
      "মক কথোপকথনের স্পিড রাউন্ড",
      "চূড়ান্ত সাবলীলতা ড্রিল ও ফিডব্যাক",
      "Graduation: স্বতঃস্ফূর্ত আরবি আলাপ",
    ],
    practical: "স্বতঃস্ফূর্ত কথা ও ভুল সচেতনতা কঠিন আরবি জ্ঞানকে স্বাভাবিক B1+ সাবলীলতায় রূপ দেয়।",
    outcome: "১০ মিনিটের স্বতঃস্ফূর্ত আরবি বক্তৃতা ও লাইভ কথোপকথন করতে পারা।",
    portfolio: {
      title: "Portfolio 06: আরবি সাবলীলতা মহড়ার প্যাক",
      prompt: "গল্প, মতামত, উপভাষা সেতু ও পেশাদার আরবি মিলিয়ে ৫ মিনিটের মহড়া রেকর্ডিং এবং ভুল দূরীকরণের চেকলিস্ট জমা দিন।",
      criteria: ["সাবলীলতা ও স্বাভাবিক ছন্দ (অডিও)", "ব্যাকরণ, উদ্ভূত রূপ ও শব্দভাণ্ডার", "মাখারিজ, সূর্য/চন্দ্র অক্ষর ও স্পষ্টতা", "মহড়ার প্রমাণ ও ভুল বিশ্লেষণ"],
    },
    capstone: {
      title: "Final Capstone: ১০ মিনিটের স্বতঃস্ফূর্ত আরবি বক্তৃতা ও লাইভ কথোপকথন",
      prompt: "ব্যক্তিগত গল্প, মতামত বিতর্ক, উপভাষা সেতু, পেশাদার দৃশ্য ও প্রশ্নোত্তরসহ ১০ মিনিটের স্বতঃস্ফূর্ত আরবি বক্তৃতা ও লাইভ কথোপকথন দিন। রেকর্ডিং, ট্রান্সক্রিপ্ট ও প্রতিফলন জমা দিন।",
      criteria: ["স্বতঃস্ফূর্ত সাবলীলতা ও সংগতি (অডিও)", "ব্যাকরণ, ক্রিয়ার রূপ ও শব্দভাণ্ডার", "মাখারিজ ও উচ্চারণের স্পষ্টতা", "উপভাষা সেতু ও ইন্টারঅ্যাক্টিভ প্রশ্নোত্তর", "ক্যাপস্টোন সম্পন্নতা, ট্রান্সক্রিপ্ট ও প্রতিফলন"],
    },
    mockTitle: "Professor Tou লাইভ ভয়েস আরবি সাবলীলতা মূল্যায়ন",
    mockPrompt: "Professor Tou-এর সাথে লাইভ ভয়েস আরবি মূল্যায়নে অভিবাদন, গল্প, মতামত বিতর্ক, উপভাষা সেতু ও তাৎক্ষণিক প্রশ্নোত্তর দিন।",
  },
];

const arabicCourse: SeedCourse = {
  code: "PL-ARA-101",
  slug: "3-month-arabic-fluency-bangla",
  category: "Art",
  title: "৩ মাসে আরবি ভাষা শিক্ষা — বাংলা থেকে সাবলীল কথোপকথন (Primary to Mid-Level B1+)",
  summary: "৯০ দিনের, প্রতিদিন ৪৫ মিনিটের সম্পূর্ণ বাংলা মাধ্যম আরবি ভাষা বুটক্যাম্প: লিপি ও মাখারিজ থেকে B1+ স্বতঃস্ফূর্ত কথোপকথন, ৯০টি বাধ্যতামূলক হোমওয়ার্ক, ১২টি কুইজ, ৬টি মাইলস্টোন পোর্টফোলিও ও লাইভ ক্যাপস্টোন।",
  language: "Bangla",
  totalHours: 68,
  maxPlaybackSpeed: 2,
  enabledPlugins: ["fde_roleplay"],
  missions: [
    { title: arabicMissionTitlesBn.m1, trackKey: "shared" },
    { title: arabicMissionTitlesBn.m2, trackKey: "shared" },
    { title: arabicMissionTitlesBn.m3, trackKey: "shared" },
    { title: arabicMissionTitlesBn.m4, trackKey: "shared" },
    { title: arabicMissionTitlesBn.m5, trackKey: "shared" },
    { title: arabicMissionTitlesBn.m6, trackKey: "shared" },
  ],
  modules: buildFluencyModules({
    languageName: "আরবি",
    pronunciationLabel: "আরবি মাখারিজ ও উচ্চারণ",
    video: video.arabicFluency,
    modules: arabicModulesBn,
  }),
};

const productionCourses: SeedCourse[] = [
  fdeCourse,
  cybCourse,
  aieCourse,
  aisdCourse,
  englishCourse,
  turkishCourse,
  chineseCourse,
  arabicCourse,
  {
    code: "PL-CSF-101",
    slug: "cs-foundation-c-cpp-dsa",
    category: "Science",
    title: "CS Foundation Track: C, C++, Data Structures & Algorithms",
    summary: "A 17-week core CS foundation in C, C++, data structures and algorithms with 10 assignments, visualizers, LeetCode practice, two module projects, and a graph/DP capstone.",
    language: "English",
    totalHours: 72,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["dsa_visualizer", "leetcode", "monaco"],
    missions: [
      { title: "Milestone 01 — Introduction to C Programming (5 Weeks, 3 Assignments)", trackKey: "shared" },
      { title: "Milestone 02 — Introduction to C++ for DSA (2 Weeks, 1 Assignment)", trackKey: "shared" },
      { title: "Milestone 03 — Introduction to Data Structures (6 Weeks, 4 Assignments)", trackKey: "shared" },
      { title: "Milestone 04 — Introduction to Algorithms (4 Weeks, 2 Assignments)", trackKey: "shared" },
      { title: "Bonus Week — Advanced Algorithms", trackKey: "bonus", isBonusReward: true },
    ],
    modules: [
      {
        title: "Introduction to C Programming",
        mission: "Milestone 01 — Introduction to C Programming (5 Weeks, 3 Assignments)",
        learningObjectives: [
          "Write clean C programs using control flow, arrays, strings, functions, pointers and recursion.",
          "Implement pointer-safe array, matrix and CLI-based record solutions.",
        ],
        items: [
          classItem(
            "Week 01: C Programming Basic Syntax, Variables, Data Types, Operators, Conditional Statement and Loop",
            [
              "C program structure, compilation & execution",
              "Variables, constants & primitive data types",
              "Operators, precedence & type conversions",
              "printf and scanf input-output formatting",
              "if, else-if & switch conditional statements",
              "for, while & do-while loops",
              "Nested loops & iteration patterns",
              "Debugging common C syntax and logic errors",
            ],
            video.csC,
            "C control flow and data types underpin every later pointer, array and data structure exercise.",
            "Write, compile and debug C programs using variables, conditionals and loops.",
          ),
          assignmentItem(
            "Assignment 01: Control Flow, Loops & Number Pattern Problem Set in C",
            "Solve a graded set of C control-flow problems: decision trees, loop-based number patterns, prime/factor checks and iterative sums. Submit your C source files, sample outputs and complexity notes.",
            ["Correct conditional and loop logic", "Number pattern accuracy", "Edge-case handling and input validation", "Clean code and output formatting"],
          ),
          classItem(
            "Week 02: Recap (Conditional Statements, Loop) and Array",
            [
              "Conditional & loop recap through pattern problems",
              "Array declaration, initialization & indexing",
              "Array traversal & element-wise operations",
              "Finding min/max, sum & average in arrays",
              "Linear search & basic searching",
              "Reversing, shifting & rotating arrays",
              "Frequency counting with arrays",
              "Bounds checking & off-by-one debugging",
            ],
            video.csC,
            "Arrays let programs store and process collections instead of repeating variables by hand.",
            "Traverse and manipulate one-dimensional arrays without out-of-bounds bugs.",
          ),
          classItem(
            "Week 03: Array and String operations",
            [
              "1D array algorithms & prefix sums",
              "Character arrays & null-terminated strings",
              "String input, length & comparison functions",
              "Copying, concatenation & reversing strings",
              "Palindrome, anagram & frequency problems",
              "Two-pointer string & array techniques",
              "Substring search & counting patterns",
              "Memory layout of arrays and C strings",
            ],
            video.csC,
            "String processing and array scanning are the foundation of parsing, search and interview problems.",
            "Implement robust C string and 1D array operations with pointer-safe loops.",
          ),
          assignmentItem(
            "Assignment 02: 1D Array & String Manipulation Lab",
            "Build a C lab covering array rotation, frequency counting, string reversal, palindrome detection and substring search. Include sample inputs and edge-case tests for empty and embedded-space strings.",
            ["Array manipulation correctness", "String function safety and null termination", "Two-pointer/algorithmic efficiency", "Test coverage and readable code"],
          ),
          classItem(
            "Week 04: Nested loop recap, Function & Pointer",
            [
              "Nested loop patterns & matrix-style logic",
              "Function declaration, definition & prototypes",
              "Parameters, return values & call by value",
              "Call by reference with pointers",
              "Pointer arithmetic & array-pointer relationship",
              "Passing arrays & strings to functions",
              "Recursion basics via function calls",
              "Modular code organization & debugging",
            ],
            video.csC,
            "Functions and pointers turn large programs into reusable, memory-aware modules.",
            "Decompose programs into functions and use pointers to modify caller data safely.",
          ),
          classItem(
            "Week 05: 2D array and Recursion",
            [
              "2D array declaration, traversal & row/column operations",
              "Matrix addition, multiplication & transpose",
              "Matrix search & boundary traversal",
              "Recursion base cases & call stack",
              "Factorial, Fibonacci & power recursion",
              "Recursive array & string problems",
              "Recursion vs iteration trade-offs",
              "Memoization intuition & stack overflow risks",
            ],
            video.csC,
            "2D arrays and recursion unlock matrices, backtracking and tree/graph thinking.",
            "Implement matrix operations and recursive solutions with safe base cases.",
          ),
          assignmentItem(
            "Assignment 03: Functions, Pointers, 2D Matrix & Recursion Problem Set",
            "Complete a C problem set covering pointer-based swaps, function decomposition, matrix multiplication/transpose and recursive solutions for factorial, Fibonacci and array problems. Submit source code, test outputs and short recursion call-stack notes.",
            ["Pointer and function correctness", "Matrix operation accuracy", "Recursion base case and stack safety", "Modular structure and test evidence"],
          ),
          quizItem("Milestone 01 Quiz: Introduction to C Programming"),
          projectItem(
            "Project 01: CLI Student Record & Matrix Engine in C",
            "Build a command-line C application that stores and searches student records using arrays/structs, computes grade summaries and performs 2D matrix operations. Add input validation, menu-driven flow and a README. Submit source files, README and sample run transcript.",
            ["Correct C data modeling and memory handling", "Student record and matrix feature completeness", "Input validation and edge-case behavior", "Clean build, README and demo evidence"],
          ),
        ],
      },
      {
        title: "Introduction to C++ for DSA",
        mission: "Milestone 02 — Introduction to C++ for DSA (2 Weeks, 1 Assignment)",
        learningObjectives: [
          "Use C++ memory management, classes and standard strings for data structure work.",
          "Compare and sort custom objects with overloaded operators and comparators.",
        ],
        items: [
          classItem(
            "Week 01: Introduction to C++, Dynamic Memory Allocation",
            [
              "C++ toolchain, iostream & namespaces",
              "References vs pointers & const correctness",
              "new/delete, heap vs stack memory",
              "Dynamic arrays & resizing strategies",
              "Memory leaks, dangling pointers & smart pointers",
              "Structs, enums & type aliases",
              "Compilation, headers & multi-file structure",
              "C++ I/O, strings & basic STL familiarity",
            ],
            video.csCpp,
            "Contest and interview DSA in C++ relies on safe dynamic allocation and predictable memory ownership.",
            "Allocate, resize and release dynamic memory without leaks or dangling pointers.",
          ),
          classItem(
            "Week 02: String, Class & Objects",
            [
              "std::string operations & manipulation",
              "Classes, objects & constructors",
              "Encapsulation, access modifiers & getters/setters",
              "Operator overloading & friend functions",
              "Copy constructors & assignment semantics",
              "Inheritance & polymorphism basics",
              "Templates & generic comparators",
              "Sorting objects with custom comparators",
            ],
            video.csCpp,
            "STL strings, classes and comparators are the building blocks of reusable DSA libraries.",
            "Design C++ classes and custom comparators for sortable, reusable data structures.",
          ),
          assignmentItem(
            "Assignment 04: Dynamic Memory Allocation, OOP Student Sorter & Custom Comparator Lab in C++",
            "Implement a C++ Student class with encapsulated fields, dynamic array storage and multiple sorting strategies using operator overloading and custom comparators. Verify with copy/move and edge-case tests.",
            ["Dynamic memory ownership and leak safety", "OOP encapsulation and constructor correctness", "Sorting and comparator correctness", "Edge-case tests and clean compilation"],
          ),
          quizItem("Milestone 02 Quiz: Introduction to C++ for DSA"),
        ],
      },
      {
        title: "Introduction to Data Structures",
        mission: "Milestone 03 — Introduction to Data Structures (6 Weeks, 4 Assignments)",
        learningObjectives: [
          "Implement linear and hierarchical data structures from scratch and with STL.",
          "Analyze operations with Big-O and choose the right container.",
        ],
        items: [
          classItem(
            "Week 01: Complexity, Vector & Binary Search",
            [
              "Time & space complexity, Big-O analysis",
              "Asymptotic best/average/worst case",
              "std::vector operations, capacity & amortized cost",
              "Dynamic array vs vector trade-offs",
              "Binary search on sorted arrays",
              "Lower bound, upper bound & search variants",
              "Binary search on answer patterns",
              "Prefix sums & range query basics",
            ],
            video.csDsa,
            "Complexity thinking and binary search turn brute-force loops into efficient solutions.",
            "Analyze operations in Big-O and apply vector, prefix-sum and binary-search patterns.",
          ),
          assignmentItem(
            "Assignment 05: Prefix Sum, Vector & Binary Search Problem Set",
            "Solve a set of problems on static/dynamic vectors, prefix sums, binary search bounds and binary search on answer. Submit code, complexity table and edge-case tests.",
            ["Big-O reasoning accuracy", "Binary search boundary correctness", "Prefix sum and vector usage", "Test coverage for edge cases"],
          ),
          classItem(
            "Week 02: Singly Linked List",
            [
              "Node structure & pointer linking",
              "Insertion at head, tail & position",
              "Deletion & node memory management",
              "Traversal, search & length calculation",
              "Reverse a linked list iteratively",
              "Find middle, cycle detection & fast/slow pointers",
              "Merge two sorted linked lists",
              "Time/space trade-offs vs arrays",
            ],
            video.csDsa,
            "Linked lists teach pointer manipulation and form the basis of queues, stacks and graph adjacency.",
            "Build and manipulate singly linked lists safely with correct pointer updates.",
          ),
          classItem(
            "Week 03: STL List, Linked List Problem Solving & Midterm",
            [
              "std::list members, iterators & splice",
              "Doubly linked list operations",
              "LRU cache & browser history patterns",
              "Remove duplicates & kth-node problems",
              "Reordering & partitioning linked lists",
              "Midterm review: arrays, vectors, linked lists",
              "Midterm problem-solving strategies",
              "Complexity & edge-case checking",
            ],
            video.csDsa,
            "STL list and interview linked-list patterns mirror browser history, LRU caches and streaming buffers.",
            "Solve linked-list interview problems and consolidate arrays/vectors/lists for the midterm.",
          ),
          assignmentItem(
            "Assignment 06: Singly/STL Linked List Operations & Browser History Simulator",
            "Implement singly and STL linked list operations plus a browser history simulator supporting back/forward navigation and duplicate/cycle checks. Submit source, tests and a short complexity analysis.",
            ["Pointer and iterator correctness", "Browser history feature completeness", "Cycle and edge-case handling", "Complexity analysis and tests"],
          ),
          quizItem("Data Structures Midterm Quiz"),
          classItem(
            "Week 04: Stack & Queue",
            [
              "Stack LIFO model & array/linked implementations",
              "Balanced parentheses & bracket matching",
              "Infix, postfix & expression evaluation",
              "Monotonic stack & next greater element",
              "Queue FIFO model & circular queue",
              "Deque & sliding window maximum",
              "STL stack/queue/deque usage",
              "BFS queue foundation patterns",
            ],
            video.csDsa,
            "Stacks and queues power parsing, undo history, scheduling and graph traversal.",
            "Implement stacks, queues and deques and solve bracket and expression problems.",
          ),
          assignmentItem(
            "Assignment 07: Custom Stack/Queue Engine, Balanced Brackets & Expression Evaluator",
            "Build custom stack and queue implementations plus balanced-bracket validation and a postfix expression evaluator. Include tests for empty, overflow and malformed expression cases.",
            ["Custom stack/queue implementation correctness", "Bracket and expression parsing accuracy", "Overflow/malformed edge-case handling", "Test evidence and code clarity"],
          ),
          classItem(
            "Week 05: Binary Tree",
            [
              "Tree terminology, height & node structure",
              "Preorder, inorder & postorder traversals",
              "Level-order BFS traversal",
              "Iterative vs recursive traversal",
              "Height, diameter & balanced tree checks",
              "Root-to-leaf paths & tree views",
              "Lowest common ancestor & ancestor checks",
              "Binary tree construction from traversals",
            ],
            video.csDsa,
            "Binary trees introduce recursive structure used in parsers, file systems and search indexes.",
            "Traverse binary trees recursively and iteratively and solve common tree interview patterns.",
          ),
          classItem(
            "Week 06: BST, Heap & STL",
            [
              "BST search, insert & delete operations",
              "BST validation & kth smallest element",
              "Balanced BST concepts & rotations overview",
              "Min-heap & max-heap representation",
              "Heapify, push/pop & heap sort",
              "std::priority_queue & custom comparators",
              "std::map, set, unordered_map & unordered_set",
              "Choosing STL container by complexity",
            ],
            video.csDsa,
            "BSTs, heaps and STL associative containers decide lookup, priority and scheduling performance.",
            "Implement BST and heap operations and select the right STL container by complexity.",
          ),
          assignmentItem(
            "Assignment 08: Binary Tree Traversals, BST Operations & Priority Queue/Heap Problem Set",
            "Solve tree traversal, height/diameter, BST insert/delete/validate and heap/priority-queue problems. Include iterative and recursive variants and a container-selection cheat sheet.",
            ["Tree traversal correctness", "BST invariant and operation correctness", "Heap/priority queue implementation", "Complexity and STL selection reasoning"],
          ),
          quizItem("Milestone 03 Quiz: Introduction to Data Structures"),
          projectItem(
            "Project 02: Custom STL-Inspired Data Structures Library",
            "Build a reusable C++ library implementing a dynamic array, linked list, stack, queue, BST, heap and hash map with clean APIs, custom comparators, tests and complexity documentation. Submit source, README and test suite.",
            ["API design and modularity", "Correctness across core data structures", "Memory safety and edge-case handling", "Test coverage and complexity documentation"],
          ),
        ],
      },
      {
        title: "Introduction to Algorithms",
        mission: "Milestone 04 — Introduction to Algorithms (4 Weeks, 2 Assignments)",
        isCareerPrep: true,
        learningObjectives: [
          "Model graphs and apply BFS, DFS and shortest-path algorithms.",
          "Formulate dynamic programming states and solve optimization problems.",
        ],
        items: [
          classItem(
            "Week 01: Graph Representation & Traversal",
            [
              "Graph terminology, directed/undirected & weights",
              "Adjacency matrix vs adjacency list",
              "BFS traversal & shortest path in unweighted graphs",
              "DFS traversal & recursion/stack",
              "Connected components & island counting",
              "Grid traversal & 4-direction neighbors",
              "Topological sort & DAG basics",
              "Graph input modeling & complexity",
            ],
            video.csAlgo,
            "Graph traversal is the backbone of navigation, social networks, dependency scheduling and grid search.",
            "Represent graphs and implement BFS/DFS across adjacency lists and grids.",
          ),
          assignmentItem(
            "Assignment 09: Grid & Graph Traversal Lab — BFS/DFS & Connected Components",
            "Implement BFS and DFS over adjacency lists and 2D grids, count connected components/islands, compute unweighted shortest paths and output a topological order for a DAG. Submit source, visual traces and complexity notes.",
            ["BFS/DFS correctness on graphs and grids", "Connected components and shortest-path output", "Topological sort and cycle-aware handling", "Complexity analysis and trace evidence"],
          ),
          classItem(
            "Week 02: Cycle Detection & Dijkstra",
            [
              "Cycle detection in undirected graphs",
              "Cycle detection in directed graphs",
              "Bipartite checking & coloring",
              "Dijkstra algorithm with priority queue",
              "Shortest path reconstruction & parent pointers",
              "Weighted graph edge cases & non-negative weights",
              "0-1 BFS and multi-source BFS",
              "Complexity analysis of shortest-path variants",
            ],
            video.csAlgo,
            "Cycle detection prevents infinite loops and invalid plans; Dijkstra solves weighted shortest paths at scale.",
            "Detect graph cycles and compute weighted shortest paths using Dijkstra with a priority queue.",
          ),
          classItem(
            "Week 03: Bellman-Ford, Floyd-Warshall Algorithm & DSU",
            [
              "Bellman-Ford relaxation & negative cycles",
              "Floyd-Warshall all-pairs shortest paths",
              "Path reconstruction in Floyd-Warshall",
              "Disjoint Set Union find & union by rank",
              "Path compression & amortized complexity",
              "Kruskal MST using DSU",
              "Detecting cycles with DSU",
              "Choosing shortest path algorithm by constraints",
            ],
            video.csAlgo,
            "Bellman-Ford, Floyd-Warshall and DSU cover negative edges, all-pairs paths and connectivity audits.",
            "Apply Bellman-Ford, Floyd-Warshall and DSU to weighted graph and cycle problems.",
          ),
          assignmentItem(
            "Assignment 10: Weighted Shortest Path — Dijkstra, Bellman-Ford, Floyd-Warshall & DSU Cycle Auditor",
            "Build a weighted graph solver supporting Dijkstra, Bellman-Ford with negative-cycle detection, Floyd-Warshall all-pairs distances and DSU cycle auditing. Compare outputs across algorithms on shared test graphs.",
            ["Dijkstra and Bellman-Ford correctness", "Floyd-Warshall and path reconstruction", "DSU operations and cycle auditing", "Cross-algorithm test comparison and complexity notes"],
          ),
          classItem(
            "Week 04: Dynamic Programming, 0-1 Knapsack",
            [
              "DP intuition: overlapping subproblems & optimal substructure",
              "Memoization vs tabulation",
              "1D DP: climbing stairs, house robber & coin change",
              "0-1 Knapsack state & transition",
              "Space optimization in knapsack",
              "Subset sum & partition problems",
              "Sequence DP: LIS introduction",
              "DP debugging: state definition & base cases",
            ],
            video.csAlgo,
            "Dynamic programming turns exponential search into polynomial optimization for resource allocation problems.",
            "Formulate DP states and solve 0-1 knapsack and foundational optimization problems.",
          ),
          quizItem("Milestone 04 Quiz: Introduction to Algorithms"),
          capstoneItem(
            "Final Capstone: Graph Navigation & DP Resource Optimization Engine",
            "Build an integrated graph navigation and DP resource optimization engine combining graph traversal, Dijkstra/Bellman-Ford shortest paths, DSU connectivity checks and knapsack/subset DP optimization. Include visual traces, complexity analysis, tests and a README. Submit source code and demo evidence.",
            ["Graph modeling and traversal correctness", "Shortest-path and DSU correctness", "DP state formulation and optimization accuracy", "Testing, visualization and documentation quality", "End-to-end integration and demo"],
          ),
          mockItem(
            "Professor Tou Live Technical Coding Interview",
            "Complete a live technical coding interview with Professor Tou: explain complexity trade-offs, solve an unseen graph or DP problem, trace your code, test edge cases and defend your capstone architecture.",
          ),
        ],
      },
      {
        title: "Bonus Week — Advanced Algorithms",
        mission: "Bonus Week — Advanced Algorithms",
        learningObjectives: [
          "Extend core DSA patterns to advanced knapsack, sorting, LCS and MST problems.",
        ],
        items: [
          classItem(
            "Bonus Week: Knapsack Variation, Merge Sort, LCS, MST",
            [
              "Unbounded & bounded knapsack variations",
              "Merge sort divide & conquer",
              "Merge sort complexity & inversion counting",
              "Longest Common Subsequence (LCS) DP",
              "LCS space optimization & reconstruction",
              "Minimum Spanning Tree concepts",
              "Kruskal & Prim MST implementations",
              "Selecting advanced patterns in interviews",
            ],
            video.csBonus,
            "Bonus advanced patterns appear frequently in coding interviews, competitive programming and real optimization systems.",
            "Recognize and implement knapsack variants, merge sort, LCS and MST algorithms.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-N8N-201",
    slug: "ai-agent-automation-n8n",
    category: "Science",
    title: "AI Agent & Automation Engineering Bootcamp with n8n",
    summary: "Build production AI agents and n8n automation systems: LLMs, APIs, tool calling, RAG, MCP, multi-agent orchestration, voice agents, deployment, security, evals, and an AI customer support capstone.",
    language: "English",
    totalHours: 48,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["monaco", "excalidraw"],
    missions: [
      { title: "Mission 01: AI & Automation Foundations", trackKey: "shared" },
      { title: "Mission 02: Agents, RAG & Orchestration", trackKey: "shared" },
      { title: "Mission 03: Business Automation, Production & Career", trackKey: "shared" },
    ],
    modules: [
      {
        title: "AI Foundations & Automation Mindset",
        mission: "Mission 01: AI & Automation Foundations",
        learningObjectives: [
          "Understand LLM capabilities, failure modes and structured prompting.",
          "Build and debug deterministic n8n workflows before adding autonomy.",
        ],
        items: [
          classItem(
            "Class 01: LLMs, Capabilities & Failure Modes",
            [
              "How large language models predict tokens and follow instructions",
              "Context windows, temperature, top-p & sampling controls",
              "Reasoning vs. retrieval vs. tool use capabilities",
              "Hallucination, stale knowledge & overconfidence failure modes",
              "Prompt injection, data leakage & safe input boundaries",
              "Token cost, latency & model selection trade-offs",
              "Multimodal inputs, structured outputs & streaming responses",
              "When to use LLMs vs. deterministic automation rules",
            ],
            video.n8nFoundations,
            "Teams deploy LLM features without understanding context limits or failure modes and ship brittle, expensive agents.",
            "Choose the right model and prompting strategy while anticipating hallucinations, latency and cost.",
          ),
          classItem(
            "Class 02: Prompt Engineering & Structured Outputs",
            [
              "System, developer & user message hierarchy",
              "Instruction decomposition & task framing",
              "Few-shot examples & output contracts",
              "JSON Schema & function-calling structured outputs",
              "Chain-of-thought vs. concise reasoning patterns",
              "Prompt templates, variables & versioning",
              "Evaluation rubrics & prompt regression testing",
              "Guardrails for tone, safety & refusal behavior",
            ],
            video.n8nFoundations,
            "Reliable automation depends on validated structured outputs instead of brittle free-text parsing.",
            "Design versioned prompts that return schema-validated JSON for downstream automation.",
          ),
          assignmentItem(
            "Assignment 01: Prompt & Structured Output Lab",
            "Design a versioned prompt that turns messy customer requests into validated JSON matching a strict schema. Include edge-case tests, failure handling and an evaluation note. Submit your prompt files, sample inputs/outputs and reflection.",
            ["Instruction clarity and schema compliance", "Edge-case and failure handling", "Evaluation evidence and iteration notes"],
          ),
          classItem(
            "Class 03: Workflows vs. AI Agents",
            [
              "Deterministic workflows vs. autonomous agent loops",
              "When fixed n8n flows beat LLM autonomy",
              "Planner-executor & router patterns",
              "Tool boundaries, permissions & human-in-the-loop checkpoints",
              "State, memory & loop termination conditions",
              "Cost, latency & reliability trade-offs of agentic designs",
              "Failure recovery, retries & escalation routing",
              "Choosing the simplest architecture that solves the task",
            ],
            video.n8nFoundations,
            "The most reliable automation often combines deterministic n8n branches with narrowly scoped LLM steps.",
            "Select and diagram the right mix of workflow logic and agent autonomy.",
          ),
          classItem(
            "Class 04: n8n Core Mechanics & Debugging",
            [
              "Nodes, triggers, connections & execution flow",
              "Expressions, data mapping & pinned test data",
              "Credentials, environments & workflow settings",
              "Sub-workflows, error workflows & reusable components",
              "Execution history, manual runs & step-by-step debugging",
              "Webhook vs. schedule vs. manual triggers",
              "Data structure inspection with item pairing",
              "Workflow naming, versioning & directory organization",
            ],
            video.n8nFoundations,
            "n8n workflows fail at data-shape boundaries; skilled builders inspect items and debug with pinned data.",
            "Build, run and debug multi-node n8n workflows with clean data mapping.",
          ),
          quizItem("Module 01 Quiz: AI Foundations & Automation Mindset"),
        ],
      },
      {
        title: "Data Contracts, APIs & Reliable Orchestration",
        mission: "Mission 01: AI & Automation Foundations",
        learningObjectives: [
          "Design data contracts and reliable API/webhook integrations.",
          "Control batching, scheduling, state and failure recovery in n8n.",
        ],
        items: [
          classItem(
            "Class 05: JSON, Data Transformation & Routing",
            [
              "JSON objects, arrays, nesting & schema validation",
              "n8n item structure, arrays & binary data",
              "Set, Code & Item Lists transformations",
              "Mapping fields, renaming keys & type coercion",
              "Filtering, splitting, merging & deduplication",
              "IF, Switch & router nodes for branching",
              "Aggregate & summarize patterns for downstream steps",
              "Data contract checks before external calls",
            ],
            video.n8nOrchestration,
            "Most workflow bugs come from mismatched JSON shapes between services.",
            "Transform, validate and route structured data cleanly across n8n nodes.",
          ),
          classItem(
            "Class 06: HTTP, REST APIs & Webhooks",
            [
              "HTTP methods, status codes & headers",
              "REST resources, pagination & rate limits",
              "Authentication: API keys, OAuth2 & bearer tokens",
              "n8n HTTP Request node configuration",
              "Incoming webhooks, payload validation & responses",
              "Idempotency keys & duplicate request protection",
              "Retries, timeouts & error response handling",
              "API documentation reading & Postman-style testing",
            ],
            video.n8nOrchestration,
            "Automation systems integrate CRMs, sheets, email and AI APIs through clean HTTP contracts.",
            "Call and expose authenticated REST APIs and webhooks safely from n8n.",
          ),
          assignmentItem(
            "Assignment 02: API & Webhook Data Pipeline Lab",
            "Build a workflow that receives a webhook payload, validates and transforms the data, calls an external REST API with authentication and pagination, and returns a clean structured response. Submit workflow JSON, sample payloads and error-path notes.",
            ["Payload validation and transformation", "Authenticated API and pagination handling", "Idempotency and error-path coverage"],
          ),
          classItem(
            "Class 07: Batching, Scheduling & State Control",
            [
              "Cron & interval scheduling in n8n",
              "Batch sizes, rate limits & queue-friendly loops",
              "Split In Batches & Loop Over Items patterns",
              "Wait nodes, polling & async job completion",
              "Workflow static data & external state stores",
              "Cursor, checkpoint & resume strategies",
              "Duplicate prevention across scheduled runs",
              "Backfills, replays & operational runbooks",
            ],
            video.n8nOrchestration,
            "Production jobs must survive rate limits, restarts and large datasets without duplicating work.",
            "Design scheduled and batched workflows with explicit state and safe replay behavior.",
          ),
          classItem(
            "Class 08: Error Handling, Retries & Human Gates",
            [
              "Error Trigger workflows & failure notifications",
              "Retries with backoff & max-attempt policies",
              "Continue-on-fail vs. stop-on-error design",
              "Validation gates before side effects",
              "Human approval steps with email/Slack/forms",
              "Dead-letter queues & failed-run triage",
              "Rollback, compensation & manual repair paths",
              "Structured error logs with context",
            ],
            video.n8nOrchestration,
            "Reliable automation assumes failures will happen and routes exceptions to humans or safe retry paths.",
            "Harden n8n workflows with retries, alerting and approval gates.",
          ),
          quizItem("Module 02 Quiz: Data Contracts, APIs & Reliable Orchestration"),
          projectItem(
            "Project 01: Research & Task Automation System",
            "Build an n8n automation that accepts a research or task request, gathers data from at least two sources, validates structured outputs and delivers a formatted result with run status and error notifications. Submit workflow JSON, architecture diagram and demo evidence.",
            ["Workflow architecture and data contracts", "Reliable API and error handling", "Usable output and documentation", "Demo evidence and assumptions"],
          ),
        ],
      },
      {
        title: "Single-Agent Engineering & Tool Use",
        mission: "Mission 02: Agents, RAG & Orchestration",
        learningObjectives: [
          "Engineer single-agent loops with validated tool calls.",
          "Manage memory, integrations and agent testing in production.",
        ],
        items: [
          classItem(
            "Class 09: Agent Architecture & Execution Loops",
            [
              "Agent loop: observe, plan, act & reflect",
              "ReAct & plan-and-execute patterns",
              "System prompt, goals & constraint design",
              "Tool selection & short-term state",
              "Loop limits, timeouts & cost ceilings",
              "Deterministic guardrails around LLM decisions",
              "Agent vs. workflow handoffs",
              "Tracing steps for debugging agent behavior",
            ],
            video.n8nAgents,
            "Agents are loops with tools; unbounded loops or vague goals waste tokens and cause unpredictable behavior.",
            "Design a bounded, observable single-agent execution loop.",
          ),
          classItem(
            "Class 10: Tool Calling, Schemas & Validation",
            [
              "Tool/function calling lifecycle & JSON schemas",
              "Defining strict input/output contracts per tool",
              "Argument validation & repair strategies",
              "Read-only vs. write tools & permission boundaries",
              "Idempotent tool execution & confirmation steps",
              "Parallel vs. sequential tool calls",
              "Tool error messages that help the model recover",
              "Testing tools with mocked and live responses",
            ],
            video.n8nAgents,
            "Tool schemas are the agent's API; weak validation leads to wrong actions and corrupt data.",
            "Build validated tools an agent can call reliably inside n8n and code nodes.",
          ),
          assignmentItem(
            "Assignment 03: Tool-Calling Agent Lab",
            "Create a single agent with at least three validated tools (one read-only, one write/side-effect, one external API) including schemas, error handling and an audit log. Submit workflow/code, tool schema docs and a recorded or written test log.",
            ["Tool schema quality and validation", "Safe side-effect handling and permissions", "Error recovery and test coverage", "Traceability and documentation"],
          ),
          classItem(
            "Class 11: Memory & Context Window Management",
            [
              "Short-term conversation vs. long-term memory",
              "Context window budgeting & truncation strategies",
              "Summarization & rolling memory windows",
              "Vector memory vs. structured profile memory",
              "Session IDs, user scoping & privacy boundaries",
              "Retrieval of relevant history without noise",
              "Memory write rules & deduplication",
              "Resetting, correcting & expiring memory",
            ],
            video.n8nAgents,
            "Memory improves personalization only when it is scoped, retrievable and bounded.",
            "Implement scoped memory that fits context limits and improves agent continuity.",
          ),
          classItem(
            "Class 12: Production Integrations & Agent Testing",
            [
              "Integrating email, Slack, CRM, sheets & databases",
              "n8n AI Agent node vs. custom orchestration",
              "Structured output parsing & fallback handling",
              "Prompt/tool regression test suites",
              "Mock tools, fixtures & deterministic test runs",
              "Tracing multi-step agent executions",
              "Rate limits, timeouts & graceful degradation",
              "Release checklists for agent changes",
            ],
            video.n8nAgents,
            "Agents only reach production when integrations, tests and failure paths are predictable.",
            "Connect agents to real business systems and test them before release.",
          ),
          quizItem("Module 03 Quiz: Single-Agent Engineering & Tool Use"),
          projectItem(
            "Project 02: Personal Assistant with Multiple Tools & Memory",
            "Build a personal assistant agent with at least three tools, scoped memory, structured responses and safe confirmation for write actions. Submit workflow JSON, tool schemas, architecture notes and a demo transcript.",
            ["Agent loop and tool orchestration", "Memory design and context management", "Safety and confirmation for side effects", "Testing and demo quality"],
          ),
        ],
      },
      {
        title: "RAG, MCP & Multi-Agent Systems",
        mission: "Mission 02: Agents, RAG & Orchestration",
        learningObjectives: [
          "Build grounded RAG pipelines with retrieval evaluation.",
          "Connect tools through MCP and coordinate multi-agent systems.",
        ],
        items: [
          classItem(
            "Class 13: Document Ingestion, Chunking & Vector Search",
            [
              "Document sources: PDFs, docs, web pages & databases",
              "Extraction, cleaning & metadata enrichment",
              "Chunking strategies: fixed, semantic & recursive",
              "Embeddings & vector similarity search",
              "Vector stores: pgvector, Qdrant, Pinecone & in-memory",
              "Hybrid search: keyword + vector + reranking",
              "Metadata filters & access controls",
              "Index refresh & document versioning",
            ],
            video.n8nRag,
            "RAG quality starts with clean ingestion, sensible chunks and searchable metadata.",
            "Ingest documents into a searchable vector index with clean metadata.",
          ),
          classItem(
            "Class 14: Ground-Truth RAG Pipelines & Retrieval Eval",
            [
              "Grounded answering with citations & source spans",
              "Retrieval recall, precision & context relevance",
              "Golden question-answer datasets",
              "Faithfulness vs. answer relevance metrics",
              "Retrieval failure analysis & chunk tuning",
              "Reranking & query rewriting strategies",
              "Hallucination detection & refusal thresholds",
              "Automated RAG evaluation pipelines",
            ],
            video.n8nRag,
            "RAG systems need measurable retrieval quality before users trust answers in production.",
            "Build and evaluate a grounded RAG pipeline with retrieval and faithfulness metrics.",
          ),
          assignmentItem(
            "Assignment 04: Grounded RAG & Retrieval Evaluation Lab",
            "Build a RAG workflow over a small document set with citations, metadata filters and an evaluation set of at least 10 questions. Report retrieval and faithfulness findings plus one improvement iteration. Submit workflow, dataset and evaluation summary.",
            ["Ingestion, chunking and retrieval quality", "Citation grounding and refusal behavior", "Evaluation dataset and metrics", "Documented iteration from findings"],
          ),
          classItem(
            "Class 15: Model Context Protocol (MCP)",
            [
              "MCP architecture: hosts, clients & servers",
              "Tools, resources & prompt primitives",
              "Transport options: stdio & HTTP/SSE",
              "Designing least-privilege MCP servers",
              "Connecting n8n agents to MCP tools",
              "Schema design & tool discoverability",
              "Authentication, sandboxing & rate limits",
              "Testing MCP servers & debugging protocol calls",
            ],
            video.n8nRag,
            "MCP standardizes how agents discover and call external tools across applications.",
            "Expose or consume tools through a secure MCP server.",
          ),
          classItem(
            "Class 16: Multi-Agent Systems & Orchestration",
            [
              "Supervisor, router & peer-to-peer agent topologies",
              "Task decomposition & handoff contracts",
              "Shared state vs. isolated agent context",
              "Specialist agents with bounded tools",
              "Conflict resolution, voting & escalation",
              "Cost and latency control across agents",
              "Observability for multi-agent traces",
              "When a single agent or workflow is simpler",
            ],
            video.n8nRag,
            "Multi-agent systems solve complex tasks only when roles, handoffs and failure paths are explicit.",
            "Design and orchestrate a multi-agent workflow with clear roles and guardrails.",
          ),
          quizItem("Module 04 Quiz: RAG, MCP & Multi-Agent Systems"),
          projectItem(
            "Project 03: RAG & MCP Multi-Agent Knowledge Orchestration System",
            "Build a multi-agent system that retrieves from a vector store, uses at least one MCP tool, cites sources and routes work across specialist agents with an evaluated golden dataset. Submit workflow/code, architecture diagram, MCP setup and evaluation report.",
            ["Multi-agent architecture and handoffs", "RAG grounding, citations and evaluation", "MCP tool integration and permissions", "Observability and failure handling"],
          ),
        ],
      },
      {
        title: "Business Automation & AI Applications",
        mission: "Mission 03: Business Automation, Production & Career",
        learningObjectives: [
          "Automate support, triage, sales and research operations.",
          "Design voice agents and quantify business automation ROI.",
        ],
        items: [
          classItem(
            "Class 17: Support, Triage & Sales Workflows",
            [
              "Ticket intake, classification & priority routing",
              "Knowledge-grounded support replies & escalation",
              "Sentiment, intent & urgency detection",
              "Lead qualification, enrichment & CRM sync",
              "Drafting outreach, follow-ups & summaries",
              "SLA timers, ownership & notification routing",
              "Human approval for refunds or sensitive actions",
              "Measuring deflection, response time & conversion",
            ],
            video.n8nBusiness,
            "Support and sales teams use AI triage to cut response time while keeping high-risk decisions human.",
            "Automate support triage and sales follow-up workflows with safe human handoffs.",
          ),
          classItem(
            "Class 18: Web Research, Extraction & Enrichment",
            [
              "Search APIs, sitemaps & RSS ingestion",
              "Safe crawling, robots & rate-limit respect",
              "HTML parsing, readability extraction & cleanup",
              "LLM extraction into strict schemas",
              "Entity resolution & deduplication",
              "Enrichment from CRM, news & public sources",
              "Source citation, confidence scoring & review",
              "Scheduled monitoring & change detection",
            ],
            video.n8nBusiness,
            "Research automation turns unstructured web content into structured, verifiable business records.",
            "Build a research and extraction pipeline with grounded citations and enrichment.",
          ),
          assignmentItem(
            "Assignment 05: Business Workflow Automation Lab",
            "Automate a realistic support, triage or lead-enrichment workflow end-to-end with input validation, LLM classification/extraction, CRM or sheet updates, escalation rules and a metrics summary. Submit workflow JSON, sample records and a short before/after process map.",
            ["End-to-end process design", "Classification/extraction accuracy and validation", "Escalation and human-in-the-loop safety", "Metrics and operational documentation"],
          ),
          classItem(
            "Class 19: Voice & Real-Time Communication Agents",
            [
              "Speech-to-text, text-to-speech & streaming audio",
              "Voice agent turn-taking, barge-in & latency budgets",
              "Real-time vs. batch voice workflows",
              "Tool calls during live conversations",
              "Call transcripts, summaries & CRM logging",
              "Consent, recording policy & PII handling",
              "Fallback to human agents & escalation",
              "Testing voice flows with scripted scenarios",
            ],
            video.n8nBusiness,
            "Voice agents must respond in real time while staying grounded and compliant on every call.",
            "Design a real-time voice agent flow with latency, safety and escalation controls.",
          ),
          classItem(
            "Class 20: End-to-End Business Automation & ROI",
            [
              "Process mapping & opportunity selection",
              "Baseline time, cost & error-rate measurement",
              "Automation architecture across teams and tools",
              "ROI modeling: hours saved, cost per run & payback",
              "Change management, SOPs & operator training",
              "Pilot design, success metrics & rollout plan",
              "Vendor, model & infrastructure cost trade-offs",
              "Risk register, compliance & business continuity",
            ],
            video.n8nBusiness,
            "Business automation succeeds when ROI, ownership and operating procedures are explicit.",
            "Quantify automation ROI and plan a safe production rollout.",
          ),
          quizItem("Module 05 Quiz: Business Automation & AI Applications"),
          projectItem(
            "Project 04: AI-Powered Business Operations Automation System",
            "Deliver an end-to-end business operations automation combining intake, AI classification/extraction, tool integrations, human approval, reporting and an ROI model. Submit architecture, workflow files, sample runs and an operations handover.",
            ["Process architecture and integration quality", "LLM reliability and human gates", "Reporting, monitoring and ROI analysis", "Handover documentation and demo"],
          ),
        ],
      },
      {
        title: "Deployment, Security, Evals & Career Finale",
        mission: "Mission 03: Business Automation, Production & Career",
        isCareerPrep: true,
        learningObjectives: [
          "Deploy n8n and AI services securely with observability and evals.",
          "Defend the capstone, assemble a portfolio and prepare for AI roles or research.",
        ],
        items: [
          classItem(
            "Class 21: Self-Hosting, Docker & Production Config",
            [
              "Docker Compose for n8n & vector stores",
              "VPS/Nginx/Caddy/SSL/volumes",
              "Secrets & API key rotation",
              "JSON backups & health checks",
              "Environment variables & production profiles",
              "Reverse proxy routing & HTTPS certificates",
              "Persistent storage & volume backup strategy",
              "Zero-downtime updates & rollback planning",
            ],
            video.n8nProduction,
            "Self-hosted n8n production deployments need reproducible containers, TLS, secrets hygiene and tested backups.",
            "Deploy a hardened, backed-up n8n stack with Docker Compose and a reverse proxy.",
          ),
          classItem(
            "Class 22: Security, Guardrails & Prompt Defense",
            [
              "Direct/indirect prompt injection",
              "Tool sandboxing & least-privilege scopes",
              "PII detection/redaction",
              "I/O guardrails",
              "Jailbreak & data exfiltration defenses",
              "Allowlisted tools & human approval gates",
              "Secrets isolation & credential scoping",
              "Audit logging, incident response & red-team tests",
            ],
            video.n8nProduction,
            "AI automation touches real customer data and internal tools, so guardrails and least privilege are essential.",
            "Threat-model an agent workflow and implement layered input, tool and output defenses.",
          ),
          classItem(
            "Class 23: Observability, Evals & Cost Optimization",
            [
              "Structured logging & latency tracing",
              "Golden eval datasets",
              "Automated hallucination & LLM-as-a-Judge pipelines",
              "Model tiering/routing",
              "Prompt caching & token budgets",
              "Cost-per-run & margin monitoring",
              "Regression gates before deployment",
              "Alerting, SLO dashboards & incident review",
            ],
            video.n8nProduction,
            "Without evals, tracing and cost controls, AI agents silently drift, degrade or burn budget.",
            "Instrument an AI workflow with traces, automated evals and cost-aware model routing.",
          ),
          quizItem("Module 06 Quiz: Deployment, Security, Evals & Career Finale"),
          capstoneItem(
            "Project 05: AI Customer Support Agent",
            "Build and deploy a production-ready AI customer support agent with knowledge-grounded RAG, tool integrations, ticket triage/escalation, guardrails, human handoff, observability, automated evals, cost controls and documentation. Submit repository/workflow files, live demo, architecture diagram and evaluation/cost report.",
            ["Production architecture and deployment", "RAG accuracy, citations and eval results", "Security, guardrails and escalation UX", "Observability, cost optimization and documentation", "Demo and architecture defense"],
          ),
          classItem(
            "Class 24: Capstone Demo, Portfolio & Career/Research Prep",
            [
              "Capstone architecture defense & trade-off walkthrough",
              "GitHub repository polish & workflow case studies",
              "Resume, LinkedIn & ATS keyword optimization",
              "Behavioral, system design & AI engineering interview prep",
              "Optional research track: literature review & evaluation design",
              "Optional study abroad track: portfolio, SOP & applications",
              "Mock interview practice with Professor Tou Live Voice",
              "30-day post-course roadmap & ongoing learning habits",
            ],
            video.n8nProduction,
            "Candidates who present clear architecture stories, measurable evals and polished case studies stand out in AI automation roles and research applications.",
            "Present the capstone, publish portfolio case studies and prepare for AI engineering interviews or research/study-abroad applications.",
          ),
          mockItem(
            "MOCK INTERVIEW: Professor Tou Live Voice",
            "Defend your AI Customer Support Agent capstone in a live mock interview with Professor Tou Live Voice: walk through architecture, data contracts, RAG evaluation, security guardrails, cost controls, incident handling and business ROI.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-FIN-101",
    slug: "financial-modelling",
    category: "Business",
    title: "Financial Modelling",
    summary: "A 3-module, 12-class finance bootcamp: from Excel and integrated 3-statement models to DCF, Bangladesh WACC, DSE comps, FP&A variance analysis, and an annual budget capstone.",
    language: "English",
    totalHours: 24,
    maxPlaybackSpeed: 2,
    enabledPlugins: [],
    missions: [
      { title: "Financial Modelling Bootcamp", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Foundations",
        mission: "Financial Modelling Bootcamp",
        learningObjectives: [
          "Build a disciplined Excel foundation for corporate finance and financial modelling.",
          "Map DSE financial statements into an integrated three-statement model.",
        ],
        items: [
          classItem(
            "Class 01: Financial Modelling & Excel for Finance",
            [
              "Financial modelling workflow & model architecture",
              "Excel shortcuts, navigation & formula discipline",
              "Named ranges, structured references & dynamic arrays",
              "Data validation, formatting & input/output conventions",
              "Lookup functions: XLOOKUP, INDEX/MATCH & CHOOSE",
              "Audit trails, formula checking & error handling",
              "Time-value-of-money functions: PV, FV, NPV, IRR & PMT",
              "Model documentation & version-control habits",
            ],
            video.finance,
            "Every corporate finance decision starts with a clean, auditable Excel model that links assumptions to outputs.",
            "Build a structured, formula-driven financial model from scratch using professional Excel conventions.",
          ),
          classItem(
            "Class 02: DSE Financial Statement Mapping & Accounting Foundations",
            [
              "Reading annual reports & DSE disclosures",
              "Income statement, balance sheet & cash flow linkages",
              "Revenue recognition & expense classification",
              "Working capital, fixed assets & depreciation schedules",
              "Debt, leases & equity roll-forwards",
              "Mapping DSE line items to a standard model taxonomy",
              "Historical normalization & ratio sanity checks",
              "Common accounting adjustments for modelling",
            ],
            video.finance,
            "Analysts must translate raw DSE annual reports into a consistent taxonomy before any forecast or valuation is credible.",
            "Normalize a DSE-listed company's historical statements into a clean, model-ready structure.",
          ),
          classItem(
            "Class 03: Building an Integrated 3-Statement Model",
            [
              "Model driver design & forecast assumptions",
              "Revenue build, cost structure & operating schedules",
              "PP&E, depreciation & capex schedule",
              "Debt schedule, interest & circularity handling",
              "Working capital & cash flow statement construction",
              "Balance sheet balancing & check cells",
              "Error checks, integrity flags & scenario toggles",
              "Formatting a model for review and presentation",
            ],
            video.finance,
            "Banking, NBFI and corporate finance teams rely on a balanced 3-statement model as the single source of truth for forecasts.",
            "Construct a fully linked income statement, balance sheet and cash flow model with integrity checks.",
          ),
          classItem(
            "Class 04: Scenario Analysis, Sensitivity & Model Integrity Audits",
            [
              "Base, upside & downside scenario architecture",
              "CHOOSE / INDEX scenario switches without hard-coding",
              "Data tables & two-way sensitivity analysis",
              "Break-even, margin & liquidity stress tests",
              "Circular reference settings & iterative calculation",
              "Model audit checklist & common spreadsheet errors",
              "Spreadsheet risk controls & change tracking",
              "Presenting model assumptions and limitations",
            ],
            video.finance,
            "Investors stress-test assumptions before committing capital and expect models to remain transparent under multiple scenarios.",
            "Add flexible scenarios, sensitivity tables and an audit trail that survives a finance review.",
          ),
          assignmentItem(
            "DSE Statement Mapper",
            "Select a DSE-listed company's latest annual report, map its consolidated income statement, balance sheet and cash flow items into a standardized financial model taxonomy, and document normalization adjustments. Submit a Drive or GitHub link with your workbook and assumptions note.",
            ["Statement mapping completeness", "Normalization and classification accuracy", "Audit trail and documentation"],
          ),
          quizItem("Module 1 Quiz: Foundations"),
          projectItem(
            "Integrated 3-Statement Model",
            "Build a dynamic integrated 3-statement model for a DSE-listed company with historicals, driver-based forecasts, supporting schedules, check cells and scenario toggles. Submit the workbook link and a short model guide.",
            ["Three-statement linkage and balancing", "Driver and schedule logic", "Integrity checks and scenario controls", "Model presentation and review readiness"],
          ),
        ],
      },
      {
        title: "Valuation",
        mission: "Financial Modelling Bootcamp",
        learningObjectives: [
          "Build an unlevered DCF and a Bangladesh-specific WACC.",
          "Triangulate DSE comparable multiples into a football field valuation.",
        ],
        items: [
          classItem(
            "Class 05: DCF Foundations & Free Cash Flow Forecasting",
            [
              "Valuation principles & enterprise vs equity value",
              "FCFF vs FCFE and when to use each",
              "Revenue, EBIT, NOPAT & reinvestment drivers",
              "Tax shield, depreciation & change in working capital",
              "Terminal value: Gordon growth vs exit multiple",
              "Discounting conventions: mid-year vs year-end",
              "Building an unlevered DCF in Excel",
              "Valuation bridge from enterprise value to share price",
            ],
            video.valuation,
            "DCF remains the core intrinsic valuation method used by investment banks, corporate development teams and investors.",
            "Build a defensible unlevered DCF with explicit FCFF drivers and a clean valuation bridge.",
          ),
          classItem(
            "Class 06: Bangladesh (BD) WACC & Cost of Capital Modelling",
            [
              "Risk-free rate selection for Bangladesh government securities",
              "Equity risk premium & country risk premium",
              "Beta estimation: comparables, unlevering & relevering",
              "Cost of equity using CAPM for DSE-listed companies",
              "Cost of debt, interest rates & tax shield in Bangladesh",
              "Capital structure weights: book vs market value",
              "WACC sensitivity & sanity checks",
              "Discount rate selection across sectors and currencies",
            ],
            video.valuation,
            "A WACC built for Bangladesh's rates, country risk and DSE capital structures changes valuation conclusions materially.",
            "Construct and defend a Bangladesh-specific WACC with transparent source assumptions.",
          ),
          classItem(
            "Class 07: DSE Comparable Companies & Market Multiples",
            [
              "Selecting DSE peer sets by sector & business model",
              "EV/EBITDA, EV/EBIT, P/E, P/B & EV/Sales multiples",
              "Normalizing earnings, EBITDA & one-off items",
              "Enterprise value bridges: debt, cash, minorities & leases",
              "Spreadsheet comps tables & ranking logic",
              "Growth, margin & risk adjustments",
              "Applying multiples to target financials",
              "Interpreting multiples in frontier-market contexts",
            ],
            video.valuation,
            "Market multiples provide a reality check on DCF outputs and are the language of public-market valuation discussions.",
            "Build a normalized DSE peer comps table and apply market multiples to a target company.",
          ),
          classItem(
            "Class 08: Football Field Valuation & Investment Memo Deck",
            [
              "Triangulating DCF, comps & precedent transactions",
              "Building a football field valuation chart",
              "Weighting valuation methods & explaining ranges",
              "Investment thesis, catalysts & key risks",
              "Valuation sensitivity & scenario summary",
              "Designing a concise valuation deck",
              "Presenting assumptions to investment committees",
              "Common valuation pitfalls & review questions",
            ],
            video.valuation,
            "Decision-makers want one chart that shows the valuation range across methods and the risks behind it.",
            "Synthesize DCF and comps into a football field valuation and a concise investment recommendation deck.",
          ),
          assignmentItem(
            "DCF & BD WACC Model",
            "Build an unlevered DCF model with a Bangladesh-specific WACC build-up, FCFF forecasts, terminal value, sensitivity tables and an enterprise-to-equity value bridge. Submit your model and assumptions summary.",
            ["FCFF and terminal value logic", "Bangladesh WACC assumptions and sources", "Sensitivity analysis and value bridge"],
          ),
          quizItem("Module 2 Quiz: Valuation"),
          projectItem(
            "DSE Comps & Football Field Deck",
            "Construct a DSE comparable companies table and a football field valuation chart combining DCF, trading comps and scenario ranges. Submit the working Excel file plus a concise valuation deck.",
            ["Peer selection and multiple calculations", "Football field valuation construction", "Investment narrative and risk discussion"],
          ),
        ],
      },
      {
        title: "FP&A",
        mission: "Financial Modelling Bootcamp",
        learningObjectives: [
          "Run variance analysis, capex feasibility and annual budgeting in Excel.",
          "Deliver an annual budget capstone and defend it in a mock finance interview.",
        ],
        items: [
          classItem(
            "Class 09: FP&A Planning, Budgeting & Variance Analysis",
            [
              "Annual operating plan & budget calendar",
              "Driver-based revenue and cost budgeting",
              "Headcount, opex & department cost planning",
              "Monthly variance analysis: price, volume & mix",
              "Budget vs actual & forecast vs actual bridges",
              "Rolling forecasts & reforecasting cadence",
              "KPI dashboards for management reporting",
              "Variance commentary & action-oriented reporting",
            ],
            video.fpna,
            "FP&A teams explain why results differ from plan and turn variance analysis into concrete management actions.",
            "Build a driver-based budget model and explain monthly variances with clear bridges and commentary.",
          ),
          classItem(
            "Class 10: Capex Feasibility & Project Financial Evaluation",
            [
              "Capex business case & cash flow forecasting",
              "NPV, IRR, payback & profitability index",
              "Incremental cash flows & sunk-cost discipline",
              "Tax, depreciation & terminal salvage value",
              "Financing vs operating lease evaluation",
              "Project risk, discount-rate selection & sensitivity",
              "Feasibility memo & investment recommendation",
              "Post-investment review & capex tracking",
            ],
            video.fpna,
            "Companies approve capital projects with NPV, IRR and scenario analysis before committing cash.",
            "Evaluate a capex project end-to-end and write an evidence-based investment recommendation.",
          ),
          classItem(
            "Class 11: Annual Budget Consolidation & Management Reporting",
            [
              "Consolidating departmental budgets into the master plan",
              "Three-statement budget model integration",
              "Balance sheet, cash flow & funding requirement forecasts",
              "Scenario planning for revenue and cost shocks",
              "Board pack & management commentary structure",
              "Budget controls, approvals & variance thresholds",
              "Excel consolidation techniques & template governance",
              "Presenting numbers clearly to decision-makers",
            ],
            video.fpna,
            "Annual budget consolidation links departmental plans with funding, cash flow and board-level reporting.",
            "Consolidate departmental budgets into an integrated annual plan and prepare management reporting.",
          ),
          classItem(
            "Class 12: FP&A Annual Cycle & Capstone",
            [
              "End-to-end FP&A annual cycle walkthrough",
              "Budget-to-actual close & management review",
              "Capstone scope, assumptions & model architecture",
              "Integrating 3-statement, DCF & FP&A outputs",
              "Building an executive summary dashboard",
              "Quality assurance & model audit checklist",
              "Capstone presentation & defense preparation",
              "Career pathways in corporate finance & FP&A",
            ],
            video.fpna,
            "The annual FP&A cycle connects planning, forecasting, reporting and capital allocation into one operating rhythm.",
            "Complete the capstone and present a fully integrated annual budget and investment recommendation.",
          ),
          assignmentItem(
            "FP&A Variance & Capex Pack",
            "Create an FP&A variance analysis pack with price/volume/mix bridges plus a capex feasibility model using NPV, IRR, payback and sensitivity analysis. Submit the workbook and a one-page recommendation.",
            ["Variance decomposition accuracy", "Capex cash flow and return metrics", "Management-ready recommendation"],
          ),
          quizItem("Module 3 Quiz: FP&A"),
          capstoneItem(
            "Final Annual Budget Capstone",
            "Build a complete annual budget capstone for a company: integrated budgeted 3-statement model, departmental consolidation, scenario analysis, KPI dashboard and investment recommendation. Submit the model and executive summary.",
            ["Integrated budget model architecture", "Scenario and sensitivity rigor", "Executive dashboard and recommendations", "Model audit and presentation readiness"],
          ),
          mockItem(
            "Mock Finance Interview",
            "Defend your capstone model and walk Professor Tou through 3-statement mechanics, WACC assumptions, valuation ranges, variance analysis and an investment recommendation in a live mock finance interview.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-DA-101",
    slug: "full-stack-data-analytics-bootcamp",
    category: "Business",
    title: "Full Stack Data Analytics Bootcamp",
    summary: "From Excel and BI dashboards to SQL, Python EDA, and a multi-tool analytics capstone.",
    language: "English",
    totalHours: 48,
    maxPlaybackSpeed: 2,
    enabledPlugins: [],
    missions: [
      { title: "Mission 01: Spreadsheet & BI Foundations", trackKey: "shared" },
      { title: "Mission 02: SQL & Data Modeling", trackKey: "shared" },
      { title: "Mission 03: Python Analytics & Capstone", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Excel & Statistical Analysis",
        mission: "Mission 01: Spreadsheet & BI Foundations",
        learningObjectives: ["Build formula-driven models", "Summarize datasets with pivot tables"],
        items: [
          classItem(
            "Class 01: Excel Formulas, Pivot Tables & Statistical Summaries",
            ["Lookup functions", "Absolute vs relative references", "Pivot tables", "Slicers", "Descriptive statistics", "Conditional aggregation", "Data validation"],
            video.dataLecture,
            "Analysts turn messy operational spreadsheets into decision-ready summaries every week.",
          ),
          classItem(
            "Class 02: Excel Data Cleaning & Scenario Modeling",
            ["Power Query basics", "Duplicate handling", "Date and text parsing", "Scenario tables", "Goal seek", "Forecast sheets"],
            video.dataLecture,
            "Clean source tables prevent silent errors before dashboards or models consume them.",
          ),
          assignmentItem(
            "Build a Sales Summary Workbook",
            "Create a cleaned sales workbook with formulas, a pivot summary, and a scenario tab. Submit a GitHub or Drive link with a short explanation of assumptions.",
            ["Clean source tables", "Formula and pivot accuracy", "Clear documentation of assumptions"],
          ),
          quizItem("Excel Analytics Checkpoint"),
        ],
      },
      {
        title: "Power BI & Tableau Dashboards",
        mission: "Mission 01: Spreadsheet & BI Foundations",
        learningObjectives: ["Model semantic layers", "Design executive-ready dashboards"],
        items: [
          classItem(
            "Class 03: Power BI Data Models & DAX Measures",
            ["Star schema modeling", "Relationships and cardinality", "DAX base measures", "Time intelligence", "Row-level security", "Performance analyzer"],
            video.dataLecture,
            "A clean semantic model lets one dashboard answer questions without fragile report-level formulas.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing Executive Dashboards",
            ["Audience questions", "Visual hierarchy", "KPI selection", "Color discipline", "Drill-through paths"],
            video.dataLecture,
            "Stakeholders trust dashboards that lead with the decision instead of every available chart.",
          ),
          assignmentItem(
            "Build an Interactive Retail Dashboard",
            "Publish a Power BI or Tableau dashboard with at least three KPIs, one slicer, and a drill-down view. Submit screenshots plus the file or share link.",
            ["KPI relevance", "Interactive filtering", "Visual clarity and layout"],
          ),
          quizItem("BI Dashboard Checkpoint"),
        ],
      },
      {
        title: "SQL & PostgreSQL Foundations",
        mission: "Mission 02: SQL & Data Modeling",
        learningObjectives: ["Write reliable analytical SQL", "Model normalized PostgreSQL schemas"],
        items: [
          classItem(
            "Class 04: SQL Joins, Aggregations & CTEs",
            ["INNER vs LEFT joins", "GROUP BY and HAVING", "Subqueries", "Common table expressions", "Set operations", "NULL semantics"],
            video.sqlRelating,
            "Most analytics questions start with joining event, customer, and product tables without double-counting.",
          ),
          classItem(
            "Class 05: PostgreSQL Window Functions & Query Performance",
            ["Window partitions", "Running totals", "Ranking functions", "Index selectivity", "EXPLAIN plans", "Query optimization"],
            video.sqlWriting,
            "Window functions and index awareness separate slow dashboard queries from production-grade SQL.",
          ),
          assignmentItem(
            "Write a Cohort Retention Query Pack",
            "Submit SQL queries that compute monthly active users, cohort retention, and a top-product ranking with window functions.",
            ["Correct joins and grain handling", "Window function usage", "Readable, reproducible SQL"],
          ),
          projectItem(
            "PostgreSQL Analytics Warehouse Project",
            "Design a small star-schema PostgreSQL warehouse with staging, fact, and dimension tables, then load sample CSV data and document the schema.",
            ["Schema normalization and grain", "Loading reproducibility", "Query documentation"],
          ),
          quizItem("SQL & PostgreSQL Checkpoint"),
        ],
      },
      {
        title: "Python EDA & Visualization",
        mission: "Mission 03: Python Analytics & Capstone",
        learningObjectives: ["Perform exploratory data analysis in Pandas", "Communicate findings with clear visuals"],
        items: [
          classItem(
            "Class 06: Python Pandas EDA Workflow",
            ["DataFrame inspection", "Missing-value analysis", "Type conversion", "GroupBy summaries", "Matplotlib and Seaborn", "Notebook storytelling"],
            video.python,
            "Python EDA validates assumptions before SQL or BI results are trusted by stakeholders.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: From Raw CSV to Validated Insight",
            ["Profiling data quality", "Hypothesis framing", "Outlier investigation", "Reproducible notebooks", "Insight-to-action mapping"],
            video.pythonAlt,
            "Analysts must distinguish a surprising chart from a validated business insight.",
          ),
          assignmentItem(
            "Complete an End-to-End EDA Notebook",
            "Analyze a public dataset in a notebook with cleaning steps, visual exploration, and a final written insight summary.",
            ["Data cleaning trail", "Visual selection", "Written insight quality"],
          ),
          quizItem("Python EDA Checkpoint"),
        ],
      },
      {
        title: "Career Prep & Final Capstone",
        mission: "Mission 03: Python Analytics & Capstone",
        isCareerPrep: true,
        learningObjectives: ["Assemble a portfolio-ready analytics capstone", "Present findings in a mock interview"],
        items: [
          instructionItem(
            "Portfolio, GitHub & ATS Resume Checklist",
            "Polish your GitHub profile, pin two analytics projects, and tailor a one-page ATS-friendly resume with measurable outcomes.",
          ),
          classItem(
            "Class 07: Communicating Insights to Stakeholders",
            ["Executive summaries", "Dashboard narratives", "Stakeholder trade-offs", "Data storytelling", "Recommendation writing", "Presentation delivery"],
            video.dataLecture,
            "Analysts who communicate decisions clearly get their work adopted faster.",
          ),
          capstoneItem(
            "Final Capstone: End-to-End Multi-Tool Analytics Project",
            "Solve a business analytics question end-to-end using Excel or a spreadsheet model, SQL in PostgreSQL, Python EDA, and a BI dashboard. Submit repository and demo links.",
            ["Question definition and data quality", "SQL and Python correctness", "Dashboard storytelling and recommendations"],
          ),
          mockItem(
            "Mock Analytics Case Interview",
            "Practice framing an ambiguous business analytics case with Professor Tou: define metrics, inspect data, explain trade-offs, and recommend actions.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-AIML-301",
    slug: "ai-machine-learning-engineering",
    category: "Science",
    title: "AI & Machine Learning Engineering",
    summary: "A dual-track program: production ML engineering for industry or research methodology and thesis defense.",
    language: "English",
    totalHours: 56,
    hasDualTrack: true,
    maxPlaybackSpeed: 2,
    enabledPlugins: [],
    missions: [
      { title: "Foundation Mission: ML Core", trackKey: "shared" },
      { title: "Track A: Industry AI Engineering", trackKey: "industry" },
      { title: "Track B: Academic Research & Thesis", trackKey: "thesis" },
      { title: "Bonus Electives: Generative AI Systems", trackKey: "bonus", isBonusReward: true },
    ],
    modules: [
      {
        title: "Python, Math & ML Foundations",
        mission: "Foundation Mission: ML Core",
        learningObjectives: ["Connect linear algebra and probability to ML objectives", "Build reproducible Python ML baselines"],
        items: [
          classItem(
            "Class 01: Linear Algebra, Probability & Optimization for ML",
            ["Vectors and matrices", "Gradients and optimization", "Probability distributions", "Conditional probability", "Loss functions", "Regularization"],
            video.ml,
            "Every model failure can be traced back to assumptions about features, loss, or optimization.",
          ),
          classItem(
            "Class 02: Python ML Pipelines with NumPy, Pandas & scikit-learn",
            ["Train-validation-test split", "Feature pipelines", "Metric selection", "Cross-validation", "Baseline models", "Reproducibility"],
            video.python,
            "A clean baseline pipeline makes later modeling experiments measurable instead of anecdotal.",
          ),
          assignmentItem(
            "Build a Reproducible ML Baseline",
            "Create a scikit-learn pipeline on a tabular dataset with a documented split strategy, baseline model, and validation metrics.",
            ["Data leakage prevention", "Reproducible pipeline", "Metric justification"],
          ),
          quizItem("ML Foundations Checkpoint"),
        ],
      },
      {
        title: "Classical Machine Learning",
        mission: "Foundation Mission: ML Core",
        learningObjectives: ["Select models by problem structure", "Diagnose underfitting and overfitting"],
        items: [
          classItem(
            "Class 03: Regression, Classification & Model Evaluation",
            ["Linear and logistic regression", "Tree ensembles", "Precision and recall", "ROC and PR curves", "Calibration", "Error analysis"],
            video.ml,
            "Teams choose metrics and thresholds based on business costs, not leaderboard defaults.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Bias-Variance, Leakage & Debugging Models",
            ["Bias-variance trade-offs", "Target leakage", "Distribution shift", "Feature importance pitfalls", "Ablation sanity checks"],
            video.ml,
            "Debugging a model starts with checking data leakage and evaluation integrity before tuning.",
          ),
          assignmentItem(
            "Train and Evaluate a Tabular ML Model",
            "Compare two classical models with cross-validation, produce an error analysis, and explain the selected metric.",
            ["Fair model comparison", "Error analysis depth", "Clear recommendation"],
          ),
          projectItem(
            "Foundation ML Benchmark Project",
            "Deliver a compact benchmark report with a reusable pipeline, baseline comparison, and failure examples.",
            ["Pipeline quality", "Benchmark rigor", "Documented failure modes"],
          ),
          quizItem("Classical ML Checkpoint"),
        ],
      },
      {
        title: "Production ML Engineering & MLOps",
        mission: "Track A: Industry AI Engineering",
        learningObjectives: ["Package models for reliable deployment", "Monitor production model behavior"],
        items: [
          classItem(
            "Class 04: Feature Stores, Training Pipelines & Model Registry",
            ["Feature pipelines", "Experiment tracking", "Model registry", "Data versioning", "Retraining triggers", "Reproducible artifacts"],
            video.ml,
            "Production ML needs versioned data, models, and evaluation evidence for every release.",
          ),
          classItem(
            "Class 05: Deploying Models with FastAPI, Docker & Monitoring",
            ["Model serving APIs", "Container packaging", "Latency budgets", "Drift monitoring", "Rollback strategy", "Logging and alerts"],
            video.pythonAlt,
            "A deployed model is a service with latency, reliability, and monitoring contracts.",
          ),
          assignmentItem(
            "Containerize and Deploy a Model API",
            "Package a trained model behind a FastAPI endpoint with Docker, health checks, and basic request logging.",
            ["Service contract", "Container reproducibility", "Health and observability"],
          ),
          quizItem("MLOps Checkpoint"),
          capstoneItem(
            "Industry Capstone: Production ML Service",
            "Ship a deployed ML service with training pipeline, model registry artifact, API, Docker image, and monitoring plan. Submit repository and live demo links.",
            ["End-to-end reproducibility", "Deployment and observability", "Documented trade-offs and risks"],
          ),
          mockItem(
            "Mock ML System Design Interview",
            "Walk through a production ML system design with Professor Tou: data ingestion, feature freshness, serving latency, monitoring, and rollback.",
          ),
        ],
      },
      {
        title: "Research Methods & Thesis Manuscript",
        mission: "Track B: Academic Research & Thesis",
        learningObjectives: ["Formulate a rigorous research question", "Write and defend a reproducible thesis manuscript"],
        items: [
          classItem(
            "Class 06: Research Problem Formulation & Literature Review",
            ["FINER criteria", "Systematic literature search", "Research gap mapping", "Citation management", "Baseline selection", "Reproducibility planning"],
            video.ml,
            "A precise research question and honest gap analysis prevent unfocused experiments.",
          ),
          classItem(
            "Class 07: Experimental Design, Ablation Studies & Reproducibility",
            ["Controlled variables", "Ablation design", "Statistical significance", "Error bars", "Artifact release", "Reproducible reporting"],
            video.python,
            "Reviewers trust claims backed by controlled baselines, ablations, and reproducible artifacts.",
          ),
          assignmentItem(
            "Write a FINER Research Proposal",
            "Submit a concise proposal with a FINER question, related work, dataset, baselines, metrics, and a reproducibility plan.",
            ["Question quality", "Literature grounding", "Feasible experimental plan"],
          ),
          quizItem("Research Methods Checkpoint"),
          capstoneItem(
            "Thesis Manuscript: Novel ML Contribution",
            "Submit a thesis manuscript with abstract, literature review, methodology, experiments, ablations, limitations, and reproducible artifact links.",
            ["Methodological rigor", "Experimental evidence and ablations", "Clarity and reproducibility"],
          ),
          mockItem(
            "Mock Thesis Defense (Viva)",
            "Defend your thesis choices with Professor Tou: research gap, methodology, baselines, threats to validity, and future work.",
          ),
        ],
      },
      {
        title: "Generative AI & Vectorless RAG Elective",
        mission: "Bonus Electives: Generative AI Systems",
        learningObjectives: ["Evaluate LLM application quality", "Design guardrails and fallback behavior"],
        items: [
          classItem(
            "Bonus Class: Retrieval, Evaluation & Guardrails for LLM Apps",
            ["Retrieval trade-offs", "Prompt and context evaluation", "Hallucination checks", "Guardrail design", "Latency and cost budgets", "Human review loops"],
            video.ml,
            "LLM products need measurable evaluation and guardrails before users trust them.",
          ),
          assignmentItem(
            "Ship a Small RAG Evaluation Harness",
            "Build a compact evaluation harness for a small retrieval-augmented app, including test questions, scoring, and failure analysis.",
            ["Evaluation coverage", "Failure analysis", "Practical guardrails"],
          ),
        ],
      },
    ],
  },
  {
    code: "PL-FSAI-201",
    slug: "next-level-full-stack-ai-engineering",
    category: "Science",
    title: "Next-Level Full-Stack & AI Engineering",
    summary: "Production TypeScript backends, databases, multi-tenancy, AI/RAG apps, deployment, and reward modules.",
    language: "English",
    totalHours: 60,
    maxPlaybackSpeed: 2.5,
    enabledPlugins: ["monaco"],
    missions: [
      { title: "Mission 01: TypeScript & Backend Engineering", trackKey: "shared" },
      { title: "Mission 02: Databases, Auth & Multi-Tenancy", trackKey: "shared" },
      { title: "Mission 03: Frontend, AI & RAG", trackKey: "shared" },
      { title: "Mission 04: Deployment & Capstone", trackKey: "shared" },
      { title: "Reward Modules: System Design, Testing & AWS", trackKey: "bonus", isBonusReward: true },
    ],
    modules: [
      {
        title: "TypeScript Architecture & Node APIs",
        mission: "Mission 01: TypeScript & Backend Engineering",
        learningObjectives: ["Design typed service boundaries", "Build resilient async Node services"],
        items: [
          classItem(
            "Class 01: TypeScript Architecture & Async Patterns",
            ["Strict TypeScript modeling", "Module boundaries", "Async concurrency", "Error handling", "Configuration validation", "Structured logging"],
            video.jsAlgorithms,
            "Typed contracts and predictable async handling prevent production regressions.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing Typed Service Boundaries",
            ["Domain boundaries", "Input validation", "Error shapes", "Dependency direction", "Test seams"],
            video.jsAlgorithms,
            "Clear service boundaries let features evolve without breaking every caller.",
          ),
          assignmentItem(
            "Mission-End Assignment: Build a Typed REST API",
            "Deliver a small typed REST API with validation, consistent errors, and tests for success and failure paths.",
            ["Type safety", "Validation and errors", "Test coverage"],
          ),
          quizItem("TypeScript Backend Checkpoint"),
        ],
      },
      {
        title: "Express APIs, Validation & Error Contracts",
        mission: "Mission 01: TypeScript & Backend Engineering",
        learningObjectives: ["Design predictable HTTP contracts", "Handle validation and failure modes"],
        items: [
          classItem(
            "Class 02: Express APIs, Validation & Error Contracts",
            ["Routing structure", "Middleware ordering", "Schema validation", "Error envelopes", "Rate limiting", "Pagination design"],
            video.jsAlgorithms,
            "Consistent API contracts reduce client complexity and make failures debuggable.",
          ),
          assignmentItem(
            "Mission-End Assignment: Harden a Public API",
            "Add validation, rate limiting, structured errors, and pagination to an existing Express API endpoint set.",
            ["Contract consistency", "Abuse protection", "Failure-path tests"],
          ),
          quizItem("API Design Checkpoint"),
        ],
      },
      {
        title: "PostgreSQL & Drizzle Data Layer",
        mission: "Mission 02: Databases, Auth & Multi-Tenancy",
        learningObjectives: ["Model relational schemas", "Tune queries and transactions"],
        items: [
          classItem(
            "Class 03: Relational Modeling & Drizzle Migrations",
            ["Normalization", "Foreign keys and constraints", "Drizzle schema", "Migrations", "Seed strategy", "Transactions"],
            video.sqlRelating,
            "Correct constraints and migrations protect data integrity as schemas evolve.",
          ),
          classItem(
            "Class 04: Transactions, Indexes & Query Tuning",
            ["Isolation levels", "Locking basics", "Composite indexes", "EXPLAIN plans", "N+1 detection", "Connection pooling"],
            video.sqlWriting,
            "Query and transaction design determine whether a SaaS stays fast under load.",
          ),
          projectItem(
            "Multi-Tenant SaaS Data Layer",
            "Design a tenant-isolated PostgreSQL schema with migrations, query helpers, and transactional workflows.",
            ["Tenant isolation", "Schema correctness", "Query performance notes"],
          ),
          quizItem("Data Layer Checkpoint"),
        ],
      },
      {
        title: "Auth, Sessions & Multi-Tenancy",
        mission: "Mission 02: Databases, Auth & Multi-Tenancy",
        learningObjectives: ["Implement OAuth sessions safely", "Enforce tenant isolation"],
        items: [
          classItem(
            "Class 05: Sessions, OAuth & Tenant Isolation",
            ["OAuth flows", "Session cookies", "Role checks", "Tenant scoping", "CSRF and origin checks", "Audit logging"],
            video.jsAlgorithms,
            "Auth bugs become authorization bugs unless tenant and role checks live at the boundary.",
          ),
          assignmentItem(
            "Mission-End Assignment: Add Multi-Tenant Auth",
            "Implement OAuth login, role-gated routes, and tenant-scoped queries with tests proving isolation.",
            ["Auth flow correctness", "Authorization checks", "Isolation tests"],
          ),
          quizItem("Auth & Tenancy Checkpoint"),
        ],
      },
      {
        title: "Next.js, Streaming UI & AI Integration",
        mission: "Mission 03: Frontend, AI & RAG",
        learningObjectives: ["Build streaming AI interfaces", "Design RAG and tool-calling pipelines"],
        items: [
          classItem(
            "Class 06: Next.js App Router & Streaming UI",
            ["Server components", "Route handlers", "Streaming responses", "Optimistic UI", "Cache invalidation", "Accessibility"],
            video.react,
            "Streaming interfaces make AI features feel responsive while preserving clear server boundaries.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Designing RAG Pipelines & Tool Calling",
            ["Chunking strategies", "Retrieval evaluation", "Tool schemas", "Failover routing", "Prompt injection defenses"],
            video.ml,
            "Reliable AI apps combine grounded retrieval, bounded tools, and explicit evaluation.",
          ),
          classItem(
            "Class 07: AI SDK Integration with BYOK Failover",
            ["Provider routing", "Client-only BYOK headers", "Structured output validation", "Token budgets", "Streaming fallbacks", "Auditability"],
            video.ml,
            "Multi-provider failover keeps AI features available without storing user keys server-side.",
          ),
          assignmentItem(
            "Mission-End Assignment: Ship an AI RAG Feature",
            "Build a grounded RAG endpoint with source citations, validation, and client-side BYOK support.",
            ["Retrieval grounding", "Validation and safety", "Client-only key handling"],
          ),
          quizItem("AI RAG Checkpoint"),
        ],
      },
      {
        title: "Deployment, CI/CD & Capstone",
        mission: "Mission 04: Deployment & Capstone",
        isCareerPrep: true,
        learningObjectives: ["Deploy a multi-tenant AI SaaS", "Operate with observability and rollback"],
        items: [
          classItem(
            "Class 08: Docker, NGINX, CI/CD & Observability",
            ["Container builds", "Reverse proxy routing", "CI pipelines", "Health checks", "Metrics and logs", "Rollback plans"],
            video.jsAlgorithms,
            "Deployment automation and observability turn a demo into an operable product.",
          ),
          capstoneItem(
            "Deployed Multi-Tenant AI SaaS Capstone",
            "Deploy a multi-tenant AI SaaS with auth, database, RAG feature, CI/CD, and observability. Submit repository, live demo, and architecture notes.",
            ["End-to-end functionality", "Security and tenant isolation", "Deployment and operational readiness"],
          ),
          mockItem(
            "Mock Full-Stack + AI Interview",
            "Defend architecture, data modeling, auth boundaries, AI failover, and deployment choices with Professor Tou.",
          ),
        ],
      },
      {
        title: "System Design & Testing Elective",
        mission: "Reward Modules: System Design, Testing & AWS",
        learningObjectives: ["Design scalable AI products", "Build meaningful test suites"],
        items: [
          classItem(
            "Bonus Class: System Design for AI Products",
            ["Capacity estimation", "Queues and workers", "Caching layers", "Multi-region trade-offs", "Cost controls", "Failure isolation"],
            video.jsAlgorithms,
            "System design interviews reward explicit trade-offs and failure-mode thinking.",
          ),
          classItem(
            "Bonus Class: Testing Strategy & Quality Gates",
            ["Unit vs integration tests", "Contract tests", "Fixtures and factories", "Flaky test control", "CI quality gates", "Coverage limits"],
            video.jsAlgorithms,
            "A focused test pyramid catches regressions without slowing product delivery.",
          ),
          assignmentItem(
            "Bonus Assignment: Add Quality Gates",
            "Add unit, integration, and contract tests to a service with CI checks that block regressions.",
            ["Test pyramid balance", "Fixture reliability", "CI enforcement"],
          ),
        ],
      },
    ],
  },
  {
    code: "PL-DSA-101",
    slug: "data-structures-algorithms-mastery",
    category: "Science",
    title: "Data Structures & Algorithms Mastery",
    summary: "Pattern-driven DSA mastery with visualizations, LeetCode practice, and mock coding interviews.",
    language: "English",
    totalHours: 36,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["dsa_visualizer", "leetcode"],
    missions: [
      { title: "Mission 01: Linear Structures & Patterns", trackKey: "shared" },
      { title: "Mission 02: Trees, Graphs & Recursion", trackKey: "shared" },
      { title: "Mission 03: Dynamic Programming & Interview Week", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Arrays, Strings & Sliding Windows",
        mission: "Mission 01: Linear Structures & Patterns",
        learningObjectives: ["Apply two-pointer and window patterns", "Analyze time and space complexity"],
        items: [
          classItem(
            "Class 01: Arrays, Two Pointers & Sliding Windows",
            ["Complexity analysis", "Two pointers", "Variable sliding window", "Fixed sliding window", "Prefix sums", "In-place transformations"],
            video.algorithms,
            "Most interview array problems reduce to a pointer invariant or a window boundary.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: Visualizing Complexity Trade-offs",
            ["Amortized analysis", "Space-time trade-offs", "Hash map invariants", "Edge-case enumeration", "Pattern recognition"],
            video.algorithms,
            "Visualizing state transitions makes off-by-one bugs and hidden quadratic loops obvious.",
          ),
          assignmentItem(
            "LeetCode Array Patterns Pack",
            "Solve eight LeetCode array and sliding-window problems using the DSA Visualizer to trace invariants. Submit solution links and complexity notes.",
            ["Pattern selection", "Complexity accuracy", "Edge-case coverage"],
          ),
          quizItem("Arrays & Windows Checkpoint"),
        ],
      },
      {
        title: "Stacks, Queues & Linked Structures",
        mission: "Mission 01: Linear Structures & Patterns",
        learningObjectives: ["Use stacks and monotonic structures", "Manipulate linked lists safely"],
        items: [
          classItem(
            "Class 02: Stacks, Queues & Monotonic Patterns",
            ["Stack invariants", "Queue and deque", "Monotonic stack", "Next greater element", "Bracket matching", "Sliding-window maximum"],
            video.jsAlgorithms,
            "Monotonic stacks replace nested scans with a single linear pass.",
          ),
          classItem(
            "Class 03: Linked Lists & In-Place Reversal",
            ["Singly and doubly linked lists", "Dummy heads", "Fast and slow pointers", "Reversal", "Cycle detection", "Merge patterns"],
            video.jsAlgorithms,
            "Pointer manipulation discipline prevents lost nodes and subtle cycles.",
          ),
          assignmentItem(
            "Stacks & Linked Lists Practice Set",
            "Complete six stack, queue, and linked-list problems and write a short invariant explanation for each.",
            ["Correct pointer updates", "Invariant clarity", "Complexity analysis"],
          ),
          quizItem("Linear Structures Checkpoint"),
        ],
      },
      {
        title: "Trees & Graphs",
        mission: "Mission 02: Trees, Graphs & Recursion",
        learningObjectives: ["Traverse trees and graphs", "Build recursion trees and BFS/DFS solutions"],
        items: [
          classItem(
            "Class 04: Binary Trees, BSTs & Traversals",
            ["Preorder, inorder, postorder", "Level order BFS", "BST invariants", "Lowest common ancestor", "Diameter", "Serialization"],
            video.algorithms,
            "Tree problems become simple once you choose the right traversal and return value.",
          ),
          classItem(
            "Class 05: Graph BFS, DFS & Topological Sort",
            ["Adjacency lists", "Connected components", "Cycle detection", "Topological sort", "Shortest path in unweighted graphs", "Union-find basics"],
            video.algorithms,
            "Graph modeling turns scheduling, dependency, and grid problems into standard traversals.",
          ),
          projectItem(
            "Graph Pathfinding Toolkit",
            "Implement BFS, DFS, and topological sort with tests, then visualize one pathfinding case with the DSA Visualizer.",
            ["Graph representation", "Algorithm correctness", "Explanation and visualization"],
          ),
          assignmentItem(
            "Trees & Graphs Practice Set",
            "Solve eight tree and graph problems and document the traversal or state invariant used.",
            ["Traversal choice", "Recursion correctness", "Complexity notes"],
          ),
          quizItem("Trees & Graphs Checkpoint"),
        ],
      },
      {
        title: "Dynamic Programming & Interview Week",
        mission: "Mission 03: Dynamic Programming & Interview Week",
        isCareerPrep: true,
        learningObjectives: ["Formulate DP states and transitions", "Perform under interview constraints"],
        items: [
          classItem(
            "Class 06: Dynamic Programming Patterns",
            ["Memoization vs tabulation", "1D DP", "Grid DP", "Knapsack patterns", "Subsequence DP", "State design"],
            video.algorithms,
            "DP clarity comes from naming the state and transition before writing code.",
          ),
          classItem(
            "Class 07: Greedy, Backtracking & Interview Synthesis",
            ["Greedy exchange arguments", "Backtracking templates", "Pruning", "Communication under pressure", "Testing edge cases", "Interview debrief"],
            video.jsAlgorithms,
            "Interviewers evaluate problem framing and communication as much as the final code.",
          ),
          assignmentItem(
            "DP & Backtracking Practice Set",
            "Complete six DP and backtracking problems with state recurrence notes and edge-case tests.",
            ["State definition", "Transition correctness", "Complexity bounds"],
          ),
          quizItem("DP & Interview Checkpoint"),
          capstoneItem(
            "Final Capstone: DSA Interview Portfolio",
            "Assemble a portfolio of 20 solved problems grouped by pattern, with complexity notes, visual traces, and a mock interview reflection.",
            ["Pattern coverage", "Explanation quality", "Verified complexity and edge cases"],
          ),
          mockItem(
            "Mock Coding Interview with Professor Tou",
            "Solve an unseen problem aloud with Professor Tou: clarify constraints, propose a brute force, optimize, code, and test.",
          ),
        ],
      },
    ],
  },
  {
    code: "PL-ART-102",
    slug: "visual-composition-architectural-design",
    category: "Art",
    title: "Visual Composition & Architectural Design",
    summary: "Swiss grid systems, Islamic geometric tessellations, typography, and a studio capstone identity system.",
    language: "English",
    totalHours: 32,
    maxPlaybackSpeed: 2,
    enabledPlugins: ["excalidraw"],
    missions: [
      { title: "Mission 01: Grid Systems & Typographic Order", trackKey: "shared" },
      { title: "Mission 02: Geometry, Tessellation & Spatial Composition", trackKey: "shared" },
      { title: "Mission 03: Capstone Studio", trackKey: "shared" },
    ],
    modules: [
      {
        title: "Swiss Grids & Visual Hierarchy",
        mission: "Mission 01: Grid Systems & Typographic Order",
        learningObjectives: ["Compose with modular grids", "Build clear typographic hierarchy"],
        items: [
          classItem(
            "Class 01: Swiss Grid Systems & Modular Layouts",
            ["Column grids", "Baseline grids", "Margins and gutters", "Typographic hierarchy", "Alignment discipline", "Negative space"],
            video.design,
            "A disciplined grid makes complex layouts feel calm, legible, and intentional.",
          ),
          assignmentItem(
            "Rebuild a Poster on a 12-Column Grid",
            "Recreate an existing poster using a 12-column grid, then annotate every alignment decision.",
            ["Grid adherence", "Hierarchy clarity", "Annotation quality"],
          ),
          quizItem("Grid Systems Checkpoint"),
        ],
      },
      {
        title: "Islamic Geometric Tessellations",
        mission: "Mission 02: Geometry, Tessellation & Spatial Composition",
        learningObjectives: ["Construct girih patterns", "Design reusable tessellation systems"],
        items: [
          classItem(
            "Class 02: Islamic Geometric Patterns & Girih Construction",
            ["Compass and straightedge construction", "Eight-point stars", "Girih modular tiles", "Tessellation rhythm", "Scale and repetition", "Watermark restraint"],
            video.design,
            "Geometric tessellations teach modular design systems that scale from print to architecture.",
          ),
          conceptualItem(
            "Conceptual Deep Dive: From Compass Construction to Digital Tessellation",
            ["Symmetry groups", "Tile adjacencies", "Vector construction", "Pattern density control", "Cultural context"],
            video.design,
            "Respecting geometric construction rules keeps digital patterns authentic and repeatable.",
          ),
          assignmentItem(
            "Design a Repeatable Girih Pattern",
            "Create a seamless girih-inspired pattern tile in vector software with construction lines and a color study.",
            ["Geometric accuracy", "Seamless repetition", "Color and contrast study"],
          ),
          quizItem("Geometric Patterns Checkpoint"),
        ],
      },
      {
        title: "Color, Typography & Architectural Drawing",
        mission: "Mission 02: Geometry, Tessellation & Spatial Composition",
        learningObjectives: ["Build color systems and editorial typography", "Communicate architectural space"],
        items: [
          classItem(
            "Class 03: Color Systems, Typography & Spatial Drawing",
            ["Color harmony", "Contrast and accessibility", "Editorial typography", "Orthographic drawing", "Perspective basics", "Material and light cues"],
            video.design,
            "Architectural presentations combine spatial clarity with restrained color and typography.",
          ),
          assignmentItem(
            "Compose an Architectural Presentation Board",
            "Create a presentation board that combines an orthographic drawing, a perspective sketch, and a typographic grid.",
            ["Spatial legibility", "Grid and typography", "Color and material coherence"],
          ),
          quizItem("Architectural Composition Checkpoint"),
        ],
      },
      {
        title: "Capstone Studio",
        mission: "Mission 03: Capstone Studio",
        isCareerPrep: true,
        learningObjectives: ["Synthesize a cohesive identity and pattern system", "Present a portfolio critique"],
        items: [
          capstoneItem(
            "Final Capstone: Architectural Identity & Pattern System",
            "Create a complete visual identity and architectural presentation system combining a Swiss grid, an original geometric tessellation, typography, and three application boards.",
            ["Concept and cohesion", "Geometric and grid craft", "Presentation and critique readiness"],
          ),
          mockItem(
            "Portfolio Critique with Professor Tou",
            "Present your capstone process and defend composition, geometry, typography, and accessibility choices in a live critique.",
          ),
        ],
      },
    ],
  },
];

async function seedDemo(tx: Tx) {
  const course = {
    code: "PL-DEMO-101",
    slug: "pl-demo-101",
    title: "Relational Data for a Lending Library",
    summary: "Join a library catalog to its loan history and build a reproducible circulation report.",
    category: "Science" as const,
    language: "English",
    totalHours: 5,
    isPublished: true,
  } satisfies typeof courses.$inferInsert;
  // Upsert by code so an existing course-only seed keeps its enrollments and ID.
  const [demo] = await tx.insert(courses).values(course)
    .onConflictDoUpdate({ target: courses.code, set: course }).returning({ id: courses.id });
  const mission = { courseId: demo.id, orderIndex: 1, title: "Build a library circulation report" };
  const [stage] = await tx.insert(missions).values(mission)
    .onConflictDoUpdate({ target: [missions.courseId, missions.trackKey, missions.orderIndex], set: mission })
    .returning({ id: missions.id });

  async function putModule(orderIndex: number, title: string, learningObjectives: string[]) {
    const values = { courseId: demo.id, missionId: stage.id, orderIndex, title, learningObjectives };
    const [row] = await tx.insert(modules).values(values)
      .onConflictDoUpdate({ target: [modules.courseId, modules.orderIndex], set: values })
      .returning({ id: modules.id });
    return row.id;
  }
  async function putItem(values: typeof moduleItems.$inferInsert) {
    const [row] = await tx.insert(moduleItems).values(values)
      .onConflictDoUpdate({ target: [moduleItems.moduleId, moduleItems.orderIndex], set: values })
      .returning({ id: moduleItems.id });
    return row.id;
  }

  const reading = await putModule(1, "Read relational data", ["Trace keys across tables", "Aggregate loan histories"]);
  const relating = await putItem({
    moduleId: reading, orderIndex: 1, itemType: "class", title: "Relate books, readers and loans",
    targetDurationMinutes: 120,
    topicBullets: ["Entity relationships", "Primary keys", "Foreign keys", "Nested queries", "Outer joins", "Set operations", "Grouped counts"],
    learningInsights: {
      whyLearn: "Joining on a title can silently double-count books that share a name.",
      practicalConnection: "A lending library needs to distinguish a title from each circulating copy.",
      applications: ["Circulation reports", "Inventory reconciliation", "Readership analysis"],
      outcome: "Join catalog and loan records without losing unborrowed books.",
    },
  });
  const gate = await putItem({
    moduleId: reading, orderIndex: 2, itemType: "quiz", title: "Relational query checkpoint", targetDurationMinutes: 15,
  });
  const quiz = { moduleItemId: gate, questionBank: demoQuestionBank, passThreshold: 90 };
  await tx.insert(quizzes).values(quiz).onConflictDoUpdate({ target: quizzes.moduleItemId, set: quiz });

  const writing = await putModule(2, "Maintain the catalog", ["Update related records safely", "Reproduce a circulation report"]);
  const maintaining = await putItem({
    moduleId: writing, orderIndex: 1, itemType: "class", title: "Maintain a changing library catalog",
    targetDurationMinutes: 120,
    topicBullets: ["INSERT statements", "CSV import", "Foreign-key constraints", "Targeted updates", "Deletes", "Soft deletion", "Triggers"],
    learningInsights: {
      whyLearn: "Deleting a catalog record can orphan a loan and erase the evidence behind a report.",
      practicalConnection: "A library retires damaged copies while retaining their circulation histories.",
      applications: ["Catalog imports", "Audit logs", "Record retirement"],
      outcome: "Load new records and update a catalog while preserving its history.",
    },
  });

  // CS50 SQL (Carter Zenke), single-lecture assembly. Keep any later admin video replacements.
  await tx.insert(classVideos).values([
    {
      moduleItemId: relating, orderIndex: 1, title: "CS50 SQL — Relating", youtubeVideoId: "_2t18Hy9Z0Y",
      durationSeconds: 6100, fallbackSuggestions: seedFallbackSuggestions("_2t18Hy9Z0Y"),
    },
    {
      moduleItemId: maintaining, orderIndex: 1, title: "CS50 SQL — Writing", youtubeVideoId: "BD08USRd2M8",
      durationSeconds: 6190, fallbackSuggestions: seedFallbackSuggestions("BD08USRd2M8"),
    },
  ]).onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });

  const practice = await putItem({
    moduleId: writing, orderIndex: 2, itemType: "assignment", title: "Track a returned book", targetDurationMinutes: 25,
  });
  const capstone = await putItem({
    moduleId: writing, orderIndex: 3, itemType: "capstone", title: "Publish a library circulation report", targetDurationMinutes: 60,
  });
  await tx.insert(assignments).values([
    {
      moduleItemId: practice, courseId: demo.id, type: "optional_assignment",
      prompt: "Create sample books and loans tables, record a return, and submit the SQL and before/after query results.",
      rubric: [{ criterion: "Valid sample records", points: 30 }, { criterion: "Targeted update", points: 40 }, { criterion: "Verifiable results", points: 30 }],
    },
    {
      moduleItemId: capstone, courseId: demo.id, type: "final_capstone",
      prompt: "Submit a repository or written SQL script that recreates a catalog, loads loan records, and reports totals for every book, including books never borrowed.",
      rubric: [{ criterion: "Reproducible setup", points: 30 }, { criterion: "Correct circulation totals", points: 50 }, { criterion: "Documented edge cases", points: 20 }],
    },
  ]).onConflictDoNothing({ target: assignments.moduleItemId });

  return demo.id;
}

async function seedDemoLearnerAndCertificate(tx: Tx, courseId: string) {
  const [existingUser] = await tx.select({ id: user.id }).from(user)
    .where(or(
      eq(user.studentCode, DEMO_STUDENT_CODE),
      eq(user.email, DEMO_LEARNER_EMAIL),
    ))
    .limit(1);

  const [demoUser] = existingUser
    ? await tx.update(user).set({
        studentCode: DEMO_STUDENT_CODE,
        name: DEMO_LEARNER_NAME,
        email: DEMO_LEARNER_EMAIL,
        emailVerified: true,
        role: "learner",
        updatedAt: new Date(),
      }).where(eq(user.id, existingUser.id)).returning({ id: user.id })
    : await tx.insert(user).values({
        studentCode: DEMO_STUDENT_CODE,
        name: DEMO_LEARNER_NAME,
        email: DEMO_LEARNER_EMAIL,
        emailVerified: true,
        role: "learner",
      }).returning({ id: user.id });
  if (!demoUser) throw new Error("Could not seed the demo learner.");

  const [demoCourse] = await tx.select({
    id: courses.id,
    code: courses.code,
    title: courses.title,
    summary: courses.summary,
    totalHours: courses.totalHours,
  }).from(courses).where(eq(courses.id, courseId)).limit(1);
  if (!demoCourse) throw new Error("Could not find the demo course for certificate seeding.");

  const startDate = "2026-12-01";
  const finishedDate = "2026-12-10";
  const issuedAt = new Date("2026-12-10T12:00:00.000Z");
  const awardedAt = new Date("2026-12-10T12:05:00.000Z");
  const quizAvgPercent = 95;
  const onTimeRatePercent = 100;
  const sha256Hash = createHash("sha256").update(JSON.stringify({
    tracking_number: DEMO_TRACKING_NUMBER,
    user_id: demoUser.id,
    course_id: demoCourse.id,
    course_code: demoCourse.code,
    start_date: startDate,
    finished_date: finishedDate,
    quiz_avg_percent: quizAvgPercent,
    on_time_rate_percent: onTimeRatePercent,
  })).digest("hex");

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL
    || process.env.BETTER_AUTH_URL
    || "http://localhost:3000").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}`;
  const openBadgeJson = {
    "@context": [
      "https://www.w3.org/ns/credentials/v2",
      "https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json",
    ],
    id: `${baseUrl}/api/verify/${encodeURIComponent(DEMO_TRACKING_NUMBER)}/badge.json`,
    type: ["VerifiableCredential", "OpenBadgeCredential"],
    name: demoCourse.title,
    description: demoCourse.summary,
    validFrom: issuedAt.toISOString(),
    issuer: {
      id: `${baseUrl}/`,
      type: ["Profile"],
      name: "PL Academy",
      url: baseUrl,
    },
    credentialSubject: {
      id: verifyUrl,
      type: ["AchievementSubject"],
      name: DEMO_LEARNER_NAME,
      identifier: [{
        type: "IdentityObject",
        identityHash: sha256Hash,
        identityType: "sha256Hash",
        hashed: true,
      }],
      achievement: {
        id: `${verifyUrl}#achievement`,
        type: ["Achievement"],
        name: demoCourse.title,
        description: demoCourse.summary,
        criteria: {
          narrative: "Completed all required modules, passed every module quiz at 90% or above, and completed the final capstone project.",
        },
        creator: {
          id: `${baseUrl}/`,
          type: ["Profile"],
          name: "PL Academy",
        },
      },
    },
  };

  const certificateValues = {
    trackingNumber: DEMO_TRACKING_NUMBER,
    userId: demoUser.id,
    courseId: demoCourse.id,
    courseCode: demoCourse.code,
    selectedTrack: null,
    totalHours: demoCourse.totalHours,
    startDate,
    finishedDate,
    quizAvgPercent,
    onTimeRatePercent,
    sha256Hash,
    openBadgeJson,
    capstoneProofUrls: DEMO_CAPSTONE_PROOF_URLS,
    issuedAt,
  };
  await tx.insert(certificates).values(certificateValues).onConflictDoUpdate({
    target: certificates.trackingNumber,
    set: {
      userId: certificateValues.userId,
      courseId: certificateValues.courseId,
      courseCode: certificateValues.courseCode,
      selectedTrack: certificateValues.selectedTrack,
      totalHours: certificateValues.totalHours,
      startDate: certificateValues.startDate,
      finishedDate: certificateValues.finishedDate,
      quizAvgPercent: certificateValues.quizAvgPercent,
      onTimeRatePercent: certificateValues.onTimeRatePercent,
      sha256Hash: certificateValues.sha256Hash,
      openBadgeJson: certificateValues.openBadgeJson,
      capstoneProofUrls: certificateValues.capstoneProofUrls,
      issuedAt: certificateValues.issuedAt,
    },
  });

  const [admin] = await tx.select({ id: user.id }).from(user)
    .where(eq(user.role, "admin"))
    .limit(1);
  const awardedByAdminId = admin?.id ?? demoUser.id;
  await tx.insert(badges).values({
    userId: demoUser.id,
    courseId: demoCourse.id,
    badgeType: "hands_on_experience",
    awardedByAdminId,
    awardedAt,
  }).onConflictDoUpdate({
    target: [badges.userId, badges.courseId, badges.badgeType],
    set: { awardedByAdminId, awardedAt },
  });
}

async function seedProductionCourse(tx: Tx, course: SeedCourse) {
  const courseValues = {
    code: course.code,
    slug: course.slug,
    category: course.category,
    title: course.title,
    summary: course.summary,
    language: course.language,
    totalHours: course.totalHours,
    hasDualTrack: course.hasDualTrack ?? false,
    maxPlaybackSpeed: course.maxPlaybackSpeed ?? 2,
    dripHourLocal: course.dripHourLocal ?? 21,
    enabledPlugins: course.enabledPlugins ?? [],
    roadmapMetadata: {
      ...(course.roadmapMetadata ?? {}),
      video_sourcing_policy: "quality-first-hi-en-bn",
    },
    isPublished: true,
  } satisfies typeof courses.$inferInsert;

  const [dbCourse] = await tx.insert(courses).values(courseValues)
    .onConflictDoUpdate({ target: courses.code, set: courseValues })
    .returning({ id: courses.id });
  if (!dbCourse) throw new Error(`Could not seed course ${course.code}.`);

  if (course.missions.length) {
    const missionValues = course.missions.map((mission, index) => ({
      courseId: dbCourse.id,
      orderIndex: index + 1,
      title: mission.title,
      trackKey: mission.trackKey,
      isBonusReward: mission.isBonusReward ?? false,
    }));
    const missionRows = await tx.insert(missions).values(missionValues)
      .onConflictDoUpdate({
        target: [missions.courseId, missions.trackKey, missions.orderIndex],
        set: {
          title: sql`excluded.title`,
          isBonusReward: sql`excluded.is_bonus_reward`,
        },
      })
      .returning({ id: missions.id, trackKey: missions.trackKey, orderIndex: missions.orderIndex });
    const missionIdByKey = new Map(
      missionRows.map((row) => [`${row.trackKey}:${row.orderIndex}`, row.id]),
    );
    const missionKeyByTitle = new Map(
      course.missions.map((mission, index) => [mission.title, `${mission.trackKey}:${index + 1}`]),
    );

    const moduleValues = course.modules.map((mod, moduleIndex) => {
      const missionKey = missionKeyByTitle.get(mod.mission);
      const missionId = missionKey ? missionIdByKey.get(missionKey) : undefined;
      if (!missionId) throw new Error(`Unknown mission "${mod.mission}" in ${course.code}.`);
      return {
        courseId: dbCourse.id,
        missionId,
        orderIndex: moduleIndex + 1,
        title: mod.title,
        isCareerPrep: mod.isCareerPrep ?? false,
        learningObjectives: mod.learningObjectives,
      };
    });
    const moduleRows = await tx.insert(modules).values(moduleValues)
      .onConflictDoUpdate({
        target: [modules.courseId, modules.orderIndex],
        set: {
          missionId: sql`excluded.mission_id`,
          title: sql`excluded.title`,
          isCareerPrep: sql`excluded.is_career_prep`,
          learningObjectives: sql`excluded.learning_objectives`,
        },
      })
      .returning({ id: modules.id, orderIndex: modules.orderIndex });
    const moduleIdByOrder = new Map(moduleRows.map((row) => [row.orderIndex, row.id]));

    const flatItems: Array<{
      mod: SeedModule;
      item: SeedItem;
      moduleId: string;
      orderIndex: number;
    }> = [];
    const moduleTopicsById = new Map<string, string[]>();
    course.modules.forEach((mod, moduleIndex) => {
      const moduleId = moduleIdByOrder.get(moduleIndex + 1);
      if (!moduleId) throw new Error(`Could not resolve module ${moduleIndex + 1} in ${course.code}.`);
      moduleTopicsById.set(moduleId, mod.items.flatMap((item) => item.topicBullets ?? []));
      mod.items.forEach((item, itemIndex) => {
        flatItems.push({ mod, item, moduleId, orderIndex: itemIndex + 1 });
      });
    });

    if (flatItems.length) {
      const banglaCourse = /bangla/i.test(course.language);
      const itemValues = flatItems.map(({ item, moduleId, orderIndex }) => ({
        moduleId,
        orderIndex,
        itemType: item.itemType,
        title: item.title,
        targetDurationMinutes: item.targetDurationMinutes ?? defaultMinutes(item.itemType),
        topicBullets: item.topicBullets ?? [],
        learningInsights: banglaCourse
          ? ensureBanglaInsights(item)
          : item.learningInsights ?? null,
        instructionMarkdown: item.instructionMarkdown ?? null,
        pluginData: item.pluginData ?? null,
      }));
      const itemRows = await tx.insert(moduleItems).values(itemValues)
        .onConflictDoUpdate({
          target: [moduleItems.moduleId, moduleItems.orderIndex],
          set: {
            itemType: sql`excluded.item_type`,
            title: sql`excluded.title`,
            targetDurationMinutes: sql`excluded.target_duration_minutes`,
            topicBullets: sql`excluded.topic_bullets`,
            learningInsights: sql`excluded.learning_insights`,
            instructionMarkdown: sql`excluded.instruction_markdown`,
            pluginData: sql`excluded.plugin_data`,
          },
        })
        .returning({
          id: moduleItems.id,
          moduleId: moduleItems.moduleId,
          orderIndex: moduleItems.orderIndex,
        });
      const itemIdByKey = new Map(
        itemRows.map((row) => [`${row.moduleId}:${row.orderIndex}`, row.id]),
      );

      const videoRows: Array<typeof classVideos.$inferInsert> = [];
      const quizRows: Array<typeof quizzes.$inferInsert> = [];
      const assignmentRows: Array<typeof assignments.$inferInsert> = [];

      for (const entry of flatItems) {
        const itemId = itemIdByKey.get(`${entry.moduleId}:${entry.orderIndex}`);
        if (!itemId) {
          throw new Error(`Could not resolve item "${entry.item.title}" in ${course.code}.`);
        }
        const { item, mod, moduleId } = entry;
        if (item.itemType === "class" || item.itemType === "conceptual_session") {
          (item.videos ?? []).forEach((seedVideo, videoIndex) => {
            videoRows.push({
              moduleItemId: itemId,
              orderIndex: videoIndex + 1,
              title: seedVideo.title,
              youtubeVideoId: seedVideo.youtubeVideoId,
              durationSeconds: seedVideo.durationSeconds,
              fallbackSuggestions: seedFallbackSuggestions(seedVideo.youtubeVideoId),
            });
          });
        }
        if (item.itemType === "quiz") {
          quizRows.push({
            moduleItemId: itemId,
            questionBank: buildQuestionBank(mod.title, moduleTopicsById.get(moduleId) ?? [], course.language),
            passThreshold: 90,
          });
        }
        if (item.assignment) {
          assignmentRows.push({
            moduleItemId: itemId,
            courseId: dbCourse.id,
            type: item.assignment.type,
            prompt: item.assignment.prompt,
            rubric: item.assignment.rubric,
          });
        }
      }

      if (videoRows.length) {
        await tx.insert(classVideos).values(videoRows)
          .onConflictDoNothing({ target: [classVideos.moduleItemId, classVideos.orderIndex] });
      }
      if (quizRows.length) {
        await tx.insert(quizzes).values(quizRows)
          .onConflictDoUpdate({
            target: quizzes.moduleItemId,
            set: {
              questionBank: sql`excluded.question_bank`,
              passThreshold: sql`excluded.pass_threshold`,
            },
          });
      }
      if (assignmentRows.length) {
        await tx.insert(assignments).values(assignmentRows)
          .onConflictDoUpdate({
            target: assignments.moduleItemId,
            set: {
              courseId: sql`excluded.course_id`,
              type: sql`excluded.type`,
              prompt: sql`excluded.prompt`,
              rubric: sql`excluded.rubric`,
            },
          });
      }
    }
  }
}

async function seed() {
  await db.transaction(async (tx) => {
    const demoCourseId = await seedDemo(tx);
    await seedDemoLearnerAndCertificate(tx, demoCourseId);
    for (const course of productionCourses) {
      await seedProductionCourse(tx, course);
    }
  });
  console.log(
    `Seeded PL-DEMO-101, demo learner ${DEMO_STUDENT_CODE}, certificate ${DEMO_TRACKING_NUMBER}, ` +
    `and ${productionCourses.length} production courses (${productionCourses.map((course) => course.code).join(", ")}).`,
  );
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.$client.end());
