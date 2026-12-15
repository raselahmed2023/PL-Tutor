const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";
const SEARCH_MAX_RESULTS = 18;

interface SourcingDurationProfile {
  singleMinSeconds: number;
  singleMaxSeconds: number;
  sequenceMinSeconds: number;
  sequenceMaxSeconds: number;
  sequenceMinVideos: number;
  sequenceMaxVideos: number;
  targetTotalSeconds: number;
  pieceMaxSeconds: number;
}

const STANDARD_DURATION_PROFILE: SourcingDurationProfile = {
  singleMinSeconds: 90 * 60,
  singleMaxSeconds: 120 * 60,
  sequenceMinSeconds: 90 * 60,
  sequenceMaxSeconds: 120 * 60,
  sequenceMinVideos: 3,
  sequenceMaxVideos: 6,
  targetTotalSeconds: 105 * 60,
  pieceMaxSeconds: 70 * 60,
};

const COMPACT_DURATION_PROFILE: SourcingDurationProfile = {
  singleMinSeconds: 35 * 60,
  singleMaxSeconds: 45 * 60,
  sequenceMinSeconds: 35 * 60,
  sequenceMaxSeconds: 50 * 60,
  sequenceMinVideos: 2,
  sequenceMaxVideos: 3,
  targetTotalSeconds: 45 * 60,
  pieceMaxSeconds: 45 * 60,
};

function durationProfileFor(targetDurationMinutes?: number): SourcingDurationProfile {
  const targetMinutes = targetDurationMinutes && targetDurationMinutes > 0 ? targetDurationMinutes : 120;
  return targetMinutes <= 50 ? COMPACT_DURATION_PROFILE : STANDARD_DURATION_PROFILE;
}

export type SourcedLanguage = "Hindi" | "English" | "Bangla";

export interface VideoCandidate {
  videoId: string;
  language: string;
  durationSeconds: number;
  title?: string;
  channelTitle?: string;
  description?: string;
  viewCount?: number;
  publishedAt?: string;
  url?: string;
  defaultAudioLanguage?: string;
  tier?: 1 | 2;
  score?: number;
  coverage?: number;
  coverageRatio?: number;
  matchedBullets?: number[];
}

export interface VideoDetail extends VideoCandidate {
  title: string;
  channelTitle: string;
  description: string;
  embeddable: boolean;
  privacyStatus: string;
}

export interface FallbackSuggestion {
  youtube_video_id: string;
  videoId: string;
  title: string;
  channel: string;
  duration_seconds: number;
  language: string;
  url: string;
}

export interface SourcedClassVideos {
  mode: "single" | "sequence" | "fallback";
  videos: VideoCandidate[];
  totalDurationSeconds: number;
  fallbackSuggestions: FallbackSuggestion[];
  language?: string;
  coverage?: { matched: number; total: number };
}

export interface ClassSourcingRequest {
  title: string;
  topicBullets?: string[];
  preferredLanguage?: string;
  requiredLanguage?: string;
  targetDurationMinutes?: number;
  excludeVideoIds?: string[];
}

export interface VideoAuditResult {
  videoId: string;
  available: boolean;
  reason?: "not_found" | "private" | "not_embeddable" | "api_unavailable";
  detail?: VideoDetail;
}

interface LanguageProfile {
  code: "hi" | "en" | "bn";
  label: SourcedLanguage;
  names: string[];
  channels: string[];
}

const LANGUAGE_PROFILES: Record<"hi" | "en" | "bn", LanguageProfile> = {
  hi: {
    code: "hi",
    label: "Hindi",
    names: ["hindi", "हिंदी", "हिन्दी"],
    channels: [
      "Gate Smashers", "CodeWithHarry", "Physics Wallah", "Apna College",
      "freeCodeCamp Hindi", "Khan Academy India", "Knowledge Gate",
      "Jenny's Lectures CS IT", "Striver", "take U forward", "Love Babbar",
      "CodeHelp", "College Wallah", "Pepcoding", "Kunal Kushwaha",
      "Anuj Bhaiya", "Coding Ninjas", "Simplilearn Hindi", "Edureka Hindi",
    ],
  },
  en: {
    code: "en",
    label: "English",
    names: ["english"],
    channels: [
      "freeCodeCamp.org", "CS50", "MIT OpenCourseWare", "Stanford Online", "Harvard University",
      "Khan Academy", "Traversy Media", "Programming with Mosh", "Fireship", "Academind",
      "TechWorld with Nana", "Corey Schafer", "sentdex", "StatQuest with Josh Starmer",
      "3Blue1Brown", "Alex The Analyst", "Luke Barousse", "Data School", "CS Dojo",
      "Abdul Bari", "mycodeschool", "Neso Academy", "Speak English With Vanessa",
      "English with Lauren", "Talk English Today",
    ],
  },
  bn: {
    code: "bn",
    label: "Bangla",
    names: ["bangla", "bengali", "বাংলা"],
    channels: [
      "10 Minute School", "Programming Hero", "Stack Learner", "Learn With Sumit",
      "Khan Academy Bangla", "Jafor Iqbal", "Tamim Shahriar", "Anisul Islam",
      "Rasel Ahmed", "Ostad", "Bohubrihi", "CodemanBD", "Dev With Sajid",
    ],
  },
};

const QUALITY_LANGUAGE_ORDER = ["hi", "en", "bn"] as const;

const TIER2_UNIVERSITIES = [
  "MIT OpenCourseWare",
  "Stanford Online",
  "Stanford University",
  "Harvard University",
  "UC Berkeley",
  "Berkeley",
  "Carnegie Mellon",
  "CMU",
  "Princeton University",
  "Princeton",
  "Yale Courses",
  "Caltech",
  "NPTEL",
  "IIT",
];

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "into", "from", "that", "this", "your", "you",
  "using", "use", "are", "was", "were", "how", "what", "why", "when", "where",
  "will", "can", "all", "its", "our", "their", "not", "but", "has", "have",
  "had", "been", "being", "about", "over", "under", "between", "through",
  "basic", "introduction", "guide", "part", "full", "course", "lecture",
]);

const CURATED_FALLBACK_VIDEOS: VideoCandidate[] = [
  {
    videoId: "_2t18Hy9Z0Y",
    title: "CS50 SQL — Relating",
    channelTitle: "Harvard University (CS50)",
    description: "Harvard CS50 relational database lecture covering joins, keys, and query composition.",
    language: "English",
    durationSeconds: 6100,
    url: "https://www.youtube.com/watch?v=_2t18Hy9Z0Y",
    tier: 2,
  },
  {
    videoId: "BD08USRd2M8",
    title: "CS50 SQL — Writing",
    channelTitle: "Harvard University (CS50)",
    description: "Harvard CS50 lecture on writing, updating, and maintaining relational datasets.",
    language: "English",
    durationSeconds: 6190,
    url: "https://www.youtube.com/watch?v=BD08USRd2M8",
    tier: 2,
  },
  {
    videoId: "HtSuA80QTyo",
    title: "MIT 6.006 Introduction to Algorithms — Lecture 1",
    channelTitle: "MIT OpenCourseWare",
    description: "MIT OpenCourseWare lecture on algorithmic thinking and data structure foundations.",
    language: "English",
    durationSeconds: 6120,
    url: "https://www.youtube.com/watch?v=HtSuA80QTyo",
    tier: 2,
  },
  {
    videoId: "HXV3zeQKqGY",
    title: "SQL Tutorial — Full Database Course",
    channelTitle: "freeCodeCamp.org",
    description: "Full database course covering SQL queries, schema design, and relational operations.",
    language: "English",
    durationSeconds: 6300,
    url: "https://www.youtube.com/watch?v=HXV3zeQKqGY",
    tier: 1,
  },
  {
    videoId: "rfscVS0vtbw",
    title: "Python for Data Science — Full Course",
    channelTitle: "freeCodeCamp.org",
    description: "Full Python course covering programming fundamentals and data workflows.",
    language: "English",
    durationSeconds: 6400,
    url: "https://www.youtube.com/watch?v=rfscVS0vtbw",
    tier: 1,
  },
  {
    videoId: "PkZNo7MFNFg",
    title: "JavaScript Algorithms and Data Structures",
    channelTitle: "freeCodeCamp.org",
    description: "Full course on JavaScript, algorithms, and data structure implementation.",
    language: "English",
    durationSeconds: 6200,
    url: "https://www.youtube.com/watch?v=PkZNo7MFNFg",
    tier: 1,
  },
  {
    videoId: "aZb0iu4uGwA",
    title: "C Programming Full Course in Hindi",
    channelTitle: "CodeWithHarry",
    description: "Complete Hindi C programming course covering syntax, loops, arrays, functions, pointers and recursion.",
    language: "Hindi",
    durationSeconds: 36199,
    url: "https://www.youtube.com/watch?v=aZb0iu4uGwA",
    tier: 1,
  },
  {
    videoId: "a3zrTqUfw0s",
    title: "C Programming Full Course for Beginners in Hindi",
    channelTitle: "Neat Roots",
    description: "Hindi C language course for beginners with practical programs and exercises.",
    language: "Hindi",
    durationSeconds: 27896,
    url: "https://www.youtube.com/watch?v=a3zrTqUfw0s",
    tier: 1,
  },
  {
    videoId: "PjKIDbCd9lw",
    title: "C Program Full Course in Bangla Part 1/13: Basic Concept",
    channelTitle: "Anisul Islam",
    description: "Bangla C programming tutorial covering basic concepts, variables, input-output and control flow.",
    language: "Bangla",
    durationSeconds: 4623,
    url: "https://www.youtube.com/watch?v=PjKIDbCd9lw",
    tier: 1,
  },
  {
    videoId: "mp6H74D8Rew",
    title: "C Programming শিখুন বাংলায় Complete Course",
    channelTitle: "bugCoder",
    description: "Complete Bangla C programming course from zero to advanced.",
    language: "Bangla",
    durationSeconds: 33769,
    url: "https://www.youtube.com/watch?v=mp6H74D8Rew",
    tier: 1,
  },
  {
    videoId: "91W0BHtx6l8",
    title: "45 Minutes Daily English Conversation at Home | Listening & Speaking Practice",
    channelTitle: "Talk English Today",
    description: "Daily English conversation listening and speaking practice for fluency, rhythm and confidence.",
    language: "English",
    durationSeconds: 2666,
    url: "https://www.youtube.com/watch?v=91W0BHtx6l8",
    tier: 1,
  },
  {
    videoId: "M_ONGazIFsg",
    title: "45 Minute American English Speaking Practice",
    channelTitle: "English with Lauren",
    description: "American English speaking practice lesson with clear pronunciation and everyday conversation.",
    language: "English",
    durationSeconds: 2691,
    url: "https://www.youtube.com/watch?v=M_ONGazIFsg",
    tier: 1,
  },
  {
    videoId: "KF4zd2hb2nk",
    title: "45 Minute English Lesson: Vocabulary, Grammar, Pronunciation",
    channelTitle: "Speak English With Vanessa",
    description: "English lesson covering vocabulary, grammar and pronunciation for natural spoken fluency.",
    language: "English",
    durationSeconds: 2460,
    url: "https://www.youtube.com/watch?v=KF4zd2hb2nk",
    tier: 1,
  },
  {
    videoId: "0itPW4KXQTs",
    title: "45+ Minutes Practice English Speaking | Learn English Conversation",
    channelTitle: "learn english online",
    description: "English speaking practice with clear pronunciation, natural pace and conversation drills.",
    language: "English",
    durationSeconds: 1787,
    url: "https://www.youtube.com/watch?v=0itPW4KXQTs",
    tier: 1,
  },
  {
    videoId: "HdaUP5HZwe0",
    title: "তুর্কি ভাষা শিক্ষা সম্পূর্ণ কোর্স (A1 Level) | Learn Turkish in Bangla",
    channelTitle: "Learn Turkish in Bangla",
    description: "বাংলা মাধ্যমে তুর্কি ভাষার সম্পূর্ণ A1 কোর্স: বর্ণমালা, উচ্চারণ ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 653,
    url: "https://www.youtube.com/watch?v=HdaUP5HZwe0",
    tier: 1,
  },
  {
    videoId: "nF1LIz2oZpo",
    title: "তুর্কি ভাষা শিক্ষা কোর্স পর্ব ০১। তুর্কি বর্ণমালা",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি বর্ণমালা ও উচ্চারণের অনুশীলন।",
    language: "Bangla",
    durationSeconds: 256,
    url: "https://www.youtube.com/watch?v=nF1LIz2oZpo",
    tier: 1,
  },
  {
    videoId: "vCuz15ScNvg",
    title: "Learn Chinese in Bangla | HSK 2 Complete Course",
    channelTitle: "Immfy Academy",
    description: "বাংলা মাধ্যমে চীনা (মান্দারিন) ভাষার সম্পূর্ণ HSK ২ কোর্স ও উচ্চারণ অনুশীলন।",
    language: "Bangla",
    durationSeconds: 24027,
    url: "https://www.youtube.com/watch?v=vCuz15ScNvg",
    tier: 1,
  },
  {
    videoId: "_qmyVewbGrI",
    title: "Learn Chinese in Bangla | বাংলা মাধ্যমে চীনা ভাষা শিক্ষা | Episode 1",
    channelTitle: "Jaiston",
    description: "বাংলা মাধ্যমে মান্দারিন চীনা ভাষার মৌলিক পরিচিতি ও উচ্চারণ।",
    language: "Bangla",
    durationSeconds: 558,
    url: "https://www.youtube.com/watch?v=_qmyVewbGrI",
    tier: 1,
  },
  {
    videoId: "xX3eWMpGBIM",
    title: "নতুন প্রবাসীদের জন্য আরবি ভাষা শিক্ষা ক্লাস",
    channelTitle: "Learn arabic bd",
    description: "বাংলা মাধ্যমে আরবি ভাষা শিক্ষার সম্পূর্ণ ক্লাস: অক্ষর, উচ্চারণ ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 3727,
    url: "https://www.youtube.com/watch?v=xX3eWMpGBIM",
    tier: 1,
  },
  {
    videoId: "lVLVPpTRxgg",
    title: "আরবি ভাষা শিক্ষা | নতুন প্রবাসীদের জন্য আরবি ভাষা শিক্ষা কোর্স",
    channelTitle: "Gajibar Islam",
    description: "বাংলা থেকে আরবি ভাষা শিক্ষা: উচ্চারণ, শব্দ ও অনুবাদ অনুশীলন।",
    language: "Bangla",
    durationSeconds: 490,
    url: "https://www.youtube.com/watch?v=lVLVPpTRxgg",
    tier: 1,
  },
  {
    videoId: "s6PnNEvE6J4",
    title: "নতুন প্রবাসীদের জন্য আরবি ভাষা শিক্ষা | Learn Bangla to Arabic",
    channelTitle: "Gajibar Islam",
    description: "বাংলা মাধ্যমে আরবি কথোপকথন ও দৈনন্দিন বাক্য অনুশীলন।",
    language: "Bangla",
    durationSeconds: 533,
    url: "https://www.youtube.com/watch?v=s6PnNEvE6J4",
    tier: 1,
  },
  {
    videoId: "p64S-jiOhcY",
    title: "তুর্কি টু বাংলা শিখুন — তুর্কি ভাষা শেখার প্রয়োজনীয়তা",
    channelTitle: "Alamin707",
    description: "বাংলা মাধ্যমে তুর্কি ভাষা শিক্ষার ভিত্তি, উচ্চারণ ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 858,
    url: "https://www.youtube.com/watch?v=p64S-jiOhcY",
    tier: 1,
  },
  {
    videoId: "EGaTS4h3T1o",
    title: "তুর্কি ভাষা শিক্ষা কোর্স | ব্যক্তিবাচক সর্বনাম ও উচ্চারণ",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি ভাষার সর্বনাম, উচ্চারণ ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 583,
    url: "https://www.youtube.com/watch?v=EGaTS4h3T1o",
    tier: 1,
  },
  {
    videoId: "QiXb99Yp1MU",
    title: "তুর্কি ভাষায় পরিচয় কিভাবে জিজ্ঞেস করব?",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি ভাষায় পরিচয় ও দৈনন্দিন কথোপকথন অনুশীলন।",
    language: "Bangla",
    durationSeconds: 583,
    url: "https://www.youtube.com/watch?v=QiXb99Yp1MU",
    tier: 1,
  },
  {
    videoId: "vXIGXBQLUZY",
    title: "তুর্কি ভাষা শিক্ষা কোর্স পর্ব ১৪",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি ভাষার ব্যাকরণ ও কথোপকথন অনুশীলন।",
    language: "Bangla",
    durationSeconds: 558,
    url: "https://www.youtube.com/watch?v=vXIGXBQLUZY",
    tier: 1,
  },
  {
    videoId: "L0mdOIdIpoM",
    title: "তুর্কি ভাষা শিক্ষা কোর্স পর্ব ১৩",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি ভাষায় ব্যক্তিবাচক সর্বনাম ও বাক্য গঠন।",
    language: "Bangla",
    durationSeconds: 484,
    url: "https://www.youtube.com/watch?v=L0mdOIdIpoM",
    tier: 1,
  },
  {
    videoId: "4EYlMrpVqaE",
    title: "তুর্কি ভাষা শিক্ষা কোর্স পর্ব ০৬",
    channelTitle: "MUHAMMAD NEZAM UDDIN",
    description: "বাংলা মাধ্যমে তুর্কি ভাষার অনুশীলন ও উচ্চারণ ড্রিল।",
    language: "Bangla",
    durationSeconds: 454,
    url: "https://www.youtube.com/watch?v=4EYlMrpVqaE",
    tier: 1,
  },
  {
    videoId: "AKyu_qSOjVI",
    title: "Class 8 — চাইনিজ অক্ষর ও লেখার কৌশল",
    channelTitle: "International Language Gurukul, GOLN",
    description: "বাংলা মাধ্যমে চীনা অক্ষর, পিনয়িন ও লেখার কৌশল।",
    language: "Bangla",
    durationSeconds: 1363,
    url: "https://www.youtube.com/watch?v=AKyu_qSOjVI",
    tier: 1,
  },
  {
    videoId: "yWmZD-qqTx4",
    title: "Class 12 — Chinese Alphabet (46-60) | চীনা বর্ণমালা",
    channelTitle: "International Language Gurukul, GOLN",
    description: "বাংলা মাধ্যমে চীনা বর্ণমালা, উচ্চারণ ও লেখা অনুশীলন।",
    language: "Bangla",
    durationSeconds: 1280,
    url: "https://www.youtube.com/watch?v=yWmZD-qqTx4",
    tier: 1,
  },
  {
    videoId: "1NW-4WidG7Y",
    title: "Class 19 — চীনা ভাষায় খাওয়া দাওয়া আলোচনা",
    channelTitle: "International Language Gurukul, GOLN",
    description: "বাংলা মাধ্যমে চীনা ভাষায় খাবার ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 1258,
    url: "https://www.youtube.com/watch?v=1NW-4WidG7Y",
    tier: 1,
  },
  {
    videoId: "q4sFri5jEhM",
    title: "Class 20 — চীনা ভাষায় বসবাস বা আবাসন আলোচনা",
    channelTitle: "International Language Gurukul, GOLN",
    description: "বাংলা মাধ্যমে চীনা ভাষায় বাসস্থান ও দৈনন্দিন বাক্য।",
    language: "Bangla",
    durationSeconds: 1244,
    url: "https://www.youtube.com/watch?v=q4sFri5jEhM",
    tier: 1,
  },
  {
    videoId: "SN9xzFeNydA",
    title: "আরবি ভাষা শিক্ষা পর্ব ২ — প্রাথমিক পরিচয় ও কথোপকথন",
    channelTitle: "Bin Mishal Official",
    description: "বাংলা মাধ্যমে আরবি ভাষায় পরিচয়, মাখরাজ ও দৈনন্দিন কথোপকথন।",
    language: "Bangla",
    durationSeconds: 1319,
    url: "https://www.youtube.com/watch?v=SN9xzFeNydA",
    tier: 1,
  },
  {
    videoId: "72RHC69rwfI",
    title: "সৌদির আসল আরবি শিখুন — বাংলা মাধ্যমে কথোপকথন",
    channelTitle: "Bin Mishal Official",
    description: "বাংলা মাধ্যমে আরবি উচ্চারণ, শব্দভাণ্ডার ও ব্যবহারিক কথোপকথন।",
    language: "Bangla",
    durationSeconds: 858,
    url: "https://www.youtube.com/watch?v=72RHC69rwfI",
    tier: 1,
  },
  {
    videoId: "kT3wp57rQr8",
    title: "আরবি ভাষা শিক্ষা — দৈনন্দিন শব্দ ও উচ্চারণ",
    channelTitle: "Bin Mishal Official",
    description: "বাংলা মাধ্যমে আরবি শব্দ, মাখরাজ ও দৈনন্দিন বাক্য অনুশীলন।",
    language: "Bangla",
    durationSeconds: 743,
    url: "https://www.youtube.com/watch?v=kT3wp57rQr8",
    tier: 1,
  },
  {
    videoId: "R9PUp1CZPaY",
    title: "সম্পূর্ণ বাংলায় আরবি ভাষা শিক্ষা",
    channelTitle: "Bin Mishal Official",
    description: "বাংলা মাধ্যমে আরবি কথোপকথন ও উচ্চারণ অনুশীলন।",
    language: "Bangla",
    durationSeconds: 741,
    url: "https://www.youtube.com/watch?v=R9PUp1CZPaY",
    tier: 1,
  },
];

function normalizeLanguageCode(language?: string | null): "hi" | "en" | "bn" | null {
  const normalized = (language ?? "").trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === "hi" || normalized.includes("hindi")) return "hi";
  if (normalized === "bn" || normalized.includes("bangla") || normalized.includes("bengali")) return "bn";
  if (normalized === "en" || normalized.includes("english")) return "en";
  return null;
}

function profileForCode(code: "hi" | "en" | "bn") {
  return LANGUAGE_PROFILES[code];
}

function qualityLanguageProfiles() {
  return QUALITY_LANGUAGE_ORDER.map(profileForCode);
}

function youtubeApiKey() {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

export function parseIsoDuration(value: string) {
  const match = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return days * 86_400 + hours * 3_600 + minutes * 60 + seconds;
}

async function youtubeGet<T>(path: string, params: Record<string, string>) {
  const key = youtubeApiKey();
  if (!key) throw new Error("YOUTUBE_API_KEY is not configured.");
  const url = new URL(`${YOUTUBE_API_BASE}/${path}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set("key", key);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    throw new Error(`YouTube Data API returned HTTP ${response.status}.`);
  }
  return response.json() as Promise<T>;
}

interface SearchResponse {
  items?: Array<{ id?: { videoId?: string } }>;
}

interface VideoListResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      description?: string;
      publishedAt?: string;
      defaultAudioLanguage?: string;
      defaultLanguage?: string;
    };
    contentDetails?: { duration?: string };
    status?: { embeddable?: boolean; privacyStatus?: string };
    statistics?: { viewCount?: string };
  }>;
}

async function fetchVideoDetails(videoIds: string[]): Promise<VideoDetail[]> {
  const unique = [...new Set(videoIds)].filter(Boolean);
  if (!unique.length) return [];
  const details: VideoDetail[] = [];
  for (let offset = 0; offset < unique.length; offset += 50) {
    const batch = unique.slice(offset, offset + 50);
    const response = await youtubeGet<VideoListResponse>("videos", {
      part: "snippet,contentDetails,status,statistics",
      id: batch.join(","),
      maxResults: "50",
    });
    for (const item of response.items ?? []) {
      if (!item.id) continue;
      const durationSeconds = parseIsoDuration(item.contentDetails?.duration ?? "");
      if (!durationSeconds) continue;
      const defaultAudioLanguage = item.snippet?.defaultAudioLanguage
        ?? item.snippet?.defaultLanguage
        ?? "";
      details.push({
        videoId: item.id,
        title: item.snippet?.title ?? "",
        channelTitle: item.snippet?.channelTitle ?? "",
        description: (item.snippet?.description ?? "").slice(0, 800),
        publishedAt: item.snippet?.publishedAt,
        viewCount: Number(item.statistics?.viewCount ?? 0) || undefined,
        durationSeconds,
        embeddable: item.status?.embeddable === true,
        privacyStatus: item.status?.privacyStatus ?? "",
        defaultAudioLanguage,
        language: defaultAudioLanguage || "unknown",
        url: `https://www.youtube.com/watch?v=${item.id}`,
      });
    }
  }
  return details;
}

async function searchVideoIds(query: string, options: { relevanceLanguage?: string; maxResults?: number }) {
  const params: Record<string, string> = {
    part: "snippet",
    type: "video",
    q: query,
    maxResults: String(options.maxResults ?? SEARCH_MAX_RESULTS),
    videoEmbeddable: "true",
    safeSearch: "none",
  };
  if (options.relevanceLanguage) params.relevanceLanguage = options.relevanceLanguage;
  try {
    const response = await youtubeGet<SearchResponse>("search", params);
    return [...new Set((response.items ?? [])
      .map((item) => item.id?.videoId)
      .filter((id): id is string => Boolean(id)))];
  } catch {
    return [];
  }
}

function tokenize(value: string) {
  return [...new Set(value
    .toLowerCase()
    .split(/[^a-z0-9\u0980-\u09FF\u0900-\u097F]+/i)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token)))];
}

function buildBulletTokenSets(topicBullets: string[] | undefined, fallbackTitle: string) {
  const fromBullets = (topicBullets ?? [])
    .map((bullet) => tokenize(bullet))
    .filter((tokens) => tokens.length > 0);
  if (fromBullets.length) return fromBullets;
  const titleTokens = tokenize(fallbackTitle);
  return titleTokens.length ? [titleTokens] : [];
}

function cleanSourceTitle(title: string) {
  const cleaned = title
    .replace(/^(?:Class|Week)\s+\d+\s*[:.\-–—]\s*/i, "")
    .replace(/^Bonus\s+Week\s*[:.\-–—]\s*/i, "")
    .trim();
  return cleaned || title.trim();
}

function matchedBulletIndices(haystackTokens: Set<string>, bulletTokenSets: string[][]) {
  const matched: number[] = [];
  bulletTokenSets.forEach((bulletTokens, index) => {
    if (!bulletTokens.length) return;
    const hits = bulletTokens.filter((token) => haystackTokens.has(token)).length;
    const needed = bulletTokens.length <= 2 ? 1 : Math.max(1, Math.ceil(bulletTokens.length * 0.34));
    if (hits >= needed) matched.push(index);
  });
  return matched;
}

function matchesLanguage(detail: VideoDetail, profile: LanguageProfile) {
  const audioLanguage = (detail.defaultAudioLanguage ?? "").toLowerCase();
  if (audioLanguage.startsWith(profile.code)) return true;
  if (profile.channels.some((channel) => detail.channelTitle.toLowerCase().includes(channel.toLowerCase()))) {
    return true;
  }
  const searchable = `${detail.title} ${detail.description} ${detail.channelTitle}`.toLowerCase();
  if (profile.names.some((name) => searchable.includes(name.toLowerCase()))) return true;
  if (profile.code === "hi" && /[\u0900-\u097F]/.test(searchable)) return true;
  if (profile.code === "bn" && /[\u0980-\u09FF]/.test(searchable)) return true;
  if (profile.code === "en") {
    if (audioLanguage && !audioLanguage.startsWith("en")) return false;
    if (/[\u0900-\u097F\u0980-\u09FF]/.test(searchable)) return false;
    return /[a-z]/i.test(searchable);
  }
  return false;
}

function isUniversityCandidate(detail: VideoDetail) {
  const channel = detail.channelTitle.toLowerCase();
  const title = detail.title.toLowerCase();
  return TIER2_UNIVERSITIES.some((name) => {
    const normalized = name.toLowerCase();
    return channel.includes(normalized) || title.includes(normalized);
  });
}

function scoreCandidate(
  detail: VideoDetail,
  profile: LanguageProfile,
  queryTerms: string[],
  bulletTokenSets: string[][],
): VideoCandidate {
  const channel = detail.channelTitle.toLowerCase();
  const title = detail.title.toLowerCase();
  const description = detail.description.toLowerCase();
  const text = `${title} ${description} ${channel}`;
  const contentTokens = new Set(tokenize(`${title} ${description}`));
  const matchedBullets = matchedBulletIndices(contentTokens, bulletTokenSets);
  const coverageRatio = bulletTokenSets.length ? matchedBullets.length / bulletTokenSets.length : 0;
  const university = isUniversityCandidate(detail);
  const vettedChannel = profile.channels.some((name) => channel.includes(name.toLowerCase()));

  let score = coverageRatio * 45 + matchedBullets.length * 4;
  if (university) score += 45;
  else if (vettedChannel) score += 35;

  if ((detail.defaultAudioLanguage ?? "").toLowerCase().startsWith(profile.code)) score += 12;
  else if (profile.names.some((name) => text.includes(name.toLowerCase()))) score += 8;

  if (/(lecture|course|tutorial|masterclass|bootcamp|crash course|deep dive|university|academy|explained|complete course)/i.test(title)) {
    score += 8;
  }
  if (/(shorts|reel|funny|prank|meme|trailer|reaction|status|song|music video)/i.test(text)) {
    score -= 35;
  }

  const overlap = queryTerms.filter((term) => contentTokens.has(term)).length;
  score += Math.min(12, overlap * 2);

  if (detail.publishedAt) {
    const ageYears = Math.max(0, (Date.now() - new Date(detail.publishedAt).getTime()) / (365.25 * 86_400_000));
    if (ageYears <= 2) score += 8;
    else if (ageYears <= 4) score += 4;
    else if (ageYears <= 7) score += 2;
  }

  if (detail.durationSeconds < 180) score -= 60;
  if (detail.durationSeconds > 4 * 60 * 60) score -= 15;

  return {
    ...detail,
    language: profile.label,
    tier: university ? 2 : 1,
    score,
    coverage: matchedBullets.length,
    coverageRatio,
    matchedBullets,
  };
}

async function collectLanguageCandidates(
  profile: LanguageProfile,
  queryText: string,
  queryTerms: string[],
  bulletTokenSets: string[][],
  excludeIds: Set<string>,
) {
  const prefix = profile.code === "en" ? "" : `${profile.names[0]} `;
  const query = `${prefix}${queryText} full lecture course`;
  const ids = (await searchVideoIds(query, {
    relevanceLanguage: profile.code,
    maxResults: SEARCH_MAX_RESULTS,
  })).filter((id) => !excludeIds.has(id));
  if (!ids.length) return [] as VideoCandidate[];

  let details: VideoDetail[];
  try {
    details = await fetchVideoDetails(ids);
  } catch {
    return [] as VideoCandidate[];
  }

  return details
    .filter((detail) => detail.embeddable && detail.privacyStatus === "public")
    .filter((detail) => matchesLanguage(detail, profile))
    .map((detail) => scoreCandidate(detail, profile, queryTerms, bulletTokenSets))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function dedupeCandidates(candidates: VideoCandidate[]) {
  const seen = new Set<string>();
  const result: VideoCandidate[] = [];
  for (const candidate of candidates) {
    if (seen.has(candidate.videoId)) continue;
    seen.add(candidate.videoId);
    result.push(candidate);
  }
  return result;
}

function candidateToFallback(candidate: VideoCandidate): FallbackSuggestion {
  return {
    youtube_video_id: candidate.videoId,
    videoId: candidate.videoId,
    title: candidate.title ?? candidate.videoId,
    channel: candidate.channelTitle ?? "",
    duration_seconds: candidate.durationSeconds,
    language: candidate.language,
    url: candidate.url ?? `https://www.youtube.com/watch?v=${candidate.videoId}`,
  };
}

function pickFallbackSuggestions(
  candidates: VideoCandidate[],
  excludeIds: Set<string>,
  count = 3,
) {
  const pool = dedupeCandidates(candidates)
    .filter((candidate) => !excludeIds.has(candidate.videoId))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const picks: VideoCandidate[] = [];

  for (const profile of qualityLanguageProfiles()) {
    if (picks.length >= count) break;
    const topForLanguage = pool.find((candidate) => candidate.language === profile.label);
    if (topForLanguage) {
      picks.push(topForLanguage);
      continue;
    }
    const curatedForLanguage = CURATED_FALLBACK_VIDEOS.find((candidate) =>
      candidate.language === profile.label
      && !excludeIds.has(candidate.videoId)
      && !picks.some((pick) => pick.videoId === candidate.videoId))
      ?? CURATED_FALLBACK_VIDEOS.find((candidate) => candidate.language === profile.label);
    if (curatedForLanguage && !picks.some((pick) => pick.videoId === curatedForLanguage.videoId)) {
      picks.push(curatedForLanguage);
    }
  }
  for (const candidate of pool) {
    if (picks.length >= count) break;
    if (!picks.some((pick) => pick.videoId === candidate.videoId)) picks.push(candidate);
  }
  if (picks.length < count) {
    const curated = pickCuratedVideos("", excludeIds);
    for (const candidate of curated) {
      if (picks.length >= count) break;
      if (excludeIds.has(candidate.videoId) || picks.some((pick) => pick.videoId === candidate.videoId)) continue;
      picks.push(candidate);
    }
  }
  return picks.slice(0, count).map(candidateToFallback);
}

function filterCuratedByLanguageSubject(query: string, videos: VideoCandidate[]) {
  const normalized = query.toLowerCase();
  const subjects: Array<{ query: RegExp; video: RegExp }> = [
    { query: /তুর্কি|turkish|türk/i, video: /তুর্কি|turkish|türk/i },
    { query: /চীনা|চাইনিজ|মান্দারিন|chinese|mandarin/i, video: /চীনা|চাইনিজ|মান্দারিন|chinese|mandarin/i },
    { query: /আরবি|arabic|আরব/i, video: /আরবি|arabic|আরব/i },
  ];
  for (const subject of subjects) {
    if (!subject.query.test(normalized)) continue;
    const matches = videos.filter((video) =>
      subject.video.test(`${video.title ?? ""} ${video.description ?? ""} ${video.channelTitle ?? ""}`));
    if (matches.length) return matches;
  }
  return [];
}

function pickCuratedVideos(query: string, excludeIds: Set<string>) {
  const terms = tokenize(query);
  const pool = CURATED_FALLBACK_VIDEOS.filter((video) => !excludeIds.has(video.videoId));
  const usable = pool.length ? pool : CURATED_FALLBACK_VIDEOS;
  const scored = usable.map((video) => {
    const haystack = `${video.title ?? ""} ${video.description ?? ""}`.toLowerCase();
    const overlap = terms.filter((term) => haystack.includes(term)).length;
    return { video, score: overlap };
  }).sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.video);
}

function coveredBulletSet(videos: VideoCandidate[]) {
  const covered = new Set<number>();
  for (const video of videos) {
    for (const index of video.matchedBullets ?? []) covered.add(index);
  }
  return covered;
}

function averageScore(videos: VideoCandidate[]) {
  if (!videos.length) return 0;
  return videos.reduce((sum, video) => sum + (video.score ?? 0), 0) / videos.length;
}

interface SequenceChoice {
  videos: VideoCandidate[];
  total: number;
  averageScore: number;
  coverageRatio: number;
  coveredBullets: Set<number>;
  inRange: boolean;
  timeError: number;
}

function chooseSequence(
  pieces: VideoCandidate[],
  bulletCount: number,
  durationProfile: SourcingDurationProfile,
): SequenceChoice | null {
  const top = pieces.slice(0, 12);
  let best: SequenceChoice | null = null;

  function consider(chosen: VideoCandidate[], total: number, score: number) {
    if (chosen.length < durationProfile.sequenceMinVideos) return;
    const inRange = total >= durationProfile.sequenceMinSeconds && total <= durationProfile.sequenceMaxSeconds;
    const timeError = total < durationProfile.sequenceMinSeconds
      ? durationProfile.sequenceMinSeconds - total
      : total > durationProfile.sequenceMaxSeconds
        ? total - durationProfile.sequenceMaxSeconds
        : Math.abs(durationProfile.targetTotalSeconds - total);
    const coveredBullets = coveredBulletSet(chosen);
    const coverageRatio = bulletCount ? coveredBullets.size / bulletCount : 0;
    const avg = chosen.length ? score / chosen.length : 0;
    const candidate: SequenceChoice = {
      videos: [...chosen],
      total,
      averageScore: avg,
      coverageRatio,
      coveredBullets,
      inRange,
      timeError,
    };
    if (!best) {
      best = candidate;
      return;
    }
    if (candidate.inRange !== best.inRange) {
      if (candidate.inRange) best = candidate;
      return;
    }
    const candidateQuality = candidate.averageScore + candidate.coverageRatio * 45;
    const bestQuality = best.averageScore + best.coverageRatio * 45;
    if (candidateQuality !== bestQuality) {
      if (candidateQuality > bestQuality) best = candidate;
      return;
    }
    if (candidate.timeError < best.timeError) best = candidate;
  }

  function walk(index: number, chosen: VideoCandidate[], total: number, score: number) {
    consider(chosen, total, score);
    if (chosen.length >= durationProfile.sequenceMaxVideos || index >= top.length) return;
    for (let next = index; next < top.length; next += 1) {
      const video = top[next];
      const nextTotal = total + video.durationSeconds;
      if (nextTotal > durationProfile.sequenceMaxSeconds) continue;
      chosen.push(video);
      walk(next + 1, chosen, nextTotal, score + (video.score ?? 0));
      chosen.pop();
    }
  }

  walk(0, [], 0, 0);
  return best;
}

interface LanguageSolution {
  profile: LanguageProfile;
  mode: "single" | "sequence";
  videos: VideoCandidate[];
  totalDurationSeconds: number;
  averageScore: number;
  coverageRatio: number;
  coveredBullets: Set<number>;
  solutionScore: number;
}

function evaluateLanguagePool(
  profile: LanguageProfile,
  candidates: VideoCandidate[],
  bulletCount: number,
  durationProfile: SourcingDurationProfile,
): LanguageSolution | null {
  if (!candidates.length) return null;

  const singles = candidates
    .filter((candidate) => candidate.durationSeconds >= durationProfile.singleMinSeconds
      && candidate.durationSeconds <= durationProfile.singleMaxSeconds)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const pieces = candidates
    .filter((candidate) => candidate.durationSeconds >= 240
      && candidate.durationSeconds <= durationProfile.pieceMaxSeconds)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const single = singles[0];
  const sequence = chooseSequence(pieces, bulletCount, durationProfile);

  const singleSolution: LanguageSolution | null = single ? {
    profile,
    mode: "single",
    videos: [single],
    totalDurationSeconds: single.durationSeconds,
    averageScore: single.score ?? 0,
    coverageRatio: single.coverageRatio ?? 0,
    coveredBullets: coveredBulletSet([single]),
    solutionScore: (single.score ?? 0) + (single.coverageRatio ?? 0) * 45 + 8,
  } : null;

  const sequenceSolution: LanguageSolution | null = sequence ? {
    profile,
    mode: "sequence",
    videos: sequence.videos,
    totalDurationSeconds: sequence.total,
    averageScore: sequence.averageScore,
    coverageRatio: sequence.coverageRatio,
    coveredBullets: sequence.coveredBullets,
    solutionScore: sequence.averageScore + sequence.coverageRatio * 45,
  } : null;

  if (singleSolution && sequenceSolution) {
    if (sequenceSolution.solutionScore > singleSolution.solutionScore) return sequenceSolution;
    return singleSolution;
  }
  return singleSolution ?? sequenceSolution;
}

function supplementMissingBullets(
  winner: LanguageSolution,
  pools: Array<{ profile: LanguageProfile; candidates: VideoCandidate[] }>,
  bulletCount: number,
  excludeIds: Set<string>,
  durationProfile: SourcingDurationProfile,
) {
  if (!bulletCount || winner.coveredBullets.size >= bulletCount) return winner;

  const chosenIds = new Set(winner.videos.map((video) => video.videoId));
  const winningPool = pools.find((pool) => pool.profile.code === winner.profile.code);

  function addFromCandidates(candidates: VideoCandidate[]) {
    const missing = new Set<number>();
    for (let index = 0; index < bulletCount; index += 1) {
      if (!winner.coveredBullets.has(index)) missing.add(index);
    }
    if (!missing.size) return;

    const ranked = dedupeCandidates(candidates)
      .filter((candidate) => !chosenIds.has(candidate.videoId) && !excludeIds.has(candidate.videoId))
      .filter((candidate) => candidate.durationSeconds >= 240
        && candidate.durationSeconds <= durationProfile.pieceMaxSeconds)
      .map((candidate) => ({
        candidate,
        newBullets: (candidate.matchedBullets ?? []).filter((index) => missing.has(index)).length,
      }))
      .filter((entry) => entry.newBullets > 0 && (entry.candidate.score ?? 0) >= 20)
      .sort((a, b) => b.newBullets - a.newBullets || (b.candidate.score ?? 0) - (a.candidate.score ?? 0));

    for (const { candidate } of ranked) {
      if (winner.videos.length >= durationProfile.sequenceMaxVideos) break;
      if (winner.totalDurationSeconds + candidate.durationSeconds > durationProfile.sequenceMaxSeconds) continue;
      const currentMissing = new Set<number>();
      for (let index = 0; index < bulletCount; index += 1) {
        if (!winner.coveredBullets.has(index)) currentMissing.add(index);
      }
      const helps = (candidate.matchedBullets ?? []).some((index) => currentMissing.has(index));
      if (!helps) continue;
      winner.videos.push(candidate);
      winner.totalDurationSeconds += candidate.durationSeconds;
      for (const index of candidate.matchedBullets ?? []) winner.coveredBullets.add(index);
      chosenIds.add(candidate.videoId);
      if (winner.coveredBullets.size >= bulletCount) break;
    }
  }

  if (winningPool) addFromCandidates(winningPool.candidates);
  if (winner.coveredBullets.size < bulletCount) {
    const otherLanguageCandidates = pools
      .filter((pool) => pool.profile.code !== winner.profile.code)
      .flatMap((pool) => pool.candidates);
    addFromCandidates(otherLanguageCandidates);
  }

  winner.mode = winner.videos.length > 1 ? "sequence" : winner.mode;
  winner.averageScore = averageScore(winner.videos);
  winner.coverageRatio = bulletCount ? winner.coveredBullets.size / bulletCount : 0;
  return winner;
}

function decorateCuratedVideos(videos: VideoCandidate[], bulletTokenSets: string[][], bulletCount: number) {
  return videos.map((video) => {
    const tokens = new Set(tokenize(`${video.title ?? ""} ${video.description ?? ""}`));
    const matchedBullets = matchedBulletIndices(tokens, bulletTokenSets);
    return {
      ...video,
      matchedBullets,
      coverage: matchedBullets.length,
      coverageRatio: bulletCount ? matchedBullets.length / bulletCount : 0,
      score: (video.score ?? 0) + matchedBullets.length * 2,
    };
  });
}

export async function sourceClassVideos(
  input: ClassSourcingRequest | string,
): Promise<SourcedClassVideos> {
  const request: ClassSourcingRequest = typeof input === "string" ? { title: input } : input;
  const durationProfile = durationProfileFor(request.targetDurationMinutes);
  const excludeIds = new Set(request.excludeVideoIds ?? []);
  const title = cleanSourceTitle(request.title);
  const queryText = [
    title,
    ...(request.topicBullets ?? []).slice(0, 4),
  ].filter(Boolean).join(" ");
  const queryTerms = tokenize(queryText).slice(0, 16);
  const bulletTokenSets = buildBulletTokenSets(request.topicBullets, title);
  const bulletCount = bulletTokenSets.length;

  const requiredCode = normalizeLanguageCode(request.requiredLanguage);
  const candidateProfiles = requiredCode
    ? [profileForCode(requiredCode)]
    : qualityLanguageProfiles();
  const pools = await Promise.all(candidateProfiles.map(async (profile) => ({
    profile,
    candidates: await collectLanguageCandidates(profile, queryText, queryTerms, bulletTokenSets, excludeIds),
  })));
  const combined = dedupeCandidates(pools.flatMap((pool) => pool.candidates));

  const solutions = pools
    .map((pool) => evaluateLanguagePool(pool.profile, pool.candidates, bulletCount, durationProfile))
    .filter((solution): solution is LanguageSolution => Boolean(solution));

  if (solutions.length) {
    const preferred = normalizeLanguageCode(request.preferredLanguage);
    solutions.sort((a, b) => {
      if (b.solutionScore !== a.solutionScore) return b.solutionScore - a.solutionScore;
      if (preferred) {
        if (a.profile.code === preferred && b.profile.code !== preferred) return -1;
        if (b.profile.code === preferred && a.profile.code !== preferred) return 1;
      }
      return QUALITY_LANGUAGE_ORDER.indexOf(a.profile.code) - QUALITY_LANGUAGE_ORDER.indexOf(b.profile.code);
    });
    const winner = supplementMissingBullets(solutions[0], pools, bulletCount, excludeIds, durationProfile);
    const chosenIds = new Set(winner.videos.map((video) => video.videoId));
    return {
      mode: winner.mode,
      videos: winner.videos,
      totalDurationSeconds: winner.totalDurationSeconds,
      fallbackSuggestions: pickFallbackSuggestions(
        combined,
        new Set([...excludeIds, ...chosenIds]),
        3,
      ),
      language: winner.profile.label,
      coverage: { matched: winner.coveredBullets.size, total: bulletCount },
    };
  }

  const curated = decorateCuratedVideos(pickCuratedVideos(queryText, excludeIds), bulletTokenSets, bulletCount);
  const languageCurated = requiredCode
    ? curated.filter((video) => video.language === profileForCode(requiredCode).label)
    : curated;
  const subjectCurated = requiredCode ? filterCuratedByLanguageSubject(queryText, languageCurated) : [];
  const usableCurated = subjectCurated.length
    ? subjectCurated
    : languageCurated.length ? languageCurated : curated;
  const inRangeCurated = usableCurated.filter((video) =>
    video.durationSeconds >= durationProfile.singleMinSeconds
    && video.durationSeconds <= durationProfile.sequenceMaxSeconds);
  const fallbackSequence = inRangeCurated.length
    ? null
    : selectCuratedFallbackSequence(usableCurated, durationProfile);
  const curatedPool = inRangeCurated.length ? inRangeCurated : usableCurated;
  const selectedVideos = fallbackSequence?.videos ?? [curatedPool[0] ?? CURATED_FALLBACK_VIDEOS[0]];
  const primary = selectedVideos[0];
  const curatedIds = new Set([...selectedVideos.map((video) => video.videoId), ...excludeIds]);
  return {
    mode: "fallback",
    videos: selectedVideos,
    totalDurationSeconds: selectedVideos.reduce((sum, video) => sum + video.durationSeconds, 0),
    fallbackSuggestions: pickFallbackSuggestions(curated.slice(1), curatedIds, 3),
    language: primary.language,
    coverage: {
      matched: selectedVideos.reduce((sum, video) => sum + (video.matchedBullets?.length ?? 0), 0),
      total: bulletCount,
    },
  };
}

function selectCuratedFallbackSequence(
  videos: VideoCandidate[],
  durationProfile: SourcingDurationProfile,
): { videos: VideoCandidate[] } | null {
  const eligible = videos
    .filter((video) => video.durationSeconds > 0 && video.durationSeconds <= durationProfile.sequenceMaxSeconds);
  if (eligible.length < durationProfile.sequenceMinVideos) return null;
  const maxVideos = durationProfile === COMPACT_DURATION_PROFILE
    ? Math.max(durationProfile.sequenceMaxVideos, 4)
    : durationProfile.sequenceMaxVideos;
  let best: VideoCandidate[] | null = null;

  for (let count = durationProfile.sequenceMinVideos; count <= maxVideos; count += 1) {
    let countBest: VideoCandidate[] | null = null;
    let countBestError = Number.POSITIVE_INFINITY;
    const selected: VideoCandidate[] = [];
    const search = (start: number, total: number) => {
      if (selected.length === count) {
        if (total >= durationProfile.sequenceMinSeconds && total <= durationProfile.sequenceMaxSeconds) {
          const error = Math.abs(durationProfile.targetTotalSeconds - total);
          if (error < countBestError) {
            countBest = [...selected];
            countBestError = error;
          }
        }
        return;
      }
      for (let index = start; index < eligible.length; index += 1) {
        const video = eligible[index];
        const nextTotal = total + video.durationSeconds;
        if (nextTotal > durationProfile.sequenceMaxSeconds) continue;
        selected.push(video);
        search(index + 1, nextTotal);
        selected.pop();
      }
    };
    search(0, 0);
    if (countBest) {
      best = countBest;
      break;
    }
  }
  return best ? { videos: best } : null;
}

export async function sourceClassVideosOptionA(request: ClassSourcingRequest | string) {
  return sourceClassVideos(request);
}

export async function findAcademicFallbackSuggestions(
  queryText: string,
  options: {
    preferredLanguage?: string;
    excludeVideoIds?: string[];
    count?: number;
  } = {},
) {
  const excludeIds = new Set(options.excludeVideoIds ?? []);
  const queryTerms = tokenize(queryText).slice(0, 16);
  const bulletTokenSets = buildBulletTokenSets([], queryText);
  const count = options.count ?? 3;

  const pools = await Promise.all(qualityLanguageProfiles().map((profile) =>
    collectLanguageCandidates(profile, queryText, queryTerms, bulletTokenSets, excludeIds)));
  const combined = dedupeCandidates(pools.flat());
  const preferred = normalizeLanguageCode(options.preferredLanguage);
  if (preferred) {
    combined.sort((a, b) => {
      const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
      if (scoreDiff) return scoreDiff;
      if (a.language === profileForCode(preferred).label) return -1;
      if (b.language === profileForCode(preferred).label) return 1;
      return 0;
    });
  } else {
    combined.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }
  return pickFallbackSuggestions(combined, excludeIds, count);
}

export async function auditYouTubeVideos(videoIds: string[]): Promise<Map<string, VideoAuditResult>> {
  const results = new Map<string, VideoAuditResult>();
  const unique = [...new Set(videoIds)].filter(Boolean);
  if (!unique.length) return results;

  if (!youtubeApiKey()) {
    for (const videoId of unique) {
      results.set(videoId, { videoId, available: true, reason: "api_unavailable" });
    }
    return results;
  }

  try {
    const details = await fetchVideoDetails(unique);
    const detailById = new Map(details.map((detail) => [detail.videoId, detail]));
    for (const videoId of unique) {
      const detail = detailById.get(videoId);
      if (!detail) {
        results.set(videoId, { videoId, available: false, reason: "not_found" });
      } else if (detail.privacyStatus !== "public") {
        results.set(videoId, { videoId, available: false, reason: "private", detail });
      } else if (!detail.embeddable) {
        results.set(videoId, { videoId, available: false, reason: "not_embeddable", detail });
      } else {
        results.set(videoId, { videoId, available: true, detail });
      }
    }
  } catch {
    for (const videoId of unique) {
      results.set(videoId, { videoId, available: true, reason: "api_unavailable" });
    }
  }
  return results;
}

export function serializeFallbackSuggestion(candidate: VideoCandidate): FallbackSuggestion {
  return candidateToFallback(candidate);
}
